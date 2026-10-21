// Prova meccanica che app/ = originale: concatenando i file (nell'ordine di index.html) si ottengono ESATTAMENTE
// il CSS e il JS dell'originale, e il resto della pagina è identico. Controlla anche che ogni file sia valido da solo.
// Uso: node tools/verify-split.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { parseOriginal } from './split-original.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const orig = fs.readFileSync(path.join(ROOT, 'original/frisbee-stats-coach-original.html'), 'utf8');
const index = fs.readFileSync(path.join(ROOT, 'app/index.html'), 'utf8');
const P = parseOriginal(orig);
const sha = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
let bad = 0; const fail = m => { bad++; console.log('✗ ' + m); }; const ok = m => console.log('✓ ' + m);

const cssFiles = [...index.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(m => m[1]);
const jsFiles = [...index.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
const read = f => fs.readFileSync(path.join(ROOT, 'app', f), 'utf8');

const css = cssFiles.map(read).join(''), js = jsFiles.map(read).join('');
css === P.css ? ok(`CSS: ${cssFiles.length} file concatenati = CSS originale (${css.length} caratteri, sha ${sha(css)})`) : fail(`CSS diverso dall'originale (${css.length} vs ${P.css.length})`);
js === P.js ? ok(`JS: ${jsFiles.length} file concatenati = JS originale (${js.length} caratteri, sha ${sha(js)})`) : fail(`JS diverso dall'originale (${js.length} vs ${P.js.length})`);

// il resto della pagina (HTML) identico: tolgo <style>/<script> dall'originale e i riferimenti ai file da index.html
const origRest = orig.slice(0, P.s0) + orig.slice(P.s1 + 8, P.j0) + orig.slice(P.j1 + 9);
const idxRest = index.replace(/<link rel="stylesheet" href="[^"]+">\n?/g, '').replace(/<script src="[^"]+"><\/script>\n?/g, '');
const norm = s => s.replace(/\n{2,}/g, '\n');
norm(idxRest) === norm(origRest) ? ok('HTML: struttura della pagina identica all\'originale') : fail('HTML: la struttura della pagina differisce dall\'originale');

// ogni file JS compila da solo (nessuna istruzione spezzata a metà); ogni file CSS ha le graffe bilanciate
jsFiles.forEach(f => { try { new vm.Script(read(f), { filename: f }); } catch (e) { fail(`${f}: non compila da solo (${e.message})`); } });
cssFiles.forEach(f => { const t = read(f).replace(/\/\*[\s\S]*?\*\//g, ''); let d = 0, min = 0; for (const ch of t) { if (ch === '{') d++; else if (ch === '}') { d--; min = Math.min(min, d); } } if (d !== 0 || min < 0) fail(`${f}: graffe non bilanciate`); });
if (!bad) ok(`ogni file è valido da solo (${jsFiles.length} JS compilati, ${cssFiles.length} CSS bilanciati)`);

// nessun file duplicato/mancante in app/
for (const [dir, list] of [['css', cssFiles], ['js', jsFiles]]) {
  const onDisk = fs.readdirSync(path.join(ROOT, 'app', dir)).map(x => `${dir}/${x}`).sort();
  JSON.stringify(onDisk) === JSON.stringify([...list].sort()) ? ok(`${dir}/: i file su disco sono esattamente quelli referenziati`) : fail(`${dir}/: file non referenziati o mancanti`);
}
console.log(bad ? `\n✗ ${bad} controlli falliti` : '\n✓ La divisione è fedele all\'originale, riga per riga.');
process.exit(bad ? 1 : 0);
