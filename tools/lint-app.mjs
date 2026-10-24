// Controllo statico dell'app a moduli ES. Per ogni modulo di app/js/:
//  · ESLint (modalità modulo): nomi non definiti (= non importati), ridefiniti, assegnazioni a costanti e a nomi importati, codice irraggiungibile
//  · ogni `import {x} from './y.js'` punta a un file che esiste e che ESPORTA x
// e per l'insieme:
//  · index.html carica solo sync-config.js e js/main.js (type="module")
//  · tutti i moduli sono raggiungibili da js/main.js
//  · nessun modulo ha istruzioni eseguibili al primo livello: solo import/export e dichiarazioni. Ciò che deve partire all'avvio (ascoltatori,
//    lettura dell'archivio, primo disegno) sta in `export function initNN(){…}`, e js/main.js le chiama TUTTE, una volta, nell'ordine dei file:
//    l'ordine di valutazione dei moduli dipende dal grafo degli import, quello delle initNN no (vedi docs/ARCHITETTURA.md)
// Uso: node tools/lint-app.mjs [--warnings] [--app=<cartella>]   (--app serve a provare il controllo su copie con difetti)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import * as espree from 'espree';
import globals from 'globals';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = process.argv.find(a => a.startsWith('--app='));
const APP = arg ? path.resolve(arg.slice(6)) : path.join(ROOT, 'app'), JS = path.join(APP, 'js');
const problems = [];
const bad = (where, msg) => problems.push(`✗ ${where}  ${msg}`);

// ---- struttura
const index = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const scripts = [...index.matchAll(/<script\b([^>]*)><\/script>/g)].map(m => m[1].trim());
const expected = ['src="sync-config.js"', 'type="module" src="js/main.js"'];
if (JSON.stringify(scripts) !== JSON.stringify(expected)) bad('index.html', `gli script devono essere esattamente ${expected.join(' e ')} (trovati: ${scripts.join(' | ') || 'nessuno'})`);

const files = fs.readdirSync(JS).filter(f => f.endsWith('.js')).sort();
const parse = text => espree.parse(text, { ecmaVersion: 2023, sourceType: 'module', range: true, loc: true });
const mods = {};
for (const f of files) {
  const text = fs.readFileSync(path.join(JS, f), 'utf8');
  try { mods[f] = { text, ast: parse(text) }; } catch (e) { bad(f + ':' + e.lineNumber, 'non è un modulo valido: ' + e.message); }
}
const exportsOf = f => {
  const set = new Set();
  for (const st of mods[f].ast.body) if (st.type === 'ExportNamedDeclaration') {
    if (st.declaration) { const d = st.declaration; if (d.type === 'VariableDeclaration') d.declarations.forEach(x => set.add(x.id.name)); else set.add(d.id.name); }
    st.specifiers.forEach(s => set.add(s.exported.name));
  }
  return set;
};
const exp = Object.fromEntries(Object.keys(mods).map(f => [f, exportsOf(f)]));

// nomi di primo livello UNICI fra i moduli: i test unitari concatenano i moduli in un solo script, due dichiarazioni con lo stesso nome lo romperebbero
{
  const seen = new Map();
  for (const f of Object.keys(mods)) for (const st of mods[f].ast.body) {
    const d = st.type === 'ExportNamedDeclaration' && st.declaration ? st.declaration : st, names = d.type === 'VariableDeclaration' ? d.declarations.map(x => x.id.name).filter(Boolean) : (d.type === 'FunctionDeclaration' || d.type === 'ClassDeclaration') && d.id ? [d.id.name] : [];
    for (const n of names) { if (seen.has(n) && seen.get(n) !== f) bad(`${f}:${st.loc.start.line}`, `«${n}» è già dichiarato in ${seen.get(n)}: i nomi di primo livello devono essere unici fra i moduli (il caricatore dei test li concatena)`); else seen.set(n, f); }
  }
}
const reach = new Set(), inits = [];
for (const f of Object.keys(mods)) {
  const isMain = f === 'main.js';
  for (const st of mods[f].ast.body) {
    const where = `${f}:${st.loc.start.line}`;
    if (st.type === 'ImportDeclaration') {
      const target = path.basename(st.source.value);
      if (!st.source.value.startsWith('./') || !mods[target]) { bad(where, `import di un file che non esiste: ${st.source.value}`); continue; }
      if (isMain) reach.add(target);
      for (const sp of st.specifiers) if (sp.type === 'ImportSpecifier' && !exp[target].has(sp.imported.name)) bad(where, `${target} non esporta «${sp.imported.name}»`);
      continue;
    }
    if (isMain) { if (st.type === 'ExpressionStatement' && st.expression.type === 'CallExpression' && st.expression.callee.type === 'Identifier' && /^init/.test(st.expression.callee.name)) inits.push(st.expression.callee.name); else bad(where, 'in main.js sono ammessi solo import e chiamate initNN()'); continue; }
    const n = st.type === 'ExportNamedDeclaration' && st.declaration ? st.declaration : st;
    if (!['ExportNamedDeclaration', 'FunctionDeclaration', 'ClassDeclaration', 'VariableDeclaration', 'EmptyStatement'].includes(n.type)) bad(where, `istruzione eseguibile al primo livello (${n.type}): va dentro initNN(), chiamata da main.js`);
  }
}
for (const f of Object.keys(mods)) if (f !== 'main.js' && !reach.has(f)) bad(f, 'non è importato da main.js: non verrebbe mai caricato');
// ogni initNN esportata viene chiamata da main.js una volta, nell'ordine dei file; e main.js non chiama altro
const wanted = Object.keys(mods).filter(f => f !== 'main.js').flatMap(f => [...exp[f]].filter(n => /^init[0-9]/.test(n)).map(n => [f, n]));
const called = new Map(); inits.forEach(n => called.set(n, (called.get(n) || 0) + 1));
for (const [f, n] of wanted) if (called.get(n) !== 1) bad('main.js', `${n}() (di ${f}) deve essere chiamata una volta sola (chiamate: ${called.get(n) || 0})`);
if (JSON.stringify(inits.filter(n => wanted.some(w => w[1] === n))) !== JSON.stringify(wanted.map(w => w[1]))) bad('main.js', 'le chiamate initNN() devono seguire l\'ordine dei file (00…41)');

// ---- ESLint, modulo per modulo
const eslint = new ESLint({ cwd: APP, overrideConfigFile: true, overrideConfig: [{
  files: ['**/*.js'],
  languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: { ...globals.browser, FSC_SYNC: 'readonly' } },
  rules: { 'no-undef': 'error', 'no-redeclare': 'error', 'no-dupe-keys': 'error', 'no-dupe-else-if': 'error', 'no-const-assign': 'error', 'no-func-assign': 'error', 'no-self-assign': 'error', 'no-unreachable': 'error', 'no-import-assign': 'error', 'no-shadow-restricted-names': 'error', 'no-dupe-class-members': 'error', 'no-unused-vars': ['warn', { vars: 'all', args: 'none', caughtErrors: 'none' }] }
}] });
let warns = 0; const warnLines = [];
for (const f of Object.keys(mods)) {
  const [res] = await eslint.lintText(mods[f].text, { filePath: path.join(JS, f) });
  for (const m of res.messages) {
    if (m.severity === 2) bad(`${f}:${m.line}`, `${m.message} (${m.ruleId})`);
    else { warns++; warnLines.push(`  ! ${f}:${m.line}  ${m.message}`); }
  }
}

problems.forEach(p => console.log(p));
if (process.argv.includes('--warnings')) warnLines.forEach(l => console.log(l));
console.log(problems.length ? `\n✗ ${problems.length} errori` : `✓ Nessun errore (${Object.keys(mods).length} moduli, ${warns} avvisi di codice non usato: noti, vedi docs)`);
process.exit(problems.length ? 1 : 0);
