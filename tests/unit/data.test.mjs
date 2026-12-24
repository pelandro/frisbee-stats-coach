// Dati: normalizzazione, migrazione dal formato vecchio, archivio corrotto, salvataggio, backup JSON, import JSON/PDF.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp, TARGET } from './helpers/load-original.mjs';
import { E, mkPoint, mkGame } from '../fixtures/builders.mjs';
import { REF } from './helpers/ref-game.mjs';

const ORIG_ONLY = { skip: process.env.APP_TARGET === 'app' ? 'riguarda i servizi degli Artifacts, assenti nell\'app' : false };
const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda saveFile(), assente nell\'originale' };

const ROSTER = ['a', 'b', 'c', 'd'].map((id, i) => ({ id, name: id.toUpperCase(), num: i + 1, role: null, line: null, gen: null }));
const STATE = () => ({ roster: ROSTER, games: [Object.assign(REF(), { id: 'g1', name: 'vs Torino', tend: 301000 })], events: [{ id: 'e1', name: 'Torneo' }], teams: [{ id: 't1', name: 'Open A', cat: 'O', mode: null, mem: ['a', 'b'], nums: { a: 11 } }], tmv: 1 });
const fakeFile = (name, type, content) => { const buf = typeof content === 'string' ? Buffer.from(content, 'latin1') : Buffer.from(content); return { name, type, size: buf.length, text: async () => buf.toString('latin1'), arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) }; };
// Lettura di un file: nell'originale è readPdf(); nell'app è impRead → impPrepare, con rosa/eventi/squadre uniti subito (come faceva readPdf)
// e le partite restituite; senza partite valide errore "nodata".
const readPdf = async (app, f) => { app.sb.__f = f;
  if (TARGET === 'original') return JSON.parse(JSON.stringify(await app.ev('readPdf(__f)')));
  return JSON.parse(JSON.stringify(await app.ev(`(async()=>{let c;try{c=impPrepare(await impRead(__f))}catch(e){throw new Error(e.message==='pdf'||e.message==='json'?'nodata':e.message)}impMerge(Object.assign({},c,{games:[]}));if(!c.games.length)throw new Error('nodata');return c.games})()`)));
};

test('avvio: lo stato salvato viene letto e normalizzato', () => {
  const app = loadApp({ state: STATE() }), S = app.S();
  assert.equal(S.games.length, 1); assert.equal(S.roster.length, 4); assert.equal(S.events.length, 1); assert.equal(S.teams[0].nums.a, 11);
  assert.equal(S.tab, 'home'); assert.deepEqual(S.exc, []); assert.deepEqual(S.dels, []);
});

test('normS/normG/normP: scartano elementi rotti senza andare in errore', () => {
  const app = loadApp();
  app.sb.__s = { roster: [null, { id: 'a', name: 'A' }, { name: 'senza id' }], games: [null, 5, { name: 'senza id' }, { id: 'g1', roster: 'no', points: [null, 'x', { players: null, events: [{ t: 'goal' }, null, 7, {}] }], cur: 'no', tos: [{ team: 'us', pt: 1 }, { team: 'x', pt: 1 }, { team: 'them', pt: 'no' }], sel: ['q'], tmax: 'boh', half: 0 }], events: [null, { id: 'e1' }], teams: [{ id: 't1', mem: 'no', nums: 5 }, null], tab: 'strano' };
  app.ev('Object.assign(S, __s); normS()');
  const S = app.S();
  assert.deepEqual(S.roster.map(p => p.id), ['a']);
  assert.equal(S.games.length, 1);
  const g = S.games[0];
  assert.deepEqual(g.roster, []); assert.equal(g.cur, null); assert.equal(g.points.length, 1);
  assert.deepEqual(g.points[0].events, [{ t: 'goal' }]); assert.deepEqual(g.points[0].players, []); assert.equal(g.points[0].type, 'O');
  assert.deepEqual(g.tos, [{ team: 'us', pt: 1 }]); assert.equal(g.tmax, 2); assert.equal(g.half, null); assert.equal(g.name, 'Partita'); assert.deepEqual(g.sel, []);
  assert.deepEqual(S.events.map(e => e.id), ['e1']);
  assert.deepEqual(S.teams, [{ id: 't1', mem: [], nums: {}, ov: {} }]);
  assert.equal(S.tab, 'home');
});

test('migrazione dal formato vecchio (chiave "ult-stats")', () => {
  const pt = (players, events, type = 'O') => ({ players, events, type, t0: 1, t1: 2 });
  const legacy = { roster: [{ id: 'a', name: 'Anna', num: 1 }, { id: 'b', name: 'Bruno', num: 2 }], first: 'O', half: 1,
    points: [pt(['a', 'b'], [{ t: 'goal', s: 'a', a: 'b', k: 'n' }])],
    games: [{ id: 'g1700000000001', name: 'Amichevole', date: '01/10/2026', first: 'D', half: null, roster: [{ id: 'a', name: 'Anna', num: 1 }], points: [{ players: ['a'], events: [{ t: 'goal', s: 'a', a: 'unk' }], type: 'D' }] }] };
  const S = loadApp({ legacy }).S();
  assert.deepEqual(S.roster.map(p => p.name), ['Anna', 'Bruno']);
  assert.deepEqual(S.games.map(g => g.name), ['Partita precedente', 'Amichevole']);   // le mete della versione più vecchia diventano "Partita precedente"
  assert.equal(S.games[0].first, 'O'); assert.equal(S.games[0].half, 1); assert.equal(S.games[1].points[0].field.length, 1);
  assert.ok(S.games.every(g => g.tmax === 2 && Array.isArray(g.tos)));
});

test('la chiave nuova ha la precedenza sulla vecchia', () => {
  const S = loadApp({ state: STATE(), legacy: { roster: [{ id: 'z', name: 'Zeta' }], games: [], points: [] } }).S();
  assert.deepEqual(S.roster.map(p => p.id), ['a', 'b', 'c', 'd']);
});

test('fixNums: "#7 Mario" → numero 7, nome "Mario"', () => {
  const st = STATE(); st.roster = [{ id: 'a', name: '#7 Mario' }, { id: 'b', name: '# 12 - Luca' }, { id: 'c', name: 'Anna' }];
  const app = loadApp({ state: st }); app.ev('fixNums()');
  assert.deepEqual(app.S().roster.map(p => [p.name, p.num]), [['Mario', 7], ['Luca', 12], ['Anna', undefined]]);
});

test('una partita conclusa in pareggio resta conclusa, anche riaprendo l\'app', () => {
  const st = STATE(); st.games[0].points = [mkPoint('O', [E.goal('a', 'b', 'n')]), mkPoint('D', [E.pull('a'), E.them()])]; st.games[0].tend = 5;
  const app = loadApp({ state: st });
  assert.equal(app.S().games[0].tend, 5); assert.equal(app.ev('esito(S.games[0])'), 'd');
});

test('save(): scrive tutto lo stato sotto "ult-stats2" e marca le partite modificate', () => {
  const app = loadApp({ state: STATE() });
  app.ev("S.games[0].name='Rinominata'; save()");
  const saved = JSON.parse(app.store.get('ult-stats2'));
  assert.equal(saved.games[0].name, 'Rinominata'); assert.equal(typeof saved.games[0].u, 'number'); assert.equal(saved.roster.length, 4);
  assert.equal(app.ev('localOk'), true);
});

test('DIFETTO NOTO A1 (solo originale): archivio illeggibile → app vuota e il primo salvataggio lo SOVRASCRIVE', ORIG_ONLY, () => {
  const raw = '{"roster":[{"id":"p1","name":"Anna"}],"games":[{"id":"g1","points":[';   // JSON troncato
  const app = loadApp({ raw });
  assert.equal(app.S().games.length, 0); assert.equal(app.S().roster.length, 0);
  app.ev('save()');
  assert.notEqual(app.store.get('ult-stats2'), raw);        // il contenuto originale non esiste più in nessuna copia
  assert.ok(!app.store.has('ult-stats2.corrupt'));
});

test('salvataggio non disponibile: localOk=false e nessuna eccezione', () => {
  const app = loadApp({ state: STATE() });
  app.sb.localStorage.setItem = () => { throw new Error('quota'); };
  app.ev('save()');
  assert.equal(app.ev('localOk'), false);
});

// ---- backup / import
test('backup JSON: contenuto e forma (via Artifacts)', ORIG_ONLY, async () => {
  let saved = null;
  const claude = { use: async () => ({ save: async o => { saved = o; return { status: 'saved' }; } }) };
  const app = loadApp({ state: STATE(), claude });
  const msg = await app.ev('backupDl()');
  assert.equal(msg, 'Backup salvato ✓');
  assert.match(saved.filename, /^ultimate-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const j = JSON.parse(await saved.data.text());
  assert.deepEqual(Object.keys(j), ['v', 'roster', 'events', 'teams', 'games']);
  assert.equal(j.v, 1); assert.equal(j.games.length, 1); assert.equal(j.games[0].cur, null); assert.deepEqual(j.games[0].sel, []); assert.equal(j.games[0].ov, null);
  assert.equal(j.teams[0].nums.a, 11);
});

test('backup: senza canale di salvataggio il messaggio è esplicito', ORIG_ONLY, async () => {
  assert.equal(await loadApp({ state: STATE() }).ev('backupDl()'), 'Download non disponibile in questa vista');
});

test('import JSON: unisce rosa/eventi/squadre per id e restituisce le partite', async () => {
  const app = loadApp({ state: { roster: [ROSTER[0]], games: [], events: [], teams: [], tmv: 1 } });
  const j = JSON.stringify({ v: 1, roster: ROSTER, events: [{ id: 'e9', name: 'Coppa' }], teams: [{ id: 't9', name: 'X', mem: ['a'] }], games: [REF()] });
  const gs = await readPdf(app, fakeFile('b.json', 'application/json', j));
  assert.equal(gs.length, 1); assert.equal(gs[0].cur, null); assert.deepEqual(gs[0].sel, []); assert.equal(gs[0].tmax, 2);
  const S = app.S();
  assert.deepEqual(S.roster.map(p => p.id), ['a', 'b', 'c', 'd']);          // 'a' già presente: non duplicato
  assert.deepEqual(S.events.map(e => e.id), ['e9']); assert.deepEqual(S.teams[0].nums, {});
});

test('import: file senza partite → errore "nodata"', async () => {
  const app = loadApp();
  await assert.rejects(readPdf(app, fakeFile('v.json', 'application/json', JSON.stringify({ v: 1, roster: [], games: [] }))), /nodata/);
  await assert.rejects(readPdf(app, fakeFile('x.pdf', 'application/pdf', '%PDF-1.4\nniente')), /nodata/);
});

test('import: il numero di timeout resta quello scelto, fino a 9', async () => {
  const g = REF(); g.tmax = 4; const h = REF(); h.id = 'g9'; h.tmax = 40;
  const gs = await readPdf(loadApp(), fakeFile('b.json', 'application/json', JSON.stringify({ games: [g, h] })));
  assert.deepEqual(gs.map(x => x.tmax), [4, 9]);
});

test('PDF: il backup incorporato (Keywords "FRISBEESTATS1:") sopravvive all\'andata e ritorno', async () => {
  const app = loadApp({ state: STATE() });
  const g = REF();
  app.sb.__j = JSON.stringify({ v: 1, games: [g] });
  const bytes = await app.ev(`(async()=>{const d=new MiniPDF();d.setProperties({title:'T',keywords:'FRISBEESTATS1:'+b64e(__j)});d.setFontSize(12);d.text('Ciao (mondo) \\\\ è',40,60);d.addPage();d.text('Pagina 2',40,60);return new Uint8Array(await d.output().arrayBuffer())})()`);
  const text = Buffer.from(bytes).toString('latin1');
  assert.ok(text.startsWith('%PDF-1.4')); assert.ok(text.includes('/Count 2')); assert.ok(text.trimEnd().endsWith('%%EOF')); assert.ok(text.includes('startxref'));
  const gs = await readPdf(app, fakeFile('r.pdf', 'application/pdf', Buffer.from(bytes)));
  assert.equal(gs.length, 1); assert.equal(gs[0].id, g.id); assert.equal(gs[0].points.length, 5);
});

test('MiniPDF: la tabella delle posizioni (xref) è coerente', async () => {
  const app = loadApp();
  const bytes = await app.ev(`(async()=>{const d=new MiniPDF();d.autoTable({head:[['A','B']],body:[['1','2'],['3','4']]});return new Uint8Array(await d.output().arrayBuffer())})()`);
  const t = Buffer.from(bytes).toString('latin1');
  const xr = +t.match(/startxref\n(\d+)/)[1];
  assert.ok(t.slice(xr).startsWith('xref'));
  const rows = [...t.slice(xr).matchAll(/(\d{10}) 00000 n /g)].map(m => +m[1]);
  rows.forEach((off, i) => assert.ok(t.slice(off).startsWith(`${i + 1} 0 obj`), `oggetto ${i + 1} non si trova all'offset ${off}`));
});

// ---- saveFile (solo app): foglio di condivisione di sistema con ripiego sul download
const mkApp = nav => { const app = loadApp({ state: STATE() }); Object.assign(app.sb.navigator, nav); return app; };
const anchor = () => { const a = { click() { a.clicked = true; }, remove() {}, style: {} }; return a; };

test('saveFile: con il foglio di condivisione passa da lì (file con nome e tipo corretti)', APP_ONLY, async () => {
  let got = null;
  const app = mkApp({ canShare: d => d.files.length === 1, share: async d => { got = d; } });
  const r = await app.ev("saveFile('a.json', new Blob(['{}'],{type:'application/json'}))");
  assert.deepEqual(JSON.parse(JSON.stringify(r)), { status: 'shared' });
  assert.equal(got.files[0].name, 'a.json'); assert.equal(got.files[0].type, 'application/json'); assert.equal(await got.files[0].text(), '{}');
});

test('saveFile: se il tipo (es. JSON) non è condivisibile, riprova come testo semplice mantenendo il nome', APP_ONLY, async () => {
  let got = null;
  const app = mkApp({ canShare: d => d.files[0].type === 'text/plain', share: async d => { got = d; } });
  assert.equal((await app.ev("saveFile('backup.json', new Blob(['{}'],{type:'application/json'}))")).status, 'shared');
  assert.equal(got.files[0].name, 'backup.json'); assert.equal(got.files[0].type, 'text/plain');
  // un PDF non viene mai convertito: se non è condivisibile si scarica
  const a = anchor(); const app2 = mkApp({ canShare: d => d.files[0].type === 'text/plain', share: async () => { throw new Error('non deve partire'); } });
  app2.sb.document = { createElement: () => a, body: { appendChild() {} } };
  assert.equal((await app2.ev("saveFile('r.pdf', new Blob(['x'],{type:'application/pdf'}))")).status, 'downloaded');
});

test('saveFile: l\'utente annulla il foglio → "declined", senza scaricare nulla', APP_ONLY, async () => {
  const a = anchor(); const app = mkApp({ canShare: () => true, share: async () => { throw Object.assign(new Error('x'), { name: 'AbortError' }); } });
  app.sb.document = { createElement: () => a, body: { appendChild() {} } };
  assert.equal((await app.ev("saveFile('a.pdf', new Blob(['x'],{type:'application/pdf'}))")).status, 'declined');
  assert.equal(a.clicked, undefined);
});

test('saveFile: gesto non valido (NotAllowedError) → ripiego sul download normale', APP_ONLY, async () => {
  const a = anchor(); const app = mkApp({ canShare: () => true, share: async () => { throw Object.assign(new Error('x'), { name: 'NotAllowedError' }); } });
  app.sb.document = { createElement: () => a, body: { appendChild() {} } };
  assert.equal((await app.ev("saveFile('a.pdf', new Blob(['x'],{type:'application/pdf'}))")).status, 'downloaded');
  assert.equal(a.clicked, true); assert.equal(a.download, 'a.pdf'); assert.match(a.href, /^blob:/);
});

test('saveFile: senza Web Share (o se non accetta file) scarica direttamente', APP_ONLY, async () => {
  for (const nav of [{ share: undefined, canShare: undefined }, { share: async () => {}, canShare: () => false }]) {
    const a = anchor(); const app = mkApp(nav);
    app.sb.document = { createElement: () => a, body: { appendChild() {} } };
    assert.equal((await app.ev("saveFile('b.json', new Blob(['{}']))")).status, 'downloaded');
    assert.equal(a.download, 'b.json');
  }
});

test('saveFile: la condivisione parte in modo SINCRONO (requisito di iOS: dentro il gesto dell\'utente)', APP_ONLY, () => {
  let calledSync = false; const app = mkApp({ canShare: () => true, share: () => { calledSync = true; return new Promise(() => {}); } });
  app.ev("saveFile('a.json', new Blob(['{}']))");     // nessun await: se share non fosse già stato chiamato, calledSync sarebbe false
  assert.equal(calledSync, true);
});

test('backup JSON: contenuto e forma (via saveFile)', APP_ONLY, async () => {
  let saved = null;
  const app = mkApp({ canShare: () => true, share: async d => { saved = d.files[0]; } });
  assert.equal(await app.ev('backupDl()'), 'Backup pronto ✓');
  assert.match(saved.name, /^ultimate-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const j = JSON.parse(await saved.text());
  // formato 2 = formato 1 + intestazione: le chiavi di prima ci sono tutte (così l'originale lo legge ancora)
  assert.deepEqual(Object.keys(j), ['v', 'format', 'version', 'app', 'schema', 'exportedAt', 'counts', 'checksum', 'roster', 'events', 'teams', 'games', 'settings']);
  assert.equal(j.v, 2); assert.equal(j.format, 'frisbee-stats-backup'); assert.equal(j.games.length, 1); assert.equal(j.games[0].cur, null); assert.deepEqual(j.games[0].sel, []); assert.equal(j.games[0].ov, null);
});

test('backup: se l\'utente annulla il messaggio lo dice', APP_ONLY, async () => {
  const app = mkApp({ canShare: () => true, share: async () => { throw Object.assign(new Error('x'), { name: 'AbortError' }); } });
  assert.equal(await app.ev('backupDl()'), 'Download annullato');
});

test('nessun riferimento ai servizi degli Artifacts nel codice dell\'app', APP_ONLY, () => {
  const app = loadApp();
  for (const f of ['initDb', 'pushAll']) assert.equal(app.ev(`typeof ${f}`), 'undefined');
  assert.equal(app.ev("typeof window.claude"), 'undefined');
});

test('schede: «Impostazioni» è una scheda valida e l\'app si riapre lì; una scheda sconosciuta torna a Partite', { skip: process.env.APP_TARGET === 'app' ? false : 'la scheda Impostazioni esiste solo nell\'app' }, () => {
  assert.equal(loadApp({ state: Object.assign(STATE(), { tab: 'set' }) }).S().tab, 'set');
  assert.equal(loadApp({ state: Object.assign(STATE(), { tab: 'team' }) }).S().tab, 'team');
  assert.equal(loadApp({ state: Object.assign(STATE(), { tab: 'impostazioni' }) }).S().tab, 'home');
});
