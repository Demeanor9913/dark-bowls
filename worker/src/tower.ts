// The bell-tower: everything the one Durable Object does, written against a
// small storage interface so it can be tested without Cloudflare.
//
// Stored keys:
//   "vapid"         the sender's key pair, made on first use and never shown
//   "device:<id>"   one subscribed device: its push subscription, its toggles,
//                   the kitchen time and the day's done flags
//   "rung:<id>"     which bells have rung for that device today
//   "tried:<id>"    when each bell last failed today, so it is retried gently,
//                   and which the push service refused, so they stop for the day
//   "soon:<id>"     a bell asked for with "Ring in 2 minutes" (kitchen or late)
//   "log:<id>"      the device's last ten send attempts, kept even if it is let go

import {
  DEFAULT_KITCHEN,
  dueBells,
  isTime,
  KINDS,
  londonClock,
  markRung,
  markStopped,
  markTried,
  nextRings,
  type DayFlags,
  type Kind,
  type Prefs,
  type Rung,
  type Tried,
} from './bells';
import { isPushEndpoint, makeVapidKeys, type PushSubscriptionJson, type SendReport, type VapidKeys } from './webpush';
import { topicFor, type NoteKind } from './words';

export interface Store {
  get<T>(key: string): Promise<T | undefined>;
  put<T>(key: string, value: T): Promise<void>;
  delete(key: string): Promise<boolean>;
  list<T>(options: { prefix: string }): Promise<Map<string, T>>;
}

export type Send = (sub: PushSubscriptionJson, kind: NoteKind, keys: VapidKeys) => Promise<SendReport>;

/** Why a bell was sent: at its hour, by "Ring in 2 minutes", or by "Send a test". */
export type Why = 'scheduled' | 'soon' | 'test';

/** One send attempt, as the status panel shows it. */
export interface Attempt {
  /** When it was tried (ms). */
  at: number;
  kind: NoteKind;
  why: Why;
  /** The Topic header it went out with, so a refusal can be read against it. */
  topic: string;
  result: SendReport['result'];
  status?: number;
  reason?: string;
}

export const LOG_LENGTH = 10;
/** "Ring in 2 minutes". */
export const SOON_MS = 2 * 60_000;
/** The bells "Ring in 2 minutes" can ring. Dawn is left out: it is tested by "Send a test" well enough. */
export const SOON_KINDS: Kind[] = ['kitchen', 'nudge'];

/** A bell asked for with "Ring in 2 minutes". Kept before the late bell could be asked for, kind was always the kitchen. */
interface Soon {
  at: number;
  kind?: Kind;
}
/** A ring asked for but missed (no cron run) is dropped after this long. */
const SOON_LATE_MS = 15 * 60_000;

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

    const m = /^\/devices\/([^/]+)(\/test|\/soon)?$/.exec(path);
    if (!m || !isDeviceId(m[1]!)) return json({ error: 'Not found.' }, 404);
    const id = m[1]!;

    if (m[2]) {
      if (request.method !== 'POST') return json({ error: 'Not allowed.' }, 405);
      return m[2] === '/test' ? this.test(id) : this.soon(id, request);
    }
    if (request.method === 'GET') return this.status(id);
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

  /** Lets a device go. Its log is kept when the push service withdrew it, so the panel can say why. */
  private async forget(id: string, keepLog = false): Promise<void> {
    await this.store.delete(`device:${id}`);
    await this.store.delete(`rung:${id}`);
    await this.store.delete(`tried:${id}`);
    await this.store.delete(`soon:${id}`);
    if (!keepLog) await this.store.delete(`log:${id}`);
  }

  /** Sends one bell and writes the attempt to the device's log. Never throws. */
  private async attempt(id: string, device: Device, kind: NoteKind, why: Why, keys: VapidKeys): Promise<SendReport> {
    let report: SendReport;
    try {
      report = await this.send(device.subscription, kind, keys);
    } catch (e) {
      report = { result: 'failed', reason: (e instanceof Error ? e.message : String(e)).slice(0, 120) };
    }
    const entry: Attempt = { at: this.now(), kind, why, topic: topicFor(kind), result: report.result };
    if (report.status !== undefined) entry.status = report.status;
    if (report.reason !== undefined) entry.reason = report.reason;
    const log = (await this.store.get<Attempt[]>(`log:${id}`)) ?? [];
    await this.store.put(`log:${id}`, [entry, ...log].slice(0, LOG_LENGTH));
    return report;
  }

  /** What the tower holds for one device, for the app's status panel. */
  private async status(id: string): Promise<Response> {
    const device = await this.store.get<Device>(`device:${id}`);
    const log = (await this.store.get<Attempt[]>(`log:${id}`)) ?? [];
    const clock = londonClock(new Date(this.now()));
    const now = { date: clock.date, time: `${pad(Math.floor(clock.minutes / 60))}:${pad(clock.minutes % 60)}` };
    if (!device) return json({ known: false, now, log });
    const rung = (await this.store.get<Rung>(`rung:${id}`)) ?? null;
    const tried = (await this.store.get<Tried>(`tried:${id}`)) ?? null;
    const soon = (await this.store.get<Soon>(`soon:${id}`)) ?? null;
    return json({
      known: true,
      now,
      prefs: device.prefs,
      kitchen: device.kitchen,
      today: device.today,
      next: nextRings(clock, device.prefs, device.kitchen, device.today, rung, tried),
      rung: rung?.date === clock.date ? rung.kinds : [],
      stopped: tried?.date === clock.date ? (tried.stopped ?? []) : [],
      soon: soon?.at ?? null,
      soonKind: soon ? (soon.kind ?? 'kitchen') : null,
      seen: device.seen,
      log,
    });
  }

  /**
   * "Ring in 2 minutes": a real bell, sent by the minute's cron run like any
   * other. The body may name the bell ({"kind": "nudge"}); with none, it is
   * the kitchen, as before.
   */
  private async soon(id: string, request: Request): Promise<Response> {
    const text = await request.text();
    if (text.length > MAX_BODY) return json({ error: 'Too large.' }, 413);
    let kind: Kind = 'kitchen';
    if (text.trim()) {
      let value: unknown;
      try {
        value = JSON.parse(text);
      } catch {
        return json({ error: 'Not JSON.' }, 400);
      }
      const asked = (value as { kind?: unknown } | null)?.kind;
      if (asked !== undefined) {
        if (!SOON_KINDS.includes(asked as Kind)) return json({ error: 'Not a bell that can be rung early.' }, 400);
        kind = asked as Kind;
      }
    }
    const device = await this.store.get<Device>(`device:${id}`);
    if (!device) return json({ result: 'unknown' }, 404);
    const at = this.now() + SOON_MS;
    await this.store.put<Soon>(`soon:${id}`, { at, kind });
    return json({ at, kind });
  }

  private async test(id: string): Promise<Response> {
    const key = `device:${id}`;
    const device = await this.store.get<Device>(key);
    if (!device) return json({ result: 'unknown' }, 404);
    const now = this.now();
    if (device.lastTest && now - device.lastTest < TEST_GAP_MS) return json({ result: 'wait' }, 429);
    await this.store.put<Device>(key, { ...device, lastTest: now });
    const report = await this.attempt(id, device, 'test', 'test', await this.keys());
    if (report.result === 'gone') await this.forget(id, true);
    return json({ result: report.result, status: report.status, reason: report.reason });
  }

  /**
   * Run each minute: rings every bell that is due, on every device. One
   * device's trouble never stops the others, and a bell that fails waits a few
   * minutes before it is tried again, so a push service in trouble is not
   * asked forty-five times in a row. A bell the push service refuses outright
   * (a 400: the request itself is wrong) is not tried again that day.
   */
  async tick(): Promise<{ rung: number }> {
    const devices = await this.store.list<Device>({ prefix: 'device:' });
    if (devices.size === 0) return { rung: 0 };
    let count = 0;
    let keys: VapidKeys | null = null;

    for (const [key, device] of devices) {
      const id = key.slice('device:'.length);
      try {
        const clock = londonClock(new Date(this.now()));
        const rung = (await this.store.get<Rung>(`rung:${id}`)) ?? null;
        const tried = (await this.store.get<Tried>(`tried:${id}`)) ?? null;
        const soon = (await this.store.get<Soon>(`soon:${id}`)) ?? null;
        const due = dueBells(clock, device.prefs, device.kitchen, device.today, rung, tried);
        const soonDue = soon !== null && this.now() >= soon.at;
        if (due.length === 0 && !soonDue) continue;
        keys ??= await this.keys();

        if (soonDue) {
          await this.store.delete(`soon:${id}`);
          if (this.now() - soon.at < SOON_LATE_MS) {
            const report = await this.attempt(id, device, soon.kind ?? 'kitchen', 'soon', keys);
            if (report.result === 'gone') {
              await this.forget(id, true);
              continue;
            }
            if (report.result === 'sent') count++;
          }
        }

        const sent: Kind[] = [];
        const failed: Kind[] = [];
        const refused: Kind[] = [];
        let gone = false;
        for (const kind of due) {
          const report = await this.attempt(id, device, kind, 'scheduled', keys);
          if (report.result === 'sent') sent.push(kind);
          else if (report.result === 'refused') refused.push(kind);
          else if (report.result === 'gone') {
            gone = true;
            break;
          } else failed.push(kind);
        }
        if (gone) {
          await this.forget(id, true);
          continue;
        }
        if (sent.length > 0) {
          await this.store.put(`rung:${id}`, markRung(rung, clock.date, sent));
          count += sent.length;
        }
        if (failed.length > 0 || refused.length > 0) {
          let next = tried;
          if (failed.length > 0) next = markTried(next, clock, failed);
          // Refused outright: logged this once, and not asked again until tomorrow.
          if (refused.length > 0) next = markStopped(next, clock, refused);
          await this.store.put(`tried:${id}`, next);
        }
      } catch {
        // Storage trouble for this device alone; the next minute tries again.
      }
    }
    return { rung: count };
  }
}

const pad = (n: number) => String(n).padStart(2, '0');
