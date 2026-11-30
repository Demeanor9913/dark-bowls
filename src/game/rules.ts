// The daily loop as pure functions: no storage, no clock, no UI.
// Every function takes the moment it should reason about as a Clock, and the
// whole stored state, and returns the records that changed.

import type { Character, Day, Outcome, Settings } from '../data/types';
import { config } from './config';
import { addDays, daysBetween, minutesOf, type Clock, type DateKey } from './dates';
import { carry, flasksLeft, settle, type Settlement } from './souls';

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

export interface State {
  days: Day[];
  character: Character;
}

const isClosed = (day: Day | undefined) => day?.outcome != null;

const kitchenHasClosed = (settings: Settings, clock: Clock) =>
  clock.minutes >= minutesOf(settings.checkpointTime);

const find = (days: Day[], date: DateKey) => days.find((d) => d.date === date);

export type Step = { ok: true; day: Day; character: Character } | { ok: false; reason: string };

// Limits only catch typing slips. They never steer.
export const entryLimits = {
  calorieTarget: { min: 1, max: 20000 },
  calories: { min: 0, max: 30000 },
  protein: { min: 0, max: 1000 },
} as const;

const whole = (v: number, r: { min: number; max: number }) =>
  Number.isInteger(v) && v >= r.min && v <= r.max;

/** Flasks left this week, as of the clock. */
export function flasksLeftNow(state: State, settings: Settings, clock: Clock): number {
  return flasksLeft(state.days, clock.date, settings.weekStart);
}

/** Why a flask cannot be raised today, or null if it can. */
function flaskRefusal(state: State, settings: Settings, clock: Clock): string | null {
  const today = find(state.days, clock.date);
  if (today?.flaskUsed) return 'A flask is already raised today.';
  if (isClosed(today)) return 'This day is already at rest.';
  if (kitchenHasClosed(settings, clock)) {
    return 'A flask is raised before the meal, never after. The kitchen has closed.';
  }
  if (flasksLeftNow(state, settings, clock) === 0) return 'No flasks remain this week.';
  return null;
}

export function canRaiseFlask(state: State, settings: Settings, clock: Clock): boolean {
  return flaskRefusal(state, settings, clock) === null;
}

/** Morning: confirm the day's measure, and perhaps raise a flask. Until the kitchen closes. */
export function pledge(
  state: State,
  settings: Settings,
  clock: Clock,
  input: { calorieTarget: number; flask: boolean },
): Step {
  const day = find(state.days, clock.date);
  if (day?.pledged) return { ok: false, reason: 'The hearth is already kindled.' };
  if (isClosed(day)) return { ok: false, reason: 'This day is already at rest.' };
  if (kitchenHasClosed(settings, clock)) {
    return { ok: false, reason: 'The kitchen has closed. The hearth waits for tomorrow.' };
  }
  if (!whole(input.calorieTarget, entryLimits.calorieTarget)) {
    return { ok: false, reason: 'A whole number of kcal.' };
  }
  let flaskUsed = day?.flaskUsed ?? false;
  if (input.flask && !flaskUsed) {
    const refusal = flaskRefusal(state, settings, clock);
    if (refusal) return { ok: false, reason: refusal };
    flaskUsed = true;
  }
  const base: Day = {
    ...(day ?? blankDay(clock.date, settings)),
    calorieTarget: input.calorieTarget,
    proteinTarget: settings.proteinTarget,
    pledged: true,
    flaskUsed,
  };
  const character = { ...state.character, flasksLeft: flasksLeft([...state.days.filter((d) => d.date !== clock.date), base], clock.date, settings.weekStart) };
  return { ok: true, ...carry(base, character, config.souls.pledge) };
}

/** Raise a flask later in the day, before the meal. Until the kitchen closes. */
export function raiseFlask(state: State, settings: Settings, clock: Clock): Step {
  const refusal = flaskRefusal(state, settings, clock);
  if (refusal) return { ok: false, reason: refusal };
  const day = { ...(find(state.days, clock.date) ?? blankDay(clock.date, settings)), flaskUsed: true };
  const others = state.days.filter((d) => d.date !== clock.date);
  const left = flasksLeft([...others, day], clock.date, settings.weekStart);
  return { ok: true, day, character: { ...state.character, flasksLeft: left } };
}

/** Evening: seal the kitchen. Once, on the day itself, from the checkpoint time. */
export function closeKitchen(state: State, settings: Settings, clock: Clock): Step {
  const day = find(state.days, clock.date);
  if (day?.checkpointDone) return { ok: false, reason: 'The kitchen is already closed.' };
  if (isClosed(day)) return { ok: false, reason: 'This day is already at rest.' };
  if (!kitchenHasClosed(settings, clock)) {
    return { ok: false, reason: `The kitchen closes at ${settings.checkpointTime}.` };
  }
  const base = { ...(day ?? blankDay(clock.date, settings)), checkpointDone: true };
  return { ok: true, ...carry(base, state.character, config.souls.checkpoint) };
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
  flaskUsed: boolean;
  souls: Settlement;
}

/** Whether a date can still be brought to the fire, as of the clock. */
export function inCheckInWindow(date: DateKey, clock: Clock): boolean {
  const late = daysBetween(date, clock.date);
  return late >= 0 && late <= config.lateCheckInDays;
}

/**
 * Rest at the fire: enter the day's totals, have the day judged and its souls
 * settled. Days are brought to the fire in order, oldest first.
 */
export function checkIn(
  state: State,
  date: DateKey,
  settings: Settings,
  clock: Clock,
  entry: { calories: number; protein: number },
): { ok: true; day: Day; character: Character; verdict: Verdict } | { ok: false; reason: string } {
  const day = find(state.days, date);
  if (isClosed(day)) return { ok: false, reason: 'This day is already at rest.' };
  if (!inCheckInWindow(date, clock)) {
    return { ok: false, reason: 'This day has passed beyond the fire.' };
  }
  if (openPastDates(state.days, clock).some((d) => d < date)) {
    return { ok: false, reason: 'An earlier day waits at the fire first.' };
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
  const proteinHit = entry.protein >= base.proteinTarget;
  const settled = settle(
    { ...base, calories: entry.calories, protein: entry.protein },
    state.character,
    outcome,
    proteinHit,
  );
  return {
    ok: true,
    day: settled.day,
    character: settled.character,
    verdict: {
      date,
      outcome,
      calories: entry.calories,
      protein: entry.protein,
      band,
      calorieTarget: base.calorieTarget,
      proteinTarget: base.proteinTarget,
      proteinHit,
      flaskUsed: base.flaskUsed,
      souls: settled.settlement,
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

export interface Passage {
  /** Days written down as unlogged, oldest first. */
  days: Day[];
  character: Character;
  /** Dropped souls lost as those days passed. */
  lost: number;
}

/**
 * Days that slipped past the late window without a check-in are written as
 * unlogged, oldest first, and their souls settled. Counts from the first
 * recorded day; days never opened in between are filled in too.
 */
export function passTime(state: State, settings: Settings, clock: Clock): Passage {
  const first = firstDate(state.days);
  const out: Passage = { days: [], character: state.character, lost: 0 };
  if (first === null) return out;
  const last = addDays(clock.date, -(config.lateCheckInDays + 1));
  const known = byDate(state.days);
  for (let date = first; date <= last; date = addDays(date, 1)) {
    const day = known.get(date);
    if (isClosed(day)) continue;
    const settled = settle(day ?? blankDay(date, settings), out.character, 'unlogged', false);
    out.days.push(settled.day);
    out.character = settled.character;
    out.lost += settled.settlement.lost;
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
  | { kind: 'raiseFlask' }
  | { kind: 'awaitKitchen'; time: string }
  | { kind: 'closeKitchen' };

/**
 * Everything that can be done now, most pressing first. The first is the
 * Hearth's large button; the rest are offered quietly beneath it. An empty
 * list means the day is at rest. Only the oldest open day is offered for
 * check-in, because days are judged in order.
 */
export function actions(state: State, settings: Settings, clock: Clock): Action[] {
  const out: Action[] = [];
  const past = openPastDates(state.days, clock)[0];
  if (past) out.push({ kind: 'checkIn', date: past, today: false });

  const today = find(state.days, clock.date);
  if (isClosed(today)) return out;

  if (!kitchenHasClosed(settings, clock)) {
    if (!today?.pledged) out.push({ kind: 'pledge' });
    else out.push({ kind: 'awaitKitchen', time: settings.checkpointTime });
    if (today?.pledged && canRaiseFlask(state, settings, clock)) out.push({ kind: 'raiseFlask' });
  } else if (!today?.checkpointDone) {
    out.push({ kind: 'closeKitchen' });
  }
  if (!past) out.push({ kind: 'checkIn', date: clock.date, today: true });
  return out;
}
