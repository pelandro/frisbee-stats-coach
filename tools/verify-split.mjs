// Confronta app/ con la divisione FEDELE dell'originale (Fase 1) e mostra esattamente cosa è cambiato.
// Fallisce se un file differisce senza essere elencato in tools/modifiche-consentite.json.
// Mantiene anche la prova della Fase 1: i file NON modificati coincidono con l'originale riga per riga.
// Uso: node tools/verify-split.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { buildSplit } from './split-original.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const orig = fs.readFileSync(path.join(ROOT, 'original/frisbee-stats-coach-original.html'), 'utf8');
const ref = buildSplit(orig);
const allowed = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/modifiche-consentite.json'), 'utf8'));
const read = f => fs.readFileSync(path.join(ROOT, 'app', f), 'utf8');
let bad = 0; const fail = m => { bad++; console.log('✗ ' + m); };
const lineDiff = (a, b) => { const A = a.split('\n'), B = b.split('\n'); const m = new Map(); A.forEach(l => m.set(l, (m.get(l) || 0) + 1)); let add = 0; B.forEach(l => { if (m.get(l)) m.set(l, m.get(l) - 1); else add++; }); let del = 0; m.forEach(v => { del += v; }); return `+${add} −${del} righe`; };

const refFiles = new Map([['index.html', ref.index], ...ref.css.map(c => [`css/${c.name}.css`, c.text]), ...ref.js.map(c => [`js/${c.name}.js`, c.text])]);
const onDisk = []; (function walk(d) { for (const n of fs.readdirSync(d)) { const p = path.join(d, n); if (fs.statSync(p).isDirectory()) walk(p); else onDisk.push(path.relative(path.join(ROOT, 'app'), p).split(path.sep).join('/')); } })(path.join(ROOT, 'app'));
let same = 0;
for (const [f, text] of refFiles) {
  if (!onDisk.includes(f)) { fail(`${f}: manca in app/`); continue; }
  const cur = read(f);
  if (cur === text) { same++; continue; }
  if (allowed.modificati[f]) console.log(`~ modificato (consentito)  ${f.padEnd(34)} ${lineDiff(text, cur).padEnd(16)} ${allowed.modificati[f]}`);
  else fail(`${f}: differisce dall'originale e NON è tra le modifiche consentite (${lineDiff(text, cur)})`);
}
for (const f of onDisk) if (!refFiles.has(f)) { if (allowed.nuovi[f]) console.log(`+ nuovo (consentito)       ${f.padEnd(34)} ${read(f).split('\n').length - 1} righe  ${allowed.nuovi[f]}`); else fail(`${f}: file non previsto`); }
for (const k of Object.keys(allowed.modificati)) if (!refFiles.has(k)) fail(`modifiche-consentite.json: ${k} non esiste nell'originale diviso`);
console.log(`✓ ${same}/${refFiles.size} file identici alla divisione fedele dell'originale`);

// ogni file è valido da solo; il CSS non deve essere cambiato in Fase 2
const index = read('index.html');
const jsFiles = [...index.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
jsFiles.forEach(f => { try { new vm.Script(read(f), { filename: f }); } catch (e) { fail(`${f}: non compila da solo (${e.message})`); } });
const cssFiles = [...index.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(m => m[1]);
cssFiles.forEach(f => { const t = read(f).replace(/\/\*[\s\S]*?\*\//g, ''); let d = 0, min = 0; for (const ch of t) { if (ch === '{') d++; else if (ch === '}') { d--; min = Math.min(min, d); } } if (d !== 0 || min < 0) fail(`${f}: graffe non bilanciate`); });
for (const f of [...jsFiles, ...cssFiles]) if (!onDisk.includes(f)) fail(`index.html referenzia ${f} che non esiste`);
for (const f of onDisk) if (/^(css|js)\//.test(f) && ![...jsFiles, ...cssFiles].includes(f)) fail(`${f}: presente in app/ ma non referenziato da index.html`);
if (!bad) console.log(`✓ ${jsFiles.length} JS compilano da soli, ${cssFiles.length} CSS bilanciati, tutti i file sono referenziati`);
console.log(bad ? `\n✗ ${bad} controlli falliti` : '\n✓ Le uniche differenze rispetto all\'originale sono quelle dichiarate.');
process.exit(bad ? 1 : 0);
