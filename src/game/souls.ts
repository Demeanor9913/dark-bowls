// Souls, unbroken days and flasks, as pure functions.
//
// Souls earned during a day are carried on that day (Day.soulsEarned while the
// day is open) and in Character.carriedSouls. When the day is judged:
//
//   on target  carried + day reward + protein, times the unbroken bonus, are
//              banked. Any dropped souls are reclaimed. The run grows by one.
//              On a boss day the banked reward is paid three times over;
//              reclaimed souls are not multiplied.
//   under      neutral: the day's carried souls are banked as they are, with
//              no reward. The run and any dropped souls are left as they were.
//   overflow   the day's carried souls are dropped. Souls already dropped by
//              the miss before are lost. The run ends.
//   unlogged   the day's carried souls fade. Souls already dropped are lost.
//              The run ends. Nothing new is dropped: it is not an overflow.
//
// Banked souls are never taken away by any of these.

import type { Character, Day, Outcome } from '../data/types';
import { config } from './config';
import { addDays, weekStartOf, type DateKey } from './dates';

export function newCharacter(): Character {
  return {
    bankedSouls: 0,
    carriedSouls: 0,
    droppedSouls: 0,
    level: 1,
    stats: { vigour: 0, strength: 0, endurance: 0, faith: 0 },
    hollowing: 0,
    unbrokenDays: 0,
    flasksLeft: config.flasks.perWeek,
    inventory: [],
  };
}

/** Adds souls carried on an open day: to the day and to the character. */
export function carry(day: Day, character: Character, souls: number) {
  return {
    day: { ...day, soulsEarned: day.soulsEarned + souls },
    character: { ...character, carriedSouls: character.carriedSouls + souls },
  };
}

/** The bonus on an on-target day, from the run of on-target days before it. */
export function unbrokenBonusPercent(unbrokenBefore: number): number {
  return Math.min(
    config.unbroken.bonusCapPercent,
    unbrokenBefore * config.unbroken.bonusPercentPerDay,
  );
}

export interface Settlement {
  /** Souls the day was carrying when judged. */
  carried: number;
  /** Souls banked from this day itself (its reward, or its carried souls when under). */
  banked: number;
  /** The unbroken bonus applied to the reward, as a percent. */
  bonusPercent: number;
  /** How many times over the reward was paid: 3 for a beaten boss, otherwise 1. */
  bossMultiplier: number;
  /** Whether the protein reward was paid. */
  proteinPaid: boolean;
  /** Dropped souls recovered by this day. */
  reclaimed: number;
  /** Souls this day dropped, waiting to be reclaimed. */
  dropped: number;
  /** Dropped souls from before that are now gone for good. */
  lost: number;
  /** Carried souls that faded with an unlogged day. */
  faded: number;
  /** The run of on-target days after this day. */
  unbrokenDays: number;
}

/**
 * Settles a judged day. The day must still be open (its soulsEarned are the
 * souls it carries). Returns the closed day, the character after, and what
 * happened, for the banner.
 */
export function settle(
  day: Day,
  character: Character,
  outcome: Outcome,
  proteinHit: boolean,
): { day: Day; character: Character; settlement: Settlement } {
  const carried = day.soulsEarned;
  const base: Settlement = {
    carried,
    banked: 0,
    bonusPercent: 0,
    bossMultiplier: 1,
    proteinPaid: false,
    reclaimed: 0,
    dropped: 0,
    lost: 0,
    faded: 0,
    unbrokenDays: character.unbrokenDays,
  };
  const after = { ...character, carriedSouls: Math.max(0, character.carriedSouls - carried) };
  let s: Settlement;

  switch (outcome) {
    case 'onTarget': {
      const bonusPercent = unbrokenBonusPercent(character.unbrokenDays);
      const reward = carried + config.souls.onTargetDay + (proteinHit ? config.souls.proteinHit : 0);
      const bossMultiplier = day.bossName ? config.boss.rewardMultiplier : 1;
      const banked = Math.round((reward * (100 + bonusPercent)) / 100) * bossMultiplier;
      s = {
        ...base,
        banked,
        bonusPercent,
        bossMultiplier,
        proteinPaid: proteinHit,
        reclaimed: character.droppedSouls,
        unbrokenDays: character.unbrokenDays + 1,
      };
      after.bankedSouls += banked + character.droppedSouls;
      after.droppedSouls = 0;
      break;
    }
    case 'under':
      s = { ...base, banked: carried };
      after.bankedSouls += carried;
      break;
    case 'overflow':
      s = { ...base, dropped: carried, lost: character.droppedSouls, unbrokenDays: 0 };
      after.droppedSouls = carried;
      break;
    case 'unlogged':
      s = { ...base, lost: character.droppedSouls, faded: carried, unbrokenDays: 0 };
      after.droppedSouls = 0;
      break;
  }
  after.unbrokenDays = s.unbrokenDays;

  return { day: { ...day, outcome, soulsEarned: s.banked }, character: after, settlement: s };
}

/** Flasks left in the week holding a date: the weekly charges, less those spent that week. */
export function flasksLeft(days: Day[], date: DateKey, weekStart: number): number {
  const from = weekStartOf(date, weekStart);
  const to = addDays(from, 7);
  let spent = 0;
  for (const d of days) if (d.date >= from && d.date < to) spent += d.flasksUsed;
  return Math.max(0, config.flasks.perWeek - spent);
}
