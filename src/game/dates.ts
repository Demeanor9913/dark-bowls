// Calendar dates as local YYYY-MM-DD strings. Arithmetic is done in UTC so
// clock changes (BST/GMT) can never shift a date by a day.

export type DateKey = string;

const pad = (n: number) => String(n).padStart(2, '0');

/** The local calendar date of a moment. */
export function dateKey(d: Date): DateKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toUtc(key: DateKey): number {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  return Date.UTC(y, m - 1, d);
}

function fromUtc(ms: number): DateKey {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

const DAY_MS = 86_400_000;

export function addDays(key: DateKey, n: number): DateKey {
  return fromUtc(toUtc(key) + n * DAY_MS);
}

/** Whole days from a to b (positive when b is later). */
export function daysBetween(a: DateKey, b: DateKey): number {
  return Math.round((toUtc(b) - toUtc(a)) / DAY_MS);
}

/** Minutes past local midnight, from "HH:MM". */
export function minutesOf(time: string): number {
  const [h, m] = time.split(':').map(Number) as [number, number];
  return h * 60 + m;
}

/** A moment as the rules see it: the local date and minutes past midnight. */
export interface Clock {
  date: DateKey;
  minutes: number;
}

export function clockFrom(d: Date): Clock {
  return { date: dateKey(d), minutes: d.getHours() * 60 + d.getMinutes() };
}

/** "Monday 30 November", for headings. */
export function longDate(key: DateKey): string {
  return new Date(toUtc(key)).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
}

/** The first day of the week holding a date. weekStart: 0 = Sunday … 6 = Saturday. */
export function weekStartOf(key: DateKey, weekStart: number): DateKey {
  const dow = new Date(toUtc(key)).getUTCDay();
  return addDays(key, -((dow - weekStart + 7) % 7));
}
