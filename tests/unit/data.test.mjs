// Dati: normalizzazione, migrazione dal formato vecchio, archivio corrotto, salvataggio, backup JSON, import JSON/PDF.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { E, mkPoint, mkGame } from '../fixtures/builders.mjs';
import { REF } from './helpers/ref-game.mjs';

const ROSTER = ['a', 'b', 'c', 'd'].map((id, i) => ({ id, name: id.toUpperCase(), num: i + 1, role: null, line: null, gen: null }));
const STATE = () => ({ roster: ROSTER, games: [Object.assign(REF(), { id: 'g1', name: 'vs Torino', tend: 301000 })], events: [{ id: 'e1', name: 'Torneo' }], teams: [{ id: 't1', name: 'Open A', cat: 'O', mode: null, mem: ['a', 'b'], nums: { a: 11 } }], tmv: 1 });
const fakeFile = (name, type, content) => ({ name, type, text: async () => content, arrayBuffer: async () => (typeof content === 'string' ? Buffer.from(content, 'latin1') : content).buffer.slice((typeof content === 'string' ? Buffer.from(content, 'latin1') : content).byteOffset, (typeof content === 'string' ? Buffer.from(content, 'latin1') : content).byteOffset + (typeof content === 'string' ? Buffer.from(content, 'latin1') : content).byteLength) });
const readPdf = async (app, f) => { app.sb.__f = f; return JSON.parse(JSON.stringify(await app.ev('readPdf(__f)'))); };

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
  assert.deepEqual(S.teams, [{ id: 't1', mem: [], nums: {} }]);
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

test('fixTies: una partita conclusa in pareggio viene riaperta', () => {
  const st = STATE(); st.games[0].points = [mkPoint('O', [E.goal('a', 'b', 'n')]), mkPoint('D', [E.pull('a'), E.them()])]; st.games[0].tend = 5;
  assert.equal(loadApp({ state: st }).S().games[0].tend, null);
});

test('save(): scrive tutto lo stato sotto "ult-stats2" e marca le partite modificate', () => {
  const app = loadApp({ state: STATE() });
  app.ev("S.games[0].name='Rinominata'; save()");
  const saved = JSON.parse(app.store.get('ult-stats2'));
  assert.equal(saved.games[0].name, 'Rinominata'); assert.equal(typeof saved.games[0].u, 'number'); assert.equal(saved.roster.length, 4);
  assert.equal(app.ev('localOk'), true);
});

test('DIFETTO NOTO A1 (cambierà in Fase 3): archivio illeggibile → app vuota e il primo salvataggio lo SOVRASCRIVE', () => {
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
test('backup JSON: contenuto e forma', async () => {
  let saved = null;
  const claude = { use: async () => ({ save: async o => { saved = o; return { status: 'saved' }; } }) };
  const app = loadApp({ state: STATE(), claude });
  const msg = await app.ev('backupDl()');
  assert.equal(msg, 'Backup salvato ✓');
  assert.match(saved.filename, /^frisbee-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const j = JSON.parse(await saved.data.text());
  assert.deepEqual(Object.keys(j), ['v', 'roster', 'events', 'teams', 'pf', 'games']);
  assert.equal(j.v, 1); assert.equal(j.games.length, 1); assert.equal(j.games[0].cur, null); assert.deepEqual(j.games[0].sel, []); assert.equal(j.games[0].ov, null);
  assert.equal(j.teams[0].nums.a, 11);
});

test('backup: senza canale di salvataggio il messaggio è esplicito', async () => {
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

test('import: il tetto timeout viene riportato a 2 al massimo', async () => {
  const g = REF(); g.tmax = 9;
  const gs = await readPdf(loadApp(), fakeFile('b.json', 'application/json', JSON.stringify({ games: [g] })));
  assert.equal(gs[0].tmax, 2);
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
