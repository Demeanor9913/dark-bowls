import { describe, expect, it } from 'vitest';
import type { Character, Day } from '../data/types';
import { carry, flasksLeft, newCharacter, settle, unbrokenBonusPercent } from './souls';

const open = (soulsEarned: number, extra: Partial<Day> = {}): Day => ({
  date: '2026-11-30',
  calorieTarget: 2000,
  proteinTarget: 140,
  pledged: true,
  bossName: null,
  flasksUsed: 0,
  checkpointDone: true,
  calories: 2000,
  protein: 150,
  outcome: null,
  soulsEarned,
  temptationHeld: false,
  ...extra,
});

const who = (c: Partial<Character> = {}): Character => ({ ...newCharacter(), ...c });

describe('carried souls', () => {
  it('add to the day and the character', () => {
    const r = carry(open(50), who({ carriedSouls: 50 }), 50);
    expect(r.day.soulsEarned).toBe(100);
    expect(r.character.carriedSouls).toBe(100);
  });
});

describe('the unbroken bonus', () => {
  it.each([
    [0, 0],
    [1, 5],
    [4, 20],
    [10, 50],
    [30, 50],
  ])('after %i days is %i%%', (days, percent) => {
    expect(unbrokenBonusPercent(days)).toBe(percent);
  });
});

describe('settling a day', () => {
  it('banks an on-target day with its protein', () => {
    const r = settle(open(100), who({ carriedSouls: 100 }), 'onTarget', true);
    expect(r.settlement).toMatchObject({ carried: 100, banked: 350, proteinPaid: true });
    expect(r.day).toMatchObject({ outcome: 'onTarget', soulsEarned: 350 });
    expect(r.character).toMatchObject({ bankedSouls: 350, carriedSouls: 0, unbrokenDays: 1 });
  });

  it('pays no protein when protein falls short', () => {
    const r = settle(open(100), who({ carriedSouls: 100 }), 'onTarget', false);
    expect(r.settlement).toMatchObject({ banked: 300, proteinPaid: false });
  });

  it('multiplies the whole day by the run before it', () => {
    const r = settle(open(100), who({ carriedSouls: 100, unbrokenDays: 4 }), 'onTarget', true);
    expect(r.settlement).toMatchObject({ banked: 420, bonusPercent: 20, unbrokenDays: 5 });
  });

  it('caps the bonus at half again', () => {
    const r = settle(open(100), who({ carriedSouls: 100, unbrokenDays: 25 }), 'onTarget', true);
    expect(r.settlement).toMatchObject({ banked: 525, bonusPercent: 50, unbrokenDays: 26 });
  });

  it('reclaims dropped souls on target, without the bonus', () => {
    const r = settle(
      open(0),
      who({ droppedSouls: 100, unbrokenDays: 2, bankedSouls: 10 }),
      'onTarget',
      false,
    );
    expect(r.settlement).toMatchObject({ banked: 220, reclaimed: 100 });
    expect(r.character).toMatchObject({ bankedSouls: 330, droppedSouls: 0 });
  });

  it('drops carried souls on an overflow and ends the run', () => {
    const r = settle(open(100), who({ carriedSouls: 100, bankedSouls: 500, unbrokenDays: 7 }), 'overflow', true);
    expect(r.settlement).toMatchObject({ banked: 0, dropped: 100, lost: 0, unbrokenDays: 0 });
    expect(r.day).toMatchObject({ outcome: 'overflow', soulsEarned: 0 });
    expect(r.character).toMatchObject({
      bankedSouls: 500,
      carriedSouls: 0,
      droppedSouls: 100,
      unbrokenDays: 0,
    });
  });

  it('loses souls dropped the day before on a second overflow', () => {
    const r = settle(open(50), who({ carriedSouls: 50, droppedSouls: 100 }), 'overflow', false);
    expect(r.settlement).toMatchObject({ dropped: 50, lost: 100 });
    expect(r.character.droppedSouls).toBe(50);
  });

  it('banks what an under day carried, and changes nothing else', () => {
    const before = who({ carriedSouls: 100, droppedSouls: 80, unbrokenDays: 3, bankedSouls: 10 });
    const r = settle(open(100), before, 'under', true);
    expect(r.settlement).toMatchObject({ banked: 100, reclaimed: 0, lost: 0, unbrokenDays: 3 });
    expect(r.character).toMatchObject({
      bankedSouls: 110,
      carriedSouls: 0,
      droppedSouls: 80,
      unbrokenDays: 3,
    });
  });

  it('lets an unlogged day fade without dropping anything new', () => {
    const before = who({ carriedSouls: 100, droppedSouls: 80, unbrokenDays: 3, bankedSouls: 10 });
    const r = settle(open(100), before, 'unlogged', false);
    expect(r.settlement).toMatchObject({ faded: 100, dropped: 0, lost: 80, unbrokenDays: 0 });
    expect(r.character).toMatchObject({
      bankedSouls: 10,
      carriedSouls: 0,
      droppedSouls: 0,
      unbrokenDays: 0,
    });
  });

  it('never takes banked souls', () => {
    for (const outcome of ['onTarget', 'under', 'overflow', 'unlogged'] as const) {
      const r = settle(open(100), who({ carriedSouls: 100, bankedSouls: 1000, droppedSouls: 40 }), outcome, false);
      expect(r.character.bankedSouls).toBeGreaterThanOrEqual(1000);
    }
  });
});

describe('flasks left', () => {
  const used = (date: string, flasksUsed = 1) => ({ ...open(0), date, flasksUsed });

  it('count only the week holding the date', () => {
    const days = [used('2026-11-29'), used('2026-11-30')];
    expect(flasksLeft(days, '2026-12-06', 1)).toBe(1);
    expect(flasksLeft(days, '2026-11-29', 1)).toBe(1);
    expect(flasksLeft(days, '2026-12-07', 1)).toBe(2);
  });

  it('count both charges raised on one day', () => {
    expect(flasksLeft([used('2026-12-01', 2)], '2026-12-03', 1)).toBe(0);
    expect(flasksLeft([used('2026-12-01', 2)], '2026-12-07', 1)).toBe(2);
  });

  it('never go below none', () => {
    const days = [used('2026-11-30'), used('2026-12-01'), used('2026-12-02')];
    expect(flasksLeft(days, '2026-12-03', 1)).toBe(0);
  });
});
