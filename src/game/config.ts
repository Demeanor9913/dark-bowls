// Every tunable number in the game lives here. Starting defaults from SPEC.md.
// Note: there is deliberately no default calorie or protein target. The app
// never suggests one; the user sets their own in Settings.

export const config = {
  /** A day is on target when calories land inside this band (percent of target). */
  band: { lowPercent: 90, highPercent: 105 },

  /** Evening checkpoint time, 24-hour HH:MM. */
  checkpointTime: '20:00',

  /** Day the week starts and flasks refill. 0 = Sunday … 6 = Saturday. */
  weekStart: 1,

  /** A day can be checked in this many days late before it becomes unlogged. */
  lateCheckInDays: 2,

  souls: {
    pledge: 50,
    checkpoint: 50,
    onTargetDay: 200,
    proteinHit: 50,
  },

  // Dropped souls have one day to be reclaimed: the next on-target day banks
  // them, the next overflow or unlogged day loses them. See src/game/souls.ts.

  /** Bonus on an on-target day for each day of the run before it. */
  unbroken: { bonusPercentPerDay: 5, bonusCapPercent: 50 },

  /**
   * Flasks refill on the first day of the week (Settings: week begins). Both
   * charges may be raised on the same day; their lifts add together.
   */
  flasks: { perWeek: 2, extraPercentOfTarget: 20 },

  /**
   * A boss day held on target pays the day's whole reward this many times
   * over (reclaimed souls are not multiplied) and awards one trophy.
   */
  boss: { rewardMultiplier: 3, nameMaxLength: 40 },

  /**
   * Souls to reach the next level = levelCostBase × current level. Levels are
   * reached by banked souls, which are never spent, so a level is never lost.
   */
  levelCostBase: 500,

  hollowing: { min: 0, max: 5, perUnloggedDay: 1, perCheckIn: -1 },

  temptation: {
    /** Carried souls for the first "I held" of a day. Later visits that day earn nothing. */
    heldSouls: 25,
    /** The optional vigil, and how often Ealdred speaks during it. */
    vigilSeconds: 120,
    lineEverySeconds: 20,
  },
} as const;
