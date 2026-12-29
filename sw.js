/* ═══ BIOCITY — conservative service worker (OFF by default: assets/app-config.js → swEnabled)
   HTML: network-first (fresh content always wins; cache only when offline) → offline.html fallback.
   Static assets (css/js/fonts/images): stale-while-revalidate within a versioned cache.
   API / leads / analytics / cross-origin requests: never touched.
   Kill-switch: with swEnabled:false, boot.js unregisters this worker and deletes biocity-* caches.
   A request for sw.js?kill=1 (or a version starting "kill") also makes the worker unregister itself. ═══ */
'use strict';
const VERSION = new URL(self.location.href).searchParams.get('v') || '1';
const CACHE = 'biocity-' + VERSION;
const OFFLINE = new URL('offline.html', self.registration.scope).href;
const KILL = /^kill/.test(VERSION) || new URL(self.location.href).searchParams.has('kill');

self.addEventListener('install', e => {
  if (KILL) { self.skipWaiting(); return; }
  e.waitUntil(caches.open(CACHE).then(c => c.addAll([OFFLINE, new URL('assets/brand/app-icon-192.png', self.registration.scope).href])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('biocity-') && (KILL || k !== CACHE)).map(k => caches.delete(k)));
    if (KILL) { await self.registration.unregister(); return; }
    await self.clients.claim();
  })());
});

const STATIC = /\.(?:css|js|woff2?|png|jpe?g|webp|svg|gif|ico|json|webmanifest)$/i;
self.addEventListener('fetch', e => {
  const req = e.request;
  if (KILL || req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (/\/(leads-api|api)\//.test(url.pathname) || url.pathname.endsWith('/sw.js')) return;

  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
    e.respondWith((async () => {
      try {
        const res = await fetch(req, { cache: 'no-store' });
        if (res && res.ok) { const c = await caches.open(CACHE); c.put(req, res.clone()); }
        return res;
      } catch (err) {
        return (await caches.match(req)) || (await caches.match(OFFLINE)) || Response.error();
      }
    })());
    return;
  }

  if (STATIC.test(url.pathname)) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const hit = await c.match(req);
      const net = fetch(req).then(res => { if (res && res.ok && res.type === 'basic') c.put(req, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    })());
  }
});
