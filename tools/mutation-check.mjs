// "Test dei test": introduce difetti noti in una copia dell'originale e verifica che il golden master li RILEVI.
// Uso: node tools/mutation-check.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = fs.readFileSync(path.join(ROOT, 'original/frisbee-stats-coach-original.html'), 'utf8');
const DIR = path.join(ROOT, 'tests/golden/_mutants');
fs.mkdirSync(DIR, { recursive: true });

const M = [
  ['formula +/-', "r.pm=r.g+r.a+r.df-r.to", "r.pm=r.g+r.a+r.df-r.to-1"],
  ['regola attacco/difesa', "return sc(g.points[n-1])?'D':'O'}", "return sc(g.points[n-1])?'O':'D'}"],
  ['clean hold', "cl:O.filter(p=>sc(p)&&!evs(p,'to').length).length", "cl:O.filter(p=>sc(p)&&evs(p,'to').length<2).length"],
  ['testo pulsante', "'Inizia meta'", "'Inizia la meta'"],
  ['piè di pagina PDF', "'Frisbee Stats · '", "'Frisbee Stats - '"],
  ['soglia half', "Math.ceil((g.cap||15)/2)||t>=", "Math.ceil((g.cap||15)/2)+1||t>="],
  ['elenco Callahan nelle statistiche', "m[e.s].a++;m[e.s].cal++", "m[e.s].cal++"],
  ['filtro 2° half', "(g.half!=null&&i>=g.half)", "(g.half!=null&&i>g.half)"]
];
// Difetti di aspetto (CSS): li deve rilevare il test visivo
const V = [
  ['raggio angoli delle card (token)', "--r-card:22px", "--r-card:18px"],
  ['intestazione partita: spazio sotto la riga info', ".hdr .hinfo{margin-top:var(--sp-2)}", ".hdr .hinfo{margin-top:calc(var(--sp-2) + 5px)}"],
  ['peso dei titoli di sezione', "h2{margin:var(--sp-6) var(--sp-1) var(--sp-2);font-size:var(--fs-lbl);font-weight:700}", "h2{margin:var(--sp-6) var(--sp-1) var(--sp-2);font-size:var(--fs-lbl);font-weight:500}"],
  ['dimensione icone della tab bar', ".tabs svg{width:27px;height:27px;transition", ".tabs svg{width:25px;height:25px;transition"],
  ['capsula del punteggio', ".hscore{padding:5px 11px;border-radius:999px", ".hscore{padding:5px 13px;border-radius:999px"],
  ['colore superfici (tema scuro)', "--card2:#2c2c2e", "--card2:#3c3c3e"]
];
// Prova di controllo: l'originale NON modificato deve passare contro la propria baseline congelata, altrimenti i risultati non valgono.
for (const [nome, script] of [['golden', 'tests/golden/run.mjs'], ['visivi', 'tests/visual/run.mjs']]) {
  const c = spawnSync('node', [script, '--target=original'], { cwd: ROOT, encoding: 'utf8' });
  if (c.status !== 0) { console.log(`✗ Prova di controllo (${nome}) FALLITA sull'originale non modificato: il test dei test non è affidabile.\n${c.stdout.slice(-600)}`); process.exit(2); }
}
console.log('✓ Prova di controllo: l\'originale non modificato passa contro la propria baseline congelata\n');
let missed = 0;
for (const [name, from, to] of V) {
  const n = SRC.split(from).length - 1;
  if (n < 1) { console.log(`? ${name}: testo da modificare non trovato`); missed++; continue; }
  fs.writeFileSync(path.join(DIR, 'mutante.html'), SRC.split(from).join(to));
  const r = spawnSync('node', ['tests/visual/run.mjs', '--target=/tests/golden/_mutants/mutante.html'], { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0) console.log(`✓ rilevato   — [visivo] ${name}`); else { console.log(`✗ NON RILEVATO — [visivo] ${name}`); missed++; }
}
for (const [name, from, to] of M) {
  const n = SRC.split(from).length - 1;
  if (n < 1) { console.log(`? ${name}: testo da modificare non trovato`); missed++; continue; }
  const f = path.join(DIR, 'mutante.html'); fs.writeFileSync(f, SRC.split(from).join(to));
  const r = spawnSync('node', ['tests/golden/run.mjs', '--target=/tests/golden/_mutants/mutante.html'], { cwd: ROOT, encoding: 'utf8' });
  const bad = [...r.stdout.matchAll(/✗ (\S+)/g)].map(m => m[1]);
  if (r.status !== 0 && bad.length) console.log(`✓ rilevato   — ${name}  (scenari che falliscono: ${bad.join(', ')})`);
  else { console.log(`✗ NON RILEVATO — ${name}`); missed++; }
}
fs.rmSync(DIR, { recursive: true, force: true });
console.log(missed ? `\n${missed} difetti non rilevati: la rete di sicurezza ha dei buchi.` : `\nTutti i ${M.length + V.length} difetti introdotti sono stati rilevati.`);
process.exit(missed ? 1 : 0);
