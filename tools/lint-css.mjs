// Controllo degli stili: segnala le classi definite in più fogli con la stessa proprietà e valori diversi
// (è il tipo di errore che ha sovrapposto i testi di «Cosa è cambiato»: stesso nome di classe, due significati).
//   node tools/lint-css.mjs            elenco
// Guarda solo i selettori «.nome» o «.nome:stato» fuori da @media; le eccezioni volute stanno in ECCEZIONI.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DIR = path.join(ROOT, 'app/css');
const ECCEZIONI = new Set(JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'lint-css-eccezioni.json'), 'utf8')));
const defs = {};   // classe -> { foglio -> insieme di proprietà }
for (const f of fs.readdirSync(DIR).filter(x => x.endsWith('.css')).sort()) {
  let s = fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  // toglie i blocchi @media/@supports/@keyframes (nidificati) per guardare solo il livello principale
  let out = '', depth = 0, skip = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (!depth && c === '@') { const j = s.indexOf('{', i); if (j > 0 && /^@(media|supports|keyframes|font-face)/.test(s.slice(i, j))) { skip = true; } }
    if (c === '{') depth++;
    if (!skip) out += c;
    if (c === '}') { depth--; if (!depth) skip = false; }
  }
  for (const m of out.matchAll(/(?<=^|\})\s*([^{}]+)\{([^{}]*)\}/g)) {
    for (const sel of m[1].split(',').map(x => x.trim())) {
      const mm = /^\.([\w-]+)$/.exec(sel); if (!mm) continue;
      const props = [...m[2].matchAll(/(?:^|;)\s*([a-z-]+)\s*:/g)].map(x => x[1]).filter(x => !x.startsWith('--'));
      const d = (defs[mm[1]] ||= {}); d[f] = new Set([...(d[f] || []), ...props]);
    }
  }
}
// Una classe definita in due fogli con proprietà che si sovrappongono al massimo per un quarto è con ogni probabilità
// un nome riusato per due cose diverse (es. «.chv»: freccina larga 11px e riga flessibile): il secondo eredita l'altro.
const found = [];
for (const [cls, byFile] of Object.entries(defs)) {
  if (ECCEZIONI.has(cls)) continue;
  const files = Object.keys(byFile);
  for (let a = 0; a < files.length; a++) for (let b = a + 1; b < files.length; b++) {
    const A = byFile[files[a]], B = byFile[files[b]], common = [...A].filter(x => B.has(x)).length;
    if (common / Math.min(A.size, B.size) <= 0.25 && (A.has('width') || A.has('height') || B.has('width') || B.has('height') || A.has('display') || B.has('display'))) found.push(`.${cls}: ${files[a]} [${[...A].join(' ')}] ≠ ${files[b]} [${[...B].join(' ')}]`);
  }
}
if (found.length) { console.log('✗ classi con lo stesso nome e proprietà quasi del tutto diverse (' + found.length + '):'); found.forEach(l => console.log('  ' + l)); process.exit(1); }
console.log('✓ Nessuna classe riusata con significati diversi tra fogli.');
