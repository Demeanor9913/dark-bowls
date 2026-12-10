// What the result banner says. Terse, sombre, second person. Never shaming.

import type { Verdict } from './rules';
import { trophyById } from './trophies';

const n = (v: number) => v.toLocaleString('en-GB');
const souls = (v: number) => `${n(v)} ${v === 1 ? 'soul' : 'souls'}`;

export interface BannerText {
  title: string;
  lines: string[];
  /** The souls part, shown apart from the day's numbers. */
  soulLines: string[];
}

function runLine(days: number): string {
  return days === 1 ? 'A new run begins.' : `Unbroken, ${n(days)} days.`;
}

/** Shown when banked souls carried the bearer to a new level. */
export function levelLine(v: Verdict): string | null {
  return v.level.after > v.level.before ? `You rise. Level ${n(v.level.after)}.` : null;
}

export function bannerFor(v: Verdict): BannerText {
  const text = judged(v);
  if (v.boss) {
    if (v.boss.beaten) {
      text.title = 'Boss felled';
      text.lines.unshift(`${v.boss.name} is beaten.`);
      const item = v.boss.trophy && trophyById(v.boss.trophy.id);
      if (item) text.soulLines.push(`You take a trophy: ${item.name}.`);
    } else {
      text.lines.push(`${v.boss.name} still stands. It takes nothing more from you.`);
    }
  }
  const rose = levelLine(v);
  if (rose) text.soulLines.push(rose);
  return text;
}

function judged(v: Verdict): BannerText {
  const s = v.souls;
  const protein = v.proteinHit
    ? 'Your strength was fed.'
    : `Protein fell short, ${n(v.protein)} of ${n(v.proteinTarget)} g.`;

  switch (v.outcome) {
    case 'onTarget': {
      const soulLines = [
        `${souls(s.banked)} banked${s.bonusPercent > 0 ? `, ${s.bonusPercent}% for the run` : ''}${
          s.bossMultiplier > 1 ? ', threefold for the boss' : ''
        }.`,
      ];
      if (s.reclaimed > 0) soulLines.push(`${souls(s.reclaimed)} reclaimed from the dark.`);
      soulLines.push(runLine(s.unbrokenDays));
      return {
        title: 'Bowl held',
        lines: [
          v.flasksUsed > 0
            ? `${n(v.calories)} kcal, held by ${v.flasksUsed === 1 ? 'a raised flask' : 'two raised flasks'}.`
            : `${n(v.calories)} of ${n(v.calorieTarget)} kcal. The measure was kept.`,
          protein,
        ],
        soulLines,
      };
    }
    case 'overflow': {
      const soulLines: string[] = [];
      if (s.dropped > 0) soulLines.push(`${souls(s.dropped)} dropped. Hold the next bowl to reclaim them.`);
      if (s.lost > 0) soulLines.push(`The ${souls(s.lost)} dropped before are gone.`);
      soulLines.push('Your banked souls are safe.');
      return {
        title: 'Overflowed',
        lines: [
          `${n(v.calories)} kcal. The bowl ran over by ${n(v.calories - v.band.brim)}.`,
          'The fire still burns. Tomorrow it can be filled true.',
        ],
        soulLines,
      };
    }
    case 'under': {
      const soulLines =
        s.banked > 0 ? [`${souls(s.banked)} kept. Nothing more is won.`] : ['Nothing is won.'];
      if (s.unbrokenDays > 0) soulLines.push(`The run holds at ${n(s.unbrokenDays)}.`);
      return {
        title: 'Bowl unfilled',
        lines: [
          `${n(v.calories)} kcal, below the floor of ${n(v.band.floor)}.`,
          'An empty bowl earns nothing, and loses nothing.',
        ],
        soulLines,
      };
    }
  }
}
