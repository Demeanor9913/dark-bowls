// What the result banner says. Terse, sombre, second person. Never shaming.

import type { Verdict } from './rules';

const n = (v: number) => v.toLocaleString('en-GB');

export interface BannerText {
  title: string;
  lines: string[];
}

export function bannerFor(v: Verdict): BannerText {
  const protein = v.proteinHit
    ? 'Your strength was fed.'
    : `Protein fell short, ${n(v.protein)} of ${n(v.proteinTarget)} g.`;

  switch (v.outcome) {
    case 'onTarget':
      return {
        title: 'Bowl held',
        lines: [`${n(v.calories)} of ${n(v.calorieTarget)} kcal. The measure was kept.`, protein],
      };
    case 'overflow':
      return {
        title: 'Overflowed',
        lines: [
          `${n(v.calories)} kcal. The bowl ran over by ${n(v.calories - v.band.brim)}.`,
          'The fire still burns. Tomorrow it can be filled true.',
        ],
      };
    case 'under':
      return {
        title: 'Bowl unfilled',
        lines: [
          `${n(v.calories)} kcal, below the floor of ${n(v.band.floor)}.`,
          'Nothing is won by an empty bowl, and nothing is lost.',
        ],
      };
  }
}
