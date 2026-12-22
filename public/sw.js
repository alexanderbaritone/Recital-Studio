/* Recital Studio service worker: keeps the app working offline, installs updates, and shows reminders.
   VERSION and FILES are filled in by `npm run build` (scripts/build-sw.mjs) from the files in ./public. */
const VERSION = /*VERSION*/'71a811a8bca2'/*END*/;
const FILES = /*FILES*/["artic.js","auth.js","breath.js","drills.js","finger.js","gesture.js","icons/apple-touch-icon.png","icons/badge-96.png","icons/icon-192.png","icons/icon-512.png","icons/icon.svg","icons/maskable-512.png","inst.js","lab.js","listen.js","manifest.webmanifest","markup.js","metro.js","music.js","onboard.js","plan.js","podium-data.js","podium.js","push.js","reading.js","rep-data.js","rep-inst.js","rep.js","scales.js","score.js","scoreplay.js","sight.js","slurs.js","sound.js","stats.js","streak.js","translate.js","tune.js","vendor/fonts/inter-latin-400-normal.woff2","vendor/fonts/inter-latin-500-normal.woff2","vendor/fonts/inter-latin-600-normal.woff2","vendor/fonts/inter-latin-ext-400-normal.woff2","vendor/fonts/inter-latin-ext-500-normal.woff2","vendor/fonts/inter-latin-ext-600-normal.woff2","vendor/fonts/noto-sans-latin-400-normal.woff2","vendor/fonts/noto-sans-latin-500-normal.woff2","vendor/fonts/noto-sans-latin-ext-400-normal.woff2","vendor/fonts/noto-sans-latin-ext-500-normal.woff2","vendor/fonts/playfair-display-latin-600-normal.woff2","vendor/fonts/playfair-display-latin-700-normal.woff2","vendor/fonts/playfair-display-latin-ext-600-normal.woff2","vendor/fonts/playfair-display-latin-ext-700-normal.woff2","vendor/fonts.css","vendor/opensheetmusicdisplay.min.js","vendor/pdf-lib.min.js","vendor/pdf.min.js","vendor/pdf.worker.min.js","vendor/qrcode.js","vendor/vexflow.js","vidin.js","web.js"]/*END*/;
const CACHE = 'rs-app-' + VERSION;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', ...FILES])));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('rs-app-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('message', e => { if (e.data === 'skip-waiting') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  if (req.mode === 'navigate') {
    // the page: fresh when online, the saved copy when not
    e.respondWith(fetch(req).catch(async () => (await caches.match(req, { ignoreSearch: true })) || caches.match('./')));
    return;
  }
  // app files: from the saved copy, which each new version replaces in full
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req)));
});

/* ---------- reminders ---------- */
self.addEventListener('push', e => {
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    let items = [];
    try {
      const meta = await (await caches.open('rs-meta')).match('push-id');
      const who = meta ? await meta.json() : null;
      if (who) {
        const r = await fetch('api/push/pending', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(who) });
        if (r.ok) items = (await r.json()).items || [];
      }
    } catch (err) { /* offline: fall back to a general reminder */ }
    // the open app already shows its own reminders
    if (wins.some(w => w.visibilityState === 'visible') && items.length) return;
    if (!items.length) items = [{ body: 'Time to practise.', tag: 'rs-practice', url: './' }];
    for (const it of items.slice(-3))
      await self.registration.showNotification('Recital Studio', {
        body: it.body, tag: it.tag || undefined, icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', data: { url: it.url || './' },
      });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const target = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) { if ('focus' in w) { await w.focus(); if ('navigate' in w) await w.navigate(target).catch(() => {}); return; } }
    await self.clients.openWindow(target);
  })());
});
