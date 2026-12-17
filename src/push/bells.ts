// The bells (push notifications) as the app sees them. Pure, so it is
// unit-tested. The browser side is in client.ts.
//
// The app tells the Worker only three done flags for the day, the toggles and
// the kitchen time. Never calories, protein or souls.

import type { Day } from '../data/types';
import type { DateKey } from '../game/dates';

export type BellKind = 'pledge' | 'kitchen' | 'nudge';
export const BELL_KINDS: BellKind[] = ['pledge', 'kitchen', 'nudge'];
export type BellPrefs = Record<BellKind, boolean>;

/** The fixed hours, in Europe/London time. The kitchen bell follows Settings. */
export const PLEDGE_TIME = '06:30';
export const NUDGE_TIME = '21:30';

export interface DayFlags {
  date: DateKey;
  pledged: boolean;
  closed: boolean;
  rested: boolean;
}

/** The day's done flags: all the Worker ever learns about a day. */
export function flagsFor(days: Day[], date: DateKey): DayFlags {
  const day = days.find((d) => d.date === date);
  return {
    date,
    pledged: day?.pledged === true,
    closed: day?.checkpointDone === true,
    rested: day?.outcome != null,
  };
}

/** What this device keeps, in local storage. Not in the Settings record or in backups. */
export interface BellsLocal {
  /** Random, made when bells are first allowed. Also the device's key at the Worker. */
  deviceId: string | null;
  prefs: BellPrefs;
  /** The Worker's public VAPID key, kept so the permission tap need not wait on the network. */
  key: string | null;
  /** The last message the Worker accepted, so an unchanged one is not sent again. */
  sent: string | null;
}

export const BELLS_KEY = 'dark-bowls.bells';
export const ALL_ON: BellPrefs = { pledge: true, kitchen: true, nudge: true };
export const EMPTY: BellsLocal = { deviceId: null, prefs: ALL_ON, key: null, sent: null };

const str = (v: unknown) => (typeof v === 'string' && v.length > 0 ? v : null);

export function parseBellsLocal(text: string | null): BellsLocal {
  if (!text) return EMPTY;
  try {
    const v = JSON.parse(text) as Record<string, unknown> | null;
    if (typeof v !== 'object' || v === null) return EMPTY;
    const p = (typeof v.prefs === 'object' && v.prefs !== null ? v.prefs : {}) as Record<string, unknown>;
    return {
      deviceId: str(v.deviceId),
      prefs: { pledge: p.pledge !== false, kitchen: p.kitchen !== false, nudge: p.nudge !== false },
      key: str(v.key),
      sent: str(v.sent),
    };
  } catch {
    return EMPTY;
  }
}

/** The message for the Worker. */
export interface DeviceMessage {
  subscription: unknown;
  prefs: BellPrefs;
  kitchen: string;
  today: DayFlags;
}

export function deviceMessage(
  subscription: unknown,
  prefs: BellPrefs,
  kitchen: string,
  today: DayFlags,
): DeviceMessage {
  return { subscription, prefs, kitchen, today };
}

/** A new device id: 24 random bytes as base64url (32 characters). */
export function newDeviceId(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const b64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** Where a tapped notification may lead: the app's own routes only. */
export function safePath(path: unknown): string {
  return typeof path === 'string' && /^#\/[\w/-]*$/.test(path) ? path : '#/';
}
