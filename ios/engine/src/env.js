/* Ambiente minimo di «browser» per far girare la logica della PWA dentro JavaScriptCore (app iOS) e nei test.
   Qui NON c'è logica dell'app: solo i servizi che il codice si aspetta. Tutto ciò che tocca il mondo esterno
   (archivio, file, rete, posizione, avvisi) passa da `__host` (funzioni native) o dalla coda di eventi che il
   nativo legge con FS.drain(). Questo file deve essere importato PRIMA di qualunque modulo dell'app. */

const G = globalThis;
const host = G.__host || {};
/* orologio dei timer: di norma l'ora vera; i test ne mettono uno finto (__clock) che avanza solo a comando */
const mono = () => (G.__clock ? G.__clock() : Date.now());
const T0 = mono();

/* ---- coda degli eventi verso il nativo ---- */
export const events = [];
export const emit = (type, data) => { events.push(Object.assign({ type }, data)); };

/* ---- archivio: localStorage sopra il deposito nativo (in memoria se il nativo non c'è) ---- */
const mem = new Map();
const IDB = 'idb.';
const allKeys = () => (host.storageKeys ? JSON.parse(host.storageKeys()) : [...mem.keys()]);
const storage = {
  getItem(k) { k = String(k); if (host.storageGet) { const v = host.storageGet(k); return v == null ? null : String(v); } return mem.has(k) ? mem.get(k) : null; },
  setItem(k, v) {
    k = String(k); v = String(v);
    if (host.storageSet) { if (host.storageSet(k, v) === false) { const e = new Error('spazio esaurito o scrittura non riuscita'); e.name = 'QuotaExceededError'; throw e; } }
    else mem.set(k, v);
  },
  removeItem(k) { k = String(k); if (host.storageRemove) host.storageRemove(k); else mem.delete(k); },
  /* le copie automatiche (vedi sotto, «IndexedDB») stanno nello stesso deposito ma non fanno parte di localStorage */
  keys() { return allKeys().filter(k => !k.startsWith(IDB)); },
  key(i) { const k = this.keys()[i]; return k === undefined ? null : k; },
  get length() { return this.keys().length; },
  clear() { this.keys().forEach(k => this.removeItem(k)); }
};

/* ---- IndexedDB: quanto ne usa la PWA per le copie automatiche (02b): depositi senza chiave interna, leggi, scrivi, cancella.
   Ogni voce è un file a sé; una transazione che scrive due voci le scrive tutte e due o nessuna (se una fallisce si torna indietro).
   Le risposte arrivano dopo, come nel browser. ---- */
const later = f => Promise.resolve().then(f);
function idbTransaction(mode) {
  const ops = [], reads = [];
  const t = { oncomplete: null, onabort: null, onerror: null, error: null };
  const key = (store, k) => IDB + store + '.' + k;
  t.objectStore = store => {
    const read = fn => { const req = { result: undefined, onsuccess: null }; reads.push(() => { req.result = fn(); if (req.onsuccess) req.onsuccess(); }); return req; };
    const parse = raw => (raw == null ? undefined : JSON.parse(raw));
    return {
      get: k => read(() => parse(storage.getItem(key(store, k)))),
      /* una copia rovinata non deve nascondere le altre: si salta */
      getAll: () => read(() => allKeys().filter(k => k.startsWith(key(store, ''))).sort().map(k => { try { return parse(storage.getItem(k)); } catch (e) { return undefined; } }).filter(v => v !== undefined)),
      put(v, k) { if (mode !== 'readwrite') throw new Error('transazione di sola lettura'); ops.push([key(store, k), JSON.stringify(v)]); return {}; },
      delete(k) { if (mode !== 'readwrite') throw new Error('transazione di sola lettura'); ops.push([key(store, k), null]); return {}; }
    };
  };
  later(() => {
    const undo = [];
    try {
      for (const [k, v] of ops) { undo.push([k, storage.getItem(k)]); if (v === null) storage.removeItem(k); else storage.setItem(k, v); }
      for (const r of reads) r();
    } catch (e) {
      for (const [k, v] of undo.reverse()) { try { if (v === null) storage.removeItem(k); else storage.setItem(k, v); } catch (x) {} }
      t.error = e; if (t.onabort) t.onabort();
      return;
    }
    if (t.oncomplete) t.oncomplete();
  });
  return t;
}
const idbShim = {
  open() {
    const req = { result: { objectStoreNames: { contains: () => true }, createObjectStore() {}, close() {}, transaction: (stores, mode) => idbTransaction(mode), onversionchange: null }, onupgradeneeded: null, onsuccess: null, onerror: null, onblocked: null };
    later(() => { if (req.onsuccess) req.onsuccess(); });
    return req;
  }
};

/* ---- timer (JavaScriptCore non li ha): il nativo chiama FS.tick() ---- */
let timerSeq = 0;
const timers = new Map();
/* timer che servono solo a una riproduzione sullo schermo: quando è ferma non devono svegliare l'app */
let display = false;
export const displayTimers = f => { display = true; try { f(); } finally { display = false; } };
const addTimer = (fn, ms, every, args) => { const id = ++timerSeq; timers.set(id, { display, fn, at: mono() + Math.max(0, +ms || 0), every: every ? Math.max(1, +ms || 1) : 0, args }); return id; };
export function runTimers() {
  const now = mono();
  for (let guard = 0; guard < 1000; guard++) {
    let best = null, bestId = 0;
    for (const [id, t] of timers) if (t.at <= now && (!best || t.at < best.at || (t.at === best.at && id < bestId))) { best = t; bestId = id; }
    if (!best) return;
    if (best.every) best.at = best.display ? now + best.every : best.at + best.every; else timers.delete(bestId);
    try { best.fn(...best.args); } catch (e) { emit('error', { message: 'timer: ' + e.message }); }
  }
}
/* millisecondi al prossimo timer (null = nessuno): il nativo programma il prossimo tick */
export const nextTimer = playing => { let m = null; for (const t of timers.values()) if ((playing || !t.display) && (m === null || t.at < m)) m = t.at; return m === null ? null : Math.max(0, m - mono()); };

/* ---- testo e byte ---- */
class TextEncoderShim {
  encode(s) {
    const out = [];
    for (const ch of String(s)) {
      let c = ch.codePointAt(0);
      if (c >= 0xD800 && c <= 0xDFFF) c = 0xFFFD;
      if (c < 128) out.push(c);
      else if (c < 2048) out.push(192 | c >> 6, 128 | c & 63);
      else if (c < 65536) out.push(224 | c >> 12, 128 | c >> 6 & 63, 128 | c & 63);
      else out.push(240 | c >> 18, 128 | c >> 12 & 63, 128 | c >> 6 & 63, 128 | c & 63);
    }
    return Uint8Array.from(out);
  }
}
class TextDecoderShim {
  constructor(label) { this.latin = /latin|1252|8859/i.test(label || ''); }
  decode(buf) {
    if (!buf) return '';
    const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf.buffer || buf, buf.byteOffset || 0, buf.byteLength);
    let s = '', i = 0;
    if (!this.latin && b[0] === 0xEF && b[1] === 0xBB && b[2] === 0xBF) i = 3;
    const chunk = [];
    const flush = () => { s += String.fromCodePoint.apply(null, chunk); chunk.length = 0; };
    while (i < b.length) {
      let c = b[i++];
      if (!this.latin && c >= 128) {
        const n = c >= 240 && c < 248 ? 3 : c >= 224 ? 2 : c >= 192 ? 1 : 0;
        if (!n || i + n > b.length) c = 0xFFFD;
        else { c &= 0x3F >> n; for (let k = 0; k < n; k++) { const d = b[i]; if ((d & 0xC0) !== 0x80) { c = 0xFFFD; break; } c = c << 6 | d & 63; i++; } if (c > 0x10FFFF) c = 0xFFFD; }
      }
      chunk.push(c);
      if (chunk.length > 8000) flush();
    }
    flush();
    return s;
  }
}
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function btoaShim(s) {
  s = String(s); let out = '';
  for (let i = 0; i < s.length; i += 3) {
    const a = s.charCodeAt(i), b = s.charCodeAt(i + 1), c = s.charCodeAt(i + 2);
    if (a > 255 || b > 255 || c > 255) throw new Error('carattere fuori da Latin-1');
    const n = (a << 16) | ((b || 0) << 8) | (c || 0);
    out += B64[n >> 18 & 63] + B64[n >> 12 & 63] + (i + 1 < s.length ? B64[n >> 6 & 63] : '=') + (i + 2 < s.length ? B64[n & 63] : '=');
  }
  return out;
}
export function atobShim(s) {
  s = String(s).replace(/[\t\n\f\r ]/g, '').replace(/=+$/, '');
  if (s.length % 4 === 1 || /[^A-Za-z0-9+/]/.test(s)) throw new Error('base64 non valido');
  let out = '', buf = 0, bits = 0;
  for (const ch of s) { buf = (buf << 6) | B64.indexOf(ch); bits += 6; if (bits >= 8) { bits -= 8; out += String.fromCharCode(buf >> bits & 255); } }
  return out;
}
export const bytesToB64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoaShim(s); };
export const b64ToBytes = s => { const t = atobShim(s), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u; };

/* ---- Blob e File: quanto basta a esportare e importare ---- */
class BlobShim {
  constructor(parts = [], opts = {}) {
    const enc = new TextEncoderShim();
    const list = parts.map(p => p instanceof BlobShim ? p._b : typeof p === 'string' ? enc.encode(p) : p instanceof ArrayBuffer ? new Uint8Array(p) : new Uint8Array(p.buffer, p.byteOffset, p.byteLength));
    const b = new Uint8Array(list.reduce((n, x) => n + x.length, 0));
    let o = 0; for (const x of list) { b.set(x, o); o += x.length; }
    this._b = b; this.type = String(opts.type || '').toLowerCase(); this.size = b.length;
  }
  arrayBuffer() { return Promise.resolve(this._b.slice().buffer); }
  text() { return Promise.resolve(new TextDecoderShim().decode(this._b)); }
}
class FileShim extends BlobShim {
  constructor(parts, name, opts = {}) { super(parts, opts); this.name = String(name); this.lastModified = opts.lastModified || Date.now(); }
}

/* ---- richieste asincrone risolte dal nativo: condivisione, rete, posizione ---- */
let reqSeq = 0;
const pending = new Map();
const request = (type, data) => new Promise((ok, ko) => { const id = ++reqSeq; pending.set(id, { ok, ko }); emit(type, Object.assign({ id }, data)); });
export const settle = (id, value, error) => { const p = pending.get(id); if (!p) return false; pending.delete(id); if (error) p.ko(error); else p.ok(value); return true; };
const named = (name, message) => { const e = new Error(message || name); e.name = name; return e; };
export const errors = { named };

const share = d => request('share', { files: (d.files || []).map(f => ({ name: f.name, mime: f.type, b64: bytesToB64(f._b) })) });
function fetchShim(url, o = {}) {
  return request('fetch', { url: String(url), method: o.method || 'GET', headers: Object.assign({}, o.headers), body: o.body == null ? null : String(o.body) })
    .then(r => ({ ok: r.status >= 200 && r.status < 300, status: r.status, text: () => Promise.resolve(r.body), json: () => new Promise(res => res(JSON.parse(r.body))) }));
}

/* ---- documento finto: la pagina non esiste, gli elementi che il codice cerca non ci sono ---- */
export const fieldHook = { lookup: null };
const listeners = { document: new Map(), window: new Map() };
const addL = (where, t, f) => { if (!listeners[where].has(t)) listeners[where].set(t, []); listeners[where].get(t).push(f); };
const removeL = (where, t, f) => { const a = listeners[where].get(t); if (a) { const i = a.indexOf(f); if (i >= 0) a.splice(i, 1); } };
export const fire = (where, type, ev) => { for (const f of (listeners[where].get(type) || []).slice()) f(ev); };

export function element(extra) {
  const classes = new Set(), attrs = new Map(), own = new Map();
  return Object.assign({
    style: { setProperty() {}, getPropertyValue() { return ''; }, removeProperty() {} }, dataset: {}, children: [], childNodes: [], value: '', textContent: '', innerHTML: '',
    classList: { add: (...c) => c.forEach(x => classes.add(x)), remove: (...c) => c.forEach(x => classes.delete(x)), contains: c => classes.has(c), toggle(c, on) { const w = on === undefined ? !classes.has(c) : !!on; if (w) classes.add(c); else classes.delete(c); return w; } },
    setAttribute: (k, v) => attrs.set(k, String(v)), getAttribute: k => (attrs.has(k) ? attrs.get(k) : null), removeAttribute: k => attrs.delete(k), hasAttribute: k => attrs.has(k),
    addEventListener(t, f) { if (!own.has(t)) own.set(t, []); own.get(t).push(f); }, removeEventListener() {},
    dispatch(t, ev) { for (const f of own.get(t) || []) f(ev); },
    appendChild(c) { return c; }, removeChild(c) { return c; }, remove() {}, focus() {}, blur() {}, click() {},
    closest() { return null; }, querySelector() { return null; }, querySelectorAll() { return []; }, contains() { return false; }, matches() { return false; },
    getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }; }, animate() { return { onfinish: null, oncancel: null }; }
  }, extra);
}
/* «scarica il file» (<a download>): è la via di riserva quando la condivisione non riesce; il file va comunque al nativo */
const blobs = new Map(); let blobSeq = 0;
const urlShim = { createObjectURL: o => { const u = 'blob:app/' + (++blobSeq); blobs.set(u, o); return u; }, revokeObjectURL: u => { blobs.delete(u); } };
function anchor() {
  const a = element({ href: '', download: '', rel: '' });
  a.click = () => { const b = blobs.get(a.href); if (b && a.download) emit('download', { name: a.download, mime: b.type, b64: bytesToB64(b._b) }); };
  return a;
}
const persistent = {};
for (const id of ['app', 'tabs', 'nb', 'rep', 'pdfin', 'pimgin']) persistent[id] = element({ id });

const documentShim = {
  hidden: false, visibilityState: 'visible', activeElement: null,
  body: element(), documentElement: element(), head: element(),
  getElementById: id => persistent[id] || (fieldHook.lookup ? fieldHook.lookup(String(id)) : null),
  querySelector: () => null, querySelectorAll: () => [],
  createElement: tag => (String(tag).toLowerCase() === 'a' ? anchor() : element()), createTextNode: () => element(),
  addEventListener: (t, f) => addL('document', t, f), removeEventListener: (t, f) => removeL('document', t, f)
};
export const elements = persistent;

const navigatorShim = {
  userAgent: 'UltimateStats-iOS', onLine: true, language: 'it-IT',
  share, canShare: d => !!(d && d.files && d.files.length),
  clipboard: {
    writeText: t => { emit('clipboard', { text: String(t) }); return Promise.resolve(); },
    write: items => items[0].getType('text/plain').then(b => b.text()).then(text => { emit('clipboard', { text }); })
  },
  geolocation: { getCurrentPosition: (ok, ko) => { request('geolocate', {}).then(c => ok({ coords: c }), ko); } },
  storage: {
    estimate: () => Promise.resolve({ usage: 0, quota: 0 }), persist: () => Promise.resolve(true), persisted: () => Promise.resolve(true)
  }
};

/* ---- installazione dei globali ---- */
const define = (k, v) => { Object.defineProperty(G, k, { value: v, configurable: true, writable: true }); };
define('window', G);
define('document', documentShim);
define('localStorage', storage);
if (!host.noIndexedDB) define('indexedDB', idbShim);   // le prove di parità la tolgono quando anche la PWA di riferimento ne è priva
define('navigator', navigatorShim);
define('location', { protocol: 'app:', hostname: '', search: '', href: 'app://ultimate-stats/', origin: 'app://ultimate-stats', reload: () => emit('reload', {}) });
define('innerWidth', 390); define('innerHeight', 844); define('scrollY', 0);
define('scrollTo', () => {}); define('getComputedStyle', () => ({ position: 'static', getPropertyValue: () => '' }));
define('matchMedia', q => ({ matches: !!(G.__prefs && G.__prefs.reduceMotion && /reduced-motion/.test(q)), addEventListener() {}, removeEventListener() {} }));
define('addEventListener', (t, f) => addL('window', t, f));
define('removeEventListener', (t, f) => removeL('window', t, f));
define('requestAnimationFrame', f => addTimer(f, 16, false, [0]));
define('cancelAnimationFrame', id => timers.delete(id));
define('setTimeout', (f, ms, ...a) => addTimer(f, ms, false, a));
define('clearTimeout', id => timers.delete(id));
define('setInterval', (f, ms, ...a) => addTimer(f, ms, true, a));
define('clearInterval', id => timers.delete(id));
define('performance', { now: () => mono() - T0 });
define('TextEncoder', TextEncoderShim);
define('URL', urlShim);
define('TextDecoder', TextDecoderShim);
define('btoa', btoaShim);
define('atob', atobShim);
define('Blob', BlobShim);
define('File', FileShim);
define('ClipboardItem', class { constructor(map) { this.map = map; } getType(t) { return Promise.resolve(this.map[t]); } });
define('fetch', fetchShim);
if (typeof G.CSS === 'undefined') define('CSS', { escape: s => String(s).replace(/["\\\]\[]/g, '\\$&') });
