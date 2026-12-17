// The browser side of the bells: permission, the push subscription, and the
// few small calls to the Worker. Every call is best effort with a short
// timeout. If the Worker cannot be reached, nothing else in the app waits on
// it or changes; the bells simply catch up the next time it answers.

import { readInstallContext } from '../ui/install';
import {
  BELLS_KEY,
  deviceMessage,
  keyBytes,
  newDeviceId,
  parseBellsLocal,
  type BellPrefs,
  type BellsLocal,
  type DayFlags,
} from './bells';

/** Set at build time by the deploy workflow; empty when there is no Worker. */
const TOWER = String(import.meta.env.VITE_PUSH_URL ?? '').replace(/\/+$/, '');
const TIMEOUT_MS = 8000;

export type Support = 'unconfigured' | 'homeScreen' | 'unsupported' | 'ready';
export type Status = 'denied' | 'off' | 'on';
export type Reply = 'ok' | 'unreachable' | 'refused';

function readLocal(): BellsLocal {
  try {
    return parseBellsLocal(window.localStorage.getItem(BELLS_KEY));
  } catch {
    return parseBellsLocal(null);
  }
}

function writeLocal(local: BellsLocal): void {
  try {
    window.localStorage.setItem(BELLS_KEY, JSON.stringify(local));
  } catch {
    // Private browsing: bells need the Home Screen app anyway.
  }
}

async function call(method: string, path: string, body?: unknown): Promise<Response | null> {
  if (!TOWER) return null;
  try {
    return await fetch(`${TOWER}${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    });
  } catch {
    return null;
  }
}

export function support(): Support {
  if (!TOWER) return 'unconfigured';
  const ok = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if (ok) return 'ready';
  const c = readInstallContext();
  // On an iPhone, push is offered only to the app opened from the Home Screen.
  return c.appleTouch && !c.standalone && !c.displayStandalone ? 'homeScreen' : 'unsupported';
}

async function registration(): Promise<ServiceWorkerRegistration | null> {
  try {
    // getRegistration (not .ready) so a page with no worker, as in development, never hangs.
    return (await navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL)) ?? null;
  } catch {
    return null;
  }
}

async function subscription(): Promise<PushSubscription | null> {
  const reg = await registration();
  try {
    return (await reg?.pushManager.getSubscription()) ?? null;
  } catch {
    return null;
  }
}

/** The latest day flags and kitchen time, given by the app each time it reads its records. */
let latest: { today: DayFlags; kitchen: string } | null = null;

export function prefs(): BellPrefs {
  return readLocal().prefs;
}

export async function status(): Promise<Status> {
  if (support() !== 'ready') return 'off';
  if (Notification.permission === 'denied') return 'denied';
  const local = readLocal();
  if (Notification.permission !== 'granted' || !local.deviceId) return 'off';
  const sub = await subscription();
  if (!sub) return 'off';
  // A subscription made for an older Worker key is renewed by allowing again.
  return local.key && !sameKey(sub, local.key) ? 'off' : 'on';
}

/** Fetches and keeps the Worker's public key, so the permission tap can subscribe at once. */
export async function prepare(): Promise<void> {
  if (support() !== 'ready') return;
  const res = await call('GET', '/key');
  if (!res?.ok) return;
  try {
    const { publicKey } = (await res.json()) as { publicKey?: unknown };
    if (typeof publicKey === 'string' && publicKey !== readLocal().key) {
      writeLocal({ ...readLocal(), key: publicKey, sent: null });
    }
  } catch {
    // Keep what we had.
  }
}

function sameKey(sub: PushSubscription, key: string): boolean {
  const had = sub.options?.applicationServerKey;
  if (!had) return true;
  const a = new Uint8Array(had);
  const b = keyBytes(key);
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

export type EnableResult = 'on' | 'denied' | 'dismissed' | 'unreachable' | 'failed';

/** Asks permission (this must run inside the tap), subscribes, and tells the Worker. */
export async function enable(): Promise<EnableResult> {
  if (support() !== 'ready') return 'failed';
  // Ask first, before anything else is awaited, while the tap still counts.
  const permission = await Notification.requestPermission();
  if (permission === 'denied') return 'denied';
  if (permission !== 'granted') return 'dismissed';

  let local = readLocal();
  if (!local.key) {
    await prepare();
    local = readLocal();
  }
  if (!local.key) return 'unreachable';

  const reg = await registration();
  if (!reg) return 'failed';
  try {
    let sub = await reg.pushManager.getSubscription();
    if (sub && !sameKey(sub, local.key)) {
      await sub.unsubscribe();
      sub = null;
    }
    sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(local.key) });
  } catch {
    return 'failed';
  }
  const deviceId = local.deviceId ?? newDeviceId(crypto.getRandomValues(new Uint8Array(24)));
  writeLocal({ ...local, deviceId, sent: null });
  return (await sync()) === 'unreachable' ? 'unreachable' : 'on';
}

/**
 * Tells the Worker the day's done flags, toggles and kitchen time, if they
 * changed since it last heard. Quietly does nothing when bells are off.
 */
export async function sync(force = false): Promise<Reply | 'off'> {
  const local = readLocal();
  if (!latest || !local.deviceId || support() !== 'ready' || Notification.permission !== 'granted') return 'off';
  const sub = await subscription();
  if (!sub) return 'off';
  const message = deviceMessage(sub.toJSON(), local.prefs, latest.kitchen, latest.today);
  const text = JSON.stringify(message);
  if (!force && text === local.sent) return 'ok';
  const res = await call('PUT', `/devices/${local.deviceId}`, message);
  if (!res) return 'unreachable';
  if (!res.ok) return 'refused';
  writeLocal({ ...readLocal(), sent: text });
  return 'ok';
}

/** Called by the app whenever it has read its records. */
export function update(today: DayFlags, kitchen: string): void {
  latest = { today, kitchen };
  void sync().catch(() => undefined);
}

/** Tries again, for when the phone comes back online or the app to the front. */
export function retry(): void {
  void sync().catch(() => undefined);
}

export async function setPrefs(next: BellPrefs): Promise<Reply | 'off'> {
  writeLocal({ ...readLocal(), prefs: next });
  return sync();
}

export async function test(): Promise<'sent' | 'wait' | 'gone' | 'unreachable' | 'failed'> {
  // Make sure the Worker knows this device first.
  const synced = await sync(true);
  if (synced === 'unreachable') return 'unreachable';
  const id = readLocal().deviceId;
  if (!id) return 'failed';
  const res = await call('POST', `/devices/${id}/test`);
  if (!res) return 'unreachable';
  if (res.status === 429) return 'wait';
  try {
    const { result } = (await res.json()) as { result?: string };
    if (result === 'gone') {
      // The push service has withdrawn this subscription; start afresh.
      await disable();
      return 'gone';
    }
    return result === 'sent' ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}

/** Stops the bells on this device. The Worker is told if it can be reached. */
export async function disable(): Promise<void> {
  const local = readLocal();
  try {
    await (await subscription())?.unsubscribe();
  } catch {
    // Already gone.
  }
  if (local.deviceId) await call('DELETE', `/devices/${local.deviceId}`);
  writeLocal({ ...local, deviceId: null, sent: null });
}
