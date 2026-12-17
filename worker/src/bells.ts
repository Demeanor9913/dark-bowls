// Which bells ring, and when. Pure, so it is unit-tested without a Worker.
//
// Times are kept as Europe/London wall-clock times. Each minute the Worker
// reads the London clock with Intl, so the bells keep their hour across the
// clock changes with no table of dates.

export type Kind = 'pledge' | 'kitchen' | 'nudge';
export const KINDS: Kind[] = ['pledge', 'kitchen', 'nudge'];

export type Prefs = Record<Kind, boolean>;

/** What the app says about one day: done flags, nothing more. */
export interface DayFlags {
  /** YYYY-MM-DD, the app's own calendar date. */
  date: string;
  pledged: boolean;
  /** The kitchen has been closed (the evening checkpoint). */
  closed: boolean;
  /** The day has been brought to the fire and judged. */
  rested: boolean;
}

export interface LondonClock {
  date: string;
  minutes: number;
}

const london = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function londonClock(at: Date): LondonClock {
  const parts = Object.fromEntries(london.formatToParts(at).map((p) => [p.type, p.value]));
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

export const PLEDGE_TIME = '06:30';
export const NUDGE_TIME = '21:30';
export const DEFAULT_KITCHEN = '20:00';

/** A bell may still ring this long after its time, should a minute's run be missed. */
export const LATE_LIMIT_MINUTES = 45;

export function minutesOf(time: string): number {
  const [h, m] = time.split(':').map(Number) as [number, number];
  return h * 60 + m;
}

export function isTime(text: unknown): text is string {
  return typeof text === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(text);
}

/** The time a bell is set for. The kitchen follows the app's own checkpoint time. */
export function timeOf(kind: Kind, kitchen: string): string {
  if (kind === 'pledge') return PLEDGE_TIME;
  if (kind === 'nudge') return NUDGE_TIME;
  return kitchen;
}

/** Whether the task a bell calls for is already done on that date. */
export function isDone(kind: Kind, date: string, flags: DayFlags | null): boolean {
  if (!flags || flags.date !== date) return false;
  if (flags.rested) return true;
  if (kind === 'pledge') return flags.pledged;
  if (kind === 'kitchen') return flags.closed;
  return false;
}

export interface Rung {
  date: string;
  kinds: Kind[];
}

/**
 * The bells to ring now: switched on, their time come (but not long past),
 * not yet rung today, and their task not already done.
 */
export function dueBells(
  clock: LondonClock,
  prefs: Prefs,
  kitchen: string,
  flags: DayFlags | null,
  rung: Rung | null,
): Kind[] {
  const already = rung?.date === clock.date ? rung.kinds : [];
  return KINDS.filter((kind) => {
    if (!prefs[kind] || already.includes(kind)) return false;
    const late = clock.minutes - minutesOf(timeOf(kind, kitchen));
    if (late < 0 || late >= LATE_LIMIT_MINUTES) return false;
    return !isDone(kind, clock.date, flags);
  });
}

/** Adds bells to the day's record of what has rung, starting afresh on a new day. */
export function markRung(rung: Rung | null, date: string, kinds: Kind[]): Rung {
  const before = rung?.date === date ? rung.kinds : [];
  return { date, kinds: [...new Set([...before, ...kinds])] };
}
