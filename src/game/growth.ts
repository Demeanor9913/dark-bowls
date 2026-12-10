// Levels, stats and hollowing, as pure functions.
//
// None of these are counted up as things happen. They are worked out afresh
// from the days kept and the souls banked, so they can never drift, and data
// kept before step 4 grows the bearer at once.
//
//   level      reached by banked souls. Level L to L+1 costs levelCostBase × L.
//              Banked souls are never spent, so a level is never lost.
//   Vigour     days held on target.
//   Strength   days brought to the fire with protein at or above its target.
//   Endurance  the longest unbroken run (under days pause it, as in the rules).
//   Faith      pledges kept (a pledged day held on target), plus the first
//              "I held" of each day in the temptation cell.
//   hollowing  0 to 5. Each unlogged day +1, each check-in −1, oldest first.

import type { Character, Day, Stats } from '../data/types';
import { config } from './config';

/** Total banked souls needed to stand at a level. Level 1 is free. */
export function soulsForLevel(level: number): number {
  return (config.levelCostBase * level * (level - 1)) / 2;
}

/** The level a total of banked souls reaches. */
export function levelFor(bankedSouls: number): number {
  let level = 1;
  while (bankedSouls >= soulsForLevel(level + 1)) level++;
  return level;
}

export interface Progress {
  level: number;
  /** Souls banked since this level was reached. */
  into: number;
  /** Souls this level costs in all. */
  cost: number;
}

export function levelProgress(bankedSouls: number): Progress {
  const level = levelFor(bankedSouls);
  return {
    level,
    into: bankedSouls - soulsForLevel(level),
    cost: config.levelCostBase * level,
  };
}

const byDate = (days: Day[]) => [...days].sort((a, b) => (a.date < b.date ? -1 : 1));

const brought = (d: Day) =>
  d.outcome === 'onTarget' || d.outcome === 'overflow' || d.outcome === 'under';

export function statsFrom(days: Day[]): Stats {
  let vigour = 0;
  let strength = 0;
  let faith = 0;
  let run = 0;
  let endurance = 0;
  for (const d of byDate(days)) {
    if (d.outcome === 'onTarget') vigour++;
    if (brought(d) && d.protein !== null && d.protein >= d.proteinTarget) strength++;
    if (d.pledged && d.outcome === 'onTarget') faith++;
    if (d.temptationHeld) faith++;
    if (d.outcome === 'onTarget') run++;
    else if (d.outcome === 'overflow' || d.outcome === 'unlogged') run = 0;
    endurance = Math.max(endurance, run);
  }
  return { vigour, strength, endurance, faith };
}

export function hollowingFrom(days: Day[]): number {
  const { min, max, perUnloggedDay, perCheckIn } = config.hollowing;
  let h: number = min;
  for (const d of byDate(days)) {
    if (d.outcome === 'unlogged') h += perUnloggedDay;
    else if (d.outcome !== null) h += perCheckIn;
    h = Math.min(max, Math.max(min, h));
  }
  return h;
}

/** Bosses beaten: boss days held on target. */
export function bossesBeaten(days: Day[]): number {
  return days.filter((d) => d.bossName !== null && d.outcome === 'onTarget').length;
}

/** The character with level, stats and hollowing brought up to date with the days. */
export function grow(character: Character, days: Day[]): Character {
  return {
    ...character,
    level: levelFor(character.bankedSouls),
    stats: statsFrom(days),
    hollowing: hollowingFrom(days),
  };
}

// ── Titles and gear. All cosmetic. ──────────────────────────────────────────

export interface Title {
  level: number;
  name: string;
}

export const TITLES: Title[] = [
  { level: 1, name: 'Wanderer of the Cold Hearth' },
  { level: 3, name: 'Keeper of the Small Flame' },
  { level: 5, name: 'Sworn to the Measure' },
  { level: 8, name: 'Warden of the Brim' },
  { level: 12, name: 'Ember-Vowed' },
  { level: 17, name: 'Bearer of the Held Bowl' },
  { level: 24, name: 'The Unspilled' },
];

export function titleFor(level: number): Title {
  let title = TITLES[0]!;
  for (const t of TITLES) if (level >= t.level) title = t;
  return title;
}

export type GearId = 'circlet' | 'charm' | 'pauldron' | 'mantle' | 'cord' | 'sigil';

export interface Gear {
  id: GearId;
  name: string;
  stat: keyof Stats;
  needs: number;
  lore: string;
}

export const GEAR: Gear[] = [
  {
    id: 'mantle',
    name: 'Ember-thread mantle',
    stat: 'vigour',
    needs: 10,
    lore: 'Stitched one thread for each bowl held. The hem is still warm.',
  },
  {
    id: 'charm',
    name: 'Tallow charm',
    stat: 'faith',
    needs: 5,
    lore: 'A stub of candle on a cord. It has never been lit, and never needed to be.',
  },
  {
    id: 'circlet',
    name: 'Pilgrim’s iron circlet',
    stat: 'endurance',
    needs: 7,
    lore: 'Worn by those who walked seven days without turning back.',
  },
  {
    id: 'pauldron',
    name: 'Rimmed pauldron',
    stat: 'strength',
    needs: 10,
    lore: 'Hammered from an old bowl’s rim. Heavier than it looks, like any promise kept.',
  },
  {
    id: 'cord',
    name: 'Knotted vigil cord',
    stat: 'faith',
    needs: 20,
    lore: 'A knot for every vow kept. Someone in the next cell tied the first.',
  },
  {
    id: 'sigil',
    name: 'Gilded bowl sigil',
    stat: 'vigour',
    needs: 30,
    lore: 'Given to those who held the bowl a full moon’s worth of days.',
  },
];

export function gearOwned(stats: Stats): Gear[] {
  return GEAR.filter((g) => stats[g.stat] >= g.needs);
}

/** How the hollowing is spoken of. */
export const HOLLOWING_WORDS = [
  'Your eyes are clear.',
  'A little ash has settled on you.',
  'The colour is leaving your face.',
  'You are greying at the edges.',
  'You are more husk than bearer now.',
  'Hollow. Only the ember in your eyes remains.',
] as const;
