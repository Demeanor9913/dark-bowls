// The daily loop as pure functions: no storage, no clock, no UI.
// Every function takes the moment it should reason about as a Clock.

import type { Day, Outcome, Settings } from '../data/types';
import { config } from './config';
import { addDays, daysBetween, minutesOf, type Clock, type DateKey } from './dates';

// ── The Bowl ────────────────────────────────────────────────────────────────

export interface Band {
  /** Lowest calories that still hold the bowl. */
  floor: number;
  /** Highest calories that still hold the bowl. */
  brim: number;
}

/**
 * The band a day is judged against, in whole kcal. Both edges count as held.
 * A flask raises the brim only; the floor never moves.
 */
export function bandFor(
  calorieTarget: number,
  band: Pick<Settings, 'bandLow' | 'bandHigh'>,
  flaskUsed: boolean,
): Band {
  const high = band.bandHigh + (flaskUsed ? config.flasks.extraPercentOfTarget : 0);
  return {
    floor: Math.ceil((calorieTarget * band.bandLow) / 100),
    brim: Math.floor((calorieTarget * high) / 100),
  };
}

export type Judged = Exclude<Outcome, 'unlogged'>;

/** Inside the band holds; above it overflows; below the floor is neutral. */
export function judgeCalories(calories: number, band: Band): Judged {
  if (calories > band.brim) return 'overflow';
  if (calories < band.floor) return 'under';
  return 'onTarget';
}

// ── Days ────────────────────────────────────────────────────────────────────

/** A fresh day, carrying today's targets from settings. */
export function blankDay(date: DateKey, settings: Settings): Day {
  return {
    date,
    calorieTarget: settings.calorieTarget,
    proteinTarget: settings.proteinTarget,
    pledged: false,
    bossName: null,
    flaskUsed: false,
    checkpointDone: false,
    calories: null,
    protein: null,
    outcome: null,
    soulsEarned: 0,
  };
}

const isClosed = (day: Day | undefined) => day?.outcome != null;

const kitchenHasClosed = (settings: Settings, clock: Clock) =>
  clock.minutes >= minutesOf(settings.checkpointTime);

export type Step = { ok: true; day: Day } | { ok: false; reason: string };

// Limits only catch typing slips. They never steer.
export const entryLimits = {
  calorieTarget: { min: 1, max: 20000 },
  calories: { min: 0, max: 30000 },
  protein: { min: 0, max: 1000 },
} as const;

const whole = (v: number, r: { min: number; max: number }) =>
  Number.isInteger(v) && v >= r.min && v <= r.max;

/** Morning: confirm the day's measure. Possible until the kitchen closes. */
export function pledge(
  day: Day | undefined,
  settings: Settings,
  clock: Clock,
  calorieTarget: number,
): Step {
  if (day?.pledged) return { ok: false, reason: 'The hearth is already kindled.' };
  if (isClosed(day)) return { ok: false, reason: 'This day is already at rest.' };
  if (kitchenHasClosed(settings, clock)) {
    return { ok: false, reason: 'The kitchen has closed. The hearth waits for tomorrow.' };
  }
  if (!whole(calorieTarget, entryLimits.calorieTarget)) {
    return { ok: false, reason: 'A whole number of kcal.' };
  }
  const base = day ?? blankDay(clock.date, settings);
  return {
    ok: true,
    day: { ...base, calorieTarget, proteinTarget: settings.proteinTarget, pledged: true },
  };
}

/** Evening: seal the kitchen. Once, on the day itself, from the checkpoint time. */
export function closeKitchen(day: Day | undefined, settings: Settings, clock: Clock): Step {
  if (day?.checkpointDone) return { ok: false, reason: 'The kitchen is already closed.' };
  if (isClosed(day)) return { ok: false, reason: 'This day is already at rest.' };
  if (!kitchenHasClosed(settings, clock)) {
    return { ok: false, reason: `The kitchen closes at ${settings.checkpointTime}.` };
  }
  const base = day ?? blankDay(clock.date, settings);
  return { ok: true, day: { ...base, checkpointDone: true } };
}

export interface Verdict {
  date: DateKey;
  outcome: Judged;
  calories: number;
  protein: number;
  band: Band;
  calorieTarget: number;
  proteinTarget: number;
  proteinHit: boolean;
}

/** Whether a date can still be brought to the fire, as of the clock. */
export function inCheckInWindow(date: DateKey, clock: Clock): boolean {
  const late = daysBetween(date, clock.date);
  return late >= 0 && late <= config.lateCheckInDays;
}

/** Rest at the fire: enter the day's totals and have it judged. */
export function checkIn(
  day: Day | undefined,
  date: DateKey,
  settings: Settings,
  clock: Clock,
  entry: { calories: number; protein: number },
): { ok: true; day: Day; verdict: Verdict } | { ok: false; reason: string } {
  if (isClosed(day)) return { ok: false, reason: 'This day is already at rest.' };
  if (!inCheckInWindow(date, clock)) {
    return { ok: false, reason: 'This day has passed beyond the fire.' };
  }
  if (!whole(entry.calories, entryLimits.calories)) {
    return { ok: false, reason: 'Calories must be a whole number.' };
  }
  if (!whole(entry.protein, entryLimits.protein)) {
    return { ok: false, reason: 'Protein must be a whole number.' };
  }
  const base = day ?? blankDay(date, settings);
  const band = bandFor(base.calorieTarget, settings, base.flaskUsed);
  const outcome = judgeCalories(entry.calories, band);
  return {
    ok: true,
    day: { ...base, calories: entry.calories, protein: entry.protein, outcome },
    verdict: {
      date,
      outcome,
      calories: entry.calories,
      protein: entry.protein,
      band,
      calorieTarget: base.calorieTarget,
      proteinTarget: base.proteinTarget,
      proteinHit: entry.protein >= base.proteinTarget,
    },
  };
}

// ── Time passing ────────────────────────────────────────────────────────────

const byDate = (days: Day[]) => new Map(days.map((d) => [d.date, d]));

/** The first day the bowl was ever touched, if any. */
function firstDate(days: Day[]): DateKey | null {
  let first: DateKey | null = null;
  for (const d of days) if (first === null || d.date < first) first = d.date;
  return first;
}

/**
 * Days that slipped past the late window without a check-in, written as
 * unlogged. Counts from the first recorded day; days never opened in between
 * are filled in too. Returns only the records that need saving.
 */
export function lapsedDays(days: Day[], settings: Settings, clock: Clock): Day[] {
  const first = firstDate(days);
  if (first === null) return [];
  const last = addDays(clock.date, -(config.lateCheckInDays + 1));
  const known = byDate(days);
  const out: Day[] = [];
  for (let date = first; date <= last; date = addDays(date, 1)) {
    const day = known.get(date);
    if (isClosed(day)) continue;
    out.push({ ...(day ?? blankDay(date, settings)), outcome: 'unlogged' });
  }
  return out;
}

/** Past days still waiting at the fire, oldest first. Today is not included. */
export function openPastDates(days: Day[], clock: Clock): DateKey[] {
  const first = firstDate(days);
  if (first === null) return [];
  const known = byDate(days);
  const out: DateKey[] = [];
  for (let late = config.lateCheckInDays; late >= 1; late--) {
    const date = addDays(clock.date, -late);
    if (date >= first && !isClosed(known.get(date))) out.push(date);
  }
  return out;
}

// ── What comes next ─────────────────────────────────────────────────────────

export type Action =
  | { kind: 'checkIn'; date: DateKey; today: boolean }
  | { kind: 'pledge' }
  | { kind: 'awaitKitchen'; time: string }
  | { kind: 'closeKitchen' };

/**
 * Everything that can be done now, most pressing first. The first is the
 * Hearth's large button; the rest are offered quietly beneath it. An empty
 * list means the day is at rest.
 */
export function actions(days: Day[], settings: Settings, clock: Clock): Action[] {
  const out: Action[] = openPastDates(days, clock).map((date) => ({
    kind: 'checkIn' as const,
    date,
    today: false,
  }));
  const today = byDate(days).get(clock.date);
  if (isClosed(today)) return out;

  if (!kitchenHasClosed(settings, clock)) {
    if (!today?.pledged) out.push({ kind: 'pledge' });
    else out.push({ kind: 'awaitKitchen', time: settings.checkpointTime });
  } else if (!today?.checkpointDone) {
    out.push({ kind: 'closeKitchen' });
  }
  out.push({ kind: 'checkIn', date: clock.date, today: true });
  return out;
}
