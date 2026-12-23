/* Service worker di Ultimate Stats: precarica TUTTA l'app per usarla senza rete.
   VERSIONE ed ELENCO file vengono inseriti da tools/build-dist.mjs. In sviluppo (app/ servita direttamente) l'elenco è vuoto:
   il service worker non memorizza nulla e lascia passare tutto dalla rete. */
const VERSION = /*__VERSION__*/ 'dev';
const ASSETS = /*__ASSETS__*/ [];
const CACHE = 'fsc-' + VERSION;
const abs = p => new URL(p, self.registration.scope).href;

self.addEventListener('install', e => {
  // addAll è "tutto o niente": se un file manca non si installa una versione a metà
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(p => new Request(abs(p), { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('fsc-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Prima la copia salvata; la rete solo se manca. Le pagine aperte non cambiano a metà: la nuova versione arriva alla riapertura.
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || !ASSETS.length || new URL(r.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(r, { ignoreSearch: true }) || (r.mode === 'navigate' ? await c.match(abs('./')) : undefined);
    return hit || fetch(r);
  })());
});
