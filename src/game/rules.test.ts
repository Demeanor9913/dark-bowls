import { describe, expect, it } from 'vitest';
import type { Character, Day, Settings } from '../data/types';
import { addDays, clockFrom, daysBetween, minutesOf, weekStartOf, type Clock } from './dates';
import {
  actions,
  bandFor,
  blankDay,
  checkIn,
  closeKitchen,
  flasksLeftNow,
  holdTemptation,
  holdWouldPay,
  inCheckInWindow,
  judgeCalories,
  openPastDates,
  passTime,
  pledge,
  raiseFlask,
  setBoss,
  canSetBoss,
  bossNameFrom,
  type State,
} from './rules';
import { newCharacter } from './souls';
import { TROPHIES } from './trophies';

const settings: Settings = {
  calorieTarget: 2000,
  proteinTarget: 140,
  bandLow: 90,
  bandHigh: 105,
  checkpointTime: '20:00',
  weekStart: 1,
};

const TODAY = '2026-11-30'; // a Monday
const at = (time: string, date = TODAY): Clock => ({ date, minutes: minutesOf(time) });
const morning = at('08:00');
const evening = at('20:30');

const day = (date: string, extra: Partial<Day> = {}): Day => ({
  ...blankDay(date, settings),
  ...extra,
});

const state = (days: Day[] = [], character: Partial<Character> = {}): State => ({
  days,
  character: { ...newCharacter(), ...character },
});

const ok = <T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> => {
  if (!r.ok) throw new Error(`expected ok: ${JSON.stringify(r)}`);
  return r as Extract<T, { ok: true }>;
};

const noFlask = (calorieTarget = 2000) => ({ calorieTarget, flasks: 0 });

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

  it('finds the start of the week', () => {
    expect(weekStartOf('2026-11-30', 1)).toBe('2026-11-30');
    expect(weekStartOf('2026-12-06', 1)).toBe('2026-11-30');
    expect(weekStartOf('2026-12-07', 1)).toBe('2026-12-07');
    expect(weekStartOf('2026-12-02', 0)).toBe('2026-11-29');
    expect(weekStartOf('2026-12-04', 5)).toBe('2026-12-04');
    expect(weekStartOf('2026-12-03', 5)).toBe('2026-11-27');
  });
});

describe('the bowl', () => {
  it('sets the band from the target', () => {
    expect(bandFor(2000, settings, 0)).toEqual({ floor: 1800, brim: 2100 });
  });

  it('keeps whole kcal that lie inside the band', () => {
    // 90% of 2,011 is 1,809.9 and 105% is 2,111.55.
    expect(bandFor(2011, settings, 0)).toEqual({ floor: 1810, brim: 2111 });
  });

  it('raises only the brim when a flask is spent', () => {
    expect(bandFor(2000, settings, 1)).toEqual({ floor: 1800, brim: 2500 });
  });

  it('adds the lifts of two flasks together, +40% of target', () => {
    expect(bandFor(2000, settings, 2)).toEqual({ floor: 1800, brim: 2900 });
  });

  it('follows a custom band', () => {
    expect(bandFor(2000, { bandLow: 80, bandHigh: 110 }, 0)).toEqual({ floor: 1600, brim: 2200 });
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
  it('kindles a new day and carries its souls', () => {
    const r = ok(pledge(state(), settings, morning, noFlask()));
    expect(r.day).toEqual(day(TODAY, { pledged: true, soulsEarned: 50 }));
    expect(r.character.carriedSouls).toBe(50);
    expect(r.character.bankedSouls).toBe(0);
  });

  it('keeps a different measure for this day alone', () => {
    expect(ok(pledge(state(), settings, morning, noFlask(2300))).day.calorieTarget).toBe(2300);
  });

  it('can be made once', () => {
    const s = state([day(TODAY, { pledged: true })]);
    expect(pledge(s, settings, morning, noFlask()).ok).toBe(false);
  });

  it('closes when the kitchen closes', () => {
    expect(pledge(state(), settings, at('19:59'), noFlask()).ok).toBe(true);
    expect(pledge(state(), settings, at('20:00'), noFlask()).ok).toBe(false);
  });

  it('cannot reopen a day at rest', () => {
    const s = state([day(TODAY, { outcome: 'under' })]);
    expect(pledge(s, settings, morning, noFlask()).ok).toBe(false);
  });

  it.each([0, -5, 1999.5, NaN, 20001])('refuses a measure of %d', (target) => {
    expect(pledge(state(), settings, morning, noFlask(target)).ok).toBe(false);
  });
});

describe('flasks', () => {
  it('start each week full', () => {
    expect(flasksLeftNow(state(), settings, morning)).toBe(2);
  });

  it('can be raised with the pledge', () => {
    const r = ok(pledge(state(), settings, morning, { calorieTarget: 2000, flasks: 1 }));
    expect(r.day.flasksUsed).toBe(1);
    expect(r.character.flasksLeft).toBe(1);
    expect(flasksLeftNow(state([r.day]), settings, morning)).toBe(1);
  });

  it('can be raised later, before the kitchen closes', () => {
    const s = state([day(TODAY, { pledged: true, soulsEarned: 50 })], { carriedSouls: 50 });
    const r = ok(raiseFlask(s, settings, at('18:00')));
    expect(r.day).toEqual(day(TODAY, { pledged: true, soulsEarned: 50, flasksUsed: 1 }));
    expect(r.character).toEqual({ ...s.character, flasksLeft: 1 });
  });

  it('are never raised after the meal', () => {
    expect(raiseFlask(state(), settings, evening).ok).toBe(false);
    expect(raiseFlask(state([day(TODAY, { outcome: 'onTarget' })]), settings, morning).ok).toBe(
      false,
    );
  });

  it('can both be raised on the same day, and no more', () => {
    const one = ok(raiseFlask(state([day(TODAY, { flasksUsed: 1 })]), settings, morning));
    expect(one.day.flasksUsed).toBe(2);
    expect(one.character.flasksLeft).toBe(0);
    const both = raiseFlask(state([day(TODAY, { flasksUsed: 2 })]), settings, morning);
    expect(both).toEqual({ ok: false, reason: 'Both flasks are already raised today.' });
  });

  it('can both be raised with the pledge', () => {
    const r = ok(pledge(state(), settings, morning, { calorieTarget: 2000, flasks: 2 }));
    expect(r.day.flasksUsed).toBe(2);
    expect(r.character.flasksLeft).toBe(0);
  });

  it('refuse more than remain this week', () => {
    const s = state([day('2026-12-01', { flasksUsed: 1, outcome: 'onTarget' })]);
    const wed = at('08:00', '2026-12-02');
    expect(pledge(s, settings, wed, { calorieTarget: 2000, flasks: 2 })).toEqual({
      ok: false,
      reason: 'Only one flask remains this week.',
    });
    expect(pledge(s, settings, wed, { calorieTarget: 2000, flasks: 1 }).ok).toBe(true);
  });

  it.each([-1, 0.5, NaN])('refuse a pledge of %d flasks', (flasks) => {
    expect(pledge(state(), settings, morning, { calorieTarget: 2000, flasks }).ok).toBe(false);
  });

  it('run dry after two in a week, and refill on its first day', () => {
    const spent = [
      day('2026-11-30', { flasksUsed: 1, outcome: 'onTarget' }),
      day('2026-12-02', { flasksUsed: 1, outcome: 'onTarget' }),
    ];
    const sunday = at('08:00', '2026-12-06');
    expect(flasksLeftNow(state(spent), settings, sunday)).toBe(0);
    expect(raiseFlask(state(spent), settings, sunday).ok).toBe(false);
    expect(
      pledge(state(spent), settings, sunday, { calorieTarget: 2000, flasks: 1 }).ok,
    ).toBe(false);

    const monday = at('08:00', '2026-12-07');
    expect(flasksLeftNow(state(spent), settings, monday)).toBe(2);
    expect(raiseFlask(state(spent), settings, monday).ok).toBe(true);
  });

  it('refill on the day chosen in settings', () => {
    const spent = [
      day('2026-12-01', { flasksUsed: 1, outcome: 'onTarget' }),
      day('2026-12-02', { flasksUsed: 1, outcome: 'onTarget' }),
    ];
    const friday = { ...settings, weekStart: 5 };
    expect(flasksLeftNow(state(spent), friday, at('08:00', '2026-12-03'))).toBe(0);
    expect(flasksLeftNow(state(spent), friday, at('08:00', '2026-12-04'))).toBe(2);
  });
});

describe('kitchen closed', () => {
  it('opens at the checkpoint time and carries its souls', () => {
    expect(closeKitchen(state(), settings, at('19:59')).ok).toBe(false);
    const s = state([day(TODAY, { pledged: true, soulsEarned: 50 })], { carriedSouls: 50 });
    const r = ok(closeKitchen(s, settings, at('20:00')));
    expect(r.day).toEqual(day(TODAY, { pledged: true, checkpointDone: true, soulsEarned: 100 }));
    expect(r.character.carriedSouls).toBe(100);
  });

  it('follows the checkpoint time in settings', () => {
    const early = { ...settings, checkpointTime: '18:30' };
    expect(closeKitchen(state(), early, at('18:30')).ok).toBe(true);
  });

  it('can be tapped once', () => {
    const s = state([day(TODAY, { checkpointDone: true })]);
    expect(closeKitchen(s, settings, evening).ok).toBe(false);
  });

  it('is taken on trust without a pledge', () => {
    expect(ok(closeKitchen(state(), settings, evening)).day.soulsEarned).toBe(50);
  });
});

describe('check-in', () => {
  const entry = { calories: 1950, protein: 150 };

  it('judges the day against its own measure', () => {
    const pledged = day(TODAY, { pledged: true, calorieTarget: 2500 });
    const r = ok(checkIn(state([pledged]), TODAY, settings, evening, entry));
    // 1,950 is inside 2,000's band but under 2,500's floor of 2,250.
    expect(r.verdict.outcome).toBe('under');
    expect(r.verdict.band).toEqual({ floor: 2250, brim: 2625 });
    expect(r.day).toMatchObject({ calories: 1950, protein: 150, outcome: 'under' });
  });

  it('holds the bowl inside the band and banks the day', () => {
    const s = state([day(TODAY, { pledged: true, checkpointDone: true, soulsEarned: 100 })], {
      carriedSouls: 100,
    });
    const r = ok(checkIn(s, TODAY, settings, evening, entry));
    expect(r.verdict.outcome).toBe('onTarget');
    // 100 carried + 200 for the day + 50 for protein.
    expect(r.verdict.souls.banked).toBe(350);
    expect(r.day.soulsEarned).toBe(350);
    expect(r.character).toMatchObject({ bankedSouls: 350, carriedSouls: 0, unbrokenDays: 1 });
  });

  it('overflows above the brim and drops what was carried', () => {
    const s = state([day(TODAY, { pledged: true, soulsEarned: 50 })], {
      carriedSouls: 50,
      bankedSouls: 900,
      unbrokenDays: 4,
    });
    const r = ok(checkIn(s, TODAY, settings, evening, { calories: 2101, protein: 200 }));
    expect(r.verdict.outcome).toBe('overflow');
    expect(r.character).toMatchObject({
      bankedSouls: 900,
      carriedSouls: 0,
      droppedSouls: 50,
      unbrokenDays: 0,
    });
  });

  it('lets two flasks carry a feast', () => {
    const s = state([day(TODAY, { flasksUsed: 2 })]);
    expect(ok(checkIn(s, TODAY, settings, evening, { calories: 2900, protein: 0 })).verdict.outcome).toBe('onTarget');
    expect(ok(checkIn(s, TODAY, settings, evening, { calories: 2901, protein: 0 })).verdict.outcome).toBe('overflow');
  });

  it('notes when the banked souls bring a new level', () => {
    const s = state([day(TODAY, { soulsEarned: 0 })], { bankedSouls: 400 });
    // 400 + 200 for the day: past the 500 that level 2 costs, short of level 3's 1,500.
    expect(ok(checkIn(s, TODAY, settings, evening, { calories: 2000, protein: 0 })).verdict.level).toEqual({
      before: 1,
      after: 2,
    });
    const over = ok(checkIn(s, TODAY, settings, evening, { calories: 2500, protein: 0 }));
    expect(over.verdict.level).toEqual({ before: 1, after: 1 });
  });

  it('lets a flask carry a heavier day', () => {
    const s = state([day(TODAY, { flasksUsed: 1 })]);
    const r = ok(checkIn(s, TODAY, settings, evening, { calories: 2400, protein: 0 }));
    expect(r.verdict.outcome).toBe('onTarget');
    expect(r.verdict.flasksUsed).toBe(1);
  });

  it('marks protein met at or above its target', () => {
    const hit = ok(checkIn(state(), TODAY, settings, evening, { calories: 2000, protein: 140 }));
    const miss = ok(checkIn(state(), TODAY, settings, evening, { calories: 2000, protein: 139 }));
    expect(hit.verdict.proteinHit).toBe(true);
    expect(miss.verdict.proteinHit).toBe(false);
  });

  it('is open any time on the day itself', () => {
    expect(checkIn(state(), TODAY, settings, at('00:01'), entry).ok).toBe(true);
  });

  it('accepts a day up to two days late', () => {
    expect(checkIn(state(), '2026-11-28', settings, morning, entry).ok).toBe(true);
    expect(checkIn(state(), '2026-11-27', settings, morning, entry).ok).toBe(false);
  });

  it('takes days in order, oldest first', () => {
    const s = state([day('2026-11-28', { pledged: true })]);
    expect(checkIn(s, '2026-11-29', settings, morning, entry).ok).toBe(false);
    expect(checkIn(s, TODAY, settings, morning, entry).ok).toBe(false);
    expect(checkIn(s, '2026-11-28', settings, morning, entry).ok).toBe(true);
  });

  it('refuses a day not yet come', () => {
    expect(checkIn(state(), '2026-12-01', settings, morning, entry).ok).toBe(false);
    expect(inCheckInWindow('2026-12-01', morning)).toBe(false);
  });

  it('cannot judge a day twice', () => {
    const s = state([day(TODAY, { outcome: 'onTarget', calories: 2000, protein: 140 })]);
    expect(checkIn(s, TODAY, settings, evening, entry).ok).toBe(false);
  });

  it.each([
    { calories: -1, protein: 100 },
    { calories: 1950.5, protein: 100 },
    { calories: NaN, protein: 100 },
    { calories: 30001, protein: 100 },
    { calories: 1950, protein: -1 },
    { calories: 1950, protein: 1001 },
  ])('refuses %j', (bad) => {
    expect(checkIn(state(), TODAY, settings, evening, bad).ok).toBe(false);
  });

  it('takes a day of nothing on trust, as under', () => {
    const r = ok(checkIn(state(), TODAY, settings, evening, { calories: 0, protein: 0 }));
    expect(r.verdict.outcome).toBe('under');
  });
});

describe('the temptation cell', () => {
  it('carries souls for the first hold of the day', () => {
    const s = state([day(TODAY, { pledged: true, soulsEarned: 50 })], { carriedSouls: 50 });
    expect(holdWouldPay(s, morning)).toBe(true);
    const r = holdTemptation(s, settings, at('22:00'));
    expect(r.earned).toBe(25);
    expect(r.day).toEqual(day(TODAY, { pledged: true, soulsEarned: 75, temptationHeld: true }));
    expect(r.character).toMatchObject({ carriedSouls: 75, bankedSouls: 0 });
  });

  it('opens a day not yet kindled', () => {
    const r = holdTemptation(state(), settings, morning);
    expect(r.day).toEqual(day(TODAY, { soulsEarned: 25, temptationHeld: true }));
  });

  it('pays nothing for later holds that day', () => {
    const s = state([day(TODAY, { temptationHeld: true, soulsEarned: 25 })], { carriedSouls: 25 });
    expect(holdWouldPay(s, morning)).toBe(false);
    expect(holdTemptation(s, settings, morning)).toEqual({ earned: 0, day: null, character: s.character });
  });

  it('pays nothing once the day is at rest', () => {
    const s = state([day(TODAY, { outcome: 'onTarget' })]);
    expect(holdTemptation(s, settings, evening)).toEqual({ earned: 0, day: null, character: s.character });
  });

  it('pays again the next day', () => {
    const s = state([day(TODAY, { temptationHeld: true, outcome: 'onTarget' })]);
    expect(holdTemptation(s, settings, at('08:00', '2026-12-01')).earned).toBe(25);
  });

  it('banks its souls with the day when the bowl holds, and drops them when it overflows', () => {
    const held = holdTemptation(state(), settings, morning);
    const s = state([held.day!], held.character);
    expect(ok(checkIn(s, TODAY, settings, evening, { calories: 2000, protein: 0 })).verdict.souls.banked).toBe(225);
    expect(ok(checkIn(s, TODAY, settings, evening, { calories: 2500, protein: 0 })).verdict.souls.dropped).toBe(25);
  });
});

describe('a week at the fire', () => {
  it('plays through pledges, a miss and a reclaim', () => {
    let s = state();
    const live = (date: string, kcal: number) => {
      const am = at('08:00', date);
      const pm = at('20:30', date);
      const p = ok(pledge(s, settings, am, noFlask()));
      s = { days: [...s.days, p.day], character: p.character };
      const k = ok(closeKitchen(s, settings, pm));
      s = { days: [...s.days.filter((d) => d.date !== date), k.day], character: k.character };
      const c = ok(checkIn(s, date, settings, pm, { calories: kcal, protein: 150 }));
      s = { days: [...s.days.filter((d) => d.date !== date), c.day], character: c.character };
      return c.verdict.souls;
    };

    // Day 1: 300 + protein 50 = 350, no bonus yet.
    expect(live('2026-11-30', 2000).banked).toBe(350);
    // Day 2: +5% for one day unbroken = 367.5, rounded to 368.
    expect(live('2026-12-01', 2000)).toMatchObject({ banked: 368, bonusPercent: 5 });
    // Day 3: overflow. 100 carried is dropped; the run ends.
    expect(live('2026-12-02', 2600)).toMatchObject({ dropped: 100, unbrokenDays: 0 });
    expect(s.character).toMatchObject({ bankedSouls: 718, droppedSouls: 100 });
    // Day 4: held. 350 banked, the 100 reclaimed, the run starts again.
    expect(live('2026-12-03', 2000)).toMatchObject({ banked: 350, reclaimed: 100, unbrokenDays: 1 });
    expect(s.character).toMatchObject({
      bankedSouls: 1168,
      carriedSouls: 0,
      droppedSouls: 0,
      unbrokenDays: 1,
    });
  });
});

describe('days that pass', () => {
  it('writes nothing before the first day', () => {
    expect(passTime(state(), settings, morning).days).toEqual([]);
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
    expect(passTime(state(days), settings, morning).days).toEqual([
      day('2026-11-25', { pledged: true, checkpointDone: true, outcome: 'unlogged' }),
      day('2026-11-26', { outcome: 'unlogged' }),
    ]);
  });

  it('lets carried souls fade, loses dropped souls and ends the run', () => {
    const days = [day('2026-11-26', { pledged: true, soulsEarned: 50 })];
    const s = state(days, { carriedSouls: 50, droppedSouls: 120, bankedSouls: 400, unbrokenDays: 6 });
    const p = passTime(s, settings, morning);
    expect(p.lost).toBe(120);
    expect(p.days[0]?.soulsEarned).toBe(0);
    expect(p.character).toMatchObject({
      bankedSouls: 400,
      carriedSouls: 0,
      droppedSouls: 0,
      unbrokenDays: 0,
    });
  });

  it('leaves the late window alone', () => {
    const days = [day('2026-11-28', { pledged: true })];
    expect(passTime(state(days), settings, morning).days).toEqual([]);
  });

  it('is settled once written', () => {
    const days = [day('2026-11-20', { outcome: 'onTarget' })];
    const first = passTime(state(days), settings, morning);
    expect(first.days.map((d) => d.date)).toEqual([
      '2026-11-21',
      '2026-11-22',
      '2026-11-23',
      '2026-11-24',
      '2026-11-25',
      '2026-11-26',
      '2026-11-27',
    ]);
    const again = passTime(state([...days, ...first.days]), settings, morning);
    expect(again.days).toEqual([]);
  });
});

describe('what comes next', () => {
  it('asks for a pledge first thing', () => {
    expect(actions(state(), settings, morning)).toEqual([
      { kind: 'pledge' },
      { kind: 'checkIn', date: TODAY, today: true },
    ]);
  });

  it('waits for the kitchen to close once pledged, and offers a flask', () => {
    expect(actions(state([day(TODAY, { pledged: true })]), settings, morning)).toEqual([
      { kind: 'awaitKitchen', time: '20:00' },
      { kind: 'raiseFlask' },
      { kind: 'checkIn', date: TODAY, today: true },
    ]);
  });

  it('offers the second flask once one is raised, and none once both are', () => {
    const one = state([day(TODAY, { pledged: true, flasksUsed: 1 })]);
    expect(actions(one, settings, morning).map((a) => a.kind)).toEqual(['awaitKitchen', 'raiseFlask', 'checkIn']);
    const both = state([day(TODAY, { pledged: true, flasksUsed: 2 })]);
    expect(actions(both, settings, morning).map((a) => a.kind)).toEqual(['awaitKitchen', 'checkIn']);
  });

  it('closes the kitchen in the evening, pledged or not', () => {
    expect(actions(state(), settings, evening)).toEqual([
      { kind: 'closeKitchen' },
      { kind: 'checkIn', date: TODAY, today: true },
    ]);
  });

  it('calls you to the fire once the kitchen is closed', () => {
    const today = day(TODAY, { pledged: true, checkpointDone: true });
    expect(actions(state([today]), settings, evening)).toEqual([
      { kind: 'checkIn', date: TODAY, today: true },
    ]);
  });

  it('offers only the oldest open day for check-in', () => {
    const days = [day('2026-11-28', { pledged: true })];
    expect(actions(state(days), settings, morning)).toEqual([
      { kind: 'checkIn', date: '2026-11-28', today: false },
      { kind: 'pledge' },
    ]);
  });

  it('rests once today is judged', () => {
    const days = [day('2026-11-29', { outcome: 'onTarget' }), day(TODAY, { outcome: 'onTarget' })];
    expect(actions(state(days), settings, evening)).toEqual([]);
  });
});

describe('boss days', () => {
  const lastMinute = at('19:59');
  const onTheHour = at('20:00');

  it('are marked and named with the pledge', () => {
    const r = ok(pledge(state(), settings, morning, { calorieTarget: 2000, flasks: 0, bossName: '  The  Long Table ' }));
    expect(r.day).toMatchObject({ pledged: true, bossName: 'The Long Table', soulsEarned: 50 });
  });

  it('are not marked when the pledge names none', () => {
    expect(ok(pledge(state(), settings, morning, noFlask())).day.bossName).toBeNull();
    expect(ok(pledge(state(), settings, morning, { ...noFlask(), bossName: null })).day.bossName).toBeNull();
  });

  it('keep a boss named before the pledge, unless the pledge says otherwise', () => {
    const s = state([day(TODAY, { bossName: 'Midwinter' })]);
    expect(ok(pledge(s, settings, morning, noFlask())).day.bossName).toBe('Midwinter');
    expect(ok(pledge(s, settings, morning, { ...noFlask(), bossName: null })).day.bossName).toBeNull();
  });

  it('need a name, and not too long a one', () => {
    expect(bossNameFrom('   ').ok).toBe(false);
    expect(bossNameFrom('x'.repeat(40)).ok).toBe(true);
    expect(bossNameFrom('x'.repeat(41)).ok).toBe(false);
    expect(pledge(state(), settings, morning, { ...noFlask(), bossName: ' ' }).ok).toBe(false);
    expect(setBoss(state(), settings, morning, '').ok).toBe(false);
  });

  it('can be set, renamed and unmarked until the kitchen closes', () => {
    let s = state([day(TODAY, { pledged: true, soulsEarned: 50 })], { carriedSouls: 50 });
    const set = ok(setBoss(s, settings, morning, 'The Long Table'));
    expect(set.day).toEqual(day(TODAY, { pledged: true, soulsEarned: 50, bossName: 'The Long Table' }));
    // Naming a boss carries no souls and changes nothing else.
    expect(set.character).toEqual(s.character);
    s = { days: [set.day], character: set.character };
    expect(ok(setBoss(s, settings, lastMinute, 'The Wedding')).day.bossName).toBe('The Wedding');
    expect(ok(setBoss(s, settings, lastMinute, null)).day.bossName).toBeNull();
    expect(canSetBoss(s, settings, lastMinute)).toBe(true);
  });

  it('can be set on a day not yet pledged', () => {
    expect(ok(setBoss(state(), settings, morning, 'The Long Table')).day).toEqual(
      day(TODAY, { bossName: 'The Long Table' }),
    );
  });

  it('cannot be set, changed or unmarked once the kitchen has closed', () => {
    const s = state([day(TODAY, { pledged: true, bossName: 'The Long Table' })]);
    for (const clock of [onTheHour, evening, at('23:59')]) {
      expect(canSetBoss(s, settings, clock)).toBe(false);
      expect(setBoss(s, settings, clock, 'An easier name').ok).toBe(false);
      expect(setBoss(s, settings, clock, null).ok).toBe(false);
      expect(setBoss(state(), settings, clock, 'Named too late').ok).toBe(false);
    }
  });

  it('cannot be set on a day already at rest', () => {
    const s = state([day(TODAY, { outcome: 'onTarget', calories: 2000 })]);
    expect(setBoss(s, settings, morning, 'After the fact').ok).toBe(false);
  });

  it('never reach back to a day before today', () => {
    // Yesterday is still open, but the boss is set on today alone.
    const s = state([day('2026-11-29', { pledged: true })]);
    const r = ok(setBoss(s, settings, morning, 'The Long Table'));
    expect(r.day.date).toBe(TODAY);
  });

  const bossDay = (extra: Partial<Day> = {}) =>
    day(TODAY, { pledged: true, checkpointDone: true, soulsEarned: 100, bossName: 'The Long Table', ...extra });

  it('pay three times the day’s reward when beaten, and award a trophy', () => {
    const s = state([bossDay()], { carriedSouls: 100 });
    const r = ok(checkIn(s, TODAY, settings, evening, { calories: 2000, protein: 150 }, 0));
    // (100 carried + 200 for the day + 50 for protein) × 3.
    expect(r.verdict.souls).toMatchObject({ banked: 1050, bossMultiplier: 3 });
    expect(r.character.bankedSouls).toBe(1050);
    expect(r.day.soulsEarned).toBe(1050);
    const trophy = { id: TROPHIES[0]!.id, bossName: 'The Long Table', date: TODAY };
    expect(r.verdict.boss).toEqual({ name: 'The Long Table', beaten: true, trophy });
    expect(r.character.inventory).toEqual([trophy]);
  });

  it('triple the unbroken bonus too, but not reclaimed souls', () => {
    const s = state([bossDay()], { carriedSouls: 100, unbrokenDays: 4, droppedSouls: 80 });
    const r = ok(checkIn(s, TODAY, settings, evening, { calories: 2000, protein: 150 }, 0));
    // 350 × 1.2 = 420, × 3 = 1,260. The 80 reclaimed are added once.
    expect(r.verdict.souls).toMatchObject({ banked: 1260, bonusPercent: 20, reclaimed: 80 });
    expect(r.character.bankedSouls).toBe(1340);
  });

  it('pay an ordinary day once', () => {
    const s = state([bossDay({ bossName: null })], { carriedSouls: 100 });
    const r = ok(checkIn(s, TODAY, settings, evening, { calories: 2000, protein: 150 }, 0));
    expect(r.verdict.souls).toMatchObject({ banked: 350, bossMultiplier: 1 });
    expect(r.verdict.boss).toBeNull();
    expect(r.character.inventory).toEqual([]);
  });

  it('can be beaten with a flask raised', () => {
    const s = state([bossDay({ flasksUsed: 2 })], { carriedSouls: 100 });
    const r = ok(checkIn(s, TODAY, settings, evening, { calories: 2900, protein: 0 }, 0));
    expect(r.verdict.boss?.beaten).toBe(true);
    expect(r.verdict.souls.banked).toBe(900);
  });

  it('carry no extra penalty when lost', () => {
    const boss = state([bossDay()], { carriedSouls: 100, bankedSouls: 700 });
    const plain = state([bossDay({ bossName: null })], { carriedSouls: 100, bankedSouls: 700 });
    for (const calories of [2600, 1000]) {
      const lost = ok(checkIn(boss, TODAY, settings, evening, { calories, protein: 150 }, 0));
      const same = ok(checkIn(plain, TODAY, settings, evening, { calories, protein: 150 }, 0));
      expect(lost.verdict.souls).toEqual(same.verdict.souls);
      expect(lost.character).toEqual(same.character);
      expect(lost.verdict.boss).toEqual({ name: 'The Long Table', beaten: false, trophy: null });
      expect(lost.character.inventory).toEqual([]);
    }
  });

  it('carry no extra penalty when the day goes unlogged', () => {
    const later = at('08:00', '2026-12-04');
    const boss = passTime(state([bossDay()], { carriedSouls: 100, bankedSouls: 700 }), settings, later);
    const plain = passTime(state([bossDay({ bossName: null })], { carriedSouls: 100, bankedSouls: 700 }), settings, later);
    expect(boss.character).toEqual(plain.character);
    expect(boss.character.inventory).toEqual([]);
  });

  it('award a trophy not yet owned, chosen by the roll', () => {
    const owned = TROPHIES.slice(0, 3).map((t) => ({ id: t.id, bossName: 'Before', date: '2026-11-01' }));
    const s = state([bossDay()], { carriedSouls: 100, inventory: owned });
    const first = ok(checkIn(s, TODAY, settings, evening, { calories: 2000, protein: 0 }, 0));
    expect(first.verdict.boss?.trophy?.id).toBe(TROPHIES[3]!.id);
    const last = ok(checkIn(s, TODAY, settings, evening, { calories: 2000, protein: 0 }, 0.9999));
    expect(last.verdict.boss?.trophy?.id).toBe(TROPHIES.at(-1)!.id);
    expect(last.character.inventory).toHaveLength(4);
    expect(last.character.inventory.slice(0, 3)).toEqual(owned);
  });

  it('never award a trophy twice, through a whole pool of bosses', () => {
    let s = state();
    for (let i = 0; i < TROPHIES.length; i++) {
      const date = addDays(TODAY, i);
      s = { ...s, days: [...s.days, day(date, { bossName: `Boss ${i}` })] };
      const r = ok(checkIn(s, date, settings, at('21:00', date), { calories: 2000, protein: 0 }, (i * 0.37) % 1));
      s = { days: s.days.map((d) => (d.date === date ? r.day : d)), character: r.character };
    }
    const ids = s.character.inventory.map((t) => t.id);
    expect(new Set(ids).size).toBe(TROPHIES.length);
    expect(s.character.inventory[5]).toMatchObject({ bossName: 'Boss 5', date: addDays(TODAY, 5) });
  });

  it('still pay threefold when every trophy is owned, with no trophy', () => {
    const all = TROPHIES.map((t) => ({ id: t.id, bossName: 'Before', date: '2026-11-01' }));
    const s = state([bossDay()], { carriedSouls: 100, inventory: all });
    const r = ok(checkIn(s, TODAY, settings, evening, { calories: 2000, protein: 150 }, 0.5));
    expect(r.verdict.souls.banked).toBe(1050);
    expect(r.verdict.boss).toEqual({ name: 'The Long Table', beaten: true, trophy: null });
    expect(r.character.inventory).toEqual(all);
  });

  it('work on data kept before bosses: no boss, an empty inventory', () => {
    const s = state([day(TODAY, { pledged: true, soulsEarned: 50 })], { carriedSouls: 50, inventory: [] });
    const r = ok(checkIn(s, TODAY, settings, evening, { calories: 2000, protein: 150 }));
    expect(r.verdict.boss).toBeNull();
    expect(r.verdict.souls.banked).toBe(300);
  });
});
