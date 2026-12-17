import { createECDH } from 'node:crypto';
import { describe, expect, it } from 'vitest';
// The reference implementation of RFC 8188, used here only to read what we wrote.
import * as ece from 'http_ece';
import { b64url, encrypt, fromB64url, isPushEndpoint, makeVapidKeys, vapidHeader } from './webpush';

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
