// Controllo statico dell'app: i file JS sono script classici che condividono lo stesso ambito, quindi li concateno
// (nell'ordine di index.html) e cerco variabili non definite / ridefinite / assegnazioni a costanti. Mappa gli errori sul file originale.
// Uso: node tools/lint-app.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import globals from 'globals';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const index = fs.readFileSync(path.join(ROOT, 'app/index.html'), 'utf8');
const files = [...index.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
let code = ''; const spans = [];
for (const f of files) { const t = fs.readFileSync(path.join(ROOT, 'app', f), 'utf8'); spans.push({ f, from: code.split('\n').length, lines: t.split('\n').length - 1 }); code += t; }

const eslint = new ESLint({ overrideConfigFile: true, overrideConfig: [{
  files: ['**/*.js'],
  languageOptions: { ecmaVersion: 2023, sourceType: 'script', globals: { ...globals.browser } },
  rules: { 'no-undef': 'error', 'no-redeclare': 'error', 'no-dupe-keys': 'error', 'no-dupe-else-if': 'error', 'no-const-assign': 'error', 'no-func-assign': 'error', 'no-self-assign': 'error', 'no-unreachable': 'error', 'no-import-assign': 'error', 'no-shadow-restricted-names': 'error', 'no-unused-vars': ['warn', { vars: 'all', args: 'none', caughtErrors: 'none' }] }
}] });
const [res] = await eslint.lintText(code, { filePath: path.join(ROOT, 'app/concatenato.js') });
const where = line => { const s = spans.find(x => line >= x.from && line < x.from + x.lines + 1) || spans.at(-1); return `${s.f}:${line - s.from + 1}`; };
const errors = res.messages.filter(m => m.severity === 2), warns = res.messages.filter(m => m.severity === 1);
errors.forEach(m => console.log(`✗ ${where(m.line)}  ${m.message} (${m.ruleId})`));
if (process.argv.includes('--warnings')) warns.forEach(m => console.log(`  ! ${where(m.line)}  ${m.message}`));
console.log(errors.length ? `\n✗ ${errors.length} errori` : `✓ Nessun errore (${files.length} file, ${warns.length} avvisi di codice non usato: noti, vedi docs)`);
process.exit(errors.length ? 1 : 0);
