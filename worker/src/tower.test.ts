import { describe, expect, it } from 'vitest';
import { MAX_DEVICES, readDevice, Tower, type Send, type Store } from './tower';
import type { SendReport, SendResult } from './webpush';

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

function setup(result: SendResult | ((kind: string) => SendReport | Promise<SendReport>) = 'sent') {
  const store = memoryStore();
  const sent: string[] = [];
  let now = Date.parse('2026-12-17T06:30:00Z');
  const send: Send = async (s, kind) => {
    sent.push(`${kind}@${s.endpoint.split('/').pop()}`);
    return typeof result === 'function' ? result(kind) : { result };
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

  it('tries a failed bell again every five minutes, not every minute, until it is too late', async () => {
    const { call, tower, sent, store, setNow } = setup('failed');
    await call('PUT', `/devices/${ID}`, body());
    for (let m = 0; m < 60; m++) {
      setNow(new Date(Date.parse('2026-12-17T06:30:00Z') + m * 60_000).toISOString());
      await tower.tick();
    }
    // 06:30, 06:35 … 07:10: nine tries in the 45-minute window, never two in a row.
    expect(sent).toHaveLength(9);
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

describe('the evening bells', () => {
  const evening = { ...body().today, pledged: true };

  it('ring after a test at noon, that evening and the next', async () => {
    const { call, tower, sent, setNow } = setup();
    setNow('2026-12-17T12:00:00Z');
    await call('PUT', `/devices/${ID}`, body({ today: evening }));
    await call('POST', `/devices/${ID}/test`);
    for (let m = 0; m < 36 * 60; m++) {
      setNow(new Date(Date.parse('2026-12-17T12:00:00Z') + m * 60_000).toISOString());
      await tower.tick();
    }
    expect(sent).toEqual([
      'test@device-1',
      'kitchen@device-1',
      'nudge@device-1',
      'pledge@device-1',
      'kitchen@device-1',
      'nudge@device-1',
    ]);
  });

  it('still ring when another device’s send throws', async () => {
    const sent: string[] = [];
    const broken = { ...sub(9), keys: { p256dh: 'A'.repeat(87), auth: 'c'.repeat(22) } };
    const store = memoryStore();
    const tower2 = new Tower(
      store,
      async (s, kind) => {
        sent.push(`${kind}@${s.endpoint.split('/').pop()}`);
        if (s.endpoint === broken.endpoint) throw new Error('Not an uncompressed P-256 point.');
        return { result: 'sent' };
      },
      () => Date.parse('2026-12-17T20:00:00Z'),
    );
    const put = (id: string, b: unknown) =>
      tower2.handle(new Request(`https://tower/devices/${id}`, { method: 'PUT', body: JSON.stringify(b) }));
    // The broken device sorts first, as ids are listed in order.
    await put('0'.repeat(24), body({ subscription: broken, today: evening }));
    await put(ID, body({ today: evening }));
    expect(await tower2.tick()).toEqual({ rung: 1 });
    expect(sent).toEqual(['kitchen@device-9', 'kitchen@device-1']);
  });

  it('do not let the kitchen’s failure stop the late bell', async () => {
    const { call, tower, sent, setNow } = setup((kind) => ({ result: kind === 'kitchen' ? 'failed' : 'sent' }));
    await call('PUT', `/devices/${ID}`, body({ today: evening }));
    setNow('2026-12-17T20:00:00Z');
    await tower.tick();
    setNow('2026-12-17T21:30:00Z');
    expect(await tower.tick()).toEqual({ rung: 1 });
    expect(sent.at(-1)).toBe('nudge@device-1');
  });
});

describe('the status panel', () => {
  it('tells what the tower holds, when each bell will next ring, and the last ten attempts', async () => {
    const { call, tower, setNow } = setup((kind) =>
      kind === 'kitchen' ? { result: 'failed', status: 403, reason: 'BadJwtToken' } : { result: 'sent', status: 201 },
    );
    await call('PUT', `/devices/${ID}`, body({ today: { ...body().today, pledged: true } }));
    for (let m = 0; m < 50; m++) {
      setNow(new Date(Date.parse('2026-12-17T20:00:00Z') + m * 60_000).toISOString());
      await tower.tick();
    }
    setNow('2026-12-17T21:00:00Z');
    const s = (await (await call('GET', `/devices/${ID}`)).json()) as Record<string, any>;
    expect(s.known).toBe(true);
    expect(s.now).toEqual({ date: '2026-12-17', time: '21:00' });
    expect(s.kitchen).toBe('20:00');
    expect(s.prefs).toEqual({ pledge: true, kitchen: true, nudge: true });
    expect(s.today).toEqual({ date: '2026-12-17', pledged: true, closed: false, rested: false });
    expect(s.next).toEqual([
      { kind: 'pledge', time: '06:30', date: '2026-12-18', today: 'done' },
      { kind: 'kitchen', time: '20:00', date: '2026-12-18', today: 'passed' },
      { kind: 'nudge', time: '21:30', date: '2026-12-17', today: 'waiting' },
    ]);
    expect(s.log).toHaveLength(9);
    expect(s.log[0]).toEqual({
      at: Date.parse('2026-12-17T20:40:00Z'),
      kind: 'kitchen',
      why: 'scheduled',
      topic: 'kitchen',
      result: 'failed',
      status: 403,
      reason: 'BadJwtToken',
    });
  });

  it('keeps only ten attempts, newest first', async () => {
    const { call, setNow } = setup();
    await call('PUT', `/devices/${ID}`, body());
    for (let n = 0; n < 12; n++) {
      setNow(new Date(Date.parse('2026-12-17T12:00:00Z') + n * 60_000).toISOString());
      await call('POST', `/devices/${ID}/test`);
    }
    const s = (await (await call('GET', `/devices/${ID}`)).json()) as { log: { at: number }[] };
    expect(s.log).toHaveLength(10);
    expect(s.log[0]!.at).toBe(Date.parse('2026-12-17T12:11:00Z'));
  });

  it('says when it does not know the device, and keeps the log of one withdrawn', async () => {
    const { call, tower } = setup((kind) => ({ result: 'gone', status: 410, reason: kind }));
    expect(await (await call('GET', `/devices/${ID}`)).json()).toMatchObject({ known: false, log: [] });
    await call('PUT', `/devices/${ID}`, body());
    await tower.tick();
    const s = (await (await call('GET', `/devices/${ID}`)).json()) as Record<string, any>;
    expect(s.known).toBe(false);
    expect(s.log[0]).toMatchObject({ kind: 'pledge', result: 'gone', status: 410 });
  });
});

describe('ring in two minutes', () => {
  it('sends a real kitchen bell from the cron run two minutes later, whatever the day’s flags', async () => {
    const { call, tower, sent, setNow } = setup();
    setNow('2026-12-17T14:00:00Z');
    await call('PUT', `/devices/${ID}`, body({ today: { ...body().today, pledged: true, closed: true } }));
    expect(await (await call('POST', `/devices/${ID}/soon`)).json()).toEqual({
      at: Date.parse('2026-12-17T14:02:00Z'),
      kind: 'kitchen',
    });
    setNow('2026-12-17T14:01:00Z');
    expect(await tower.tick()).toEqual({ rung: 0 });
    setNow('2026-12-17T14:02:00Z');
    expect(await tower.tick()).toEqual({ rung: 1 });
    setNow('2026-12-17T14:03:00Z');
    expect(await tower.tick()).toEqual({ rung: 0 });
    expect(sent).toEqual(['kitchen@device-1']);
    const s = (await (await call('GET', `/devices/${ID}`)).json()) as Record<string, any>;
    expect(s.log[0]).toMatchObject({ kind: 'kitchen', why: 'soon', result: 'sent' });
    expect(s.soon).toBeNull();
  });

  it('does not touch the day’s own kitchen bell', async () => {
    const { call, tower, sent, setNow } = setup();
    setNow('2026-12-17T19:57:00Z');
    await call('PUT', `/devices/${ID}`, body({ today: { ...body().today, pledged: true } }));
    await call('POST', `/devices/${ID}/soon`);
    setNow('2026-12-17T19:59:00Z');
    await tower.tick();
    setNow('2026-12-17T20:00:00Z');
    await tower.tick();
    expect(sent).toEqual(['kitchen@device-1', 'kitchen@device-1']);
  });

  it('needs a device the tower knows', async () => {
    const { call } = setup();
    expect((await call('POST', `/devices/${ID}/soon`)).status).toBe(404);
    expect((await call('GET', `/devices/${ID}/soon`)).status).toBe(405);
  });

  it('rings the late bell when asked for it, even with the day at rest, and leaves its 21:30 ring alone', async () => {
    const { call, tower, sent, setNow } = setup();
    setNow('2026-12-17T14:00:00Z');
    await call('PUT', `/devices/${ID}`, body({ today: { ...body().today, pledged: true, closed: true, rested: true } }));
    expect(await (await call('POST', `/devices/${ID}/soon`, { kind: 'nudge' })).json()).toEqual({
      at: Date.parse('2026-12-17T14:02:00Z'),
      kind: 'nudge',
    });
    const waiting = (await (await call('GET', `/devices/${ID}`)).json()) as Record<string, any>;
    expect(waiting.soonKind).toBe('nudge');
    setNow('2026-12-17T14:02:00Z');
    expect(await tower.tick()).toEqual({ rung: 1 });
    expect(sent).toEqual(['nudge@device-1']);
    const s = (await (await call('GET', `/devices/${ID}`)).json()) as Record<string, any>;
    expect(s.log[0]).toMatchObject({ kind: 'nudge', why: 'soon', topic: 'nudge', result: 'sent' });
    expect(s.rung).toEqual([]);
  });

  it('refuses a bell it cannot ring early', async () => {
    const { call } = setup();
    await call('PUT', `/devices/${ID}`, body());
    for (const kind of ['pledge', 'test', 'nonsense', 3]) {
      expect((await call('POST', `/devices/${ID}/soon`, { kind })).status).toBe(400);
    }
  });

  it('reads a ring asked for before it could name its bell as the kitchen', async () => {
    const { call, tower, sent, store, setNow } = setup();
    setNow('2026-12-17T14:00:00Z');
    await call('PUT', `/devices/${ID}`, body());
    store.data.set(`soon:${ID}`, { at: Date.parse('2026-12-17T14:02:00Z') });
    setNow('2026-12-17T14:02:00Z');
    await tower.tick();
    expect(sent).toEqual(['kitchen@device-1']);
  });
});

describe('a bell the push service refuses', () => {
  const refuseLate = (kind: string): SendReport =>
    kind === 'nudge' ? { result: 'refused', status: 400, reason: 'BadWebPushTopic' } : { result: 'sent', status: 201 };

  it('is logged once and not tried again that day, then rings the next', async () => {
    const { call, tower, sent, setNow } = setup(refuseLate);
    await call('PUT', `/devices/${ID}`, body({ today: { ...body().today, pledged: true, closed: true } }));
    for (let m = 0; m < 50; m++) {
      setNow(new Date(Date.parse('2026-12-17T21:30:00Z') + m * 60_000).toISOString());
      await tower.tick();
    }
    expect(sent).toEqual(['nudge@device-1']);
    setNow('2026-12-17T22:30:00Z');
    const s = (await (await call('GET', `/devices/${ID}`)).json()) as Record<string, any>;
    expect(s.log).toHaveLength(1);
    expect(s.log[0]).toEqual({
      at: Date.parse('2026-12-17T21:30:00Z'),
      kind: 'nudge',
      why: 'scheduled',
      topic: 'nudge',
      result: 'refused',
      status: 400,
      reason: 'BadWebPushTopic',
    });
    expect(s.stopped).toEqual(['nudge']);
    expect(s.next.find((n: { kind: string }) => n.kind === 'nudge')).toEqual({
      kind: 'nudge',
      time: '21:30',
      date: '2026-12-18',
      today: 'stopped',
    });

    // The next day starts afresh.
    await call('PUT', `/devices/${ID}`, body({ today: { date: '2026-12-18', pledged: true, closed: true, rested: false } }));
    setNow('2026-12-18T21:30:00Z');
    await tower.tick();
    expect(sent).toEqual(['nudge@device-1', 'nudge@device-1']);
  });

  it('does not stop the other bells, nor a failing bell’s five-minute retries', async () => {
    const { call, tower, sent, setNow } = setup((kind) =>
      kind === 'pledge' ? { result: 'refused', status: 400, reason: 'BadWebPushTopic' } : { result: 'failed', status: 503 },
    );
    // Dawn's window (06:30-07:14) and the kitchen's, moved to 06:40, overlap.
    await call('PUT', `/devices/${ID}`, body({ kitchen: '06:40' }));
    for (let m = 0; m < 20; m++) {
      setNow(new Date(Date.parse('2026-12-17T06:30:00Z') + m * 60_000).toISOString());
      await tower.tick();
    }
    // Dawn once at 06:30; the kitchen at 06:40, 06:45.
    expect(sent.filter((k) => k.startsWith('pledge'))).toHaveLength(1);
    expect(sent.filter((k) => k.startsWith('kitchen'))).toHaveLength(2);
  });
});
