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

  /** Flasks refill on the first day of the week (Settings: week begins). */
  flasks: { perWeek: 2, extraPercentOfTarget: 20 },

  boss: { rewardMultiplier: 3 },

  /** Souls to reach the next level = levelCostBase × current level. */
  levelCostBase: 100,

  hollowing: { min: 0, max: 5, perUnloggedDay: 1, perCheckIn: -1 },
} as const;
