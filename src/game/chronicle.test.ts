import { describe, expect, it } from 'vitest';
import type { Day, Settings } from '../data/types';
import { addMonths, markFor, monthGrid, monthName, monthOf, monthRange, weekdayNames } from './chronicle';
import { blankDay } from './rules';

const settings: Settings = {
  calorieTarget: 2000,
  proteinTarget: 140,
  bandLow: 90,
  bandHigh: 105,
  checkpointTime: '20:00',
  weekStart: 1,
};
const day = (date: string, extra: Partial<Day> = {}): Day => ({ ...blankDay(date, settings), ...extra });

describe('the calendar', () => {
  it('steps between months and years', () => {
    expect(monthOf('2026-12-10')).toBe('2026-12');
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
    expect(addMonths('2026-03', -14)).toBe('2025-01');
    expect(monthName('2026-12')).toBe('December 2026');
  });

  it('lays a month out in weeks from Monday', () => {
    // 1 December 2026 is a Tuesday.
    const weeks = monthGrid('2026-12', 1);
    expect(weeks).toHaveLength(5);
    expect(weeks[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(weeks[4]).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null, null]);
  });

  it('lays a month out from any first day of the week', () => {
    expect(monthGrid('2026-12', 0)[0]).toEqual([null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
    expect(weekdayNames(1)).toEqual(['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']);
    expect(weekdayNames(0)[0]).toBe('Su');
  });

  it.each(['2026-02', '2026-11', '2027-02', '2028-02', '2026-08'])('holds every day of %s once', (month) => {
    for (const weekStart of [0, 1, 6]) {
      const weeks = monthGrid(month, weekStart);
      for (const week of weeks) expect(week).toHaveLength(7);
      const dates = weeks.flat().filter((d): d is string => d !== null);
      const [y, m] = month.split('-').map(Number) as [number, number];
      expect(dates).toHaveLength(new Date(Date.UTC(y, m, 0)).getUTCDate());
      expect(new Set(dates).size).toBe(dates.length);
      expect(dates).toEqual([...dates].sort());
    }
  });

  it('marks each day by its outcome', () => {
    expect(markFor(undefined)).toBe('none');
    expect(markFor(day('2026-12-01'))).toBe('open');
    expect(markFor(day('2026-12-01', { outcome: 'onTarget' }))).toBe('onTarget');
    expect(markFor(day('2026-12-01', { outcome: 'unlogged' }))).toBe('unlogged');
  });

  it('runs from the first recorded month to this one', () => {
    expect(monthRange([], '2026-12-10')).toEqual({ first: '2026-12', last: '2026-12' });
    expect(monthRange([day('2026-11-30'), day('2026-10-02')], '2026-12-10')).toEqual({
      first: '2026-10',
      last: '2026-12',
    });
  });
});
