// Converte l'app da script classici (ambito globale condiviso) a MODULI ES, in modo meccanico e senza riscrivere la logica.
// Usato UNA VOLTA per la Fase 7; resta nel repository come documentazione del passaggio e per verificarlo
// (`node tools/modularize.mjs --from-tag=fase-8-documentazione --check`: rifà la conversione e confronta con app/).
//
// Cosa fa (analisi dei nomi con eslint-scope, modifiche per intervalli di testo: il resto del codice non viene toccato):
//  1. ogni file diventa un modulo: `import {…}` per i nomi che usa da altri file, `export` davanti alle dichiarazioni usate altrove;
//  2. le variabili `let` che altri file RIASSEGNANO (es. P, CFM, SHEET, cloud…) non possono essere modificate da un altro modulo:
//     passano in oggetti di stato (UI, SYS) dentro il nuovo modulo `js/00a-stato.js`, e ogni riferimento diventa `UI.P`, `SYS.cloud`…
//     (la rinomina vale solo per i riferimenti che l'analisi risolve a quella variabile: le variabili locali omonime non si toccano);
//  3. `S` (lo stato dei dati) resta una variabile esportata; le riassegnazioni fuori da js/00a-stato.js diventano `setS(valore)`;
//  4. `js/main.js` importa tutti i moduli nell'ordine degli script originali; index.html carica solo sync-config.js e main.js.
// Uso: node tools/modularize.mjs --src=<cartella app classica> --out=<cartella di uscita> [--check] [--from-tag=<tag>]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as espree from 'espree';
import * as eslintScope from 'eslint-scope';
import globals from 'globals';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).map(a => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));

// gruppi degli oggetti di stato: dove vanno le variabili riassegnate da più file (le altre vanno in UI)
const SYS = ['SAVELOCK', 'RECOVER', 'BOOTST', 'localOk', 'cloud', 'cloudErr', 'APPVER', 'BUILD', 'IMP'];
const STATO = 'js/00a-stato.js';
const ECMA = 2022;

function prepareSrc() {
  if (args['from-tag']) {   // estrae app/ da un tag di git in una cartella temporanea
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fsc-classico-'));
    const tar = execFileSync('git', ['archive', '--format=tar', args['from-tag'], 'app'], { cwd: ROOT, maxBuffer: 1 << 28 });
    execFileSync('tar', ['-x', '-C', dir], { input: tar });
    return path.join(dir, 'app');
  }
  return path.resolve(args.src || path.join(ROOT, 'app'));
}

export function modularize(src) {
  const index = fs.readFileSync(path.join(src, 'index.html'), 'utf8');
  const files = [...index.matchAll(/<script src="(js\/[^"]+)"><\/script>/g)].map(m => m[1]);
  if (!files.length) throw new Error('nessuno script js/ in index.html: è già modulare?');
  const T = {};   // file → {src, ast, sm, gs, parent}
  const declOf = new Map();   // nome → {file, kind, stmt}
  for (const f of files) {
    const text = fs.readFileSync(path.join(src, f), 'utf8');
    const ast = espree.parse(text, { ecmaVersion: ECMA, sourceType: 'script', range: true, comment: true });
    const sm = eslintScope.analyze(ast, { ecmaVersion: ECMA, sourceType: 'script' });
    const parent = new WeakMap(); (function walk(n, p) { if (!n || typeof n.type !== 'string') return; parent.set(n, p); for (const k in n) { if (k === 'parent') continue; const v = n[k]; if (Array.isArray(v)) v.forEach(c => walk(c, n)); else if (v && typeof v.type === 'string') walk(v, n); } })(ast, null);
    T[f] = { text, ast, sm, gs: sm.globalScope, parent };
    for (const v of sm.globalScope.variables) if (v.defs.length) {
      if (declOf.has(v.name)) throw new Error('nome dichiarato in due file: ' + v.name);
      const d = v.defs[0]; declOf.set(v.name, { file: f, kind: d.type === 'FunctionName' ? 'function' : d.type === 'ClassName' ? 'class' : d.parent.kind, stmt: d.type === 'Variable' ? d.parent : d.node, decl: d.node });
    }
  }
  // ---- variabili `let` riassegnate da un altro file → oggetti di stato
  const moved = new Map();   // nome → 'UI' | 'SYS'
  let sWrites = 0;
  for (const f of files) for (const r of T[f].gs.through) {
    const d = declOf.get(r.identifier.name); if (!d || d.file === f || !r.isWrite()) continue;
    if (d.kind !== 'let') throw new Error('scrittura su ' + r.identifier.name + ' che non è una let');
    if (r.identifier.name !== 'S') moved.set(r.identifier.name, SYS.includes(r.identifier.name) ? 'SYS' : 'UI');
  }
  for (const n of moved.keys()) for (const g of ['UI', 'SYS']) if (declOf.has(g) || files.some(f => T[f].text.match(new RegExp('\\b' + g + '\\b')))) throw new Error('il nome ' + g + ' è già usato nel codice');
  const initText = name => { const d = declOf.get(name), dd = d.stmt.declarations.find(x => x.id.name === name); return dd.init ? T[d.file].text.slice(dd.init.range[0], dd.init.range[1]) : 'undefined'; };
  const staticInit = n => !n || /^(Literal|ObjectExpression|ArrayExpression|UnaryExpression)$/.test(n.type);
  for (const n of [...moved.keys(), 'S']) { const d = declOf.get(n), dd = d.stmt.declarations.find(x => x.id.name === n); if (!staticInit(dd.init)) throw new Error('inizializzatore non statico per ' + n); }

  // ---- modifiche di testo per file
  const edits = Object.fromEntries(files.map(f => [f, []]));
  const needs = Object.fromEntries(files.map(f => [f, new Map()]));   // file → Map(origine → Set(nomi))
  const exportsOf = Object.fromEntries(files.map(f => [f, new Set()]));
  const need = (f, from, name) => { if (!needs[f].has(from)) needs[f].set(from, new Set()); needs[f].get(from).add(name); };
  const isDeclId = (r, f) => r.init === true || (r.writeExpr && r.identifier && T[f].parent.get(r.identifier)?.type === 'VariableDeclarator' && T[f].parent.get(r.identifier).id === r.identifier);
  for (const f of files) {
    const t = T[f];
    for (const scope of t.sm.scopes) for (const r of scope.references) {
      const id = r.identifier, name = id.name;
      const localVar = r.resolved && r.resolved.scope.type === 'global' ? r.resolved : null;
      const d = declOf.get(name);
      if (r.resolved && !localVar) continue;                       // variabile locale o parametro
      if (!d) continue;                                            // globale del browser
      if (localVar && d.file !== f) continue;
      const decl = d.file;
      if (moved.has(name)) {                                       // → UI.nome / SYS.nome
        if (isDeclId(r, f)) continue;                              // è la dichiarazione che viene tolta
        const grp = moved.get(name), p = t.parent.get(id);
        const shorthand = p && p.type === 'Property' && p.shorthand && p.value === id;
        edits[f].push({ s: id.range[0], e: id.range[1], t: shorthand ? `${name}:${grp}.${name}` : `${grp}.${name}` });
        need(f, STATO, grp); continue;
      }
      if (name === 'S') {
        if (isDeclId(r, f)) continue;
        if (r.isWrite()) {
          const p = t.parent.get(id);
          if (!(p && p.type === 'AssignmentExpression' && p.operator === '=' && p.left === id)) throw new Error('scrittura su S non gestita in ' + f);
          edits[f].push({ s: p.range[0], e: p.range[1], t: 'setS(' + t.text.slice(p.right.range[0], p.right.range[1]) + ')' }); need(f, STATO, 'setS'); sWrites++;
        }
        if (r.isRead() || !r.isWrite()) need(f, STATO, 'S');
        continue;
      }
      if (decl !== f) { need(f, decl, name); exportsOf[decl].add(name); }
    }
  }
  // sovrapposizioni: una scrittura S=… contiene riferimenti a S letti nel lato destro (S=Object.assign(S,…)): si tiene la più esterna
  for (const f of files) {
    const E = edits[f].sort((a, b) => a.s - b.s || b.e - a.e), out = [];
    for (const e of E) { const last = out[out.length - 1]; if (last && e.s >= last.s && e.e <= last.e) continue; if (last && e.s < last.e) throw new Error('modifiche sovrapposte in ' + f); out.push(e); }
    edits[f] = out;
  }
  // ---- dichiarazioni dei moduli: tolte le variabili spostate, aggiunto export
  // Le istruzioni eseguibili al livello più alto (registrazione di ascoltatori, lettura dell'archivio, primo disegno…) NON restano nel
  // modulo: con i moduli l'ordine di valutazione dipende dal grafo degli import (e 40 file su 49 sono in un ciclo), mentre con gli script
  // classici era l'ordine dei file. Ogni modulo le raccoglie in `export function initNN(){…}` e js/main.js le chiama tutte, nell'ordine
  // storico, dopo che TUTTI i moduli sono stati valutati: l'ordine di registrazione degli ascoltatori e i dati letti restano identici.
  const DECL = new Set(['VariableDeclaration', 'FunctionDeclaration', 'ClassDeclaration', 'EmptyStatement']);
  const inits = {};   // file → nome della funzione di avvio
  const results = {};
  for (const f of files) {
    const t = T[f]; const stmtEdits = []; const moveEdits = [], initBody = [];
    // dichiarazione il cui inizializzatore LEGGE lo stato al caricamento (es. `const preV=S.schema||…`): il valore dipende dai dati letti
    // da initNN, quindi la variabile resta dichiarata (`let preV;`) e l'assegnazione passa in initNN, nella stessa posizione fra le istruzioni
    const readsState = st => t.sm.scopes.some(sc => { for (let x = sc; x; x = x.upper) if (x.type === 'function') return false; return sc.references.some(r => r.identifier.range[0] >= st.range[0] && r.identifier.range[1] <= st.range[1] && (r.identifier.name === 'S' || moved.has(r.identifier.name)) && !isDeclId(r, f)); });
    for (const st of t.ast.body) {
      if (st.type === 'VariableDeclaration' && readsState(st)) {
        if (st.declarations.some(d => d.id.type !== 'Identifier' || !d.init)) throw new Error('dichiarazione con lettura dello stato non gestita in ' + f);
        const inner = x => { let body = t.text.slice(x.range[0], x.range[1]); for (const ed of edits[f].filter(y => y.s >= x.range[0] && y.e <= x.range[1]).sort((a, b) => b.s - a.s)) body = body.slice(0, ed.s - x.range[0]) + ed.t + body.slice(ed.e - x.range[0]); return body; };
        for (const d of st.declarations) initBody.push(`${d.id.name}=${inner(d.init)};`);
        moveEdits.push({ s: st.range[0], e: st.range[1], t: `let ${st.declarations.map(d => d.id.name).join(',')};` });
        continue;
      }
      if (DECL.has(st.type)) continue;
      let s = st.range[0], e = st.range[1];
      const tail = /^[ \t]*(\/\*.*?\*\/|\/\/[^\n]*)?[ \t]*(?=\n|$)/.exec(t.text.slice(e));   // commento sulla stessa riga: viaggia con l'istruzione
      if (tail) e += tail[0].length;
      let body = t.text.slice(s, e);
      for (const x of edits[f].filter(x => x.s >= s && x.e <= e).sort((a, b) => b.s - a.s)) body = body.slice(0, x.s - s) + x.t + body.slice(x.e - s);
      initBody.push(body.trim());
      const before = t.text.lastIndexOf('\n', s - 1) + 1;
      if (t.text.slice(before, s).trim() === '') { s = before; if (t.text[e] === '\n') e++; }
      moveEdits.push({ s, e, t: '' });
    }
    if (initBody.length) inits[f] = 'init' + path.basename(f).match(/^[0-9]+[a-z]?/)[0];
    edits[f] = edits[f].filter(x => !moveEdits.some(m => x.s >= m.s && x.e <= m.e));   // già applicate dentro il corpo di initNN

    for (const st of t.ast.body) {
      const names = st.type === 'VariableDeclaration' ? st.declarations.map(x => x.id.name) : (st.type === 'FunctionDeclaration' || st.type === 'ClassDeclaration') ? [st.id.name] : [];
      if (!names.length) continue;
      const gone = names.filter(n => moved.has(n) || n === 'S');
      const wantExport = names.some(n => exportsOf[f].has(n) && !gone.includes(n));
      if (!gone.length && !wantExport) continue;
      if (gone.length === names.length) {   // tutta l'istruzione sparisce (con la sua riga, se occupa una riga intera)
        let s = st.range[0], e = st.range[1]; const before = t.text.lastIndexOf('\n', s - 1) + 1;
        if (t.text.slice(before, s).trim() === '') { s = before; if (t.text[e] === '\n') e++; }
        stmtEdits.push({ s, e, t: '' }); continue;
      }
      let text = null;
      if (gone.length) { const keep = st.declarations.filter(x => !gone.includes(x.id.name)); text = st.kind + ' ' + keep.map(x => t.text.slice(x.range[0], x.range[1])).join(',') + ';'; stmtEdits.push({ s: st.range[0], e: st.range[1], t: (wantExport ? 'export ' : '') + text }); }
      else stmtEdits.push({ s: st.range[0], e: st.range[0], t: 'export ' });
    }
    // le modifiche ai riferimenti dentro un'istruzione già riscritta andrebbero perse: qui non succede (le variabili spostate sono dichiarate senza riferimenti nel loro inizializzatore), ma si controlla
    for (const se of stmtEdits) if (se.e > se.s) for (const e of edits[f]) if (e.s >= se.s && e.e <= se.e) throw new Error('riferimento dentro una dichiarazione riscritta in ' + f + ': ' + t.text.slice(e.s, e.e));
    const all = [...edits[f], ...stmtEdits, ...moveEdits].sort((a, b) => b.s - a.s || b.e - a.e);
    let text = t.text; for (const e of all) text = text.slice(0, e.s) + e.t + text.slice(e.e);
    if (inits[f]) text = text.replace(/\n*$/, '\n') + `\n/* istruzioni di avvio di questo file: eseguite da js/main.js dopo il caricamento di tutti i moduli, nell'ordine degli script originali */\nexport function ${inits[f]}(){\n${initBody.join('\n')}\n}\n`;
    // blocco degli import dopo i commenti iniziali
    const comments = t.ast.comments; let pos = 0; for (const c of comments) { const between = t.text.slice(pos, c.range[0]); if (between.trim() !== '') break; pos = c.range[1]; }
    const imp = [...needs[f].entries()].filter(([from]) => from !== f).sort((a, b) => (a[0] === STATO ? -1 : b[0] === STATO ? 1 : files.indexOf(a[0]) - files.indexOf(b[0]))).map(([from, names]) => `import {${[...names].sort((a, b) => a.localeCompare(b)).join(', ')}} from './${path.basename(from)}';`).join('\n');
    // il testo dopo le modifiche ha un'altra lunghezza: la posizione dei commenti iniziali è prima di ogni modifica, quindi resta valida
    const head = pos ? text.slice(0, pos) : '', rest = text.slice(pos);
    results[f] = head + (pos ? '\n' : '') + (imp ? imp + '\n' : '') + rest;
  }
  // ---- modulo dello stato
  const group = g => [...moved.entries()].filter(([, x]) => x === g).map(([n]) => n);
  const order = n => { const d = declOf.get(n); return files.indexOf(d.file) * 10000 + d.decl.range[0]; };
  const obj = g => group(g).sort((a, b) => order(a) - order(b)).map(n => `  ${n}: ${initText(n)}`).join(',\n');
  results[STATO] = `/* ---- stato condiviso dell'app ----
   Con gli script classici ogni file poteva riassegnare le variabili globali degli altri. Con i moduli ES un modulo non può riassegnare
   ciò che importa: le variabili che più file modificano stanno qui, in tre posti:
     S    lo stato dei DATI (rosa, partite, eventi…): si legge importandolo, si SOSTITUISCE con setS(nuovo)
     UI   stato dell'interfaccia (selettore aperto, conferma, menu, filtri, animazioni…): UI.P, UI.CFM, UI.SHEET…
     SYS  stato di sistema (blocco dei salvataggi, archivio illeggibile, stato del salvataggio e del cloud…): SYS.SAVELOCK, SYS.cloud…
   Gli oggetti UI e SYS si modificano direttamente (UI.P = null): è l'oggetto ad essere esportato, non le singole variabili. */
export let S = ${initText('S')};
export function setS(v) { return S = v; }
export const UI = {
${obj('UI')}
};
export const SYS = {
${obj('SYS')}
};
`;
  const mainText = `/* ---- punto di ingresso: carica tutti i moduli nell'ordine degli script originali ----
   Con i moduli ES l'ordine di valutazione lo decidono gli import; questo elenco mantiene l'ordine storico dove non c'è una dipendenza. */
${[STATO, ...files].map(f => inits[f] ? `import {${inits[f]}} from './${path.basename(f)}';` : `import './${path.basename(f)}';`).join('\n')}

/* Istruzioni di avvio (ascoltatori, lettura dell'archivio, primo disegno…): prima si valutano tutti i moduli, poi si eseguono queste,
   nello stesso ordine in cui gli script classici le eseguivano. */
${files.filter(f => inits[f]).map(f => inits[f] + '();').join('\n')}
`;
  return { files, results, mainText, moved, sWrites, exportsOf, needs, inits };
}

function writeOut(src, out, r) {
  fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(src, out, { recursive: true });
  for (const f of r.files) fs.writeFileSync(path.join(out, f), r.results[f]);
  fs.writeFileSync(path.join(out, STATO), r.results[STATO]);
  fs.writeFileSync(path.join(out, 'js/main.js'), r.mainText);
  let idx = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
  const tags = [...idx.matchAll(/<script src="js\/[^"]+"><\/script>\n?/g)];
  idx = idx.replace(tags[0][0], '<script type="module" src="js/main.js"></script>\n'); for (const m of tags.slice(1)) idx = idx.replace(m[0], '');
  fs.writeFileSync(path.join(out, 'index.html'), idx);
}

// controllo: ogni modulo si legge come modulo (modalità rigorosa) e non usa nomi non importati
function verifyOut(out) {
  const problems = []; const allowed = new Set([...Object.keys(globals.browser), ...Object.keys(globals.builtin), ...Object.keys(globals.es2021), 'undefined']);
  for (const f of fs.readdirSync(path.join(out, 'js')).filter(x => x.endsWith('.js'))) {
    const text = fs.readFileSync(path.join(out, 'js', f), 'utf8');
    let ast; try { ast = espree.parse(text, { ecmaVersion: ECMA, sourceType: 'module', range: true }); } catch (e) { problems.push(`${f}: ${e.message}`); continue; }
    const sm = eslintScope.analyze(ast, { ecmaVersion: ECMA, sourceType: 'module' });
    for (const r of sm.globalScope.through) if (!allowed.has(r.identifier.name)) problems.push(`${f}: nome non definito: ${r.identifier.name}`);
  }
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const src = prepareSrc(), r = modularize(src);
  const inPlace = !!args['in-place'];   // sostituisce la cartella app/ con il risultato (passando da una cartella temporanea)
  const out = args.out ? path.resolve(args.out) : fs.mkdtempSync(path.join(os.tmpdir(), 'fsc-moduli-'));
  writeOut(src, out, r);
  if (inPlace) { fs.rmSync(src, { recursive: true, force: true }); fs.cpSync(out, src, { recursive: true }); console.log('app/ sostituita con la versione a moduli'); }
  const bad = verifyOut(out);
  console.log(`${r.files.length} file convertiti · ${r.moved.size} variabili spostate negli oggetti di stato · ${r.sWrites} riassegnazioni di S → setS · uscita: ${out}`);
  if (bad.length) { console.log('PROBLEMI:\n  ' + bad.join('\n  ')); process.exit(1); }
  if (args.check) {
    const cur = path.join(ROOT, 'app'); let diff = 0;
    const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
    for (const f of walk(out).filter(x => /\.(js|html)$/.test(x) && !/sw\.js$/.test(x))) { const rel = path.relative(out, f), c = path.join(cur, rel); if (!fs.existsSync(c) || fs.readFileSync(c, 'utf8') !== fs.readFileSync(f, 'utf8')) { diff++; console.log('  diverso da app/:', rel); } }
    console.log(diff ? `✗ ${diff} file diversi` : '✓ app/ è esattamente il risultato della conversione');
    process.exit(diff ? 1 : 0);
  }
}
