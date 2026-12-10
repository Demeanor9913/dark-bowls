// The Chronicle's calendar, as pure functions.

import type { Day } from '../data/types';
import { addDays, weekStartOf, type DateKey } from './dates';

/** A month as "YYYY-MM". */
export type MonthKey = string;

export const monthOf = (date: DateKey): MonthKey => date.slice(0, 7);

export function addMonths(month: MonthKey, n: number): MonthKey {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const total = y * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}

/** "December 2026". */
export function monthName(month: MonthKey): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/**
 * The weeks of a month, each of seven cells starting on weekStart
 * (0 = Sunday … 6 = Saturday). Cells outside the month are null.
 */
export function monthGrid(month: MonthKey, weekStart: number): (DateKey | null)[][] {
  const first = `${month}-01`;
  const weeks: (DateKey | null)[][] = [];
  for (let from = weekStartOf(first, weekStart); ; from = addDays(from, 7)) {
    const week = Array.from({ length: 7 }, (_, i) => {
      const date = addDays(from, i);
      return monthOf(date) === month ? date : null;
    });
    if (week.every((d) => d === null)) break;
    weeks.push(week);
  }
  return weeks;
}

/** Short weekday names in calendar order, from weekStart. */
export function weekdayNames(weekStart: number): string[] {
  const names = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  return Array.from({ length: 7 }, (_, i) => names[(weekStart + i) % 7]!);
}

export type Mark = 'onTarget' | 'overflow' | 'under' | 'unlogged' | 'open' | 'none';

/** How a date is drawn on the calendar. */
export function markFor(day: Day | undefined): Mark {
  if (!day) return 'none';
  return day.outcome ?? 'open';
}

/** The months the Chronicle can show: from the first recorded day to today. */
export function monthRange(days: Day[], today: DateKey): { first: MonthKey; last: MonthKey } {
  let first = today;
  for (const d of days) if (d.date < first) first = d.date;
  return { first: monthOf(first), last: monthOf(today) };
}
