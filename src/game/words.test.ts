import { describe, expect, it } from 'vitest';
import type { Verdict } from './rules';
import { bannerFor } from './words';

const base: Verdict = {
  date: '2026-11-30',
  outcome: 'onTarget',
  calories: 1950,
  protein: 150,
  band: { floor: 1800, brim: 2100 },
  calorieTarget: 2000,
  proteinTarget: 140,
  proteinHit: true,
};

describe('result banners', () => {
  it('names each outcome', () => {
    expect(bannerFor(base).title).toBe('Bowl held');
    expect(bannerFor({ ...base, outcome: 'overflow', calories: 2240 }).title).toBe('Overflowed');
    expect(bannerFor({ ...base, outcome: 'under', calories: 1500 }).title).toBe('Bowl unfilled');
  });

  it('says how far over the brim', () => {
    const text = bannerFor({ ...base, outcome: 'overflow', calories: 2240 });
    expect(text.lines[0]).toBe('2,240 kcal. The bowl ran over by 140.');
  });

  it('notes protein on a held day', () => {
    expect(bannerFor(base).lines[1]).toBe('Your strength was fed.');
    expect(bannerFor({ ...base, protein: 90, proteinHit: false }).lines[1]).toBe(
      'Protein fell short, 90 of 140 g.',
    );
  });
});
