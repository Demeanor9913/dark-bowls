import { describe, expect, it } from 'vitest';
import type { Day, Outcome, Settings } from '../data/types';
import {
  gearOwned,
  grow,
  hollowingFrom,
  levelFor,
  levelProgress,
  soulsForLevel,
  statsFrom,
  titleFor,
} from './growth';
import { blankDay } from './rules';
import { newCharacter } from './souls';
import { addDays } from './dates';

const settings: Settings = {
  calorieTarget: 2000,
  proteinTarget: 140,
  bandLow: 90,
  bandHigh: 105,
  checkpointTime: '20:00',
  weekStart: 1,
};

const day = (date: string, extra: Partial<Day> = {}): Day => ({ ...blankDay(date, settings), ...extra });

/** A run of days from 1 Dec, one per outcome. */
const run = (outcomes: (Outcome | null)[], extra: Partial<Day> = {}) =>
  outcomes.map((outcome, i) =>
    day(addDays('2026-12-01', i), { outcome, calories: outcome && outcome !== 'unlogged' ? 2000 : null, ...extra }),
  );

describe('levels', () => {
  it('cost 100 times the level to climb', () => {
    expect([1, 2, 3, 4, 5].map(soulsForLevel)).toEqual([0, 100, 300, 600, 1000]);
  });

  it.each([
    [0, 1],
    [99, 1],
    [100, 2],
    [299, 2],
    [300, 3],
    [1000, 5],
    [4500, 10],
  ])('%i banked souls reach level %i', (souls, level) => {
    expect(levelFor(souls)).toBe(level);
  });

  it('show the way to the next', () => {
    expect(levelProgress(350)).toEqual({ level: 3, into: 50, cost: 300 });
  });

  it('never fall, because banked souls never do', () => {
    let last = 1;
    for (let souls = 0; souls < 20000; souls += 37) {
      const level = levelFor(souls);
      expect(level).toBeGreaterThanOrEqual(last);
      last = level;
    }
  });
});

describe('stats', () => {
  it('start at nothing', () => {
    expect(statsFrom([])).toEqual({ vigour: 0, strength: 0, endurance: 0, faith: 0 });
  });

  it('count held days as Vigour', () => {
    expect(statsFrom(run(['onTarget', 'overflow', 'onTarget', 'under'])).vigour).toBe(2);
  });

  it('count protein met on any day brought to the fire as Strength', () => {
    const days = [
      ...run(['onTarget', 'overflow', 'under'], { protein: 150 }),
      day('2026-12-04', { outcome: 'onTarget', protein: 139 }),
      day('2026-12-05', { outcome: 'unlogged' }),
      day('2026-12-06', { protein: 200 }), // still open
    ];
    expect(statsFrom(days).strength).toBe(3);
  });

  it('take Endurance from the longest run, which under days pause', () => {
    const days = run(['onTarget', 'onTarget', 'under', 'onTarget', 'overflow', 'onTarget', 'unlogged', 'onTarget']);
    expect(statsFrom(days).endurance).toBe(3);
  });

  it('read days in date order', () => {
    const days = run(['onTarget', 'onTarget', 'overflow', 'onTarget']).reverse();
    expect(statsFrom(days).endurance).toBe(2);
  });

  it('count kept pledges and the day’s first hold against temptation as Faith', () => {
    const days = [
      day('2026-12-01', { pledged: true, outcome: 'onTarget' }), // kept
      day('2026-12-02', { pledged: true, outcome: 'overflow' }), // not kept
      day('2026-12-03', { pledged: false, outcome: 'onTarget' }), // no pledge
      day('2026-12-04', { pledged: true, outcome: 'onTarget', temptationHeld: true }), // both
      day('2026-12-05', { temptationHeld: true }), // held today, still open
    ];
    expect(statsFrom(days).faith).toBe(4);
  });
});

describe('hollowing', () => {
  it('rises with each unlogged day and falls with each check-in', () => {
    expect(hollowingFrom(run(['unlogged', 'unlogged', 'unlogged']))).toBe(3);
    expect(hollowingFrom(run(['unlogged', 'unlogged', 'overflow']))).toBe(1);
    expect(hollowingFrom(run(['unlogged', 'under']))).toBe(0);
  });

  it('stays between 0 and 5', () => {
    expect(hollowingFrom(run(['onTarget', 'onTarget', 'unlogged']))).toBe(1);
    expect(hollowingFrom(run(Array(9).fill('unlogged')))).toBe(5);
    expect(hollowingFrom(run([...Array(9).fill('unlogged'), 'onTarget']))).toBe(4);
  });

  it('ignores days still open', () => {
    expect(hollowingFrom(run(['unlogged', null]))).toBe(1);
  });
});

describe('growing the character', () => {
  it('brings level, stats and hollowing up to date and leaves souls alone', () => {
    const before = { ...newCharacter(), bankedSouls: 650, carriedSouls: 50, droppedSouls: 20 };
    const after = grow(before, run(['onTarget', 'unlogged', 'unlogged'], { pledged: true, protein: 150 }));
    expect(after).toEqual({
      ...before,
      level: 4,
      stats: { vigour: 1, strength: 1, endurance: 1, faith: 1 },
      hollowing: 2,
    });
  });
});

describe('titles and gear', () => {
  it('give the highest title reached', () => {
    expect(titleFor(1).name).toBe('Wanderer of the Cold Hearth');
    expect(titleFor(4).name).toBe('Keeper of the Small Flame');
    expect(titleFor(99).name).toBe('The Unspilled');
  });

  it('unlock gear from stats', () => {
    expect(gearOwned({ vigour: 0, strength: 0, endurance: 0, faith: 0 })).toEqual([]);
    const owned = gearOwned({ vigour: 10, strength: 0, endurance: 7, faith: 4 }).map((g) => g.id);
    expect(owned).toEqual(['mantle', 'circlet']);
  });
});
