// Esegue tutta la suite: unitari → golden master → visivi.   node tests/run-all.mjs [--quick] [--senza-webkit] [--target=original|app]
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const extra = process.argv.slice(2).filter(a => a.startsWith('--target='));
const quick = process.argv.includes('--quick');
const target = (extra[0] || '').replace('--target=', '') || (fs.existsSync(path.join(ROOT, 'app/index.html')) ? 'app' : 'original');
console.log(`Target dei test: ${target}`);
process.env.APP_TARGET = target;
const steps = [
  ...(target === 'app' ? [['Controllo statico e struttura dei moduli (nomi, importazioni, avvio)', ['node', 'tools/lint-app.mjs']]] : []),
  ...(target === 'app' ? [['Stili: classi riusate con significati diversi tra fogli', ['node', 'tools/lint-css.mjs']]] : []),
  ['Test unitari (logica e statistiche)', ['node', '--test', 'tests/unit/**/*.test.mjs']],
  ['Golden master (comportamento dell\'interfaccia)', ['node', 'tests/golden/run.mjs', ...extra]],
  ...(target === 'app' ? [['Schema SQL dell\'archivio online (Postgres vero in-process)', ['node', 'tests/sql/run.mjs']], ['Sicurezza (iniezione di HTML, Content-Security-Policy)', ['node', 'tests/security/run.mjs']], ['PWA (offline, installabilità, aggiornamento)', ['node', 'tests/pwa/run.mjs']], ['iPhone su WebKit (vetro, barra, Safe Area, pannelli, scorrimento)', ['node', 'tests/iphone/run.mjs'], { FSC_ENGINE: 'webkit' }], ['Barra delle schede su WebKit (tocco e trascinamento)', ['node', 'tests/barra/run.mjs'], { FSC_ENGINE: 'webkit' }], ['Barra delle schede (tocco e trascinamento, gesti veri)', ['node', 'tests/barra/run.mjs']], ['Pulsanti (ogni tipo di pulsante premuto davvero, schermata per schermata)', ['node', 'tests/pulsanti/run.mjs']], ['Vetro liquido (livelli, rifrazione, allineamento della lente)', ['node', 'tests/vetro/run.mjs']], ['Accessibilità (contrasto, testo grande, Modalità campo)', ['node', 'tests/accessibilita/run.mjs']]] : []),
  ...(quick ? [] : [['Test visivi (aspetto)', ['node', 'tests/visual/run.mjs', ...extra]]])
];
// --senza-webkit: le prove su WebKit sono già state fatte (npm run test:webkit, nelle prove automatiche): non si ripetono
const todo = process.argv.includes('--senza-webkit') ? steps.filter(s => !(s[2] && s[2].FSC_ENGINE === 'webkit')) : steps;
let bad = 0; const t0 = Date.now();
for (const [name, cmd, env] of todo) {
  console.log(`\n━━━ ${name} ━━━`);
  const r = spawnSync(cmd[0], cmd.slice(1), { cwd: ROOT, stdio: 'inherit', env: { ...process.env, ...(env || {}) } });   // env: per esempio FSC_ENGINE=webkit (motore di Safari)
  if (r.status !== 0) { bad++; console.log(`✗ FALLITO: ${name}`); }
}
console.log(`\n${bad ? `✗ ${bad} gruppo/i di test falliti` : '✓ Tutti i test sono passati'} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
process.exit(bad ? 1 : 0);
