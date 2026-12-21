// Standard Web Push, with nothing but WebCrypto:
//   - VAPID (RFC 8292): an ES256 JSON Web Token that says who is sending.
//   - Message encryption (RFC 8291, "aes128gcm" of RFC 8188), so the push
//     service carries the words without being able to read them.

const enc = new TextEncoder();

export function b64url(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromB64url(text: string): Uint8Array {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

async function hmac(key: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data));
}

/** HKDF with a single block of output (all this scheme ever needs). */
async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, length: number): Promise<Uint8Array> {
  const prk = await hmac(salt, ikm);
  return (await hmac(prk, concat(info, new Uint8Array([1])))).slice(0, length);
}

/** An uncompressed P-256 point (0x04 || x || y) as a public JWK. */
function pointToJwk(point: Uint8Array): JsonWebKey {
  if (point.length !== 65 || point[0] !== 4) throw new Error('Not an uncompressed P-256 point.');
  return { kty: 'EC', crv: 'P-256', x: b64url(point.slice(1, 33)), y: b64url(point.slice(33)), ext: true };
}

function jwkToPoint(jwk: JsonWebKey): Uint8Array {
  return concat(new Uint8Array([4]), fromB64url(jwk.x!), fromB64url(jwk.y!));
}

// ── VAPID ────────────────────────────────────────────────────────────────────

/** The sender's key pair, kept as a private JWK (which holds the public point too). */
export interface VapidKeys {
  privateJwk: JsonWebKey;
  /** The public key as the browser wants it: base64url of the uncompressed point. */
  publicKey: string;
}

export async function makeVapidKeys(): Promise<VapidKeys> {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ])) as CryptoKeyPair;
  const privateJwk = (await crypto.subtle.exportKey('jwk', pair.privateKey)) as JsonWebKey;
  return { privateJwk, publicKey: b64url(jwkToPoint(privateJwk)) };
}

/** The Authorization header for one push service, good for an hour unless told otherwise. */
export async function vapidHeader(
  endpoint: string,
  keys: VapidKeys,
  subject: string,
  now: number,
  lifeSeconds = 3600,
): Promise<string> {
  const header = b64url(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64url(
    enc.encode(
      JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + lifeSeconds, sub: subject }),
    ),
  );
  const key = await crypto.subtle.importKey(
    'jwk',
    { ...keys.privateJwk, key_ops: ['sign'] },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  // WebCrypto signs in the raw r || s form that JWS asks for.
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    enc.encode(`${header}.${claims}`),
  );
  return `vapid t=${header}.${claims}.${b64url(new Uint8Array(signature))}, k=${keys.publicKey}`;
}

// ── Encryption (RFC 8291) ────────────────────────────────────────────────────

export interface PushSubscriptionJson {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

/** Fixed sender key and salt, for checking against the RFC's worked example. Never used for real. */
export interface Fixed {
  senderPrivateJwk: JsonWebKey;
  salt: Uint8Array;
}

/** Encrypts one message for one subscription, as a single aes128gcm record. */
export async function encrypt(sub: PushSubscriptionJson, plaintext: Uint8Array, fixed?: Fixed): Promise<Uint8Array> {
  const uaPublic = fromB64url(sub.keys.p256dh);
  const authSecret = fromB64url(sub.keys.auth);

  let senderPrivate: CryptoKey;
  let senderPublic: Uint8Array;
  if (fixed) {
    senderPrivate = await crypto.subtle.importKey(
      'jwk',
      fixed.senderPrivateJwk,
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      ['deriveBits'],
    );
    senderPublic = jwkToPoint(fixed.senderPrivateJwk);
  } else {
    const pair = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
      'deriveBits',
    ])) as CryptoKeyPair;
    senderPrivate = pair.privateKey;
    senderPublic = new Uint8Array((await crypto.subtle.exportKey('raw', pair.publicKey)) as ArrayBuffer);
  }
  const salt = fixed?.salt ?? crypto.getRandomValues(new Uint8Array(16));

  const uaKey = await crypto.subtle.importKey('jwk', pointToJwk(uaPublic), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey } as unknown as SubtleCryptoDeriveKeyAlgorithm, senderPrivate, 256),
  );

  const keyInfo = concat(enc.encode('WebPush: info\0'), uaPublic, senderPublic);
  const ikm = await hkdf(authSecret, ecdhSecret, keyInfo, 32);
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);

  // One record: the message, then the 0x02 delimiter that marks the last record.
  const record = concat(plaintext, new Uint8Array([2]));
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, record));

  const recordSize = 4096;
  const header = concat(
    salt,
    new Uint8Array([(recordSize >>> 24) & 255, (recordSize >>> 16) & 255, (recordSize >>> 8) & 255, recordSize & 255]),
    new Uint8Array([senderPublic.length]),
    senderPublic,
  );
  return concat(header, sealed);
}

// ── Sending ──────────────────────────────────────────────────────────────────

export interface PushMessage {
  /** Collapses waiting messages of the same kind on the push service. Must pass isTopic. */
  topic: string;
  /** Seconds the push service should keep trying before the message is no longer worth showing. */
  ttl: number;
  payload: unknown;
}

/**
 * sent: the push service took it. gone: the subscription is withdrawn.
 * refused: the request itself was wrong (a 400, or a topic that would be), so
 * sending it again would only be refused again. failed: worth another try.
 */
export type SendResult = 'sent' | 'gone' | 'refused' | 'failed';

/**
 * The Web Push Topic rule (RFC 8030 section 5.4): at most 32 characters, from
 * the URL-safe base64 alphabet. Apple also decodes it as base64url, so a
 * length one more than a multiple of 4 (which cannot be decoded) is refused
 * with BadWebPushTopic; that is checked here too. The Worker's own topics are
 * held to whole groups of 4 (words.ts).
 */
export function isTopic(topic: unknown): topic is string {
  return typeof topic === 'string' && /^[A-Za-z0-9_-]{1,32}$/.test(topic) && topic.length % 4 !== 1;
}

/** What one attempt came to, kept in the bell-tower's log. */
export interface SendReport {
  result: SendResult;
  /** The push service's HTTP status, if it answered. */
  status?: number;
  /** Its reason (Apple sends one, such as "BadJwtToken"), or what went wrong on the way. */
  reason?: string;
}

/** A push request that has not been answered in this long is given up for this minute. */
export const SEND_TIMEOUT_MS = 10_000;

/**
 * Apple asks that a VAPID token is not refreshed more often than once an hour,
 * so one is made per push service and reused for an hour. It stays valid for
 * two (Apple refuses anything over a day ahead).
 */
export const JWT_REUSE_MS = 60 * 60_000;
export const JWT_LIFE_S = 2 * 3600;

export class VapidCache {
  private kept = new Map<string, { header: string; made: number }>();

  async header(endpoint: string, keys: VapidKeys, subject: string, now: number): Promise<string> {
    const id = `${new URL(endpoint).origin} ${keys.publicKey} ${subject}`;
    const had = this.kept.get(id);
    if (had && now - had.made >= 0 && now - had.made < JWT_REUSE_MS) return had.header;
    const header = await vapidHeader(endpoint, keys, subject, now, JWT_LIFE_S);
    this.kept.set(id, { header, made: now });
    return header;
  }
}

const sharedCache = new VapidCache();

async function reasonOf(res: Response): Promise<string | undefined> {
  try {
    const text = (await res.text()).slice(0, 300);
    if (!text) return undefined;
    try {
      const v = JSON.parse(text) as { reason?: unknown };
      if (typeof v.reason === 'string') return v.reason.slice(0, 80);
    } catch {
      // Not JSON.
    }
    return text.replace(/\s+/g, ' ').slice(0, 80);
  } catch {
    return undefined;
  }
}

/** Sends one message. Never throws: every way it can go wrong comes back as a report. */
export async function sendPush(
  sub: PushSubscriptionJson,
  message: PushMessage,
  keys: VapidKeys,
  subject: string,
  now = Date.now(),
  options: { cache?: VapidCache; fetcher?: typeof fetch; timeoutMs?: number } = {},
): Promise<SendReport> {
  if (!isTopic(message.topic)) {
    // Never sent: the push service would answer 400 BadWebPushTopic.
    return { result: 'refused', reason: `Bad Topic header: ${JSON.stringify(String(message.topic)).slice(0, 60)}` };
  }
  const cache = options.cache ?? sharedCache;
  const fetcher = options.fetcher ?? fetch;
  let body: Uint8Array;
  let authorization: string;
  try {
    body = await encrypt(sub, enc.encode(JSON.stringify(message.payload)));
    authorization = await cache.header(sub.endpoint, keys, subject, now);
  } catch (e) {
    return { result: 'failed', reason: `Could not seal the message: ${e instanceof Error ? e.message : String(e)}`.slice(0, 120) };
  }
  let res: Response;
  try {
    res = await fetcher(sub.endpoint, {
      method: 'POST',
      headers: {
        Authorization: authorization,
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: String(message.ttl),
        Urgency: 'high',
        Topic: message.topic,
      },
      body,
      signal: AbortSignal.timeout(options.timeoutMs ?? SEND_TIMEOUT_MS),
    });
  } catch (e) {
    const timedOut = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError');
    return { result: 'failed', reason: timedOut ? 'No answer from the push service' : 'Could not reach the push service' };
  }
  const reason = res.ok ? undefined : await reasonOf(res);
  // The subscription has been withdrawn (permission revoked, app removed).
  if (res.status === 404 || res.status === 410) return { result: 'gone', status: res.status, reason };
  // A malformed request (Apple's BadWebPushTopic, BadExpirationDate and the
  // like) will be refused however often it is sent.
  if (res.status === 400) return { result: 'refused', status: res.status, reason };
  return { result: res.ok ? 'sent' : 'failed', status: res.status, reason };
}

/** Only real push services are written to, so the Worker cannot be used to post elsewhere. */
export function isPushEndpoint(endpoint: string): boolean {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.port !== '') return false;
  const host = url.hostname;
  const under = (domain: string) => host === domain || host.endsWith(`.${domain}`);
  return (
    under('push.apple.com') ||
    host === 'fcm.googleapis.com' ||
    under('push.services.mozilla.com') ||
    under('notify.windows.com')
  );
}
