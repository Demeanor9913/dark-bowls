import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { backupFilename, buildBackup, parseBackup } from './backup';
import {
  loadAll,
  loadCharacter,
  loadDays,
  loadSettings,
  replaceAll,
  saveDays,
  saveProgress,
  saveSettings,
} from './db';
import { newCharacter } from '../game/souls';
import { validateSettings } from './settings';
import type { AppData, Day, Settings } from './types';

const settings: Settings = {
  calorieTarget: 2000,
  proteinTarget: 140,
  bandLow: 90,
  bandHigh: 105,
  checkpointTime: '20:00',
  weekStart: 1,
};

const day: Day = {
  date: '2026-11-30',
  calorieTarget: 2000,
  proteinTarget: 140,
  pledged: true,
  bossName: null,
  flasksUsed: 0,
  checkpointDone: true,
  calories: 1950,
  protein: 150,
  outcome: 'onTarget',
  soulsEarned: 350,
  temptationHeld: false,
};

const data: AppData = { settings, days: [day], character: null };

describe('validateSettings', () => {
  it('accepts a sound record', () => {
    expect(validateSettings(settings)).toEqual({ ok: true, value: settings });
  });

  it('strips unknown fields', () => {
    const result = validateSettings({ ...settings, extra: 1 });
    expect(result).toEqual({ ok: true, value: settings });
  });

  it.each([
    ['calorieTarget', 0],
    ['calorieTarget', 1999.5],
    ['calorieTarget', '2000'],
    ['proteinTarget', -1],
    ['bandLow', 101],
    ['bandHigh', 99],
    ['checkpointTime', '24:00'],
    ['checkpointTime', '8pm'],
    ['weekStart', 7],
  ])('rejects %s = %j', (field, value) => {
    const result = validateSettings({ ...settings, [field]: value });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors).toHaveProperty(field);
  });

  it('rejects a band with no width', () => {
    expect(validateSettings({ ...settings, bandLow: 100, bandHigh: 100 }).ok).toBe(false);
  });
});

describe('backup files', () => {
  const now = new Date(2026, 10, 30, 21, 5);

  it('names the file by local date', () => {
    expect(backupFilename(now)).toBe('dark-bowls-backup-2026-11-30.json');
  });

  it('survives a round trip through JSON', () => {
    const parsed = parseBackup(JSON.stringify(buildBackup(data, now)));
    expect(parsed).toEqual({ ok: true, data, exportedAt: now.toISOString() });
  });

  it('writes the current schema', () => {
    expect(buildBackup(data, now).schemaVersion).toBe(3);
  });

  it('reads a backup made before flasks could stack', () => {
    const { flasksUsed: _f, temptationHeld: _t, ...old } = day;
    const v1 = {
      ...buildBackup(data, now),
      schemaVersion: 1,
      days: [
        { ...old, flaskUsed: true },
        { ...old, date: '2026-12-01', flaskUsed: false },
      ],
    };
    const parsed = parseBackup(JSON.stringify(v1));
    expect(parsed.ok && parsed.data.days).toEqual([
      { ...day, flasksUsed: 1 },
      { ...day, date: '2026-12-01', flasksUsed: 0 },
    ]);
  });

  it('reads a step 4 backup, kept before trophies, as it is', () => {
    const kept: AppData = { ...data, character: { ...newCharacter(), bankedSouls: 4500, level: 10 } };
    const v2 = { ...buildBackup(kept, now), schemaVersion: 2 };
    const parsed = parseBackup(JSON.stringify(v2));
    expect(parsed.ok && parsed.data).toEqual(kept);
    expect(parsed.ok && parsed.data.character?.inventory).toEqual([]);
  });

  it('carries boss days and trophies through a backup', () => {
    const won = { id: 'carving-fork', bossName: 'The Long Table', date: '2026-11-30' };
    const withBoss: AppData = {
      ...data,
      days: [{ ...day, bossName: 'The Long Table', soulsEarned: 1050 }],
      character: { ...newCharacter(), bankedSouls: 1050, inventory: [won] },
    };
    const parsed = parseBackup(JSON.stringify(buildBackup(withBoss, now)));
    expect(parsed).toEqual({ ok: true, data: withBoss, exportedAt: now.toISOString() });
  });

  it('accepts an empty app', () => {
    const empty: AppData = { settings: null, days: [], character: null };
    const parsed = parseBackup(JSON.stringify(buildBackup(empty, now)));
    expect(parsed.ok && parsed.data).toEqual(empty);
  });

  it.each([
    ['not JSON', 'the bowl is dry'],
    ['another app', JSON.stringify({ app: 'other', schemaVersion: 1, days: [] })],
    ['a future schema', JSON.stringify({ ...buildBackup(data, now), schemaVersion: 4 })],
    ['three flasks in a day', JSON.stringify({ ...buildBackup(data, now), days: [{ ...day, flasksUsed: 3 }] })],
    ['bad settings', JSON.stringify({ ...buildBackup(data, now), settings: { calorieTarget: -5 } })],
    ['a bad day', JSON.stringify({ ...buildBackup(data, now), days: [{ ...day, date: 'today' }] })],
    ['a repeated day', JSON.stringify({ ...buildBackup(data, now), days: [day, day] })],
    [
      'a damaged trophy',
      JSON.stringify({ ...buildBackup(data, now), character: { ...newCharacter(), inventory: [{ id: 7 }] } }),
    ],
    ['a bad character', JSON.stringify({ ...buildBackup(data, now), character: { level: 3 } })],
  ])('rejects %s', (_name, text) => {
    expect(parseBackup(text).ok).toBe(false);
  });
});

describe('storage', () => {
  it('saves and loads settings', async () => {
    expect(await loadSettings()).toBeNull();
    await saveSettings(settings);
    expect(await loadSettings()).toEqual(settings);
  });

  it('replaces everything on import and reads it back for export', async () => {
    const other: AppData = {
      settings: { ...settings, calorieTarget: 1800 },
      days: [day, { ...day, date: '2026-12-01' }],
      character: null,
    };
    await replaceAll(other);
    expect(await loadAll()).toEqual(other);

    await replaceAll({ settings: null, days: [], character: null });
    expect(await loadAll()).toEqual({ settings: null, days: [], character: null });
  });
});

describe('day storage', () => {
  it('saves days and reads them back', async () => {
    await replaceAll({ settings, days: [], character: null });
    await saveDays([day, { ...day, date: '2026-12-01', outcome: null }]);
    await saveDays([{ ...day, soulsEarned: 0 }]);
    const days = (await loadDays()).sort((a, b) => a.date.localeCompare(b.date));
    expect(days).toEqual([
      { ...day, soulsEarned: 0 },
      { ...day, date: '2026-12-01', outcome: null },
    ]);
  });
});

describe('days kept before step 4', () => {
  it('are read in the current shape', async () => {
    const { flasksUsed: _f, temptationHeld: _t, ...old } = day;
    // Written as an older version of the app wrote them.
    await replaceAll({ settings, days: [{ ...old, flaskUsed: true } as unknown as Day], character: null });
    expect(await loadDays()).toEqual([{ ...day, flasksUsed: 1 }]);
    expect((await loadAll()).days).toEqual([{ ...day, flasksUsed: 1 }]);
  });
});

describe('progress', () => {
  it('saves days and the character together', async () => {
    await replaceAll({ settings, days: [], character: null });
    expect(await loadCharacter()).toBeNull();
    const character = { ...newCharacter(), bankedSouls: 350, unbrokenDays: 1 };
    await saveProgress([day], character);
    expect(await loadCharacter()).toEqual(character);
    expect(await loadDays()).toEqual([day]);
    expect((await loadAll()).character).toEqual(character);
  });
});
