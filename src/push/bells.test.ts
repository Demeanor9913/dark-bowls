import { describe, expect, it } from 'vitest';
import type { Day } from '../data/types';
import { deviceMessage, flagsFor, keyBytes, newDeviceId, parseBellsLocal, safePath } from './bells';

const day = (over: Partial<Day>): Day => ({
  date: '2026-12-17',
  calorieTarget: 2000,
  proteinTarget: 150,
  pledged: false,
  bossName: null,
  flasksUsed: 0,
  checkpointDone: false,
  calories: null,
  protein: null,
  outcome: null,
  soulsEarned: 0,
  temptationHeld: false,
  ...over,
});

describe('the day flags', () => {
  it('are all false for a day not begun', () => {
    expect(flagsFor([], '2026-12-17')).toEqual({ date: '2026-12-17', pledged: false, closed: false, rested: false });
  });

  it('follow the pledge, the closed kitchen and the check-in', () => {
    const days = [
      day({ pledged: true, checkpointDone: true, outcome: 'overflow', calories: 2600, protein: 90, soulsEarned: 0 }),
    ];
    expect(flagsFor(days, '2026-12-17')).toEqual({ date: '2026-12-17', pledged: true, closed: true, rested: true });
  });

  it('never carry calories, protein, souls or a boss to the Worker', () => {
    const days = [day({ pledged: true, calories: 1900, protein: 160, soulsEarned: 350, bossName: 'The Feast' })];
    const text = JSON.stringify(
      deviceMessage({ endpoint: 'x' }, { pledge: true, kitchen: true, nudge: true }, '20:00', flagsFor(days, '2026-12-17')),
    );
    expect(text).not.toMatch(/1900|160|350|Feast|calor|protein|soul/i);
  });
});

describe('what this device keeps', () => {
  it('starts with every bell on and no device', () => {
    expect(parseBellsLocal(null)).toEqual({
      deviceId: null,
      prefs: { pledge: true, kitchen: true, nudge: true },
      key: null,
      sent: null,
    });
    expect(parseBellsLocal('not json').deviceId).toBeNull();
  });

  it('keeps toggles turned off', () => {
    const local = parseBellsLocal(JSON.stringify({ deviceId: 'abc', prefs: { kitchen: false } }));
    expect(local.deviceId).toBe('abc');
    expect(local.prefs).toEqual({ pledge: true, kitchen: false, nudge: true });
  });
});

describe('helpers', () => {
  it('makes a device id the Worker accepts', () => {
    const id = newDeviceId(new Uint8Array(24).fill(251));
    expect(id).toMatch(/^[A-Za-z0-9_-]{32}$/);
  });

  it('reads a base64url key', () => {
    expect([...keyBytes('-_8')]).toEqual([251, 255]);
  });

  it('opens only the app’s own routes', () => {
    expect(safePath('#/pledge')).toBe('#/pledge');
    expect(safePath('#/rest/2026-12-17')).toBe('#/rest/2026-12-17');
    expect(safePath('https://example.org')).toBe('#/');
    expect(safePath('#/x"><script>')).toBe('#/');
    expect(safePath(undefined)).toBe('#/');
  });
});
