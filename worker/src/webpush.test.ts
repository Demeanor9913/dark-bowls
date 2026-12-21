import { createECDH } from 'node:crypto';
import { describe, expect, it } from 'vitest';
// The reference implementation of RFC 8188, used here only to read what we wrote.
import * as ece from 'http_ece';
import { b64url, encrypt, fromB64url, isPushEndpoint, isTopic, JWT_REUSE_MS, makeVapidKeys, sendPush, VapidCache, vapidHeader } from './webpush';
import { messageFor, NOTE_KINDS, topicFor } from './words';

describe('message encryption', () => {
  // RFC 8291, Appendix A: the worked example, byte for byte.
  it('matches the worked example in RFC 8291', async () => {
    const asPublic = fromB64url(
      'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
    );
    const body = await encrypt(
      {
        endpoint: 'https://push.example.net/push/JzLQ3raZJfFBR0aqvOMsLrt54w4rJUsV',
        keys: {
          p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
          auth: 'BTBZMqHH6r4Tts7J_aSIgg',
        },
      },
      new TextEncoder().encode('When I grow up, I want to be a watermelon'),
      {
        senderPrivateJwk: {
          kty: 'EC',
          crv: 'P-256',
          d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
          x: b64url(asPublic.slice(1, 33)),
          y: b64url(asPublic.slice(33)),
        },
        salt: fromB64url('DGv6ra1nlYgDCS1FRnbzlw'),
      },
    );
    expect(b64url(body)).toBe(
      'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
    );
  });

  it('can be read back by the subscriber, with fresh keys every time', async () => {
    const ua = createECDH('prime256v1');
    ua.generateKeys();
    const auth = crypto.getRandomValues(new Uint8Array(16));
    const sub = {
      endpoint: 'https://web.push.apple.com/abc',
      keys: { p256dh: b64url(ua.getPublicKey()), auth: b64url(auth) },
    };
    const text = JSON.stringify({ title: 'The hearth is cold', path: '#/pledge' });
    const one = await encrypt(sub, new TextEncoder().encode(text));
    const two = await encrypt(sub, new TextEncoder().encode(text));
    expect(b64url(one)).not.toBe(b64url(two));
    const read = ece.decrypt(Buffer.from(one), {
      version: 'aes128gcm',
      privateKey: ua,
      authSecret: Buffer.from(auth),
    });
    expect(read.toString('utf8')).toBe(text);
  });
});

describe('VAPID', () => {
  it('signs a token the public key verifies, addressed to the push service', async () => {
    const keys = await makeVapidKeys();
    expect(fromB64url(keys.publicKey)).toHaveLength(65);
    const now = Date.UTC(2026, 11, 17, 6, 30);
    const header = await vapidHeader('https://web.push.apple.com/QABC/xyz', keys, 'https://example.org/app/', now);
    const match = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(header);
    expect(match).not.toBeNull();
    const [, h, c, s, k] = match!;
    expect(k).toBe(keys.publicKey);
    const claims = JSON.parse(new TextDecoder().decode(fromB64url(c!)));
    expect(claims).toEqual({ aud: 'https://web.push.apple.com', exp: now / 1000 + 3600, sub: 'https://example.org/app/' });

    const pub = fromB64url(keys.publicKey);
    const verifyKey = await crypto.subtle.importKey(
      'jwk',
      { kty: 'EC', crv: 'P-256', x: b64url(pub.slice(1, 33)), y: b64url(pub.slice(33)) },
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
    const ok = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      verifyKey,
      fromB64url(s!),
      new TextEncoder().encode(`${h}.${c}`),
    );
    expect(ok).toBe(true);
  });
});

async function subscriber() {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair;
  const raw = new Uint8Array((await crypto.subtle.exportKey('raw', pair.publicKey)) as ArrayBuffer);
  return {
    endpoint: 'https://web.push.apple.com/QABC',
    keys: { p256dh: b64url(raw), auth: b64url(crypto.getRandomValues(new Uint8Array(16))) },
  };
}

describe('sending', () => {
  const message = { topic: 'shut', ttl: 3600, payload: { title: 'x' } };
  const at = Date.UTC(2026, 11, 17, 20, 0);

  it('reuses one VAPID token for an hour, as Apple asks, then makes a new one', async () => {
    const keys = await makeVapidKeys();
    const cache = new VapidCache();
    const seen: string[] = [];
    const fetcher = (async (_url: string, init: RequestInit) => {
      seen.push((init.headers as Record<string, string>).Authorization!);
      return new Response(null, { status: 201 });
    }) as unknown as typeof fetch;
    const sub = await subscriber();
    for (const t of [at, at + 60_000, at + 30 * 60_000, at + JWT_REUSE_MS - 1, at + JWT_REUSE_MS]) {
      expect(await sendPush(sub, message, keys, 'https://example.org/', t, { cache, fetcher })).toEqual({
        result: 'sent',
        status: 201,
      });
    }
    expect(new Set(seen.slice(0, 4)).size).toBe(1);
    expect(seen[4]).not.toBe(seen[0]);
    // Good for longer than it is reused, and well under Apple's one-day limit.
    const claims = JSON.parse(new TextDecoder().decode(fromB64url(seen[0]!.split('.')[1]!)));
    expect(claims.exp).toBe(at / 1000 + 2 * 3600);
  });

  it('reports the push service’s status and reason', async () => {
    const keys = await makeVapidKeys();
    const fetcher = (async () =>
      new Response(JSON.stringify({ reason: 'TooManyRequests' }), { status: 429 })) as unknown as typeof fetch;
    expect(await sendPush(await subscriber(), message, keys, 'https://example.org/', at, { fetcher })).toEqual({
      result: 'failed',
      status: 429,
      reason: 'TooManyRequests',
    });
    const gone = (async () => new Response(JSON.stringify({ reason: 'Unregistered' }), { status: 410 })) as unknown as typeof fetch;
    expect((await sendPush(await subscriber(), message, keys, 'https://example.org/', at, { fetcher: gone })).result).toBe('gone');
  });

  it('never throws: a bad subscription key or a silent push service comes back as a failure', async () => {
    const keys = await makeVapidKeys();
    const bad = { endpoint: 'https://web.push.apple.com/Q', keys: { p256dh: 'A'.repeat(87), auth: 'c'.repeat(22) } };
    const ok = (async () => new Response(null, { status: 201 })) as unknown as typeof fetch;
    expect((await sendPush(bad, message, keys, 'https://example.org/', at, { fetcher: ok })).result).toBe('failed');

    const hang = ((_u: string, init: RequestInit) =>
      new Promise((_, reject) => init.signal!.addEventListener('abort', () => reject(init.signal!.reason)))) as unknown as typeof fetch;
    expect(
      await sendPush(await subscriber(), message, keys, 'https://example.org/', at, { fetcher: hang, timeoutMs: 20 }),
    ).toEqual({ result: 'failed', reason: 'No answer from the push service' });
  });
});

describe('the Topic header', () => {
  const at = Date.UTC(2026, 11, 17, 21, 30);

  it('goes out exactly as each kind’s message gives it', async () => {
    const keys = await makeVapidKeys();
    const sub = await subscriber();
    for (const kind of NOTE_KINDS) {
      let topic: string | undefined;
      const fetcher = (async (_url: string, init: RequestInit) => {
        topic = (init.headers as Record<string, string>).Topic;
        return new Response(null, { status: 201 });
      }) as unknown as typeof fetch;
      expect((await sendPush(sub, messageFor(kind), keys, 'https://example.org/', at, { fetcher })).result).toBe('sent');
      expect(topic, kind).toBe(topicFor(kind));
      expect(isTopic(topic), kind).toBe(true);
    }
  });

  it('is never sent if it breaks the rule: refused at once, with nothing asked of the push service', async () => {
    const keys = await makeVapidKeys();
    let asked = 0;
    const fetcher = (async () => {
      asked++;
      return new Response(null, { status: 201 });
    }) as unknown as typeof fetch;
    for (const topic of ['late nudge', 'nudge', 'x'.repeat(33), '']) {
      const report = await sendPush(await subscriber(), { topic, ttl: 60, payload: {} }, keys, 'https://example.org/', at, { fetcher });
      expect(report.result).toBe('refused');
      expect(report.reason).toMatch(/^Bad Topic header/);
    }
    expect(asked).toBe(0);
  });

  it('a 400 from the push service is reported as refused, not as worth another try', async () => {
    const keys = await makeVapidKeys();
    const fetcher = (async () =>
      new Response(JSON.stringify({ reason: 'BadWebPushTopic' }), { status: 400 })) as unknown as typeof fetch;
    expect(
      await sendPush(await subscriber(), messageFor('nudge'), keys, 'https://example.org/', at, { fetcher }),
    ).toEqual({ result: 'refused', status: 400, reason: 'BadWebPushTopic' });
  });
});

describe('push endpoints', () => {
  it('accepts the real push services only', () => {
    expect(isPushEndpoint('https://web.push.apple.com/QOz8')).toBe(true);
    expect(isPushEndpoint('https://fcm.googleapis.com/fcm/send/abc')).toBe(true);
    expect(isPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/x')).toBe(true);
    expect(isPushEndpoint('https://wns2-par02p.notify.windows.com/w/?token=1')).toBe(true);
    expect(isPushEndpoint('http://web.push.apple.com/QOz8')).toBe(false);
    expect(isPushEndpoint('https://web.push.apple.com.evil.example/x')).toBe(false);
    expect(isPushEndpoint('https://evilpush.apple.com/x')).toBe(false);
    expect(isPushEndpoint('https://example.org/')).toBe(false);
    expect(isPushEndpoint('not a url')).toBe(false);
  });
});
