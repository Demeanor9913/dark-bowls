import { describe, expect, it } from 'vitest';
import type { Verdict } from './rules';
import type { Settlement } from './souls';
import { bannerFor } from './words';

const settled: Settlement = {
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
};

const base: Verdict = {
  date: '2026-11-30',
  outcome: 'onTarget',
  calories: 1950,
  protein: 150,
  band: { floor: 1800, brim: 2100 },
  calorieTarget: 2000,
  proteinTarget: 140,
  proteinHit: true,
  flasksUsed: 0,
  souls: settled,
  boss: null,
  level: { before: 2, after: 2 },
};

const overflow: Verdict = {
  ...base,
  outcome: 'overflow',
  calories: 2240,
  souls: { ...settled, banked: 0, dropped: 100, unbrokenDays: 0 },
};

describe('result banners', () => {
  it('names each outcome', () => {
    expect(bannerFor(base).title).toBe('Bowl held');
    expect(bannerFor(overflow).title).toBe('Overflowed');
    expect(bannerFor({ ...base, outcome: 'under', calories: 1500 }).title).toBe('Bowl unfilled');
  });

  it('marks a boss felled, its threefold souls and its trophy', () => {
    const text = bannerFor({
      ...base,
      souls: { ...settled, banked: 1050, bossMultiplier: 3 },
      boss: {
        name: 'The Long Table',
        beaten: true,
        trophy: { id: 'carving-fork', bossName: 'The Long Table', date: base.date },
      },
    });
    expect(text.title).toBe('Boss felled');
    expect(text.lines[0]).toBe('The Long Table is beaten.');
    expect(text.soulLines[0]).toBe('1,050 souls banked, threefold for the boss.');
    expect(text.soulLines).toContain('You take a trophy: Bent carving fork.');
  });

  it('lets a boss stand without blame', () => {
    const text = bannerFor({ ...overflow, boss: { name: 'The Long Table', beaten: false, trophy: null } });
    expect(text.title).toBe('Overflowed');
    expect(text.lines.at(-1)).toBe('The Long Table still stands. It takes nothing more from you.');
    expect(text.soulLines).toContain('Your banked souls are safe.');
  });

  it('says how far over the brim', () => {
    expect(bannerFor(overflow).lines[0]).toBe('2,240 kcal. The bowl ran over by 140.');
  });

  it('credits a raised flask', () => {
    expect(bannerFor({ ...base, calories: 2400, flasksUsed: 1 }).lines[0]).toBe(
      '2,400 kcal, held by a raised flask.',
    );
    expect(bannerFor({ ...base, calories: 2800, flasksUsed: 2 }).lines[0]).toBe(
      '2,800 kcal, held by two raised flasks.',
    );
  });

  it('marks a new level last', () => {
    const rose = bannerFor({ ...base, level: { before: 2, after: 3 } });
    expect(rose.soulLines.at(-1)).toBe('You rise. Level 3.');
    expect(bannerFor(base).soulLines).not.toContain('You rise. Level 2.');
  });

  it('notes protein on a held day', () => {
    expect(bannerFor(base).lines[1]).toBe('Your strength was fed.');
    expect(bannerFor({ ...base, protein: 90, proteinHit: false }).lines[1]).toBe(
      'Protein fell short, 90 of 140 g.',
    );
  });

  it('counts souls banked, the bonus and the run', () => {
    expect(bannerFor(base).soulLines).toEqual(['350 souls banked.', 'A new run begins.']);
    const run = { ...base, souls: { ...settled, banked: 420, bonusPercent: 20, reclaimed: 50, unbrokenDays: 5 } };
    expect(bannerFor(run).soulLines).toEqual([
      '420 souls banked, 20% for the run.',
      '50 souls reclaimed from the dark.',
      'Unbroken, 5 days.',
    ]);
  });

  it('tells what was dropped and lost, and that banked souls are safe', () => {
    expect(bannerFor(overflow).soulLines).toEqual([
      '100 souls dropped. Hold the next bowl to reclaim them.',
      'Your banked souls are safe.',
    ]);
    const second = { ...overflow, souls: { ...overflow.souls, lost: 100, dropped: 50 } };
    expect(bannerFor(second).soulLines[1]).toBe('The 100 souls dropped before are gone.');
  });
});
