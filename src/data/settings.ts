import type { Settings } from './types';

export type SettingsField = keyof Settings;
export type SettingsErrors = Partial<Record<SettingsField, string>>;

export type SettingsResult =
  | { ok: true; value: Settings }
  | { ok: false; errors: SettingsErrors };

// Limits are only there to catch typing slips, not to steer the user.
export const limits = {
  calorieTarget: { min: 1, max: 20000 },
  proteinTarget: { min: 1, max: 1000 },
  bandLow: { min: 50, max: 100 },
  bandHigh: { min: 100, max: 150 },
} as const;

function wholeInRange(v: unknown, min: number, max: number): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
}

const range = (r: { min: number; max: number }) =>
  `A whole number, ${r.min.toLocaleString('en-GB')} to ${r.max.toLocaleString('en-GB')}.`;

/** Checks a candidate settings record, from the form or from a backup file. */
export function validateSettings(input: unknown): SettingsResult {
  if (typeof input !== 'object' || input === null) {
    return { ok: false, errors: { calorieTarget: 'Settings are missing.' } };
  }
  const s = input as Record<string, unknown>;
  const errors: SettingsErrors = {};

  if (!wholeInRange(s.calorieTarget, limits.calorieTarget.min, limits.calorieTarget.max)) {
    errors.calorieTarget = range(limits.calorieTarget);
  }
  if (!wholeInRange(s.proteinTarget, limits.proteinTarget.min, limits.proteinTarget.max)) {
    errors.proteinTarget = range(limits.proteinTarget);
  }
  if (!wholeInRange(s.bandLow, limits.bandLow.min, limits.bandLow.max)) {
    errors.bandLow = range(limits.bandLow);
  }
  if (!wholeInRange(s.bandHigh, limits.bandHigh.min, limits.bandHigh.max)) {
    errors.bandHigh = range(limits.bandHigh);
  }
  if (!errors.bandLow && !errors.bandHigh && s.bandLow === s.bandHigh) {
    errors.bandHigh = 'The band needs some room. Raise the top or lower the floor.';
  }
  if (typeof s.checkpointTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(s.checkpointTime)) {
    errors.checkpointTime = 'A time, such as 20:00.';
  }
  if (!wholeInRange(s.weekStart, 0, 6)) {
    errors.weekStart = 'Choose a day.';
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      calorieTarget: s.calorieTarget as number,
      proteinTarget: s.proteinTarget as number,
      bandLow: s.bandLow as number,
      bandHigh: s.bandHigh as number,
      checkpointTime: s.checkpointTime as string,
      weekStart: s.weekStart as number,
    },
  };
}
