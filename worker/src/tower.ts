// The bell-tower: everything the one Durable Object does, written against a
// small storage interface so it can be tested without Cloudflare.
//
// Stored keys:
//   "vapid"         the sender's key pair, made on first use and never shown
//   "device:<id>"   one subscribed device: its push subscription, its toggles,
//                   the kitchen time and the day's done flags
//   "rung:<id>"     which bells have rung for that device today

import {
  DEFAULT_KITCHEN,
  dueBells,
  isTime,
  KINDS,
  londonClock,
  markRung,
  type DayFlags,
  type Kind,
  type Prefs,
  type Rung,
} from './bells';
import { isPushEndpoint, makeVapidKeys, type PushSubscriptionJson, type SendResult, type VapidKeys } from './webpush';
import type { NoteKind } from './words';

export interface Store {
  get<T>(key: string): Promise<T | undefined>;
  put<T>(key: string, value: T): Promise<void>;
  delete(key: string): Promise<boolean>;
  list<T>(options: { prefix: string }): Promise<Map<string, T>>;
}

export type Send = (sub: PushSubscriptionJson, kind: NoteKind, keys: VapidKeys) => Promise<SendResult>;

export interface Device {
  subscription: PushSubscriptionJson;
  prefs: Prefs;
  kitchen: string;
  today: DayFlags | null;
  /** When the app last spoke for this device (ms). The longest silent is let go first. */
  seen: number;
  lastTest?: number;
}

/** A handful of devices at most: one bearer, a phone and perhaps a desk. */
export const MAX_DEVICES = 6;
export const TEST_GAP_MS = 15_000;
const MAX_BODY = 4096;

const DEVICE_ID = /^[A-Za-z0-9_-]{22,64}$/;

export function isDeviceId(id: string): boolean {
  return DEVICE_ID.test(id);
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

const bool = (v: unknown) => v === true;

/** Reads the app's message. Anything beyond done flags and toggles is ignored. */
export function readDevice(value: unknown): Omit<Device, 'seen'> | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;

  const sub = v.subscription as Record<string, unknown> | undefined;
  const keys = sub?.keys as Record<string, unknown> | undefined;
  if (
    typeof sub?.endpoint !== 'string' ||
    sub.endpoint.length > 1024 ||
    !isPushEndpoint(sub.endpoint) ||
    typeof keys?.p256dh !== 'string' ||
    typeof keys.auth !== 'string' ||
    !/^[A-Za-z0-9_-]{80,100}$/.test(keys.p256dh) ||
    !/^[A-Za-z0-9_-]{16,32}$/.test(keys.auth)
  ) {
    return null;
  }

  const p = (v.prefs ?? {}) as Record<string, unknown>;
  const prefs = Object.fromEntries(KINDS.map((k) => [k, bool(p[k])])) as Prefs;

  const t = v.today as Record<string, unknown> | null | undefined;
  const today: DayFlags | null =
    t && typeof t.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.date)
      ? { date: t.date, pledged: bool(t.pledged), closed: bool(t.closed), rested: bool(t.rested) }
      : null;

  return {
    subscription: { endpoint: sub.endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } },
    prefs,
    kitchen: isTime(v.kitchen) ? v.kitchen : DEFAULT_KITCHEN,
    today,
  };
}

export class Tower {
  constructor(
    private store: Store,
    private send: Send,
    private now: () => number = Date.now,
  ) {}

  async keys(): Promise<VapidKeys> {
    const kept = await this.store.get<VapidKeys>('vapid');
    if (kept) return kept;
    const made = await makeVapidKeys();
    await this.store.put('vapid', made);
    return made;
  }

  async handle(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === '/key' && request.method === 'GET') {
      return json({ publicKey: (await this.keys()).publicKey });
    }

    const m = /^\/devices\/([^/]+)(\/test)?$/.exec(path);
    if (!m || !isDeviceId(m[1]!)) return json({ error: 'Not found.' }, 404);
    const id = m[1]!;

    if (m[2]) {
      if (request.method !== 'POST') return json({ error: 'Not allowed.' }, 405);
      return this.test(id);
    }
    if (request.method === 'PUT') return this.put(id, request);
    if (request.method === 'DELETE') {
      await this.forget(id);
      return json({ ok: true });
    }
    return json({ error: 'Not allowed.' }, 405);
  }

  private async put(id: string, request: Request): Promise<Response> {
    const text = await request.text();
    if (text.length > MAX_BODY) return json({ error: 'Too large.' }, 413);
    let value: unknown;
    try {
      value = JSON.parse(text);
    } catch {
      return json({ error: 'Not JSON.' }, 400);
    }
    const read = readDevice(value);
    if (!read) return json({ error: 'Not a push subscription.' }, 400);

    const key = `device:${id}`;
    const before = await this.store.get<Device>(key);
    if (!before) await this.makeRoom();
    await this.store.put<Device>(key, { ...read, seen: this.now(), lastTest: before?.lastTest });
    return json({ ok: true });
  }

  /** Lets the longest-silent devices go, so a new one fits. */
  private async makeRoom(): Promise<void> {
    const devices = [...(await this.store.list<Device>({ prefix: 'device:' })).entries()];
    if (devices.length < MAX_DEVICES) return;
    devices.sort((a, b) => a[1].seen - b[1].seen);
    for (const [key] of devices.slice(0, devices.length - MAX_DEVICES + 1)) {
      await this.forget(key.slice('device:'.length));
    }
  }

  private async forget(id: string): Promise<void> {
    await this.store.delete(`device:${id}`);
    await this.store.delete(`rung:${id}`);
  }

  private async test(id: string): Promise<Response> {
    const key = `device:${id}`;
    const device = await this.store.get<Device>(key);
    if (!device) return json({ result: 'unknown' }, 404);
    const now = this.now();
    if (device.lastTest && now - device.lastTest < TEST_GAP_MS) return json({ result: 'wait' }, 429);
    await this.store.put<Device>(key, { ...device, lastTest: now });
    const result = await this.send(device.subscription, 'test', await this.keys());
    if (result === 'gone') await this.forget(id);
    return json({ result });
  }

  /** Run each minute: rings every bell that is due, on every device. */
  async tick(): Promise<{ rung: number }> {
    const devices = await this.store.list<Device>({ prefix: 'device:' });
    if (devices.size === 0) return { rung: 0 };
    const clock = londonClock(new Date(this.now()));
    let count = 0;
    let keys: VapidKeys | null = null;

    for (const [key, device] of devices) {
      const id = key.slice('device:'.length);
      const rung = (await this.store.get<Rung>(`rung:${id}`)) ?? null;
      const due = dueBells(clock, device.prefs, device.kitchen, device.today, rung);
      if (due.length === 0) continue;
      keys ??= await this.keys();

      const sent: Kind[] = [];
      let gone = false;
      for (const kind of due) {
        const result = await this.send(device.subscription, kind, keys);
        if (result === 'sent') sent.push(kind);
        if (result === 'gone') {
          gone = true;
          break;
        }
        // A failure is tried again next minute, until the bell is too late to matter.
      }
      if (gone) {
        await this.forget(id);
        continue;
      }
      if (sent.length > 0) {
        await this.store.put(`rung:${id}`, markRung(rung, clock.date, sent));
        count += sent.length;
      }
    }
    return { rung: count };
  }
}

