// The three stored records from SPEC.md.

export interface Settings {
  /** kcal per day. Set by the user; never suggested by the app. */
  calorieTarget: number;
  /** Grams per day. */
  proteinTarget: number;
  /** Bottom of the band, as a percent of the calorie target (e.g. 90). */
  bandLow: number;
  /** Top of the band, as a percent of the calorie target (e.g. 105). */
  bandHigh: number;
  /** Evening checkpoint, 24-hour HH:MM. */
  checkpointTime: string;
  /** 0 = Sunday … 6 = Saturday. */
  weekStart: number;
}

export type Outcome = 'onTarget' | 'overflow' | 'under' | 'unlogged';

export interface Day {
  /** Local calendar date, YYYY-MM-DD. The record's key. */
  date: string;
  /** Targets are copied in at pledge time so each day keeps what it was judged against. */
  calorieTarget: number;
  proteinTarget: number;
  pledged: boolean;
  bossName: string | null;
  /** Flask charges raised on this day, 0 to 2. Each lifts the brim; they add together. */
  flasksUsed: number;
  checkpointDone: boolean;
  calories: number | null;
  protein: number | null;
  outcome: Outcome | null;
  soulsEarned: number;
  /** Whether "I held" was chosen in the temptation cell this day (rewarded once a day). */
  temptationHeld: boolean;
}

export interface Stats {
  vigour: number;
  strength: number;
  endurance: number;
  faith: number;
}

/** A trophy taken from a beaten boss. The item itself is looked up by id in src/game/trophies.ts. */
export interface TrophyWon {
  id: string;
  /** The boss it was taken from, as it was named on the day. */
  bossName: string;
  /** The boss day, YYYY-MM-DD. */
  date: string;
}

/** Level, stats and hollowing are worked out from the days and banked souls; these are a stored copy. */
export interface Character {
  bankedSouls: number;
  carriedSouls: number;
  droppedSouls: number;
  level: number;
  stats: Stats;
  hollowing: number;
  unbrokenDays: number;
  flasksLeft: number;
  /** Trophies won from bosses, oldest first. */
  inventory: TrophyWon[];
}

/** Everything the app stores. Also the payload of a backup file. */
export interface AppData {
  settings: Settings | null;
  days: Day[];
  character: Character | null;
}
