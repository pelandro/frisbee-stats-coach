// Backup formato 2 e importazione sicura (solo app): intestazione e controllo di integrità, compatibilità con l'originale,
// pulizia degli id (A3), Unisci / Ripristina tutto, messaggi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { REF } from './helpers/ref-game.mjs';
import { makeRoster, genGame, gid } from '../fixtures/builders.mjs';

const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const bytes = c => (typeof c === 'string' ? Buffer.from(c, 'utf8') : Buffer.from(c));
const file = (name, type, content) => ({ name, type, size: content.length, text: async () => bytes(content).toString('utf8'), arrayBuffer: async () => { const b = bytes(content); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); } });
const json = (app, name = 'b.json') => file(name, 'application/json', JSON.stringify(app.ev('backupBuild()')));
const ROSTER = ['a', 'b', 'c', 'd'].map((id, i) => ({ id, name: id.toUpperCase(), num: i + 1, role: null, line: null, gen: null }));
const G1 = () => Object.assign(REF(), { id: 'g1', name: 'vs Torino', tend: 301000 });
const STATE = () => ({ roster: ROSTER, games: [G1()], events: [{ id: 'e1', name: 'Torneo' }], teams: [{ id: 't1', name: 'Open A', mem: ['a', 'b'], nums: { a: 11 } }], tmv: 1, schema: 3, glass: 70, cat: 'M', tf: 't1', exc: ['g1'] });
const prep = async (app, f) => { app.sb.__f = f; return JSON.parse(JSON.stringify(await app.ev('(async()=>impPrepare(await impRead(__f)))()'))); };
const stub = app => { app.ev('render=()=>{}'); return app; };

test('backup v2: intestazione, conteggi, impostazioni e controllo di integrità', APP_ONLY, () => {
  const app = loadApp({ state: STATE() }), b = JSON.parse(JSON.stringify(app.ev('backupBuild()')));
  assert.equal(b.format, 'frisbee-stats-backup'); assert.equal(b.version, 2); assert.equal(b.v, 2); assert.equal(b.schema, 3); assert.equal(b.app, 'Ultimate Stats');
  assert.deepEqual(b.counts, { games: 1, roster: 4, events: 1, teams: 1 });
  assert.deepEqual(b.settings, { glass: 70, cat: 'M', tf: 't1', exc: ['g1'] });
  assert.match(b.exportedAt, /^\d{4}-\d\d-\d\dT[\d:.]+Z$/);
  assert.equal(b.checksum, app.call('impSum', b));                                              // il controllo di integrità torna
  assert.notEqual(b.checksum, app.call('impSum', Object.assign({}, b, { roster: [] })));       // e cambia se i dati cambiano
});

test('compatibilità: un backup v2 si legge ancora con l\'originale (le chiavi di prima ci sono)', APP_ONLY, async () => {
  const app = loadApp({ state: STATE() }), orig = loadApp({ target: 'original' });
  const f = json(app); orig.sb.__f = f;
  const gs = JSON.parse(JSON.stringify(await orig.ev('readPdf(__f)')));
  assert.equal(gs.length, 1); assert.equal(gs[0].id, 'g1'); assert.equal(gs[0].points.length, 5);
});

test('compatibilità: un backup v1 (senza intestazione) si legge con l\'app', APP_ONLY, async () => {
  const app = loadApp(); const v1 = { v: 1, roster: ROSTER, events: [], teams: [], pf: {}, games: [G1()] };
  const c = await prep(app, file('v1.json', 'application/json', JSON.stringify(v1)));
  assert.equal(c.games.length, 1); assert.equal(c.roster.length, 4); assert.equal(c.dropped, 0); assert.equal(c.fields, 0); assert.equal(c.full, true);
});

test('integrità: un backup modificato dopo l\'esportazione viene rifiutato', APP_ONLY, async () => {
  const app = loadApp({ state: STATE() }), b = JSON.parse(JSON.stringify(app.ev('backupBuild()')));
  b.games[0].name = 'vs Altra squadra';                                                         // ritoccato a mano
  await assert.rejects(prep(app, file('x.json', 'application/json', JSON.stringify(b))), /sum/);
  const ok = JSON.parse(JSON.stringify(app.ev('backupBuild()')));
  assert.equal((await prep(app, file('ok.json', 'application/json', JSON.stringify(ok)))).games.length, 1);
});

test('pulizia: dati veri (partite generate, testi con apostrofi, emoji, note a capo) non cambiano di una virgola', APP_ONLY, async () => {
  const roster = makeRoster(10), ids = roster.map(p => p.id);
  roster[0].name = 'D\'Angelo "Dani" & Co'; roster[1].name = 'Zoë 🥏'; roster[2].num = '07'; roster[3].num = '#7';
  const games = [1, 2, 3].map(k => Object.assign(genGame({ id: gid(k), name: 'vs L\'Aquila & Co', roster, ids, seed: 40 + k, nPoints: 14, cat: k === 2 ? 'M' : 'O', ev: k === 1 ? 'e1' : null, day: k === 1 ? 1 : null }), { notes: 'prima riga\nseconda "riga" <i>', time: '10:30' }));
  const app = loadApp({ state: { roster, games, events: [{ id: 'e1', name: 'Torneo "Estate"', cat: 'O', mode: 'grass', tmax: 2 }], teams: [{ id: 't1', name: 'Open', mem: ids.slice(0, 5), nums: { p1: 11 } }], tmv: 1, schema: 3 } });
  const exp = JSON.parse(JSON.stringify(app.ev('backupBuild()')));
  const c = await prep(app, json(app));
  assert.equal(c.fields, 0); assert.equal(c.dropped, 0);
  assert.deepEqual(c.games, exp.games); assert.deepEqual(c.roster, exp.roster); assert.deepEqual(c.events, exp.events); assert.deepEqual(c.teams, exp.teams);
});

test('testi liberi: dai nomi si tolgono < e >; data, ora e numero di maglia accettano solo valori semplici; le note restano intere', APP_ONLY, async () => {
  const app = loadApp(), g = Object.assign(G1(), { name: 'vs <b>Roma</b> & "Co"', date: 'Oct 20, 2026', time: '10:30', notes: 'a < b > c <script>x</script>' });
  const ros = [{ id: 'a', name: 'A<img src=x>', num: '7' }, { id: 'b', name: 'B', num: '"><x>' }, { id: 'c', name: 'C', num: '#07' }];
  const c = await prep(app, file('x.json', 'application/json', JSON.stringify({ roster: ros, games: [g, Object.assign(G1(), { id: 'g2', time: '<img src=x>', date: '"><b>' })] })));
  assert.equal(c.games[0].name, 'vs bRoma/b & "Co"'); assert.equal(c.games[0].date, 'Oct 20, 2026'); assert.equal(c.games[0].time, '10:30');
  assert.equal(c.games[0].notes, 'a < b > c <script>x</script>');                                  // le note sono testo: restano come sono
  assert.equal(c.games[1].time, undefined); assert.equal(c.games[1].date, undefined);
  assert.deepEqual(c.roster.map(r => [r.name, r.num]), [['Aimg src=x', '7'], ['B', undefined], ['C', '#07']]);
  assert.ok(c.fields >= 5);
});

test('A3: una partita con id che contiene HTML viene scartata; testi pericolosi nei campi tecnici vengono tolti', APP_ONLY, async () => {
  const app = loadApp(), evil = G1(); evil.id = 'g9"><i id="pwn"></i><b x="';
  const bad2 = Object.assign(G1(), { id: 'g2', cap: '<img src=x onerror=alert(1)>', ev: 'e"><x>', mode: 'grass' });
  bad2.points[0].players = ['a', 'x"><img>', 'b']; bad2.points[0].marks = { 'a"><svg>': ['star'], b: ['skull'] };
  const o = { v: 1, roster: [{ id: 'p"><x>', name: 'Cattivo' }, { id: 'ok', name: 'Buono' }], games: [evil, bad2], events: [{ id: '<e>', name: 'x' }], teams: [{ id: 't1', name: 'T', mem: ['a', '<b>'], nums: { 'a"': 1, b: 2 } }] };
  const c = await prep(app, file('x.json', 'application/json', JSON.stringify(o)));
  assert.equal(c.games.length, 1); assert.equal(c.games[0].id, 'g2'); assert.equal(c.disc.games, 1);
  assert.equal(c.games[0].cap, undefined); assert.equal(c.games[0].ev, undefined); assert.equal(c.games[0].mode, 'grass');
  assert.deepEqual(c.games[0].points[0].players, ['a', 'b']); assert.deepEqual(Object.keys(c.games[0].points[0].marks), ['b']);
  assert.deepEqual(c.roster.map(r => r.id), ['ok']); assert.equal(c.disc.roster, 1);
  assert.equal(c.events.length, 0); assert.deepEqual(c.teams[0].mem, ['a']); assert.deepEqual(c.teams[0].nums, { b: 2 });
  assert.ok(c.fields >= 6); assert.ok(c.dropped >= 3);
  assert.doesNotMatch(JSON.stringify(c), /[<>]/);
});

test('id: devono essere di sole lettere, cifre, trattino e trattino basso, al massimo 64 caratteri', APP_ONLY, async () => {
  const app = loadApp(), mk = id => Object.assign(G1(), { id });
  const c = await prep(app, file('x.json', 'application/json', JSON.stringify({ games: [mk('g-1_A'), mk('con spazio'), mk('x'.repeat(65)), mk(''), mk('x'.repeat(64)), mk('a.b'), Object.assign(G1(), { id: 12 })] })));
  assert.deepEqual(c.games.map(g => g.id), ['g-1_A', 'x'.repeat(64)]); assert.equal(c.disc.games, 5);
});

test('pulizia: __proto__, numeri non finiti, profondità e lunghezze eccessive', APP_ONLY, async () => {
  const app = loadApp();
  const g = Object.assign(G1(), { id: 'g1', name: 'x'.repeat(900) });
  const txt = '{"games":[' + JSON.stringify(g).slice(0, -1) + ',"__proto__":{"polluted":1},"constructor":{"x":1},"n":1e999}],"roster":[]}';
  const c = await prep(app, file('x.json', 'application/json', txt));
  const tox = await prep(app, file('t.json', 'application/json', JSON.stringify({ games: [Object.assign(G1(), { toString: '<img src=x>', valueOf: '"><b>', hasOwnProperty: '<i>' })] })));
  assert.equal(tox.games.length, 1); assert.doesNotMatch(JSON.stringify(tox), /[<>]/);               // nomi che esistono in ogni oggetto non sono "testo libero"
  assert.equal(c.games.length, 1); assert.equal(c.games[0].polluted, undefined); assert.equal(c.games[0].constructor === Object, true);
  assert.equal(Object.prototype.hasOwnProperty.call(c.games[0], '__proto__'), false); assert.equal(c.games[0].n, undefined);
  assert.equal(c.games[0].name.length, 500);                                                     // testo libero troppo lungo: accorciato (e contato)
  const lungo = await prep(app, file('n.json', 'application/json', JSON.stringify({ games: [Object.assign(G1(), { notes: 'riga\n'.repeat(5000) })] })));
  assert.equal(lungo.games[0].notes.length, 25000); assert.equal(lungo.fields, 0);                // note lunghe (25 000 caratteri) passano intere
  let deep = {}; const root = deep; for (let i = 0; i < 40; i++) { deep.x = {}; deep = deep.x; }
  const c2 = await prep(app, file('d.json', 'application/json', JSON.stringify({ games: [Object.assign(G1(), { deep: root })] })));
  assert.equal(c2.games.length, 1); assert.ok(c2.fields >= 1);
  const many = Array.from({ length: 5100 }, (_, i) => Object.assign(G1(), { id: 'g' + i }));
  const c3 = await prep(app, file('m.json', 'application/json', JSON.stringify({ games: many })));
  assert.equal(c3.games.length, 5000); assert.equal(c3.disc.games, 100);
});

test('PDF: solo le partite (rosa/eventi/squadre del file non si toccano) e anche qui id puliti', APP_ONLY, async () => {
  const app = loadApp(), pay = { games: [G1(), Object.assign(G1(), { id: 'x"><y' })], roster: [{ id: 'z', name: 'Z' }] };
  const b64 = Buffer.from(JSON.stringify(pay)).toString('base64');
  const f = { name: 'p.pdf', type: 'application/pdf', size: 99, arrayBuffer: async () => { const b = Buffer.from('%PDF-1.4\n/Keywords (FRISBEESTATS1:' + b64 + ')\n', 'latin1'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); } };
  const c = await prep(app, f);
  assert.equal(c.full, false); assert.equal(c.games.length, 1); assert.equal(c.roster.length, 0); assert.equal(c.disc.games, 1);
});

test('Unisci: aggiunge solo ciò che manca, con l\'ordine e le regole di sempre', APP_ONLY, async () => {
  const app = loadApp({ state: STATE() });
  const ev = { id: 'e9', name: 'Coppa' }, g2 = Object.assign(G1(), { id: 'g2', evo: ev }), g3 = Object.assign(G1(), { id: 'g3' });
  const c = await prep(app, file('b.json', 'application/json', JSON.stringify({ roster: [...ROSTER, { id: 'n', name: 'Nuovo' }], events: [{ id: 'e1', name: 'x' }, ev], teams: [{ id: 't1', name: 'x', mem: [] }, { id: 't2', name: 'Due', mem: ['a'] }], games: [G1(), g2, g3] })));
  app.sb.__c = c; app.ev('S.dels=["g3","gx"]');
  const r = JSON.parse(JSON.stringify(app.ev('impMerge(__c)')));
  assert.deepEqual(r, { add: 2, dup: 1 });
  const S = app.S();
  assert.deepEqual(S.games.map(g => g.id), ['g3', 'g2', 'g1']);                                   // ogni partita nuova va in cima, una alla volta
  assert.equal(S.roster.length, 5); assert.equal(S.events.length, 2); assert.deepEqual(S.teams.map(t => t.id), ['t1', 't2']); assert.deepEqual(S.teams[1].nums, {});
  assert.equal(S.teams[0].name, 'Open A');                                                        // quello che c'era non si sovrascrive
  assert.deepEqual(S.dels, ['gx']);                                                               // una partita reimportata non risulta più eliminata
  assert.equal(S.games.some(g => g.evo), false);
});

test('Ripristina tutto: i dati diventano quelli del file; ciò che c\'era e non c\'è più risulta eliminato; impostazioni controllate', APP_ONLY, async () => {
  const app = loadApp({ state: Object.assign(STATE(), { games: [G1(), Object.assign(G1(), { id: 'g5', name: 'solo qui' })], dels: ['vecchia'] }) });
  const file2 = { v: 2, roster: [ROSTER[0]], events: [], teams: [{ id: 't1', name: 'Open B', mem: ['a'] }], games: [Object.assign(G1(), { id: 'g1', name: 'dal file' })], settings: { glass: 150, cat: 'O', tf: 't1', exc: ['g1', 'nonesiste', '<x>'] } };
  const c = await prep(app, file('b.json', 'application/json', JSON.stringify(file2)));
  app.sb.__c = c; const r = JSON.parse(JSON.stringify(app.ev('impRestore(__c)')));
  assert.deepEqual(r, { games: 1, roster: 1 });
  const S = app.S();
  assert.equal(S.games[0].name, 'dal file'); assert.equal(S.roster.length, 1); assert.equal(S.teams[0].name, 'Open B'); assert.equal(S.events.length, 0);
  assert.deepEqual(S.dels.sort(), ['g5', 'vecchia']);                                              // g5 era qui e nel file non c'è: risulta eliminata
  assert.equal(S.glass, 100); assert.equal(S.cat, 'O'); assert.equal(S.tf, 't1'); assert.deepEqual(S.exc, ['g1']);
  assert.equal(S.tm, null); assert.equal(S.evId, null);
  const c2 = await prep(app, file('c.json', 'application/json', JSON.stringify(Object.assign({}, file2, { settings: { tf: 'tx' } }))));
  app.sb.__c = c2; app.ev('impRestore(__c)'); assert.equal(app.S().tf, null);                       // squadra inesistente: filtro ignorato
});

test('messaggi dell\'importazione', APP_ONLY, () => {
  const m = (...a) => loadApp().call('impMsg', ...a);
  assert.equal(m(3, 0, {}, 0, 0), 'Importate 3 partite');
  assert.equal(m(1, 2, { pdf: 1 }, 0, 0), 'Importate 1 partita (2 già presenti) · 1 file non valido');
  assert.equal(m(1, 0, { pdf: 1, json: 2 }, 0, 0), 'Importate 1 partita · 3 file non validi');
  assert.equal(m(0, 2, {}, 0, 0), 'Partite già presenti: nessuna importata.');
  assert.equal(m(0, 0, { pdf: 1 }, 0, 0), 'PDF non valido: servono i PDF scaricati da questa app (dopo questo aggiornamento).');
  assert.equal(m(0, 0, { json: 1 }, 0, 0), 'Il file non è un backup valido: non si riesce a leggerlo.');
  assert.equal(m(0, 0, { sum: 1 }, 0, 0), 'Backup danneggiato: il controllo di integrità non è superato.');
  assert.equal(m(0, 0, { nogames: 1 }, 0, 0, { roster: 8, events: 1, teams: 0 }), 'Il backup non contiene partite: aggiunti 8 giocatori, 1 evento');
  assert.equal(m(0, 0, { nogames: 1 }, 0, 0, { roster: 0, events: 0, teams: 0 }), 'Il backup non contiene partite: non c’è nulla da aggiungere');
  assert.equal(m(0, 0, { nogames: 1 }, 1, 0, {}), 'Nessuna partita importata · 1 scartata');
  assert.equal(m(2, 0, {}, 1, 3), 'Importate 2 partite · 1 scartata · 3 valori non validi rimossi');
  assert.equal(m(2, 0, {}, 4, 1), 'Importate 2 partite · 4 scartate · 1 valore non valido rimosso');
});

test('il tipo di file si riconosce dal contenuto, non dal nome: backup salvato come .txt o senza estensione', APP_ONLY, async () => {
  const app = loadApp({ state: STATE() }), txt = JSON.stringify(app.ev('backupBuild()'));
  for (const [name, type] of [['frisbee-backup.json.txt', 'text/plain'], ['backup', ''], ['backup.JSON', 'application/octet-stream'], ['x.pdf', 'application/pdf']]) {
    const c = await prep(app, file(name, type, txt));
    assert.equal(c.games.length, 1, name); assert.equal(c.full, true, name);
  }
  await assert.rejects(prep(app, file('x.json', 'application/json', '{ non json')), /json/);
  await assert.rejects(prep(app, file('x.json', 'application/json', '[1,2]')), /json/);
  await assert.rejects(prep(app, file('x.pdf', 'application/pdf', '%PDF-1.4\nniente')), /pdf/);
  await assert.rejects(prep(app, file('x.pdf', 'application/pdf', 'non e un pdf')), /pdf/);          // finto .pdf con altro contenuto
});

test('file non validi: ogni motivo ha il suo messaggio (e i dati non cambiano)', APP_ONLY, async () => {
  const run = async (fs, state) => { const a = loadApp(state ? { state } : {}); a.ev('render=()=>{}; var __m=""; toast=m=>{__m=m}'); a.sb.__fs = fs; await a.ev('impFiles(__fs)'); return [a.ev('__m'), a]; };
  assert.equal((await run([file('a.json', 'application/json', '{ rotto')]))[0], 'Il file non è un backup valido: non si riesce a leggerlo.');
  assert.equal((await run([file('a.pdf', 'application/pdf', '%PDF-1.4 niente')]))[0], 'PDF non valido: servono i PDF scaricati da questa app (dopo questo aggiornamento).');
  const [m1, a1] = await run([file('v.json', 'application/json', JSON.stringify({ v: 1, roster: ROSTER, events: [], teams: [], games: [] }))]);
  assert.equal(m1, 'Il backup non contiene partite: aggiunti 4 giocatori'); assert.equal(a1.S().roster.length, 4);
  const b = JSON.parse(JSON.stringify(loadApp({ state: STATE() }).ev('backupBuild()'))); b.games[0].name = 'ritoccata';
  assert.equal((await run([file('s.json', 'application/json', JSON.stringify(b))]))[0], 'Backup danneggiato: il controllo di integrità non è superato.');
});

test('importazione di un solo backup in un archivio con dati: si chiede cosa fare; senza dati o con più file no', APP_ONLY, async () => {
  const a = stub(loadApp({ state: STATE() })); const f = json(a);
  a.sb.__fs = [f]; await a.ev('impFiles(__fs)');
  assert.equal(a.ev('SHEET.k'), 'imp'); assert.equal(a.ev('IMP.c.games.length'), 1); assert.equal(a.ev('sheetClosable()'), true);
  const h = a.ev('sheetHtml()'); assert.match(h, /Importare il backup\?/); assert.match(h, /data-a="impmerge"/); assert.match(h, /data-a="impall"/); assert.match(h, /data-a="impno"/);
  assert.match(h, /1 partita · 4 giocatori/); assert.match(h, /nessuna partita nuova/); assert.match(h, /data-a="impall"><b>Ripristina tutto<\/b>.*prima ne salvo una copia/);
  const e = stub(loadApp()); e.sb.__fs = [f]; await e.ev('impFiles(__fs)');                          // archivio vuoto: si importa senza chiedere
  assert.equal(e.ev('SHEET'), null); assert.equal(e.S().games.length, 1);
  const m = stub(loadApp({ state: STATE() })); m.sb.__fs = [f, f]; await m.ev('impFiles(__fs)');       // più file: si uniscono
  assert.equal(m.ev('SHEET'), null);
});

test('Unisci / Ripristina dal foglio: prima si conserva una copia dei dati attuali', APP_ONLY, async () => {
  const a = stub(loadApp({ state: STATE() })), other = stub(loadApp({ state: Object.assign(STATE(), { roster: ROSTER.slice(0, 2), games: [Object.assign(G1(), { id: 'g7', name: 'altra' })] }) }));
  a.sb.__fs = [json(other)]; await a.ev('impFiles(__fs)');
  assert.match(a.ev('sheetHtml()'), /1 partita nuova/);
  await a.ev("impApply('restore')");
  assert.deepEqual(a.S().games.map(g => g.id), ['g7']); assert.equal(a.S().roster.length, 2);
  const copy = JSON.parse(a.store.get('ult-stats2.preimport'));                                    // senza IndexedDB: copia nella memoria del telefono
  assert.deepEqual(copy.games.map(g => g.id), ['g1']);
  assert.equal(JSON.parse(a.store.get('ult-stats2')).games[0].id, 'g7');
  a.sb.__fs = [json(a)]; await a.ev('impFiles(__fs)'); await a.ev("impApply('merge')");           // già presente: nessun cambiamento
  assert.deepEqual(a.S().games.map(g => g.id), ['g7']);
  a.sb.__fs = [json(a)]; await a.ev('impFiles(__fs)'); assert.equal(a.ev('SHEET.k'), 'imp'); a.ev('IMP=null');
});

test('linee salvate nel backup: tornano con «Unisci» e «Ripristina tutto», ripulite; il controllo di integrità resta leggibile dalle versioni precedenti', APP_ONLY, async () => {
  const L = [{ id: 'l1', name: 'Attacco', ids: ['a', 'b'] }], app = loadApp({ state: Object.assign(STATE(), { lines: L }) });
  const b = JSON.parse(JSON.stringify(app.ev('backupBuild()'))); assert.deepEqual(b.lines, L);
  const { lines, ...senza } = b; assert.equal(app.call('impSum', senza), b.checksum);
  b.lines.push({ id: '"><i>', name: 'no', ids: [] }, { id: 'l2', name: 'Zo<b>na', ids: ['c', '<x>'] });
  const dst = loadApp({ state: STATE() }); dst.sb.__c = await prep(dst, file('b.json', 'application/json', JSON.stringify(b)));
  const atteso = [L[0], { id: 'l2', name: 'Zobna', ids: ['c'] }];
  dst.ev('impMerge(__c)'); assert.deepEqual(dst.S().lines, atteso); dst.ev('impMerge(__c)'); assert.equal(dst.S().lines.length, 2);
  dst.ev("S.lines=[{id:'z',name:'Altra',ids:[]}];impRestore(__c)"); assert.deepEqual(dst.S().lines, atteso);
});
