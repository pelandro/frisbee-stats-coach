// Carica il JavaScript dell'app ORIGINALE in un ambiente isolato (node:vm) con un DOM finto, senza avviare l'interfaccia.
// Serve a provare le funzioni di logica e statistiche. L'app non viene modificata.
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export const ORIGINAL = path.join(ROOT, 'original/frisbee-stats-coach-original.html');
// Quale codice provare: l'originale congelato (default) oppure l'app in sviluppo (APP_TARGET=app).
export const TARGET = process.env.APP_TARGET === 'app' ? 'app' : 'original';
function sourceJs(target = TARGET) {
  if (target === 'app') {
    const dir = process.env.APP_DIR || path.join(ROOT, 'app');   // APP_DIR: copia dell'app con un difetto introdotto apposta (tools/mutation-check-app.mjs)
    const idx = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
    return [...idx.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => fs.readFileSync(path.join(dir, m[1]), 'utf8')).join('');
  }
  const html = fs.readFileSync(ORIGINAL, 'utf8');
  return html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
}

// Oggetto "universale": qualunque proprietà/chiamata restituisce se stesso (copre document.getElementById(..).addEventListener(..)).
const noop = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'length' ? 0 : noop, apply: () => noop, construct: () => noop, set: () => true });

export function loadApp({ state = null, raw = null, legacy = null, claude = null, storageThrows = false, preStore = null, target = TARGET, globals = null } = {}) {
  let js = sourceJs(target);
  // l'avvio (render(), initDb() nell'originale, registrazione del service worker nell'app) non va eseguito: si taglia da `render();` in poi
  const at = js.lastIndexOf('\nrender();\n');
  if (at < 0) throw new Error('struttura finale dello script inattesa');
  js = js.slice(0, at) + '\n';
  const store = new Map();
  if (state) store.set('ult-stats2', JSON.stringify(state));
  if (raw != null) store.set('ult-stats2', raw);
  if (legacy) store.set('ult-stats', JSON.stringify(legacy));
  if (preStore) Object.entries(preStore).forEach(([k, v]) => store.set(k, v));
  const sb = {
    document: noop, navigator: { vibrate() {}, clipboard: { writeText: async () => {} } }, innerWidth: 390, innerHeight: 844, scrollY: 0,
    localStorage: { getItem: k => { if (storageThrows) throw new Error('storage bloccato'); return store.has(k) ? store.get(k) : null; }, setItem: (k, v) => { store.set(k, String(v)); }, removeItem: k => store.delete(k) },
    CSS: { supports: () => false, escape: s => String(s) }, matchMedia: () => ({ matches: false }), performance: { now: () => 0 },
    setInterval() { return 0; }, setTimeout() { return 0; }, clearTimeout() {}, requestAnimationFrame() { return 0; }, addEventListener() {}, removeEventListener() {},
    getComputedStyle: () => ({}), getSelection: () => noop,
    TextEncoder, TextDecoder, btoa, atob, Blob, File, URL, DOMParser: class { parseFromString() { return noop; } }, console
  };
  sb.window = sb;
  Object.assign(sb, { FSC_SYNC: { url: '', key: '' } }, globals || {});   // di norma la sincronizzazione è spenta nei test (mai il servizio vero)   // valori che devono esistere prima dell'avvio (es. FSC_SYNC: collegamento al servizio online)
  if (claude) sb.window.claude = claude;
  const ctx = vm.createContext(sb);
  vm.runInContext(js, ctx, { filename: 'app-originale.js' });
  const ev = code => vm.runInContext(code, ctx);
  // Passa dati dentro il contesto e riportali come oggetti "normali" (JSON), così assert.deepEqual funziona fra "mondi" diversi.
  const call = (fn, ...args) => { sb.__a = args.map(a => JSON.parse(JSON.stringify(a === undefined ? null : a))); const r = ev(`${fn}(...__a)`); return r === undefined ? r : JSON.parse(JSON.stringify(r)); };
  // Esegue fn(obj, ...args) sull'oggetto e restituisce l'oggetto MODIFICATO (per funzioni che mutano, come endCheck/undo/retype).
  const mut = (fn, obj, ...args) => { sb.__g = JSON.parse(JSON.stringify(obj)); sb.__r = JSON.parse(JSON.stringify(args)); ev(`${fn}(__g, ...__r)`); return JSON.parse(JSON.stringify(sb.__g)); };
  return { ctx, sb, ev, call, mut, store, S: () => JSON.parse(JSON.stringify(ev('S'))), setS: obj => { sb.__s = JSON.parse(JSON.stringify(obj)); ev('Object.assign(S, __s)'); ev('normS()'); } };
}
