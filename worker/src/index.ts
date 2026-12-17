// The Dark Bowls bell-tower Worker.
//
// The app talks to it over a few small JSON routes (see tower.ts); a cron
// trigger runs every minute and rings whatever bells are due. All state lives
// in one SQLite-backed Durable Object, which is on Cloudflare's free plan and
// is created by `wrangler deploy` from wrangler.toml alone.

import { Tower, type Send } from './tower';
import { sendPush } from './webpush';
import { noteFor, ttlFor } from './words';

export interface Env {
  BELLS: DurableObjectNamespace;
  ALLOWED_ORIGINS: string;
  APP_URL: string;
}

const tower = (env: Env) => env.BELLS.get(env.BELLS.idFromName('tower'));

export function allowedOrigin(origin: string | null, allowed: string): string | null {
  if (!origin) return null;
  return allowed
    .split(',')
    .map((o) => o.trim())
    .includes(origin)
    ? origin
    : null;
}

function withCors(res: Response, origin: string | null): Response {
  const out = new Response(res.body, res);
  if (origin) {
    out.headers.set('Access-Control-Allow-Origin', origin);
    out.headers.set('Vary', 'Origin');
  }
  out.headers.set('Cache-Control', 'no-store');
  return out;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = allowedOrigin(request.headers.get('Origin'), env.ALLOWED_ORIGINS);
    if (request.method === 'OPTIONS') {
      return withCors(
        new Response(null, {
          status: 204,
          headers: origin
            ? {
                'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE',
                'Access-Control-Allow-Headers': 'Content-Type',
                'Access-Control-Max-Age': '86400',
              }
            : {},
        }),
        origin,
      );
    }
    const path = new URL(request.url).pathname;
    if (path === '/') return withCors(new Response('The bell-tower stands.\n'), origin);
    // /tick is for the cron alone; it is never passed on from outside.
    if (path !== '/key' && !path.startsWith('/devices/')) {
      return withCors(new Response('Not found.\n', { status: 404 }), origin);
    }
    return withCors(await tower(env).fetch(request), origin);
  },

  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(tower(env).fetch('https://tower/tick', { method: 'POST' }).then(() => undefined));
  },
} satisfies ExportedHandler<Env>;

/** The Durable Object. One instance, named "tower". */
export class Bells implements DurableObject {
  private tower: Tower;

  constructor(state: DurableObjectState, env: Env) {
    const storage = state.storage;
    const send: Send = (sub, kind, keys) =>
      sendPush(sub, { topic: kind, ttl: ttlFor(kind), payload: noteFor(kind) }, keys, env.APP_URL);
    this.tower = new Tower(
      {
        get: (key) => storage.get(key),
        put: (key, value) => storage.put(key, value),
        delete: (key) => storage.delete(key),
        list: (options) => storage.list(options),
      },
      send,
    );
  }

  async fetch(request: Request): Promise<Response> {
    if (new URL(request.url).pathname === '/tick') {
      return Response.json(await this.tower.tick());
    }
    return this.tower.handle(request);
  }
}
