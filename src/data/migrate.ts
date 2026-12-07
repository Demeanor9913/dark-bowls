// Older records are brought up to the current shape as they are read, so data
// kept by earlier versions of the app keeps working.
//
// Day, before step 4: flaskUsed (boolean), no temptationHeld.
// Day, from step 4:   flasksUsed (0 to 2), temptationHeld (boolean).

import type { Day } from './types';

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Returns the day in the current shape. Anything it cannot read is passed on for validation to refuse. */
export function upgradeDay(raw: unknown): unknown {
  if (!isObject(raw)) return raw;
  const { flaskUsed, ...rest } = raw;
  const out: Record<string, unknown> = { ...rest };
  if (out.flasksUsed === undefined) {
    out.flasksUsed = flaskUsed === true ? 1 : flaskUsed === false || flaskUsed === undefined ? 0 : flaskUsed;
  }
  if (out.temptationHeld === undefined) out.temptationHeld = false;
  return out;
}

export const upgradeDays = (days: unknown[]): Day[] => days.map(upgradeDay) as Day[];
