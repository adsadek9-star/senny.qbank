/* بنك الأسئلة — service worker
   بتحفظ الصفحة والملفات عشان التطبيق يفتح من غير نت بعد أول فتحة.
   لو غيّرت حاجة، زوّد الرقم في VERSION. */
const VERSION = 'qb-v18';
const GLOSS_URL = 'https://adsadek9-star.github.io/app/senny-glossary.json';
const SHELL = ['./', 'index.html', 'questions.js'];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await Promise.allSettled(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' }))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // v17: قاموس سِنّي (ملف بره الموقع) بيتحفظ في الكاش عشان يشتغل من غير نت
  if (url.href === GLOSS_URL) {
    e.respondWith((async () => {
      const cache = await caches.open(VERSION);
      try {
        const fresh = await fetch(req);
        if (fresh && fresh.ok) { try { await cache.put(GLOSS_URL, fresh.clone()); } catch (err) { /* full cache */ } }
        return fresh;
      } catch (err) {
        return (await cache.match(GLOSS_URL)) || Response.error();
      }
    })());
    return;
  }
  // اللينكات اللي بتفتح بره التطبيق (Google Drive وغيره) متلمسهاش
  if (url.origin !== location.origin) return;
  // v14: the questions live in questions.js. Ask the network first so a questions-only
  // update lands on the next open, and fall back to the saved copy when there is no network.
  if (url.pathname.slice(-13) === '/questions.js' || url.pathname === '/questions.js') {
    e.respondWith((async () => {
      const cache = await caches.open(VERSION);
      try {
        // no-store: متقراهاش من كاش المتصفح، عشان تحديث الأسئلة يوصل أول ما تفتح
        const fresh = await fetch(req, { cache: 'no-store' });
        if (fresh && fresh.ok) { try { await cache.put(req, fresh.clone()); } catch (err) { /* full cache */ } }
        return fresh;
      } catch (err) {
        return (await cache.match(req)) || (await cache.match('questions.js')) || Response.error();
      }
    })());
    return;
  }

  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    if (req.mode === 'navigate') {
      try {
        const fresh = await fetch(req);
        cache.put(req, fresh.clone());
        return fresh;
      } catch (err) {
        return (await cache.match(req)) || (await cache.match('index.html')) || Response.error();
      }
    }
    const hit = await cache.match(req);
    if (hit) return hit;
    try {
      const fresh = await fetch(req);
      cache.put(req, fresh.clone());
      return fresh;
    } catch (err) {
      return Response.error();
    }
  })());
});
