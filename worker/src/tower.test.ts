import { describe, expect, it } from 'vitest';
import { MAX_DEVICES, readDevice, Tower, type Send, type Store } from './tower';
import type { SendResult } from './webpush';

function memoryStore(): Store & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>();
  return {
    data,
    get: async <T>(key: string) => structuredClone(data.get(key)) as T | undefined,
    put: async (key, value) => {
      data.set(key, structuredClone(value));
    },
    delete: async (key) => data.delete(key),
    list: async <T>({ prefix }: { prefix: string }) =>
      new Map([...data].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v) as T])),
  };
}

const ID = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const sub = (n = 1) => ({
  endpoint: `https://web.push.apple.com/device-${n}`,
  keys: { p256dh: 'B'.repeat(87), auth: 'c'.repeat(22) },
});
const body = (over: Record<string, unknown> = {}) => ({
  subscription: sub(),
  prefs: { pledge: true, kitchen: true, nudge: true },
  kitchen: '20:00',
  today: { date: '2026-12-17', pledged: false, closed: false, rested: false },
  ...over,
});

function setup(result: SendResult = 'sent') {
  const store = memoryStore();
  const sent: string[] = [];
  let now = Date.parse('2026-12-17T06:30:00Z');
  const send: Send = async (s, kind) => {
    sent.push(`${kind}@${s.endpoint.split('/').pop()}`);
    return result;
  };
  const tower = new Tower(store, send, () => now);
  const call = (method: string, path: string, json?: unknown) =>
    tower.handle(
      new Request(`https://tower${path}`, { method, body: json === undefined ? undefined : JSON.stringify(json) }),
    );
  return { store, sent, tower, call, setNow: (iso: string) => (now = Date.parse(iso)) };
}

describe('reading what the app sends', () => {
  it('keeps done flags and toggles, and nothing else', () => {
    const read = readDevice({ ...body(), today: { ...body().today, calories: 2100, souls: 300 }, souls: 5 });
    expect(read).toEqual({
      subscription: sub(),
      prefs: { pledge: true, kitchen: true, nudge: true },
      kitchen: '20:00',
      today: { date: '2026-12-17', pledged: false, closed: false, rested: false },
    });
  });

  it('refuses anything that is not a real push subscription', () => {
    expect(readDevice(body({ subscription: { ...sub(), endpoint: 'https://example.org/x' } }))).toBeNull();
    expect(readDevice(body({ subscription: { endpoint: sub().endpoint } }))).toBeNull();
    expect(readDevice('nonsense')).toBeNull();
  });

  it('falls back to 20:00 for a kitchen time it cannot read', () => {
    expect(readDevice(body({ kitchen: '25:00' }))?.kitchen).toBe('20:00');
  });
});

describe('the tower', () => {
  it('makes its key once and keeps it', async () => {
    const { call } = setup();
    const one = (await (await call('GET', '/key')).json()) as { publicKey: string };
    const two = (await (await call('GET', '/key')).json()) as { publicKey: string };
    expect(one.publicKey).toMatch(/^[\w-]{87}$/);
    expect(two.publicKey).toBe(one.publicKey);
  });

  it('rings a due bell once, and not for a task already done', async () => {
    const { call, tower, sent, setNow } = setup();
    expect((await call('PUT', `/devices/${ID}`, body())).status).toBe(200);
    expect(await tower.tick()).toEqual({ rung: 1 });
    expect(await tower.tick()).toEqual({ rung: 0 });
    expect(sent).toEqual(['pledge@device-1']);

    await call('PUT', `/devices/${ID}`, body({ today: { ...body().today, pledged: true, closed: true } }));
    setNow('2026-12-17T20:00:00Z');
    expect(await tower.tick()).toEqual({ rung: 0 });
    setNow('2026-12-17T21:30:00Z');
    expect(await tower.tick()).toEqual({ rung: 1 });
    expect(sent).toEqual(['pledge@device-1', 'nudge@device-1']);
  });

  it('lets go of a subscription the push service says is gone', async () => {
    const { call, tower, store } = setup('gone');
    await call('PUT', `/devices/${ID}`, body());
    await tower.tick();
    expect(store.data.has(`device:${ID}`)).toBe(false);
  });

  it('tries a failed bell again the next minute', async () => {
    const { call, tower, sent, store } = setup('failed');
    await call('PUT', `/devices/${ID}`, body());
    await tower.tick();
    await tower.tick();
    expect(sent).toEqual(['pledge@device-1', 'pledge@device-1']);
    expect(store.data.has(`device:${ID}`)).toBe(true);
  });

  it('sends a test, but not twice in a breath', async () => {
    const { call, sent } = setup();
    expect((await call('POST', `/devices/${ID}/test`)).status).toBe(404);
    await call('PUT', `/devices/${ID}`, body());
    expect(await (await call('POST', `/devices/${ID}/test`)).json()).toEqual({ result: 'sent' });
    expect((await call('POST', `/devices/${ID}/test`)).status).toBe(429);
    expect(sent).toEqual(['test@device-1']);
  });

  it('forgets a device on request', async () => {
    const { call, store } = setup();
    await call('PUT', `/devices/${ID}`, body());
    await call('DELETE', `/devices/${ID}`);
    expect(store.data.has(`device:${ID}`)).toBe(false);
  });

  it('holds a handful of devices, letting the longest silent go', async () => {
    const { call, store, setNow } = setup();
    for (let n = 0; n <= MAX_DEVICES; n++) {
      setNow(`2026-12-17T0${n}:00:00Z`);
      await call('PUT', `/devices/${String(n).repeat(24)}`, body({ subscription: sub(n) }));
    }
    const kept = [...store.data.keys()].filter((k) => k.startsWith('device:'));
    expect(kept).toHaveLength(MAX_DEVICES);
    expect(kept).not.toContain(`device:${'0'.repeat(24)}`);
  });

  it('refuses bad ids and unknown routes', async () => {
    const { call } = setup();
    expect((await call('PUT', '/devices/short', body())).status).toBe(404);
    expect((await call('GET', '/tick')).status).toBe(404);
    expect((await call('PUT', `/devices/${ID}`, 'x'.repeat(5000))).status).toBe(413);
  });
});
