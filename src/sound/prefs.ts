// The two sound toggles. A choice for this device, kept apart from the game's
// records: it is not in the Settings record or in backups, so turning sound on
// or off never touches stored days.

export interface SoundPrefs {
  /** Short stings on the pledge, closing the kitchen, banners, bosses, levels and "I held". */
  stings: boolean;
  /** The quiet ambient drone while the app is open. */
  drone: boolean;
}

export const SOUND_KEY = 'dark-bowls.sound';

/** Both off until the bearer turns them on. */
export const SILENT: SoundPrefs = { stings: false, drone: false };

/** Reads stored toggles; anything missing or malformed counts as off. */
export function parseSoundPrefs(text: string | null): SoundPrefs {
  if (!text) return SILENT;
  try {
    const value: unknown = JSON.parse(text);
    if (typeof value !== 'object' || value === null) return SILENT;
    const v = value as Record<string, unknown>;
    return { stings: v.stings === true, drone: v.drone === true };
  } catch {
    return SILENT;
  }
}

export function loadSoundPrefs(): SoundPrefs {
  try {
    return parseSoundPrefs(window.localStorage.getItem(SOUND_KEY));
  } catch {
    return SILENT;
  }
}

export function saveSoundPrefs(prefs: SoundPrefs): void {
  try {
    window.localStorage.setItem(SOUND_KEY, JSON.stringify(prefs));
  } catch {
    // Private browsing may refuse; the choice then lasts until the app closes.
  }
}
