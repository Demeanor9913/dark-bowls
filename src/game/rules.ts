// The daily loop as pure functions: no storage, no clock, no UI.
// Every function takes the moment it should reason about as a Clock, and the
// whole stored state, and returns the records that changed.

import type { Character, Day, Outcome, Settings, TrophyWon } from '../data/types';
import { config } from './config';
import { addDays, daysBetween, minutesOf, type Clock, type DateKey } from './dates';
import { levelFor } from './growth';
import { carry, flasksLeft, settle, type Settlement } from './souls';
import { ownedTrophies, pickTrophy } from './trophies';

// ── The Bowl ────────────────────────────────────────────────────────────────

export interface Band {
  /** Lowest calories that still hold the bowl. */
  floor: number;
  /** Highest calories that still hold the bowl. */
  brim: number;
}

/**
 * The band a day is judged against, in whole kcal. Both edges count as held.
 * Each flask raised raises the brim only, and their lifts add together; the
 * floor never moves.
 */
export function bandFor(
  calorieTarget: number,
  band: Pick<Settings, 'bandLow' | 'bandHigh'>,
  flasksUsed: number,
): Band {
  const high = band.bandHigh + flasksUsed * config.flasks.extraPercentOfTarget;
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
    flasksUsed: 0,
    checkpointDone: false,
    calories: null,
    protein: null,
    outcome: null,
    soulsEarned: 0,
    temptationHeld: false,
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

/** Why this many more flasks cannot be raised today, or null if they can. */
function flaskRefusal(state: State, settings: Settings, clock: Clock, more = 1): string | null {
  const today = find(state.days, clock.date);
  if (isClosed(today)) return 'This day is already at rest.';
  if (kitchenHasClosed(settings, clock)) {
    return 'A flask is raised before the meal, never after. The kitchen has closed.';
  }
  const left = flasksLeftNow(state, settings, clock);
  if (left === 0) {
    return (today?.flasksUsed ?? 0) >= config.flasks.perWeek
      ? 'Both flasks are already raised today.'
      : 'No flasks remain this week.';
  }
  if (more > left) return left === 1 ? 'Only one flask remains this week.' : 'Not that many flasks remain.';
  return null;
}

export function canRaiseFlask(state: State, settings: Settings, clock: Clock): boolean {
  return flaskRefusal(state, settings, clock) === null;
}

// ── Bosses ──────────────────────────────────────────────────────────────────

/** A boss's name as it will be kept, or why it cannot be. */
export function bossNameFrom(text: string): { ok: true; name: string } | { ok: false; reason: string } {
  const name = text.trim().replace(/\s+/g, ' ');
  if (name === '') return { ok: false, reason: 'Give the boss a name.' };
  if (name.length > config.boss.nameMaxLength) {
    return { ok: false, reason: `A shorter name. ${config.boss.nameMaxLength} letters at most.` };
  }
  return { ok: true, name };
}

/** Why today's boss cannot be set or changed now, or null if it can. */
function bossRefusal(state: State, settings: Settings, clock: Clock): string | null {
  if (isClosed(find(state.days, clock.date))) return 'This day is already at rest.';
  if (kitchenHasClosed(settings, clock)) {
    return 'A boss is named before the kitchen closes, never after.';
  }
  return null;
}

export function canSetBoss(state: State, settings: Settings, clock: Clock): boolean {
  return bossRefusal(state, settings, clock) === null;
}

/**
 * Marks today as a boss day and names the boss, renames it, or (with null)
 * unmarks the day. Until the kitchen closes, never afterwards. Carries no souls.
 */
export function setBoss(state: State, settings: Settings, clock: Clock, name: string | null): Step {
  const refusal = bossRefusal(state, settings, clock);
  if (refusal) return { ok: false, reason: refusal };
  let bossName: string | null = null;
  if (name !== null) {
    const named = bossNameFrom(name);
    if (!named.ok) return named;
    bossName = named.name;
  }
  const day = { ...(find(state.days, clock.date) ?? blankDay(clock.date, settings)), bossName };
  return { ok: true, day, character: state.character };
}

/**
 * Morning: confirm the day's measure, and perhaps raise one or both flasks or
 * name a boss. Until the kitchen closes. A bossName left out keeps any boss
 * already named; null unmarks the day.
 */
export function pledge(
  state: State,
  settings: Settings,
  clock: Clock,
  input: { calorieTarget: number; flasks: number; bossName?: string | null },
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
  if (!Number.isInteger(input.flasks) || input.flasks < 0) {
    return { ok: false, reason: 'A flask is raised whole, or not at all.' };
  }
  const flasksUsed = (day?.flasksUsed ?? 0) + input.flasks;
  if (input.flasks > 0) {
    const refusal = flaskRefusal(state, settings, clock, input.flasks);
    if (refusal) return { ok: false, reason: refusal };
  }
  let bossName = day?.bossName ?? null;
  if (input.bossName !== undefined) {
    bossName = null;
    if (input.bossName !== null) {
      const named = bossNameFrom(input.bossName);
      if (!named.ok) return named;
      bossName = named.name;
    }
  }
  const base: Day = {
    ...(day ?? blankDay(clock.date, settings)),
    bossName,
    calorieTarget: input.calorieTarget,
    proteinTarget: settings.proteinTarget,
    pledged: true,
    flasksUsed,
  };
  const character = { ...state.character, flasksLeft: flasksLeft([...state.days.filter((d) => d.date !== clock.date), base], clock.date, settings.weekStart) };
  return { ok: true, ...carry(base, character, config.souls.pledge) };
}

/** Raise a flask later in the day, before the meal. Until the kitchen closes; a second adds to the first. */
export function raiseFlask(state: State, settings: Settings, clock: Clock): Step {
  const refusal = flaskRefusal(state, settings, clock);
  if (refusal) return { ok: false, reason: refusal };
  const before = find(state.days, clock.date) ?? blankDay(clock.date, settings);
  const day = { ...before, flasksUsed: before.flasksUsed + 1 };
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

/** Today's flask charges, and whether more can still be raised. */
export function flasksToday(state: State, clock: Clock): number {
  return find(state.days, clock.date)?.flasksUsed ?? 0;
}

// ── Temptation ──────────────────────────────────────────────────────────────

export interface Held {
  /** Carried souls earned by this hold; 0 for a later visit. */
  earned: number;
  /** The changed day, or null when nothing changed. */
  day: Day | null;
  character: Character;
}

/**
 * "I held", in the temptation cell. The first of a day carries souls on that
 * day and counts towards Faith. Later visits, or a day already at rest, earn
 * nothing and change nothing. It is never refused.
 */
export function holdTemptation(state: State, settings: Settings, clock: Clock): Held {
  const today = find(state.days, clock.date);
  if (isClosed(today) || today?.temptationHeld) {
    return { earned: 0, day: null, character: state.character };
  }
  const base = { ...(today ?? blankDay(clock.date, settings)), temptationHeld: true };
  const souls = config.temptation.heldSouls;
  return { earned: souls, ...carry(base, state.character, souls) };
}

/** Whether today's first "I held" is still to come, and so would pay. */
export function holdWouldPay(state: State, clock: Clock): boolean {
  const today = find(state.days, clock.date);
  return !isClosed(today) && !today?.temptationHeld;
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
  flasksUsed: number;
  souls: Settlement;
  /**
   * The day's boss, if it had one. Beaten when the day was held on target. A
   * beaten boss yields a trophy, unless every trophy is already owned.
   */
  boss: { name: string; beaten: boolean; trophy: TrophyWon | null } | null;
  /** The bearer's level before and after the souls were banked. */
  level: { before: number; after: number };
}

/** Whether a date can still be brought to the fire, as of the clock. */
export function inCheckInWindow(date: DateKey, clock: Clock): boolean {
  const late = daysBetween(date, clock.date);
  return late >= 0 && late <= config.lateCheckInDays;
}

/**
 * Rest at the fire: enter the day's totals, have the day judged and its souls
 * settled. Days are brought to the fire in order, oldest first. A boss day
 * held on target wins one trophy not yet owned; `roll` (0 up to 1) picks which.
 */
export function checkIn(
  state: State,
  date: DateKey,
  settings: Settings,
  clock: Clock,
  entry: { calories: number; protein: number },
  roll: number = Math.random(),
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
  const band = bandFor(base.calorieTarget, settings, base.flasksUsed);
  const outcome = judgeCalories(entry.calories, band);
  const proteinHit = entry.protein >= base.proteinTarget;
  const settled = settle(
    { ...base, calories: entry.calories, protein: entry.protein },
    state.character,
    outcome,
    proteinHit,
  );
  let character = settled.character;
  let boss: Verdict['boss'] = null;
  if (base.bossName !== null) {
    const beaten = outcome === 'onTarget';
    let trophy: TrophyWon | null = null;
    if (beaten) {
      const owned = ownedTrophies(character.inventory);
      const item = pickTrophy(owned.map((t) => t.won.id), roll);
      if (item) {
        trophy = { id: item.id, bossName: base.bossName, date };
        character = { ...character, inventory: [...character.inventory, trophy] };
      }
    }
    boss = { name: base.bossName, beaten, trophy };
  }
  return {
    ok: true,
    day: settled.day,
    character,
    verdict: {
      date,
      outcome,
      calories: entry.calories,
      protein: entry.protein,
      band,
      calorieTarget: base.calorieTarget,
      proteinTarget: base.proteinTarget,
      proteinHit,
      flasksUsed: base.flasksUsed,
      souls: settled.settlement,
      boss,
      level: {
        before: levelFor(state.character.bankedSouls),
        after: levelFor(character.bankedSouls),
      },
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
