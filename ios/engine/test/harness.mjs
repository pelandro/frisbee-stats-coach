// Fa girare il motore iOS in un contesto JavaScript «nudo» (come JavaScriptCore: senza pagina) e lo pilota
// con la stessa interfaccia del banco di prova dei golden master della PWA (tests/golden/lib/harness.mjs):
// così gli stessi scenari si possono rigiocare sul motore e confrontare con la PWA.
import vm from 'node:vm';
import { bundle } from '../build.mjs';
import { parseHtml } from '../src/minidom.js';

export const T0 = Date.parse('2026-10-20T10:00:00+02:00');
let code = null;

export async function createEngine({ seed = null, seedRaw = null, seedLegacy = null, storageFails = false, sync = null, cloud = null, onFetch = null, onGeo = null, store: keptStore = null, clock = 10000, fixed = T0, idb = true } = {}) {
  code = code || await bundle({ app: process.env.APP_DIR || null });
  const store = keptStore || new Map();
  if (seed) store.set('ult-stats2', JSON.stringify(seed));
  if (seedRaw != null) store.set('ult-stats2', seedRaw);
  if (seedLegacy) store.set('ult-stats', JSON.stringify(seedLegacy));
  const state = { clock };
  const ctx = vm.createContext({
    __host: {
      noIndexedDB: !idb,
      storageGet: k => (store.has(k) ? store.get(k) : null),
      storageSet: (k, v) => { if (storageFails) return false; store.set(k, v); return true; },
      storageRemove: k => { store.delete(k); },
      storageKeys: () => JSON.stringify([...store.keys()])
    },
    __clock: () => state.clock
  });
  // data fissa e numeri casuali con seme, come nel banco di prova della PWA (servono id e date identici)
  vm.runInContext(`(() => { const R = Date; let now = ${fixed}; globalThis.__setNow = t => { now = t; };
    globalThis.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } };
    let a = 42; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })()`, ctx);
  vm.runInContext(code, ctx, { filename: 'engine.js' });

  const h = { store, clock: () => state.clock, errors: [], toasts: [], haptics: [], files: [], requests: [], shareMode: 'ok', ctx };
  h.call = (method, args) => {
    const r = JSON.parse(ctx.FS_call(method, args === undefined ? '' : JSON.stringify(args)));
    if (!r.ok) throw new Error(`${method}: ${r.error}\n${r.stack}`);
    return r.result;
  };
  h.drain = async () => {
    for (let round = 0; round < 40; round++) {
      await new Promise(r => setImmediate(r));                  // lascia finire le promesse dentro il motore
      const { events } = h.call('drain');
      if (!events.length) return;
      for (const e of events) {
        if (e.type === 'error') h.errors.push(e.message);
        else if (e.type === 'toast') { h.toasts.push(e.message); h.lastToast = e; }
        else if (e.type === 'haptic') h.haptics.push(e.kind);
        else if (e.type === 'download') h.files.push({ filename: e.name, type: e.mime, buf: Buffer.from(e.b64, 'base64') });
        else if (e.type === 'geolocate') { const p = onGeo ? onGeo(e) : {}; h.call('geoDone', Object.assign({ id: e.id }, p.latitude == null ? {} : { latitude: p.latitude, longitude: p.longitude })); }
        else if (e.type === 'share') { if (h.shareMode === 'ok') for (const f of e.files) h.files.push({ filename: f.name, type: f.mime, buf: Buffer.from(f.b64, 'base64') }); h.call('shareDone', { id: e.id, outcome: h.shareMode }); }
        else if (e.type === 'fetch') { h.requests.push(e.url); if (!onFetch) h.call('fetchFail', { id: e.id }); else { const r = await onFetch(e); h.call('fetchDone', { id: e.id, status: r.status, body: r.body }); } }
      }
    }
  };
  h.tick = async (ms = 60) => {
    const end = state.clock + ms;
    for (let guard = 0; guard < 5000; guard++) {
      const { nextTimer } = h.peek();
      if (nextTimer === null || state.clock + nextTimer > end) break;
      state.clock += Math.max(1, nextTimer); h.call('tick'); await h.drain();
    }
    state.clock = end; h.call('tick'); await h.drain();
  };
  h.peek = () => { const r = h.call('drain'); for (const e of r.events) { if (e.type === 'error') h.errors.push(e.message); else if (e.type === 'toast') h.toasts.push(e.message); } return r; };
  /* come il browser: senza un valore si tocca il PRIMO tasto a schermo con quell'azione (e se è spento vale il motivo, non l'azione) */
  h.find = (a, v, o = {}) => parseHtml(h.call('screenHtml')).find(n => n.attrs['data-a'] === a && (v === undefined || v === null || n.attrs['data-v'] === String(v))
    && (o.i == null || n.attrs['data-i'] === String(o.i)) && (!o.r || n.attrs['data-r'] === String(o.r)))[0] || null;
  h.act = async (a, v, o = {}) => {
    const el = a === 'tab' ? null : h.find(a, v, o);
    const d = el ? el.attrs : {};
    h.call('act', { a, v: v !== undefined && v !== null ? v : d['data-v'], i: o.i != null ? o.i : d['data-i'], r: o.r || d['data-r'], x: o.x, y: o.y,
      off: !!el && /(^|\s)off(\s|$)/.test(d.class || ''), why: d['data-why'] });
    await h.drain(); await h.tick(40);
  };
  h.view = () => h.call('view');
  h.field = async (fx, fy) => h.act('av_f', undefined, { x: fx, y: fy });
  h.set = async (sel, value, { change = false } = {}) => {
    const m = /^#([\w-]+)$/.exec(sel); if (!m) throw new Error('selettore non supportato: ' + sel);
    h.call(change ? 'change' : 'input', { id: m[1], value }); await h.drain(); await h.tick(40);
  };
  h.settings = async () => h.act('tab', 'set');
  h.state = async () => h.call('state').S;
  h.ids = async () => (await h.state()).roster.map(p => p.id);
  h.importFiles = async list => { h.call('importFiles', { files: list.map(f => ({ name: f.name, mime: f.mimeType, b64: Buffer.from(f.buffer).toString('base64') })) }); await h.drain(); await h.tick(3000); };
  h.importFile = async (name, buffer, mimeType) => h.importFiles([{ name, buffer, mimeType }]);
  h.finalState = () => { const v = store.get('ult-stats2'); if (!v) return ''; try { return JSON.stringify(JSON.parse(v), null, 1); } catch (e) { return v; } };
  h.setTime = t => ctx.__setNow(t);
  h.snap = async () => {};                                       // non c'è una pagina da fotografare
  h.quiet = async () => h.drain();
  h.call('boot', { sync, cloud, width: 390, height: 844 });
  await h.drain();
  await h.tick(200);
  return h;
}
