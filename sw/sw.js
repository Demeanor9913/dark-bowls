// Dark Bowls service worker. Written into dist/ at build time by sw/plugin.ts,
// which fills in the version and the files to keep.
//
// The whole app is kept in one cache per build. Every page load is answered
// from that cache, so the app opens at once and works with no signal. Each
// build has a new version, so after a deploy the browser finds a changed
// worker, which fetches the new files, takes over, and the page reloads into
// it (see src/sw-register.ts).

const VERSION = '__VERSION__';
const FILES = __FILES__;
const CACHE = `dark-bowls-${VERSION}`;
const INDEX = new URL('index.html', self.location).href;
const SCOPE = new URL('./', self.location).pathname;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // cache: 'reload' skips the HTTP cache, so a fresh deploy is never mixed with old files.
      await cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith('dark-bowls-') && key !== CACHE) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE)) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => (await caches.match(INDEX, { cacheName: CACHE, ignoreVary: true })) ?? fetch(request))(),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const kept = await caches.match(request, { cacheName: CACHE, ignoreSearch: true, ignoreVary: true });
      return kept ?? fetch(request);
    })(),
  );
});

// ── Bells (push notifications) ──────────────────────────────────────────────
// The bell-tower Worker sends { title, body, path, tag }. Every push is shown:
// the iPhone withdraws push from an app that receives one and shows nothing.

const ICON = new URL('icon-192.png', self.location).href;

/** Only the app's own routes, such as "#/pledge". */
const safePath = (path) => (typeof path === 'string' && /^#\/[\w/-]*$/.test(path) ? path : '#/');

self.addEventListener('push', (event) => {
  let note = {};
  try {
    note = event.data ? event.data.json() : {};
  } catch {
    note = {};
  }
  const title = typeof note.title === 'string' && note.title ? note.title : 'Dark Bowls';
  event.waitUntil(
    self.registration.showNotification(title, {
      body: typeof note.body === 'string' ? note.body : '',
      tag: typeof note.tag === 'string' ? note.tag : undefined,
      icon: ICON,
      data: { path: safePath(note.path) },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const path = safePath(event.notification.data && event.notification.data.path);
  const url = new URL(path, new URL('./', self.location)).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const open = windows.find((c) => new URL(c.url).pathname.startsWith(SCOPE));
      if (open) {
        // The page moves itself to the screen (see src/App.tsx), then is brought forward.
        open.postMessage({ type: 'dark-bowls-open', path });
        try {
          await open.focus();
        } catch {
          // Some phones bring the app forward themselves.
        }
        return;
      }
      await self.clients.openWindow(url);
    })(),
  );
});
