import { describe, expect, it } from 'vitest';
import type { Verdict } from '../game/rules';
import { bannerCues } from './plan';
import { parseSoundPrefs, SILENT } from './prefs';

const held: Verdict = {
  date: '2026-12-14',
  outcome: 'onTarget',
  calories: 1950,
  protein: 150,
  band: { floor: 1800, brim: 2100 },
  calorieTarget: 2000,
  proteinTarget: 140,
  proteinHit: true,
  flasksUsed: 0,
  souls: {
    carried: 100,
    banked: 350,
    bonusPercent: 0,
    bossMultiplier: 1,
    proteinPaid: true,
    reclaimed: 0,
    dropped: 0,
    lost: 0,
    faded: 0,
    unbrokenDays: 1,
  },
  boss: null,
  level: { before: 2, after: 2 },
};

const names = (v: Verdict) => bannerCues(v).map((c) => c.sting);

describe('sound toggles', () => {
  it('are both off when nothing is stored', () => {
    expect(SILENT).toEqual({ stings: false, drone: false });
    expect(parseSoundPrefs(null)).toEqual(SILENT);
    expect(parseSoundPrefs('')).toEqual(SILENT);
  });

  it('read back what was stored', () => {
    expect(parseSoundPrefs('{"stings":true,"drone":false}')).toEqual({ stings: true, drone: false });
    expect(parseSoundPrefs('{"stings":false,"drone":true}')).toEqual({ stings: false, drone: true });
  });

  it('count anything malformed as off', () => {
    expect(parseSoundPrefs('not json')).toEqual(SILENT);
    expect(parseSoundPrefs('null')).toEqual(SILENT);
    expect(parseSoundPrefs('{"stings":"yes","drone":1}')).toEqual(SILENT);
  });
});

describe('banner stings', () => {
  it('give each outcome its own sting', () => {
    expect(names(held)).toEqual(['held']);
    expect(names({ ...held, outcome: 'overflow' })).toEqual(['overflow']);
    expect(names({ ...held, outcome: 'under' })).toEqual(['under']);
  });

  it('let a beaten boss take the place of the held sting', () => {
    const boss = { ...held, boss: { name: 'The Long Table', beaten: true, trophy: null } };
    expect(names(boss)).toEqual(['boss']);
  });

  it('keep the plain sting when the boss still stands', () => {
    const stood = { ...held, outcome: 'overflow' as const, boss: { name: 'The Long Table', beaten: false, trophy: null } };
    expect(names(stood)).toEqual(['overflow']);
  });

  it('follow with a level sting, later, when a level is gained', () => {
    const cues = bannerCues({ ...held, level: { before: 2, after: 3 } });
    expect(cues.map((c) => c.sting)).toEqual(['held', 'level']);
    expect(cues[1]!.at).toBeGreaterThan(cues[0]!.at);
  });
});
