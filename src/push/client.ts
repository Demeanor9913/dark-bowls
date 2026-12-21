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
  type BellKind,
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
/**
 * The first message of each launch is always sent, even if unchanged, so a
 * device the bell-tower has let go (or lost) is hung again the next time the
 * app opens, rather than only when a flag changes.
 */
let sentThisLaunch = false;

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
  if (!force && sentThisLaunch && text === local.sent) return 'ok';
  const res = await call('PUT', `/devices/${local.deviceId}`, message);
  if (!res) return 'unreachable';
  if (!res.ok) return 'refused';
  sentThisLaunch = true;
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

/** What the bell-tower holds for this device: see worker/src/tower.ts. */
export interface TowerStatus {
  known: boolean;
  now: { date: string; time: string };
  prefs?: BellPrefs;
  kitchen?: string;
  today?: DayFlags | null;
  next?: { kind: BellKind; time: string; date: string | null; today: string }[];
  rung?: BellKind[];
  /** Bells the push service refused today (a 400): not tried again until tomorrow. */
  stopped?: BellKind[];
  soon?: number | null;
  soonKind?: BellKind | null;
  log: { at: number; kind: string; why: string; topic?: string; result: string; status?: number; reason?: string }[];
}

export type StatusReply =
  | { kind: 'ok'; status: TowerStatus; subscribed: boolean }
  | { kind: 'unreachable' }
  | { kind: 'off' };

async function fetchStatus(id: string): Promise<TowerStatus | null> {
  const res = await call('GET', `/devices/${id}`);
  if (!res?.ok) return null;
  try {
    return (await res.json()) as TowerStatus;
  } catch {
    return null;
  }
}

/**
 * Asks the bell-tower what it holds for this device. If it has let the device
 * go while this phone is still subscribed, the device is hung again first.
 */
export async function towerStatus(): Promise<StatusReply> {
  const id = readLocal().deviceId;
  if (!id || support() !== 'ready') return { kind: 'off' };
  let status = await fetchStatus(id);
  if (!status) return { kind: 'unreachable' };
  const sub = await subscription();
  if (!status.known && sub && Notification.permission === 'granted') {
    if ((await sync(true)) === 'ok') status = (await fetchStatus(id)) ?? status;
  }
  return { kind: 'ok', status, subscribed: sub !== null && Notification.permission === 'granted' };
}

/** The bells "Ring in 2 minutes" can ask for. */
export type SoonKind = Extract<BellKind, 'kitchen' | 'nudge'>;

/** "Ring in 2 minutes": the bell-tower sends a real bell (the kitchen, or the late one) from its next cron runs. */
export async function ringSoon(kind: SoonKind = 'kitchen'): Promise<{ at: number } | 'unreachable' | 'failed'> {
  const synced = await sync(true);
  if (synced === 'unreachable') return 'unreachable';
  const id = readLocal().deviceId;
  if (!id) return 'failed';
  const res = await call('POST', `/devices/${id}/soon`, { kind });
  if (!res) return 'unreachable';
  if (!res.ok) return 'failed';
  try {
    const { at } = (await res.json()) as { at?: unknown };
    return typeof at === 'number' ? { at } : 'failed';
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
