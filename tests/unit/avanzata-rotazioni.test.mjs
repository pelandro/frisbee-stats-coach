// Registrazione avanzata — rotazioni (js/27f-avanzata-rotazioni.js): partecipazione, mete consecutive, ruolo derivato, cronologia delle formazioni, gruppi di linea.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { E, mkPoint, emptyGame, makeRoster } from '../fixtures/builders.mjs';
import { loadApp } from './helpers/load-original.mjs';

const APP = process.env.APP_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app');
const R = await import(pathToFileURL(path.join(APP, 'js/27f-avanzata-rotazioni.js')).href);
const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const ID = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const pt = (type, players, events, extra = {}) => Object.assign(mkPoint(type, events || [E.goal(players[0], players[1], 'n')], { players }), extra);
const game = (points, extra = {}) => Object.assign({ id: 'g1', name: 'Prova', mode: 'grass', points, cur: null, tos: [] }, extra);

// 6 mete: a e b giocano tutte; c solo in attacco (3 mete); d solo in difesa (3 mete); e in 2 mete (1 att, 1 dif); f solo nelle ultime 2 (di fila, in attacco)
const G = game([
  pt('O', ['a', 'b', 'c']), pt('D', ['a', 'b', 'd'], [E.pull('d'), E.them()]), pt('O', ['a', 'b', 'c', 'e']), pt('D', ['a', 'b', 'd', 'e'], [E.pull('d'), E.them()]), pt('O', ['a', 'b', 'c', 'f']), pt('O', ['a', 'b', 'f'])
]);

test('rotazioni: mete giocate, in attacco e in difesa, serie più lunga, di fila adesso, riposo — e il ruolo derivato con soglie e minimo di casi', () => {
  const x = R.trkRot([G]);
  assert.deepEqual([x.a.mp, x.a.po, x.a.pd, x.a.max, x.a.cur, x.a.rest, x.a.k], [6, 4, 2, 6, 6, 0, 'S']);   // 4 su 6 in attacco = 67 %: tra 25 % e 75 % → swing
  assert.deepEqual([x.c.mp, x.c.po, x.c.pd, x.c.max, x.c.cur, x.c.rest, x.c.k], [3, 3, 0, 1, 0, 1, 'O']);    // c: giocate le mete 1, 3 e 5 (mai due di fila); fuori nell'ultima
  assert.deepEqual([x.d.mp, x.d.po, x.d.pd, x.d.k], [2, 0, 2, null]);                                         // solo 2 mete: «pochi dati», nessun ruolo
  assert.equal(x.e.k, null); assert.deepEqual([x.f.mp, x.f.max, x.f.cur, x.f.rest, x.f.k], [2, 2, 2, 0, null]);   // f: 2 di fila, in corso
  assert.deepEqual([x.d.max, x.d.cur, x.d.rest], [1, 0, 2]);                                                    // d: non gioca da 2 mete
  assert.equal(x.z, undefined);
  const y = R.trkRot([G, G]); assert.equal(y.a.mp, 12); assert.equal(y.a.max, 6); assert.equal(y.a.cur, null); assert.equal(y.a.rest, null);   // con più partite non esistono «di fila» e «riposo»
  assert.deepEqual(R.trkRot([]), {});
});

test('rotazioni: quote di attacco al limite (75 % attacco, 25 % difesa) e meta in corso che conta', () => {
  const g = game([pt('O', ['a']), pt('O', ['a']), pt('O', ['a']), pt('D', ['a'], [E.pull('a'), E.them()])], { cur: pt('O', ['b', 'c'], [{ t: 'pull', p: 'b', out: false }]) });
  const x = R.trkRot([g]); assert.equal(x.a.k, 'O');                                                          // 3 su 4 = 75 % esatto → attacco
  const d = game([pt('D', ['a'], [E.pull('a'), E.them()]), pt('D', ['a'], [E.pull('a'), E.them()]), pt('D', ['a'], [E.pull('a'), E.them()]), pt('O', ['a'])]); assert.equal(R.trkRot([d]).a.k, 'D');   // 1 su 4 = 25 % → difesa
  assert.equal(x.b.mp, 1); assert.equal(x.b.cur, 1);                                                          // la meta in corso conta come giocata
});

test('cronologia delle formazioni: linea di inizio (senza chi entra per infortunio), chi entra e chi esce rispetto all\'ultima meta dello stesso tipo', () => {
  const g = game([
    pt('O', ['a', 'b', 'c']), pt('D', ['a', 'b', 'd'], [E.pull('d'), E.them()]), pt('O', ['a', 'b', 'e']), pt('D', ['a', 'b', 'd'], [E.pull('d'), E.inj('b', 'f'), E.them()]),
    pt('O', ['a', 'b', 'e'])
  ]);
  g.points[3].players = ['a', 'b', 'd', 'f'];                                                                  // f è entrato al posto di b per infortunio: la linea di inizio è a, b, d
  const F = R.trkForm(g);
  assert.deepEqual(F.map(f => f.type + f.line.join('')), ['Oabc', 'Dabd', 'Oabe', 'Dabd', 'Oabe']);
  assert.deepEqual([F[0].ins, F[0].outs, F[0].same], [[], [], false]);                                        // la prima meta non ha confronto
  assert.deepEqual([F[2].ins, F[2].outs, F[2].same], [['e'], ['c'], false]);                                  // attacco: e al posto di c
  assert.deepEqual([F[3].ins, F[3].outs, F[3].same], [[], [], true]);                                         // difesa uguale all'ultima difesa
  assert.equal(F[4].same, true); assert.deepEqual(F.map(f => f.res), ['g', 't', 'g', 't', 'g']);
  assert.equal(R.trkStartLine(g.points[3]).includes('f'), false); assert.equal(R.trkStartLine(g.points[3]).includes('b'), true);
});

test('gruppi: aggiunta con nome automatico per tipo, id unici anche nello stesso istante, eliminazione, limiti, giocatori della partita', () => {
  const t = { id: 't1', name: 'Squadra', mem: [], nums: {} };
  const a = R.trkGrpAdd(t, 'O', ['a', 'b', 'a', 'c'], 1000), b = R.trkGrpAdd(t, 'D', ['d'], 1000), c = R.trkGrpAdd(t, 'O', ['e'], 1000), z = R.trkGrpAdd(t, 'S', ['f'], 1000);
  assert.deepEqual(a, { id: 'lrs', k: 'O', name: 'Attacco 1', p: ['a', 'b', 'c'] });                           // doppioni tolti
  assert.deepEqual([b.name, c.name, z.name], ['Difesa 1', 'Attacco 2', 'Swing 1']);
  assert.equal(new Set(t.lg.map(x => x.id)).size, 4);                                                          // stesso istante: id comunque diversi
  assert.equal(R.trkGrpAdd(t, 'O', [], 1000), null); assert.equal(t.lg.length, 4);                            // un gruppo vuoto non esiste
  assert.equal(R.trkGrpAdd(t, 'X', ['a'], 1).k, 'O');                                                          // tipo sconosciuto → attacco
  assert.deepEqual(R.trkGrpDel(t, b.id).name, 'Difesa 1'); assert.equal(R.trkGrpDel(t, 'nope'), null); assert.equal(t.lg.length, 4);
  const u = { id: 't2' }; const only = R.trkGrpAdd(u, 'O', ['a'], 5); R.trkGrpDel(u, only.id); assert.equal('lg' in u, false);   // l'ultimo tolto: la chiave sparisce
  const g = { roster: [{ id: 'a' }, { id: 'c' }, { id: 'x' }], maxp: 7 };
  assert.deepEqual(R.trkGrpPick(g, a), ['a', 'c']);                                                           // b non è nella partita: si salta
  assert.deepEqual(R.trkGrpPick({ roster: ID.map(id => ({ id })) }, { p: ID }, 5), ID.slice(0, 5));
  const big = { id: 'tb' }; for (let i = 0; i < 45; i++) R.trkGrpAdd(big, 'O', ['a'], i); assert.equal(big.lg.length, 40);
});

test('gruppi alla lettura: ben formati restano, il resto si toglie; le squadre senza gruppi non cambiano di un byte', () => {
  const t0 = { id: 't', name: 'S', mem: ['a'], nums: {} }; const before = JSON.stringify(t0); R.trkGrpClean(t0); assert.equal(JSON.stringify(t0), before);
  const t = R.trkGrpClean({ id: 't', lg: [{ id: 'l1', k: 'D', name: "Linea d'attacco", p: ['a', 5, 'b'] }, { id: 'l1', k: 'O', name: 'doppione', p: ['a'] }, { id: 'l2', p: 'no' }, null, { id: 'l3', k: 'Z', name: 7, p: ['c'] }] });
  assert.deepEqual(t.lg, [{ id: 'l1', k: 'D', name: "Linea d'attacco", p: ['a', 'b'] }, { id: 'l3', k: 'O', name: '7', p: ['c'] }]);   // apostrofi conservati, id doppio scartato, tipo strano → attacco
  assert.equal('lg' in R.trkGrpClean({ id: 't', lg: 'x' }), false); assert.equal('lg' in R.trkGrpClean({ id: 't', lg: [] }), false);
  assert.equal(R.trkGrpClean({ id: 't', lg: Array.from({ length: 60 }, (_, i) => ({ id: 'l' + i, p: ['a'] })) }).lg.length, 40);
  assert.equal(R.trkGrpClean({ id: 't', lg: [{ id: 'l', p: Array.from({ length: 30 }, (_, i) => 'p' + i) }] }).lg[0].p.length, 12);
  assert.deepEqual(R.trkGrpOf(null), []); assert.deepEqual(R.trkGrpOf({}), []);
});

// ---- nell'app ----
const app = loadApp();
const ros = makeRoster(8).map((p, i) => Object.assign({}, p, { id: ID[i], name: 'Giocatore ' + ID[i].toUpperCase(), num: i + 1 }));
const mk = (extra = {}) => Object.assign(emptyGame({ id: 'g1', name: 'Partita', roster: ros, ids: ID }), { points: JSON.parse(JSON.stringify(G.points.map(p => Object.assign({}, p, { ra: 0, players: p.players, field: p.players })))), first: 'O', tend: 1, rec: 'a', rv: 1, sq: 0, team: 't1' }, extra);
const T1 = () => ({ id: 't1', name: 'Squadra Uno', cat: 'O', mode: null, mem: ID.slice(), nums: {} });
const load = (g, t) => app.setS({ roster: ros, games: [g], events: [], teams: t ? [t] : [], gid: g.id, tab: 'stats' });
const J = code => JSON.parse(app.ev('JSON.stringify(' + code + ')'));
const reset = () => app.ev('UI.AN.rs="mp";UI.AN.rg=[];UI.AN.rk="O";delete OPEN.anrt');
const act = (a, v) => app.ev(`anAct(${JSON.stringify(a)},${JSON.stringify(v)},G())`);

test('scheda Rotazioni: la tabella, l\'ordine, la cronologia; senza squadra si spiega come avere i gruppi', APP_ONLY, () => {
  // la scheda compare dove c'è un possesso tracciato: ps registrati in avanzato
  const g = mk(); g.points[0].events = [{ t: 'ps', f: 'a', r: 'b', q: 1 }, E.goal('c', 'b', 'n')]; g.sq = 1;
  load(g, null); reset(); app.ev('OPEN.anrt=true');
  const h = app.ev('anHtml(G())');
  assert.match(h, /🔄 Rotazioni/); assert.match(h, /Mete, non minuti: nessun tempo in campo è stimato/);
  assert.match(h, /<th>Serie max<\/th><th>Di fila<\/th><th>Riposo<\/th>/);
  assert.match(h, /pname'>#1 Giocatore A<\/td><td>6<\/td><td>4<\/td><td>2<\/td><td>Swing<\/td><td>6<\/td><td>6<\/td><td>0<\/td>/);
  assert.match(h, /pname'>#4 Giocatore D<\/td><td>2<\/td><td>0<\/td><td>2<\/td><td>pochi dati<\/td>/);
  assert.match(h, /Cronologia delle formazioni/); assert.match(h, /Meta 3 · 🏃 ✓ · Giocatore A, Giocatore B, Giocatore C, Giocatore E <span class="mu">\(＋Giocatore E\)/);
  assert.match(h, /Meta 4 · 🛡 ✗ · .* · come l'ultima|Meta 4 · 🛡 ✗/);
  assert.match(h, /scegli una squadra per questa partita/);
  act('an_rs', 'cur'); assert.match(app.ev('anHtml(G())'), /data-a="an_rs" data-v="cur" aria-pressed="true"/);
  act('an_rs', 'zzz'); assert.equal(J('UI.AN.rs'), 'mp');
  const order = [...app.ev('anHtml(G())').matchAll(/class='pname'>#\d (Giocatore \w)</g)].map(m => m[1].slice(-1));
  assert.deepEqual(order.slice(0, 2), ['A', 'B']);                                                              // più mete giocate prima
});

test('scheda Rotazioni: nelle statistiche generali solo la tabella (niente di fila, cronologia, gruppi)', APP_ONLY, () => {
  const g = mk(); g.points[0].events = [{ t: 'ps', f: 'a', r: 'b', q: 1 }, E.goal('c', 'b', 'n')]; g.sq = 1; const g2 = JSON.parse(JSON.stringify(g)); g2.id = 'g2';
  app.setS({ roster: ros, games: [g, g2], events: [], teams: [], gid: null, tab: 'all' }); reset(); app.ev('OPEN.anrt=true');
  const h = app.ev('anHtml(agg())');
  assert.doesNotMatch(h, /<th>Di fila<\/th>|Cronologia|Gruppi di linea/); assert.match(h, /pname'>#1 Giocatore A<\/td><td>12<\/td>/); assert.match(h, /si vedono dalla singola partita/);
});

test('gruppi nell\'app: crea dalla scheda, elimina con «annulla», applica a inizio meta e salva la linea scelta; solo nelle partite avanzate con squadra', APP_ONLY, () => {
  const g = mk({ tend: null }); g.points[0].events = [{ t: 'ps', f: 'a', r: 'b', q: 1 }, E.goal('c', 'b', 'n')]; g.sq = 1; g.sel = [];
  load(g, T1()); reset(); app.ev('OPEN.anrt=true');
  let h = app.ev('anHtml(G())'); assert.match(h, /Gruppi di linea di Squadra Uno/); assert.match(h, /Nessun gruppo ancora/); assert.match(h, /data-a="an_gn" class="mt8 off" aria-disabled="true"/);   // senza giocatori il tasto è spento
  ['a', 'b', 'c'].forEach(x => act('an_gr', x)); act('an_gr', 'b'); assert.deepEqual(J('UI.AN.rg'), ['a', 'c']);
  act('an_rk', 'D'); act('an_gn', null);
  assert.deepEqual(J('S.teams[0].lg.map(x=>[x.k,x.name,x.p])'), [['D', 'Difesa 1', ['a', 'c']]]); assert.deepEqual(J('UI.AN.rg'), []);
  h = app.ev('anHtml(G())'); assert.match(h, /<b>Difesa 1<\/b>/); assert.match(h, /data-a="an_gd"/);
  act('an_gd', J('S.teams[0].lg[0].id')); assert.equal(app.ev('S.teams[0].lg'), undefined); assert.equal(J('"lg" in S.teams[0]'), false);
  // a inizio meta
  app.ev('G().cur=null;G().tend=null;G().sel=[]'); act('an_rk', 'O'); ['d', 'e'].forEach(x => act('an_gr', x)); act('an_gn', null);
  const gid = J('S.teams[0].lg[0].id'); assert.equal(app.ev('anGrpRow(G())').includes('data-a="an_ga"'), true); assert.doesNotMatch(app.ev('anGrpRow(G())'), /an_gs/);   // nessuna linea scelta: solo il gruppo
  act('an_ga', gid); assert.deepEqual(J('G().sel'), ['d', 'e']); assert.match(app.ev('anGrpRow(G())'), /an_gs/);
  act('an_gs', null); assert.deepEqual(J('S.teams[0].lg.map(x=>x.name)'), ['Attacco 1', 'Difesa 1']);          // «salva questa linea»: tipo ricavato da come inizia la meta (dopo un nostro goal si parte in difesa)
  app.ev('G().ov="O"'); act('an_gs', null); assert.equal(J('S.teams[0].lg[2].name'), 'Attacco 2'); app.ev('G().ov=null');
  app.ev('G().cur={players:["a"],field:["a"],events:[],type:"O",t0:1}'); app.ev('G().sel=["a"]'); act('an_ga', gid); assert.deepEqual(J('G().sel'), ['a']);   // durante una meta non si cambia la linea
  app.ev('G().cur=null'); app.ev('delete G().rec'); assert.equal(app.ev('anGrpRow(G())'), '');                       // partita semplice: nessun cambiamento
  app.ev('G().rec="a";G().team=null'); assert.equal(app.ev('anGrpRow(G())'), '');                                      // senza squadra: niente gruppi
});

test('i gruppi sopravvivono a lettura, backup e sincronizzazione (nome con apostrofi e accenti compreso) e i dati ostili no', APP_ONLY, () => {
  const t = Object.assign(T1(), { lg: [{ id: 'l1', k: 'D', name: "Linea d'attacco è più forte", p: ['a', 'b'] }, { id: 'l2', k: 'O', name: 'x<script>', p: ['c'] }] });
  app.setS({ roster: ros, games: [mk()], events: [], teams: [t], gid: 'g1', tab: 'stats' });
  const lg = J('S.teams[0].lg'); assert.equal(lg.length, 2); assert.equal(lg[0].name, "Linea d'attacco è più forte");       // la lettura conserva testo libero
  app.sb.__t = JSON.parse(JSON.stringify(t)); app.sb.__st = {};
  const r = JSON.parse(app.ev("(()=>{const st={fields:0};const c=impClean(__t,'',0,st);return JSON.stringify({c,f:st.fields})})()"));
  assert.equal(r.c.lg[0].name, "Linea d'attacco è più forte");                                                               // l'importazione pulisce ma non rovina un nome normale
  assert.doesNotMatch(JSON.stringify(r.c.lg), /<script>/);                                                                   // e toglie le parentesi angolari
  assert.deepEqual(r.c.lg[0].p, ['a', 'b']);
  const raw = JSON.parse(app.ev('backupBuild()') ? app.ev('JSON.stringify(backupBuild())') : '{}');
  assert.equal(raw.teams[0].lg.length, 2);                                                                                   // il backup contiene i gruppi
});
