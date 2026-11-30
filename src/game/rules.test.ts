import { describe, expect, it } from 'vitest';
import type { Day, Settings } from '../data/types';
import { addDays, clockFrom, daysBetween, minutesOf, type Clock } from './dates';
import {
  actions,
  bandFor,
  blankDay,
  checkIn,
  closeKitchen,
  inCheckInWindow,
  judgeCalories,
  lapsedDays,
  openPastDates,
  pledge,
} from './rules';

const settings: Settings = {
  calorieTarget: 2000,
  proteinTarget: 140,
  bandLow: 90,
  bandHigh: 105,
  checkpointTime: '20:00',
  weekStart: 1,
};

const TODAY = '2026-11-30';
const at = (time: string, date = TODAY): Clock => ({ date, minutes: minutesOf(time) });
const morning = at('08:00');
const evening = at('20:30');

const day = (date: string, extra: Partial<Day> = {}): Day => ({
  ...blankDay(date, settings),
  ...extra,
});

describe('dates', () => {
  it('steps across month, year and the clocks going back', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-10-25', 1)).toBe('2026-10-26');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(daysBetween('2026-10-24', '2026-10-27')).toBe(3);
    expect(daysBetween('2026-11-30', '2026-11-28')).toBe(-2);
  });

  it('reads the local clock', () => {
    expect(clockFrom(new Date(2026, 10, 30, 20, 5))).toEqual({ date: TODAY, minutes: 1205 });
    expect(clockFrom(new Date(2026, 10, 30, 0, 0))).toEqual({ date: TODAY, minutes: 0 });
  });
});

describe('the bowl', () => {
  it('sets the band from the target', () => {
    expect(bandFor(2000, settings, false)).toEqual({ floor: 1800, brim: 2100 });
  });

  it('keeps whole kcal that lie inside the band', () => {
    // 90% of 2,011 is 1,809.9 and 105% is 2,111.55.
    expect(bandFor(2011, settings, false)).toEqual({ floor: 1810, brim: 2111 });
  });

  it('raises only the brim when a flask is spent', () => {
    expect(bandFor(2000, settings, true)).toEqual({ floor: 1800, brim: 2500 });
  });

  it('follows a custom band', () => {
    expect(bandFor(2000, { bandLow: 80, bandHigh: 110 }, false)).toEqual({ floor: 1600, brim: 2200 });
  });

  it.each([
    [0, 'under'],
    [1799, 'under'],
    [1800, 'onTarget'],
    [2000, 'onTarget'],
    [2100, 'onTarget'],
    [2101, 'overflow'],
    [4000, 'overflow'],
  ] as const)('judges %i kcal as %s', (kcal, outcome) => {
    expect(judgeCalories(kcal, { floor: 1800, brim: 2100 })).toBe(outcome);
  });
});

describe('pledge', () => {
  it('kindles a new day with the targets of the day', () => {
    const result = pledge(undefined, settings, morning, 2000);
    expect(result).toEqual({ ok: true, day: day(TODAY, { pledged: true }) });
  });

  it('keeps a different measure for this day alone', () => {
    const result = pledge(undefined, settings, morning, 2300);
    expect(result.ok && result.day.calorieTarget).toBe(2300);
  });

  it('can be made once', () => {
    expect(pledge(day(TODAY, { pledged: true }), settings, morning, 2000).ok).toBe(false);
  });

  it('closes when the kitchen closes', () => {
    expect(pledge(undefined, settings, at('19:59'), 2000).ok).toBe(true);
    expect(pledge(undefined, settings, at('20:00'), 2000).ok).toBe(false);
  });

  it('cannot reopen a day at rest', () => {
    expect(pledge(day(TODAY, { outcome: 'under' }), settings, morning, 2000).ok).toBe(false);
  });

  it.each([0, -5, 1999.5, NaN, 20001])('refuses a measure of %d', (target) => {
    expect(pledge(undefined, settings, morning, target).ok).toBe(false);
  });
});

describe('kitchen closed', () => {
  it('opens at the checkpoint time', () => {
    expect(closeKitchen(undefined, settings, at('19:59')).ok).toBe(false);
    const result = closeKitchen(day(TODAY, { pledged: true }), settings, at('20:00'));
    expect(result).toEqual({ ok: true, day: day(TODAY, { pledged: true, checkpointDone: true }) });
  });

  it('follows the checkpoint time in settings', () => {
    const early = { ...settings, checkpointTime: '18:30' };
    expect(closeKitchen(undefined, early, at('18:30')).ok).toBe(true);
  });

  it('can be tapped once', () => {
    expect(closeKitchen(day(TODAY, { checkpointDone: true }), settings, evening).ok).toBe(false);
  });

  it('is taken on trust without a pledge', () => {
    expect(closeKitchen(undefined, settings, evening).ok).toBe(true);
  });
});

describe('check-in', () => {
  const entry = { calories: 1950, protein: 150 };

  it('judges the day against its own measure', () => {
    const pledged = day(TODAY, { pledged: true, calorieTarget: 2500 });
    const result = checkIn(pledged, TODAY, settings, evening, entry);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // 1,950 is inside 2,000's band but under 2,500's floor of 2,250.
    expect(result.verdict.outcome).toBe('under');
    expect(result.verdict.band).toEqual({ floor: 2250, brim: 2625 });
    expect(result.day).toEqual({ ...pledged, calories: 1950, protein: 150, outcome: 'under' });
  });

  it('holds the bowl inside the band', () => {
    const result = checkIn(undefined, TODAY, settings, evening, entry);
    expect(result.ok && result.verdict.outcome).toBe('onTarget');
    expect(result.ok && result.day.calorieTarget).toBe(2000);
  });

  it('overflows above the brim', () => {
    const result = checkIn(undefined, TODAY, settings, evening, { calories: 2101, protein: 0 });
    expect(result.ok && result.verdict.outcome).toBe('overflow');
  });

  it('lets a flask carry a heavier day', () => {
    const flask = day(TODAY, { flaskUsed: true });
    const result = checkIn(flask, TODAY, settings, evening, { calories: 2400, protein: 0 });
    expect(result.ok && result.verdict.outcome).toBe('onTarget');
  });

  it('marks protein met at or above its target', () => {
    const hit = checkIn(undefined, TODAY, settings, evening, { calories: 2000, protein: 140 });
    const miss = checkIn(undefined, TODAY, settings, evening, { calories: 2000, protein: 139 });
    expect(hit.ok && hit.verdict.proteinHit).toBe(true);
    expect(miss.ok && miss.verdict.proteinHit).toBe(false);
  });

  it('is open any time on the day itself', () => {
    expect(checkIn(undefined, TODAY, settings, at('00:01'), entry).ok).toBe(true);
  });

  it('accepts a day up to two days late', () => {
    expect(checkIn(undefined, '2026-11-28', settings, morning, entry).ok).toBe(true);
    expect(checkIn(undefined, '2026-11-27', settings, morning, entry).ok).toBe(false);
  });

  it('refuses a day not yet come', () => {
    expect(checkIn(undefined, '2026-12-01', settings, morning, entry).ok).toBe(false);
    expect(inCheckInWindow('2026-12-01', morning)).toBe(false);
  });

  it('cannot judge a day twice', () => {
    const done = day(TODAY, { outcome: 'onTarget', calories: 2000, protein: 140 });
    expect(checkIn(done, TODAY, settings, evening, entry).ok).toBe(false);
  });

  it.each([
    { calories: -1, protein: 100 },
    { calories: 1950.5, protein: 100 },
    { calories: NaN, protein: 100 },
    { calories: 30001, protein: 100 },
    { calories: 1950, protein: -1 },
    { calories: 1950, protein: 1001 },
  ])('refuses %j', (bad) => {
    expect(checkIn(undefined, TODAY, settings, evening, bad).ok).toBe(false);
  });

  it('takes a day of nothing on trust, as under', () => {
    const result = checkIn(undefined, TODAY, settings, evening, { calories: 0, protein: 0 });
    expect(result.ok && result.verdict.outcome).toBe('under');
  });
});

describe('days that pass', () => {
  it('writes nothing before the first day', () => {
    expect(lapsedDays([], settings, morning)).toEqual([]);
    expect(openPastDates([], morning)).toEqual([]);
  });

  it('keeps the last two days open', () => {
    const days = [day('2026-11-25', { outcome: 'onTarget' })];
    expect(openPastDates(days, morning)).toEqual(['2026-11-28', '2026-11-29']);
  });

  it('does not open days before the first', () => {
    expect(openPastDates([day('2026-11-29')], morning)).toEqual(['2026-11-29']);
  });

  it('marks older open days as unlogged, filling gaps', () => {
    const days = [
      day('2026-11-24', { outcome: 'onTarget' }),
      day('2026-11-25', { pledged: true, checkpointDone: true }),
      day('2026-11-27', { outcome: 'overflow' }),
    ];
    const lapsed = lapsedDays(days, settings, morning);
    expect(lapsed).toEqual([
      day('2026-11-25', { pledged: true, checkpointDone: true, outcome: 'unlogged' }),
      day('2026-11-26', { outcome: 'unlogged' }),
    ]);
  });

  it('leaves the late window alone', () => {
    const days = [day('2026-11-28', { pledged: true })];
    expect(lapsedDays(days, settings, morning)).toEqual([]);
  });

  it('is settled once written', () => {
    const days = [day('2026-11-20', { outcome: 'onTarget' })];
    const first = lapsedDays(days, settings, morning);
    expect(first.map((d) => d.date)).toEqual([
      '2026-11-21',
      '2026-11-22',
      '2026-11-23',
      '2026-11-24',
      '2026-11-25',
      '2026-11-26',
      '2026-11-27',
    ]);
    expect(lapsedDays([...days, ...first], settings, morning)).toEqual([]);
  });
});

describe('what comes next', () => {
  it('asks for a pledge first thing', () => {
    expect(actions([], settings, morning)).toEqual([
      { kind: 'pledge' },
      { kind: 'checkIn', date: TODAY, today: true },
    ]);
  });

  it('waits for the kitchen to close once pledged', () => {
    expect(actions([day(TODAY, { pledged: true })], settings, morning)).toEqual([
      { kind: 'awaitKitchen', time: '20:00' },
      { kind: 'checkIn', date: TODAY, today: true },
    ]);
  });

  it('closes the kitchen in the evening, pledged or not', () => {
    expect(actions([], settings, evening)).toEqual([
      { kind: 'closeKitchen' },
      { kind: 'checkIn', date: TODAY, today: true },
    ]);
  });

  it('calls you to the fire once the kitchen is closed', () => {
    const today = day(TODAY, { pledged: true, checkpointDone: true });
    expect(actions([today], settings, evening)).toEqual([
      { kind: 'checkIn', date: TODAY, today: true },
    ]);
  });

  it('puts yesterday before today', () => {
    const days = [day('2026-11-29', { pledged: true })];
    expect(actions(days, settings, morning)).toEqual([
      { kind: 'checkIn', date: '2026-11-29', today: false },
      { kind: 'pledge' },
      { kind: 'checkIn', date: TODAY, today: true },
    ]);
  });

  it('rests once today is judged', () => {
    const days = [day('2026-11-29', { outcome: 'onTarget' }), day(TODAY, { outcome: 'onTarget' })];
    expect(actions(days, settings, evening)).toEqual([]);
  });
});
