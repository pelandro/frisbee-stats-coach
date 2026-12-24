// Harness per i test "golden master": pilota l'app in Chromium in modo DETERMINISTICO.
// - orologio finto e sospeso: i timer (e quindi toast, animazioni, cronometri) avanzano solo con tick()
// - Math.random con seme fisso
// - movimento ridotto (nessuna animazione CSS)
// - cattura dei file che l'app salva (PDF, backup)
// - registro delle azioni (data-a) toccate, per misurare la copertura
import { engine } from '../../helpers/motore.mjs';
import { startServer } from '../../../tools/serve.mjs';
import { debugTransform } from '../../../tools/instrument.mjs';

export const T0 = Date.parse('2026-10-20T10:00:00+02:00');
export const TARGETS = { original: '/original/frisbee-stats-coach-original.html', app: '/app/index.html' };

let shared = null;
export async function boot() {
  if (shared) return shared;
  const srv = await startServer(0, undefined, { instrument: debugTransform });   // l'app a moduli espone i suoi nomi alla pagina solo qui (tools/instrument.mjs)
  const browser = await engine.launch();
  shared = { srv, browser };
  return shared;
}
export async function shutdown() {
  if (!shared) return;
  await shared.browser.close();
  await new Promise(r => shared.srv.server.close(r));
  shared = null;
}

const css = v => String(v).replace(/["\\]/g, '\\$&');
export const pretty = html => html.replace(/></g, '>\n<');

export async function createHarness({ target = 'original', seed = null, seedRaw = null, seedLegacy = null, storageFails = false, idb = false, syncFake = null, shareMode = 'none', viewport = { width: 390, height: 844 }, colorScheme = 'light', scale = 1 } = {}) {
  const { srv, browser } = await boot();
  const context = await browser.newContext({ serviceWorkers: 'block', viewport, deviceScaleFactor: scale, isMobile: true, hasTouch: true, locale: 'it-IT', timezoneId: 'Europe/Rome', colorScheme, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !(syncFake && /Failed to load resource: (the server responded with a status of [45]\d\d|net::ERR_FAILED)/.test(m.text()))) errors.push('console.error: ' + m.text()); });   // con il servizio finto, le risposte d'errore volute (codice sbagliato…) sono attese
  const external = [];
  page.on('request', r => { if (!r.url().startsWith(srv.url) && !r.url().startsWith('data:') && !r.url().startsWith('blob:') && !(syncFake && r.url().startsWith('https://fake.supabase.co/'))) external.push(r.url()); });

  const isApp = target === 'app';   // 'original' o un percorso di prova (mutante) = codice con i servizi degli Artifacts
  await page.addInitScript(({ seedState, seedRaw, seedLegacy, storageFails, isApp, shareMode, idb, syncOn }) => {
    // I test non devono mai parlare col servizio vero: di norma la sincronizzazione è spenta; con `sync: true` va al servizio FINTO (tests/helpers/fake-supabase.mjs)
    window.FSC_SYNC = syncOn ? { url: 'https://fake.supabase.co', key: 'chiave-anon-di-prova' } : { url: '', key: '' };
    // Di norma IndexedDB è spenta: la seconda copia dei dati è asincrona e non deve rendere i test dipendenti dai tempi.
    // Gli scenari che la provano la accendono con `idb: true`.
    if (!idb) { try { Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true }); } catch (e) {} }
    let a = 42;
    Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    // Archiviazione del browser: valori fissi (altrimenti "spazio usato" cambierebbe da una prova all'altra)
    try { const st = navigator.storage; if (st) { let granted = false; st.estimate = async () => ({ usage: 2500000, quota: 500000000 }); st.persist = async () => (granted = true); st.persisted = async () => granted; } } catch (e) {}
    window.__FSC_DEBUG__ = true;
    window.__acts = {};
    document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-a]'); if (b) window.__acts[b.dataset.a] = (window.__acts[b.dataset.a] || 0) + 1; }, true);
    window.__saved = []; window.__pending = 0;
    const keep = async (filename, data) => {
      window.__pending++;
      try {
        const buf = new Uint8Array(await data.arrayBuffer()); let s = '';
        for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode.apply(null, buf.subarray(i, i + 8192));
        window.__saved.push({ filename, type: data.type, b64: btoa(s) });
      } finally { window.__pending--; }
    };
    // L'ORIGINALE salva i file tramite il servizio "downloads" degli Artifacts: lo simuliamo. L'app NON deve averne bisogno.
    if (!isApp) window.claude = { use: async n => n === 'downloads' ? { save: async ({ filename, data }) => { await keep(filename, data); return { status: 'saved' }; } } : null };
    // Foglio di condivisione di sistema (Web Share) simulato, con esito scelto dal test: none | ok | cancel | denied
    window.__shareMode = shareMode; window.__shares = 0;
    const def = (k, v) => { try { Object.defineProperty(navigator, k, { value: v, configurable: true, writable: true }); } catch (e) {} };
    window.__applyShareMode = () => {
      if (window.__shareMode === 'none') { def('share', undefined); def('canShare', undefined); return; }
      def('canShare', d => !!(d && d.files && d.files.length));
      def('share', async d => {
        if (window.__shareMode === 'cancel') throw new DOMException('annullato', 'AbortError');
        if (window.__shareMode === 'denied') throw new DOMException('gesto non valido', 'NotAllowedError');
        window.__shares++; for (const f of d.files) await keep(f.name, f);
      });
    };
    window.__applyShareMode();
    // Download tramite <a download href=blob:>: lo catturiamo invece di scaricare davvero
    // (si ricorda il Blob quando viene creato l'indirizzo: leggerlo con fetch() sarebbe vietato dalla Content-Security-Policy della pagina)
    const blobs = new Map(), createUrl = URL.createObjectURL.bind(URL);
    URL.createObjectURL = o => { const u = createUrl(o); blobs.set(u, o); return u; };
    const origClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (this.hasAttribute('download') && /^blob:/.test(this.href)) { const n = this.download, b = blobs.get(this.href); window.__pending++; (b ? Promise.resolve(b) : fetch(this.href).then(r => r.blob())).then(x => keep(n, x)).finally(() => { window.__pending--; }); return; }
      return origClick.call(this);
    };
    try {
      if (!sessionStorage.getItem('__seeded')) {
        if (seedState) localStorage.setItem('ult-stats2', seedState);
        if (seedRaw != null) localStorage.setItem('ult-stats2', seedRaw);
        if (seedLegacy) localStorage.setItem('ult-stats', seedLegacy);
        sessionStorage.setItem('__seeded', '1');
      }
    } catch (e) {}
    if (storageFails) Storage.prototype.setItem = function () { throw new DOMException('QuotaExceededError', 'QuotaExceededError'); };
  }, { seedState: seed ? JSON.stringify(seed) : null, seedRaw, seedLegacy: seedLegacy ? JSON.stringify(seedLegacy) : null, storageFails, isApp, shareMode, idb, syncOn: !!syncFake });

  if (syncFake) {   // le richieste al servizio online vanno al servizio finto (stesso orologio della pagina)
    syncFake.t = T0;
    await context.route('https://fake.supabase.co/**', async route => {
      const req = route.request(), u = new URL(req.url()), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      let body; try { body = req.postDataJSON(); } catch (e) { /* senza corpo */ }
      try { const r = await syncFake.handle(req.method(), u.pathname + u.search, { token: (req.headers().authorization || '').replace(/^Bearer /, ''), body });
        await route.fulfill({ status: r.status, headers: Object.assign({ 'content-type': 'application/json' }, cors), body: r.json == null ? '' : JSON.stringify(r.json) }); }
      catch (e) { await route.abort('failed'); }
    });
  }
  await page.clock.install({ time: T0 });
  await page.clock.setFixedTime(T0);   // Date.now() fisso già durante il caricamento (id creati all'avvio)
  await page.goto(srv.url + (TARGETS[target] || target));
  await page.clock.pauseAt(T0 + 10000);
  await page.clock.runFor(200);
  // Le funzioni asincrone dell'app (importazione: impFiles, impApply) vengono contate in __pending: così i test aspettano (in tempo reale)
  // che finiscano PRIMA di far avanzare l'orologio finto. Senza, il momento in cui la pagina si ridisegna dipendeva dalla velocità del computer.
  // L'app a moduli non ha nomi globali da avvolgere: il conteggio lo aggiunge il server di prova (tools/instrument.mjs).

  const h = {
    page, errors, external, target,
    async tick(ms = 60) { await page.clock.runFor(ms); },
    async click(sel) {
      await page.evaluate(s => { const e = document.querySelector(s); if (!e) throw new Error('elemento mancante: ' + s); e.click(); }, sel);
      await h.quiet(); await h.tick(40);
    },
    // tocco sul campo (SVG) della registrazione avanzata, a una frazione fx,fy (0…1) della larghezza e dell'altezza dello schermo.
    // Le coordinate si scrivono sull'evento: il browser toglierebbe i decimali di pixel e il punto dipenderebbe dai caratteri installati sul computer
    async field(fx, fy) {
      await page.evaluate(([x, y]) => { const s = document.querySelector('svg.fld'); if (!s) throw new Error('campo mancante'); const r = s.getBoundingClientRect(); const ev = new MouseEvent('click', { bubbles: true }); Object.defineProperty(ev, 'clientX', { value: r.left + x * r.width }); Object.defineProperty(ev, 'clientY', { value: r.top + y * r.height }); s.dispatchEvent(ev); }, [fx, fy]);
      await h.quiet(); await h.tick(40);
    },
    async act(a, v, o = {}) {
      let sel = `[data-a="${a}"]`;
      if (v !== undefined && v !== null) sel += `[data-v="${css(v)}"]`;
      if (o.i != null) sel += `[data-i="${o.i}"]`;
      if (o.r) sel += `[data-r="${o.r}"]`;
      await h.click(o.root ? `${o.root} ${sel}` : sel);
    },
    // in «Nuova partita» le regole partono chiuse quando ci sono già quelle dell'ultima volta: si aprono come farebbe una persona
    async regole() { if (await h.has('[data-a="open"][data-v="nfo"][aria-expanded="false"]')) await h.act('open', 'nfo'); },
    fake: syncFake,
    // aspetta (tempo reale) che una condizione nella pagina diventi vera, ad es. la fine di una sincronizzazione
    async until(expr, ms = 5000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(expr)) { await h.tick(60); return true; } await new Promise(r => setTimeout(r, 25)); } throw new Error('condizione non raggiunta: ' + expr); },
    async has(sel) { return page.evaluate(s => !!document.querySelector(s), sel); },
    async set(sel, value, { change = false } = {}) {
      await page.evaluate(([s, v, ch]) => {
        const e = document.querySelector(s); if (!e) throw new Error('campo mancante: ' + s);
        e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); if (ch) e.dispatchEvent(new Event('change', { bubbles: true }));
      }, [sel, value, change]);
      await h.tick(40);
    },
    async contextmenu(sel) {
      await page.evaluate(s => { const e = document.querySelector(s); if (!e) throw new Error('elemento mancante: ' + s); e.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })); }, sel);
      await h.tick(40);
    },
    async key(k) { await page.evaluate(k => document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })), k); await h.tick(40); },
    // Vai alle impostazioni (card Aspetto e Salvataggio): nell'app sono la scheda «Impostazioni»; nell'originale stavano nella scheda Squadra
    // (`giaInSquadra`: il percorso dell'originale era già lì, e ripetere il tocco sulla scheda non va fatto, per non cambiare i passi congelati)
    async settings(giaInSquadra = false) { if (target === 'app') await h.act('tab', 'set'); else if (!giaInSquadra) await h.act('tab', 'team'); },
    async ids() { return page.evaluate(() => S.roster.map(p => p.id)); },
    async state() { return page.evaluate(() => JSON.parse(JSON.stringify(S))); },
    async evalg(fn, arg) { return page.evaluate(fn, arg); },
    async importFile(name, buffer, mimeType = 'application/octet-stream') { return h.importFiles([{ name, buffer, mimeType }]); },
    async importFiles(list) {
      await page.setInputFiles('#pdfin', list.map(f => ({ name: f.name, mimeType: f.mimeType || 'application/octet-stream', buffer: Buffer.from(f.buffer) })));
      await h.quiet(); await h.tick(300);
    },
    async quiet() { for (let i = 0; i < 300 && await page.evaluate(() => window.__pending); i++) await new Promise(r => setTimeout(r, 10)); },   // aspetta (tempo reale) le operazioni asincrone dell'app
    _files: [], _acts: {},
    async setShare(mode) { await page.evaluate(m => { window.__shareMode = m; window.__applyShareMode(); }, mode); },
    async shares() { return page.evaluate(() => window.__shares); },
    async harvest() { // travasa file e azioni dalla pagina: un ricaricamento li perderebbe
      for (let i = 0; i < 80 && await page.evaluate(() => window.__pending); i++) await new Promise(r => setTimeout(r, 25));   // attende i salvataggi asincroni (tempo reale)
      const r = await page.evaluate(() => { const o = { f: window.__saved.slice(), a: { ...window.__acts } }; window.__saved = []; window.__acts = {}; return o; });
      h._files.push(...r.f); Object.entries(r.a).forEach(([k, v]) => { h._acts[k] = (h._acts[k] || 0) + v; });
    },
    async files() { await h.harvest(); return h._files.map(f => ({ ...f })); },
    async clearFiles() { await h.harvest(); h._files = []; },
    async reset() { // svuota l'archivio e ricarica (il seme iniziale NON viene riapplicato)
      await h.harvest();
      await page.evaluate(() => { localStorage.clear(); });
      await page.reload();           // l'orologio finto resta sospeso all'ultimo istante raggiunto
      await h.tick(200);
    },
    async settle() { // lascia passare un fotogramma reale (eventi di scorrimento) e poi fa girare i timer finti
      await page.waitForTimeout(60); await h.tick(40);
      await page.waitForTimeout(30); await h.tick(40);
    },
    async snap(label) {
      await h.settle();
      const raw = await page.evaluate(() => {
        const g = id => { const e = document.getElementById(id); return e ? e.innerHTML : ''; };
        const t = document.getElementById('toast');
        const m = document.getElementById('ctxm');
        const st = id => { const e = document.getElementById(id); return e ? e.textContent.length + ':' + e.textContent.slice(0, 40) : '-'; };
        return { app: g('app'), tabs: g('tabs'), nb: g('nb'), rep: g('rep'),
          toast: t && t.style.display !== 'none' && t.classList.contains('in') ? t.textContent : '',
          menu: m ? m.outerHTML.replace(/ style="[^"]*"/g, '') : '',
          body: document.body.className, html: document.documentElement.className, scrollY: Math.round(window.scrollY),
          styles: ['sprs', 'pfs', 'glss'].map(st).join(' | ') };
      });
      const text = ['[app]', pretty(raw.app), '[tabs]', pretty(raw.tabs), '[nb]', pretty(raw.nb), '[rep]', pretty(raw.rep),
        '[toast] ' + raw.toast, '[menu] ' + pretty(raw.menu), '[body] ' + raw.body, '[html] ' + raw.html, '[scrollY] ' + raw.scrollY, '[styles] ' + raw.styles].join('\n');
      h.snaps.push({ label, text });
      return text;
    },
    snaps: [],
    async acts() { await h.harvest(); return { ...h._acts }; },
    async finalState() { return page.evaluate(() => { const v = localStorage.getItem('ult-stats2'); return v ? JSON.stringify(JSON.parse(v), null, 1) : ''; }); },
    async close() { await context.close(); }
  };
  return h;
}
