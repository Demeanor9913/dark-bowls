import { validateSettings } from './settings';
import type { AppData, Character, Day } from './types';

export const BACKUP_APP = 'dark-bowls';
export const BACKUP_SCHEMA = 1;

export interface BackupFile extends AppData {
  app: typeof BACKUP_APP;
  schemaVersion: number;
  exportedAt: string;
}

export type ParseResult =
  | { ok: true; data: AppData; exportedAt: string | null }
  | { ok: false; error: string };

export function buildBackup(data: AppData, now: Date): BackupFile {
  return {
    app: BACKUP_APP,
    schemaVersion: BACKUP_SCHEMA,
    exportedAt: now.toISOString(),
    settings: data.settings,
    days: data.days,
    character: data.character,
  };
}

export function backupFilename(now: Date): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `dark-bowls-backup-${y}-${m}-${d}.json`;
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

const OUTCOMES = ['onTarget', 'overflow', 'under', 'unlogged'];

function isDay(v: unknown): v is Day {
  return (
    isObject(v) &&
    typeof v.date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(v.date) &&
    isCount(v.calorieTarget) &&
    isCount(v.proteinTarget) &&
    typeof v.pledged === 'boolean' &&
    (v.bossName === null || typeof v.bossName === 'string') &&
    typeof v.flaskUsed === 'boolean' &&
    typeof v.checkpointDone === 'boolean' &&
    (v.calories === null || isCount(v.calories)) &&
    (v.protein === null || isCount(v.protein)) &&
    (v.outcome === null || (typeof v.outcome === 'string' && OUTCOMES.includes(v.outcome))) &&
    isCount(v.soulsEarned)
  );
}

function isCharacter(v: unknown): v is Character {
  return (
    isObject(v) &&
    isCount(v.bankedSouls) &&
    isCount(v.carriedSouls) &&
    isCount(v.droppedSouls) &&
    isCount(v.level) &&
    isObject(v.stats) &&
    isCount(v.stats.vigour) &&
    isCount(v.stats.strength) &&
    isCount(v.stats.endurance) &&
    isCount(v.stats.faith) &&
    isCount(v.hollowing) &&
    isCount(v.unbrokenDays) &&
    isCount(v.flasksLeft) &&
    Array.isArray(v.inventory)
  );
}

/** Reads the text of a backup file and checks it before anything is overwritten. */
export function parseBackup(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'This file cannot be read. It is not a Dark Bowls backup.' };
  }
  if (!isObject(raw) || raw.app !== BACKUP_APP) {
    return { ok: false, error: 'This file is not a Dark Bowls backup.' };
  }
  if (raw.schemaVersion !== BACKUP_SCHEMA) {
    return { ok: false, error: 'This backup comes from a version this app does not know.' };
  }

  let settings: AppData['settings'] = null;
  if (raw.settings !== null && raw.settings !== undefined) {
    const result = validateSettings(raw.settings);
    if (!result.ok) return { ok: false, error: 'The settings in this backup are damaged.' };
    settings = result.value;
  }

  if (!Array.isArray(raw.days) || !raw.days.every(isDay)) {
    return { ok: false, error: 'The days in this backup are damaged.' };
  }
  const dates = new Set(raw.days.map((d) => d.date));
  if (dates.size !== raw.days.length) {
    return { ok: false, error: 'This backup holds the same day twice.' };
  }

  let character: Character | null = null;
  if (raw.character !== null && raw.character !== undefined) {
    if (!isCharacter(raw.character)) {
      return { ok: false, error: 'The character in this backup is damaged.' };
    }
    character = raw.character;
  }

  return {
    ok: true,
    data: { settings, days: raw.days, character },
    exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : null,
  };
}
