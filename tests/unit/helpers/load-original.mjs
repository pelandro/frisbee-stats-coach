// Carica il JavaScript dell'app ORIGINALE in un ambiente isolato (node:vm) con un DOM finto, senza avviare l'interfaccia.
// Serve a provare le funzioni di logica e statistiche. L'app non viene modificata.
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as espree from 'espree';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export const ORIGINAL = path.join(ROOT, 'original/frisbee-stats-coach-original.html');
// Quale codice provare: l'originale congelato (default) oppure l'app in sviluppo (APP_TARGET=app).
export const TARGET = process.env.APP_TARGET === 'app' ? 'app' : 'original';
function sourceJs(target = TARGET) {
  if (target === 'app') return bundleApp(process.env.APP_DIR || path.join(ROOT, 'app'));   // APP_DIR: copia dell'app con un difetto introdotto apposta (tools/mutation-check-app.mjs)
  const html = fs.readFileSync(ORIGINAL, 'utf8');
  return html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
}

// L'app è fatta di moduli ES, ma i test unitari li eseguono come UN solo script in un contesto di Node (node:vm), come sempre:
// si tolgono `import`/`export` e si concatenano i moduli nell'ordine in cui il browser li valuterebbe (visita in profondità a partire da
// js/main.js, come prescrive la specifica); poi si chiamano le funzioni di avvio initNN() di main.js, nello stesso ordine, tranne quelle
// del primo disegno (40) e del service worker (41), che nei test non devono partire. Le variabili degli oggetti di stato UI e SYS
// (SHEET, cloud…) vengono esposte anche come nomi globali, così le prove possono leggerle e scriverle con ev('SHEET').
// Il browser vero (moduli, importazioni, ordine) lo provano gli scenari in Chromium; qui interessa la logica.
const NO_INIT = new Set(['init40', 'init41']);
const BUNDLES = new Map();   // una cartella non cambia durante l'esecuzione dei test: si costruisce una volta sola
export function bundleApp(dir) {
  if (BUNDLES.has(dir)) return BUNDLES.get(dir);
  const parse = text => espree.parse(text, { ecmaVersion: 2022, sourceType: 'module', range: true });
  const mods = new Map();   // file → {text, ast}
  const order = [];
  const visit = f => {
    if (mods.has(f)) return;
    const text = fs.readFileSync(path.join(dir, 'js', f), 'utf8'), ast = parse(text);
    mods.set(f, { text, ast });
    for (const st of ast.body) if (st.type === 'ImportDeclaration') visit(path.basename(st.source.value));
    order.push(f);
  };
  const main = fs.readFileSync(path.join(dir, 'js/main.js'), 'utf8'), mainAst = parse(main);
  const inits = [];
  for (const st of mainAst.body) {
    if (st.type === 'ImportDeclaration') visit(path.basename(st.source.value));
    else if (st.type === 'ExpressionStatement' && st.expression.type === 'CallExpression' && st.expression.callee.type === 'Identifier' && /^init/.test(st.expression.callee.name) && !NO_INIT.has(st.expression.callee.name)) inits.push(st.expression.callee.name + '();');
  }
  const body = order.map(f => {
    const { text, ast } = mods.get(f), cuts = [];
    for (const st of ast.body) {
      if (st.type === 'ImportDeclaration') cuts.push([st.range[0], st.range[1]]);
      else if (st.type === 'ExportNamedDeclaration') cuts.push(st.declaration ? [st.range[0], st.declaration.range[0]] : [st.range[0], st.range[1]]);
    }
    let out = text; for (const [a, b] of cuts.sort((x, y) => y[0] - x[0])) out = out.slice(0, a) + out.slice(b);
    return out;
  }).join('\n');
  const shim = 'for (const g of [UI, SYS]) for (const k of Object.keys(g)) Object.defineProperty(globalThis, k, { get: () => g[k], set: v => { g[k] = v; }, configurable: true });';
  const out = body + '\n' + shim + '\n' + inits.join('\n') + '\n';
  BUNDLES.set(dir, out);
  return out;
}

// Oggetto "universale": qualunque proprietà/chiamata restituisce se stesso (copre document.getElementById(..).addEventListener(..)).
const noop = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'length' ? 0 : noop, apply: () => noop, construct: () => noop, set: () => true });

export function loadApp({ state = null, raw = null, legacy = null, claude = null, storageThrows = false, preStore = null, target = TARGET, globals = null } = {}) {
  let js = sourceJs(target);
  if (target !== 'app') {   // l'avvio dell'originale (render(), initDb()) non va eseguito: si taglia da `render();` in poi (nell'app i moduli di avvio sono esclusi da bundleApp)
    const at = js.lastIndexOf('\nrender();\n');
    if (at < 0) throw new Error('struttura finale dello script inattesa');
    js = js.slice(0, at) + '\n';
  }
  const store = new Map();
  if (state) store.set('ult-stats2', JSON.stringify(state));
  if (raw != null) store.set('ult-stats2', raw);
  if (legacy) store.set('ult-stats', JSON.stringify(legacy));
  if (preStore) Object.entries(preStore).forEach(([k, v]) => store.set(k, v));
  const sb = {
    document: noop, navigator: { vibrate() {}, clipboard: { writeText: async () => {} } }, innerWidth: 390, innerHeight: 844, scrollY: 0,
    localStorage: { getItem: k => { if (storageThrows) throw new Error('storage bloccato'); return store.has(k) ? store.get(k) : null; }, setItem: (k, v) => { store.set(k, String(v)); }, removeItem: k => store.delete(k), get length() { return store.size; }, key: i => [...store.keys()][i] ?? null },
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
