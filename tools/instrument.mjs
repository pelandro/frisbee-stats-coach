// Strumentazione SOLO PER I TEST (mai nel sito pubblicato): con i moduli ES nessun nome è più globale, ma gli scenari nel browser
// ispezionano e pilotano l'app dall'esterno (S, render, ARCH, SHEET, cloud, SY…). Il server di prova, quando gli si passa
// `instrument: debugTransform`, modifica al volo due cose:
//  1. js/main.js riceve in coda un blocco che espone su `window` ogni nome esportato dai moduli (sola lettura) e le chiavi degli oggetti
//     di stato UI e SYS (lettura e scrittura: `SHEET = {…}` in una prova diventa UI.SHEET = {…}); solo se window.__FSC_DEBUG__ è vero;
//     (anche i nomi che un modulo non esporta, perché li usa solo lui: le prove li guardano comunque, es. archIdle, SY);
//  2. impFiles, impApply, archLoadJson e archRestore vengono avvolte per contare le operazioni in corso in window.__pending (il harness aspetta che finiscano
//     PRIMA di far avanzare l'orologio finto: vedi tests/golden/lib/harness.mjs).
// Il codice dell'app non cambia: la trasformazione è sul testo servito, e il file su disco resta quello che viene pubblicato.
import fs from 'node:fs';
import path from 'node:path';
import * as espree from 'espree';

// funzioni asincrone avviate da un tocco, che finiscono in tempo reale (non seguono l'orologio finto): contate in window.__pending,
// così il harness (h.quiet) aspetta che finiscano prima di far avanzare l'orologio e fotografare la schermata
const PENDING = {
  '34a-backup-importa.js': ['impFiles', 'impApply'],   // importazione di file
  '02b-archivio-copie.js': ['archLoadJson'],           // lettura di una copia automatica (recupero dall'avvio, «Ricomincia da zero»)
  '36a-archivio-pannelli.js': ['archRestore']          // ripristino di una copia dall'elenco
};
const MOD_RE = /^import\s+(?:\{[^}]*\}\s+from\s+)?['"]\.\/([^'"]+\.js)['"];?\s*$/gm;   // gli import di main.js (uno per modulo: `import './x.js'` o `import {initNN} from './x.js'`)

export function debugTransform(file, text) {
  const norm = file.split(path.sep).join('/');
  if (/\/js\/main\.js$/.test(norm)) {
    const mods = [...text.matchAll(MOD_RE)].map(m => m[1]);
    const imports = mods.map((m, i) => `import * as m${i} from './${m}';`).join('\n');
    return `${imports}\n${text}\n` + `
if (window.__FSC_DEBUG__) {
  const ns = [${mods.map((_, i) => 'm' + i).join(', ')}];
  const def = (k, get, set) => { if (k in window) return; try { Object.defineProperty(window, k, { get, set, configurable: true }); } catch (e) { /* nome riservato del browser */ } };
  for (const n of ns) for (const k of Object.keys(n)) def(k, () => n[k]);
  const st = ns.find(n => n.UI && n.SYS);
  for (const g of [st.UI, st.SYS]) for (const k of Object.keys(g)) def(k, () => g[k], v => { g[k] = v; });
}
`;
  }
  const wrap = Object.entries(PENDING).find(([f]) => norm.endsWith('/js/' + f));
  if (wrap) {
    let t = text;
    for (const n of wrap[1]) {
      const re = new RegExp('async function ' + n + '\\(');
      if (!re.test(t)) throw new Error('strumentazione: ' + n + ' non trovata in ' + norm);
      t = t.replace(re, `async function ${n}(...a) { window.__pending = (window.__pending || 0) + 1; try { return await __${n}(...a); } finally { window.__pending--; } }\nasync function __${n}(`);
    }
    return t + hiddenExports(t);
  }
  if (/\/js\/[^/]+\.js$/.test(norm)) return text + hiddenExports(text);
  return text;
}

// `export {a, b};` in coda per le dichiarazioni di primo livello che il modulo non esporta già
const cache = new Map();
function hiddenExports(text) {
  if (cache.has(text)) return cache.get(text);
  const names = [];
  for (const st of espree.parse(text, { ecmaVersion: 2022, sourceType: 'module' }).body) {
    if (st.type === 'FunctionDeclaration' || st.type === 'ClassDeclaration') names.push(st.id.name);
    else if (st.type === 'VariableDeclaration') for (const d of st.declarations) if (d.id.type === 'Identifier') names.push(d.id.name);
  }
  const out = names.length ? `\nexport {${names.join(', ')}};\n` : '';
  cache.set(text, out);
  return out;
}
