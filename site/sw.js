/* Service worker di Ultimate Stats: precarica TUTTA l'app per usarla senza rete.
   VERSIONE ed ELENCO file vengono inseriti da tools/build-dist.mjs. In sviluppo (app/ servita direttamente) l'elenco è vuoto:
   il service worker non memorizza nulla e lascia passare tutto dalla rete. */
const VERSION = "35183ceeb250";
const ASSETS = ["./","build.json","css/00-token.css","css/01-base.css","css/02-stile-ios.css","css/03-colori-dettagli.css","css/04-schermi-larghi-esiti.css","css/05-liquid-glass.css","css/06-aiuto-motivi.css","css/07-conferma.css","css/08-menu-scorrimento.css","css/09-allineamento.css","css/10-statistiche.css","css/11-partita-in-corso.css","css/12-vetro-liquido.css","css/13-avanzata.css","css/14-rifinitura.css","css/14a-stile-sportivo.css","css/15-modalita-campo.css","fonts/OFL.txt","fonts/plus-jakarta-sans-latin-wght.woff2","icons/apple-touch-icon.png","icons/favicon-32.png","icons/favicon.svg","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","icons/icon-maskable.svg","icons/icon.svg","js/00-piattaforma-file.js","js/00a-stato.js","js/01-util.js","js/01a-formati.js","js/02-molle-ios.js","js/02a-archivio-base.js","js/02b-archivio-copie.js","js/02c-archivio-compresso.js","js/03-stato-dati.js","js/04-tema.js","js/05-helper-partita.js","js/05a-avanzata-stato.js","js/06-regole-partita.js","js/07-statistiche.js","js/08-vista-home.js","js/09-vista-squadra.js","js/10-vista-nuova-partita.js","js/11-vista-partita.js","js/12-vista-statistiche.js","js/12a-componenti-dati.js","js/13-aiuto.js","js/14-scorrimento-menu.js","js/15-conferme-selettori.js","js/16-aggregati-linee.js","js/17-stati-vuoti.js","js/18-vista-andamento.js","js/19-vista-generali.js","js/19a-confronto.js","js/20-report.js","js/20a-immagine.js","js/21-avvisi.js","js/22-esporta-pdf.js","js/23-vista-partita-finita.js","js/24-regole-mixed.js","js/25-vista-recap.js","js/26-filtri.js","js/27-statistiche-avanzate.js","js/27a-avanzata-modello.js","js/27b-avanzata-statistiche.js","js/27c-avanzata-vista-statistiche.js","js/27d-avanzata-analisi.js","js/27e-avanzata-vista-analisi.js","js/27g-avanzata-esporta.js","js/27h-statistiche-livelli.js","js/28-vista-linea.js","js/28a-linee-salvate.js","js/28b-conto-timeout.js","js/29-regole-varie.js","js/30-icone-navigazione.js","js/31-effetti.js","js/31a-barra-schede.js","js/31b-vetro.js","js/31c-schermo-acceso.js","js/31d-scorri-livelli.js","js/32-render.js","js/33-gestore-click.js","js/33a-avanzata-campo.js","js/33b-avanzata-azioni.js","js/33c-analisi-azioni.js","js/34-persistenza-cloud.js","js/34a-backup-importa.js","js/34b-sync-rete.js","js/34c-sync-motore.js","js/34d-account-multipli.js","js/34e-altre-schede.js","js/35-vista-tabella-giocatori.js","js/36-regole-modifica.js","js/36a-archivio-pannelli.js","js/36b-sync-pannelli.js","js/36c-completa.js","js/37-vista-modifica.js","js/38-azioni-modifica.js","js/38b-vento.js","js/39-gestori-input.js","js/40-avvio.js","js/41-pwa.js","js/main.js","manifest.webmanifest","sync-config.js"];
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
