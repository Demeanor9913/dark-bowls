// Which stings play for a result banner, and when. Pure, so it can be tested.

import type { Verdict } from '../game/rules';

export type StingName =
  | 'pledge'
  | 'kitchen'
  | 'held'
  | 'overflow'
  | 'under'
  | 'boss'
  | 'level'
  | 'resisted';

export interface Cue {
  sting: StingName;
  /** Seconds after the banner opens. */
  at: number;
}

/**
 * The banner's own sting as its title fades in; a beaten boss takes the place
 * of the plain "held" sting. A level gained follows as the soul lines appear.
 */
export function bannerCues(v: Verdict): Cue[] {
  const cues: Cue[] = [];
  const opening: StingName = v.boss?.beaten ? 'boss' : v.outcome === 'onTarget' ? 'held' : v.outcome;
  cues.push({ sting: opening, at: 0.4 });
  if (v.level.after > v.level.before) cues.push({ sting: 'level', at: v.boss?.beaten ? 3.4 : 2.6 });
  return cues;
}
