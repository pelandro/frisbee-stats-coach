// Regole di gioco: tipo della meta, half automatico, annulla, ricalcolo, timeout, Mixed (ABBA), controlli di coerenza.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { E, mkPoint, mkGame } from '../fixtures/builders.mjs';

const app = loadApp();
const APP = process.env.APP_TARGET === 'app', N = APP ? 'Azione ' : 'Evento ';   // nell'app «evento» è solo il torneo
const PULL = N + '1: in difesa il pull deve essere ' + (APP ? 'la prima azione' : 'il primo evento');
const goalPt = () => mkPoint('O', [E.goal('a', 'b', 'n')]);
const themPt = () => mkPoint('O', [E.them()]);
const many = (n, f) => Array.from({ length: n }, f);

test('startType: prima meta = "si inizia in"; poi D dopo un nostro goal, O dopo un goal subito', () => {
  assert.equal(app.call('startType', mkGame({ first: 'D' })), 'D');
  assert.equal(app.call('startType', mkGame({ first: 'O', points: [goalPt()] })), 'D');
  assert.equal(app.call('startType', mkGame({ first: 'O', points: [themPt()] })), 'O');
  assert.equal(app.call('startType', mkGame({ first: null })), null);
});

test('startType: dopo l\'half il possesso si inverte rispetto a chi ha iniziato', () => {
  assert.equal(app.call('startType', mkGame({ first: 'O', half: 1, points: [themPt()] })), 'D'); // naturale sarebbe O
  assert.equal(app.call('startType', mkGame({ first: 'D', half: 1, points: [goalPt()] })), 'O'); // naturale sarebbe D
});

test('selType: l\'override manuale (prima meta) prevale', () => {
  assert.equal(app.call('selType', mkGame({ first: 'O', ov: 'D' })), 'D');
});

test('endCheck: l\'half scatta quando una squadra arriva a metà del tetto (15 → 8)', () => {
  let g = mkGame({ points: many(7, goalPt), cur: mkPoint('O', [E.goal('a', 'b', 'n')]) });
  g = app.mut('endCheck', g);
  assert.equal(g.points.length, 8); assert.equal(g.cur, null); assert.equal(g.half, 8); assert.equal(typeof g.points[7].t1, 'number');
  // vale anche per i punti subiti
  g = app.mut('endCheck', mkGame({ points: many(7, themPt), cur: themPt() }));
  assert.equal(g.half, 8);
});

test('endCheck: sotto soglia non scatta; con tetto Beach 13 la soglia è 7; un half già presente non cambia', () => {
  assert.equal(app.mut('endCheck', mkGame({ points: many(6, goalPt), cur: goalPt() })).half, null);       // 7 su 15
  assert.equal(app.mut('endCheck', mkGame({ cap: 13, points: many(6, goalPt), cur: goalPt() })).half, 7);  // 7 su 13
  assert.equal(app.mut('endCheck', mkGame({ half: 3, points: many(9, goalPt), cur: goalPt() })).half, 3);
  const ongoing = mkGame({ points: [], cur: mkPoint('O', [E.to('a', 'l')]) });
  assert.deepEqual(app.mut('endCheck', ongoing).points, []);   // meta non conclusa: resta in corso
});

test('undo: toglie l\'ultimo evento; senza eventi chiude la meta; a meta chiusa la riapre', () => {
  let g = app.mut('undo', mkGame({ cur: mkPoint('D', [E.pull('a'), E.def('b')], { t1: null }) }));
  assert.equal(g.cur.events.length, 1);
  g = app.mut('undo', mkGame({ cur: mkPoint('O', [], { t1: null }) }));
  assert.equal(g.cur, null);
  g = app.mut('undo', mkGame({ half: 2, points: [goalPt(), mkPoint('O', [E.to('a', 'l'), E.goal('c', 'd', 'n')])] }));
  assert.equal(g.points.length, 1); assert.equal(g.cur.events.length, 1); assert.equal(g.cur.t1, undefined);
  assert.equal(g.half, null);   // l'half apparteneva a una meta che non è più conclusa
});

test('undo di un infortunio: ripristina la linea in campo', () => {
  const cur = mkPoint('O', [E.inj('c', 'd', true)], { players: ['a', 'b', 'c', 'd'], field: ['a', 'b', 'd'], t1: null });
  const g = app.mut('undo', mkGame({ cur }));
  assert.deepEqual(g.cur.field, ['a', 'b', 'c']); assert.deepEqual(g.cur.players, ['a', 'b', 'c']);
});

test('retype: ricalcola attacco/difesa dopo modifiche, rispettando l\'half', () => {
  const pts = ['goal', 'them', 'goal', 'goal'].map(k => mkPoint('O', [k === 'goal' ? E.goal('a', 'b', 'n') : E.them()]));
  let g = app.mut('retype', mkGame({ first: 'O', points: pts, cur: mkPoint('O', [], { t1: null }) }));
  assert.deepEqual(g.points.map(p => p.type), ['O', 'D', 'O', 'D']);   // la prima meta non si tocca
  assert.equal(g.cur.type, 'D');
  g = app.mut('retype', mkGame({ first: 'O', half: 2, points: pts, cur: mkPoint('O', [], { t1: null }) }));
  assert.deepEqual(g.points.map(p => p.type), ['O', 'D', 'D', 'D']);   // la meta 3 parte dopo l'half: possesso invertito
});

test('possesso e blocco del pull', () => {
  assert.equal(app.call('poss', mkPoint('O', [])), true);
  assert.equal(app.call('poss', mkPoint('O', [E.to('a', 'l')])), false);
  assert.equal(app.call('poss', mkPoint('O', [E.to('a', 'l'), E.opp()])), true);
  assert.equal(app.call('poss', mkPoint('D', [E.pull('a')])), false);
  assert.equal(app.call('poss', mkPoint('D', [E.pull('a'), E.def('b')])), true);
  assert.equal(app.call('locked', mkPoint('D', [])), true);
  assert.equal(app.call('locked', mkPoint('D', [E.pull('a')])), false);
  assert.equal(app.call('locked', mkPoint('O', [])), false);
});

test('esito della meta: break fatto (D segnata) · break subito (O non segnata)', () => {
  assert.equal(app.call('bk', mkPoint('D', [E.pull('a'), E.goal('c', 'd', 'n')])), 'f');
  assert.equal(app.call('bk', mkPoint('O', [E.to('a', 'l'), E.them()])), 's');
  assert.equal(app.call('bk', mkPoint('O', [E.goal('a', 'b', 'n')])), '');
  assert.equal(app.call('bk', mkPoint('D', [E.pull('a'), E.them()])), '');
  assert.equal(app.call('bk', mkPoint('O', [E.to('a', 'l')])), '');   // non conclusa
});

// ---- timeout
const TOS = (...a) => a.map(([team, pt, h]) => ({ team, pt, h }));
test('timeout con 2 a squadra: al massimo 1 per tempo', () => {
  const g = mkGame({ tmax: 2, tos: TOS(['us', 0, 1]) });
  assert.equal(app.call('tmoWhy', g, 'us', 1), 'Timeout già usato in questo tempo');
  assert.equal(app.call('tmoWhy', g, 'them', 1), '');
  const g2 = mkGame({ tmax: 2, half: 3, tos: TOS(['us', 0, 1]) });      // dopo l'half si può richiamarlo
  assert.equal(app.call('tmoWhy', g2, 'us', 3), '');
  const g3 = mkGame({ tmax: 2, half: 3, tos: TOS(['us', 0, 1], ['us', 4, 2]) });
  assert.equal(app.call('tmoWhy', g3, 'us', 5), 'Timeout finiti (2/2)');
});

test('timeout con tetto 1 o 0', () => {
  assert.equal(app.call('tmoWhy', mkGame({ tmax: 1, tos: TOS(['us', 2, 1]) }), 'us', 6), 'Timeout finiti (1/1)');
  assert.equal(app.call('tmoWhy', mkGame({ tmax: 1, tos: [] }), 'us', 0), '');
  assert.equal(app.call('tmoWhy', mkGame({ tmax: 0 }), 'us', 0), 'Timeout non previsti in questa partita');
});

test('timeout: si chiama col disco (noi) / quando ce l\'hanno loro, oppure tra una meta e l\'altra', () => {
  const noDisc = mkGame({ cur: mkPoint('O', [E.to('a', 'l')], { t1: null }) });
  assert.equal(app.call('tmoWhy', noDisc, 'us', 0), 'Il timeout si chiama solo quando avete il disco');
  assert.equal(app.call('tmoWhy', noDisc, 'them', 0), '');
  const withDisc = mkGame({ cur: mkPoint('D', [E.pull('a'), E.def('b')], { t1: null }) });
  assert.equal(app.call('tmoWhy', withDisc, 'them', 0), 'Il timeout avversario si chiama solo quando hanno il disco');
  assert.equal(app.call('tmoWhy', withDisc, 'us', 0), '');
  assert.equal(app.call('tmoWhy', mkGame({ cur: null }), 'us', 0), '');                                  // tra una meta e l'altra
  assert.equal(app.call('tmoWhy', mkGame({ cur: mkPoint('O', [], { t1: null }) }), 'them', 0), '');     // inizio meta in attacco
  assert.equal(app.call('tmoWhy', mkGame({ cur: mkPoint('D', [], { t1: null }) }), 'us', 0), '');       // prima del pull
});

// ---- Mixed
const gen = (id, g) => ({ id, name: id, num: 1, role: null, line: null, gen: g });
const MROSTER = [...['m1', 'm2', 'm3', 'm4'].map(i => gen(i, 'M')), ...['f1', 'f2', 'f3'].map(i => gen(i, 'F'))];

test('Mixed: rapporto 4-3 (grass) e 3-2 (beach)', () => {
  assert.deepEqual(app.call('ratio', { maxp: 7 }), [4, 3]);
  assert.deepEqual(app.call('ratio', { maxp: 5 }), [3, 2]);
});

test('Mixed: maggioranza suggerita A-B-B-A', () => {
  const seq = n => app.call('suggMaj', { A: 'M', points: Array(n).fill(0) });
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map(seq), ['M', 'F', 'F', 'M', 'M', 'F', 'F', 'M']);
  assert.equal(app.call('suggMaj', { A: null, points: [] }), null);
  assert.equal(app.call('effMaj', { A: 'M', mj: 'F', points: [] }), 'F');   // la scelta manuale prevale
});

test('Mixed: validità della linea', () => {
  const g = (sel, mj) => mkGame({ cat: 'M', roster: MROSTER, sel, mj, maxp: 7 });
  assert.equal(app.call('mxOk', g(['m1', 'm2', 'm3', 'm4', 'f1', 'f2', 'f3'], 'M')).ok, true);
  const bad = app.call('mxOk', g(['m1', 'm2', 'm3', 'm4', 'f1', 'f2', 'f3'], 'F'));
  assert.equal(bad.ok, false); assert.equal(bad.msg, 'Servono 3 uomini e 4 donne');
  assert.equal(app.call('mxOk', g(['m1', 'm2', 'm3', 'f1', 'f2', 'f3'], null)).msg, 'Scegli quale maggioranza gioca questa meta');
  const noGen = mkGame({ cat: 'M', roster: [...MROSTER.slice(0, 6), { id: 'x', name: 'X', num: 9, role: null, line: null, gen: null }], sel: ['m1', 'm2', 'm3', 'm4', 'f1', 'f2', 'x'], mj: 'M', maxp: 7 });
  assert.equal(app.call('mxOk', noGen).msg, 'Ci sono giocatori senza genere: impostalo nella tab Squadra');
  assert.equal(app.call('mxOk', mkGame({ cat: 'O', roster: MROSTER })).ok, true);                      // non Mixed: sempre valido
  assert.equal(app.call('mxOk', mkGame({ cat: 'M', roster: MROSTER.slice(0, 4), maxp: 7 })).ok, true); // rosa più piccola del campo: nessun vincolo
});

test('Mixed: quote raggiunte (nomi in ombra) e ABBA fissa dopo la prima meta', () => {
  const g = (sel, mj, extra) => mkGame(Object.assign({ cat: 'M', roster: MROSTER, sel, mj, maxp: 7 }, extra));
  assert.deepEqual(app.call('genFull', g(['m1', 'm2', 'm3', 'm4'], 'M')), { M: true, F: false, wm: 4, wf: 3 });
  assert.deepEqual(app.call('genFull', g(['m1', 'f1', 'f2', 'f3'], 'M')), { M: false, F: true, wm: 4, wf: 3 });
  assert.deepEqual(app.call('genFull', g(['m1'], null)), {});                                           // maggioranza non scelta: niente quote
  assert.deepEqual(app.call('genFull', g(['m1'], 'M', { cat: 'O' })), {});                              // non Mixed
  assert.equal(app.call('majLocked', g([], null, { A: 'M', points: [] })), false);                     // prima meta: libera
  assert.equal(app.call('majLocked', g([], null, { A: 'M', points: [goalPt()] })), true);              // dopo la prima: fissa
  assert.equal(app.call('majLocked', g([], null, { A: null, points: [goalPt()] })), false);            // mai fissata: si può ancora scegliere
  assert.equal(app.call('majLocked', g([], null, { cat: 'O', A: 'M', points: [goalPt()] })), false);
});

// ---- controlli di coerenza (issues)
test('issues: segnala le incoerenze di una meta', () => {
  const I = p => app.call('issues', p);
  assert.deepEqual(I(mkPoint('O', [E.goal('a', 'b', 'n')])), []);
  assert.deepEqual(I(mkPoint('D', [E.def('b')])), [PULL]);
  assert.deepEqual(I(mkPoint('O', [E.to('a', 'l'), E.to('b', 'l')])), [N + '2: turnover senza avere il disco']);
  assert.deepEqual(I(mkPoint('O', [E.def('a')])), [N + '1: difesa avendo il disco']);
  assert.deepEqual(I(mkPoint('O', [E.goal('a', 'a', 'n')])), [N + '1: chi segna e chi fa assist coincidono']);
  assert.deepEqual(I(mkPoint('O', [E.goal('a', 'b', 'n')], { players: ['a'] })), [N + '1: giocatore non in linea in questa meta']);
  assert.deepEqual(I(mkPoint('O', [E.callahan('a')])), [N + '1: goal senza assist (Callahan) avendo il disco']);
  assert.deepEqual(I(mkPoint('O', [E.goal('a', 'b', 'n'), E.goal('c', 'd', 'n')])), ['Ci sono più esiti finali nella stessa meta']);
  assert.deepEqual(I(mkPoint('D', [E.pull('a'), E.pull('b')])), [N + '2: pull duplicato']);
  assert.deepEqual(I(mkPoint('O', [E.pull('a')])), [N + '1: pull in una meta in attacco']);
  assert.deepEqual(I(mkPoint('O', [E.goal('a', 'unk')])), []);   // "non ricordo" non è un'incoerenza
});

test('issues: pull di giocatore fuori maggioranza di genere (Mixed)', () => {
  const a = loadApp({ state: { roster: [], games: [mkGame({ id: 'gx', cat: 'M', roster: MROSTER })], gid: 'gx', tab: 'game' } });
  const msg = a.call('issues', mkPoint('D', [E.pull('f1')], { players: ['m1', 'f1'], maj: 'M' }));
  assert.deepEqual(msg, [N + '1: pull fatto da un giocatore non della maggioranza di genere']);
});

test('needN: giocatori in campo = min(tetto, rosa)', () => {
  assert.equal(app.call('needN', mkGame({ maxp: 7 })), 4);                 // rosa da 4
  assert.equal(app.call('needN', mkGame({ maxp: 3 })), 3);
});

test('half segnato dopo («Half dopo la meta»): il primo «+» propone il punto giusto secondo il punteggio, poi si sposta di uno', { skip: process.env.APP_TARGET !== 'app' && 'riguarda l\'app' }, () => {
  const pts = [...many(7, goalPt), ...many(3, themPt), ...many(4, goalPt)], at = (o, v) => { const g = mkGame({ id: 'g1', first: 'O', cap: 15, ...o }); app.setS({ roster: [], games: [g], events: [], teams: [], gid: 'g1', tab: 'stats' }); app.ev(`act2({dataset:{a:'ghalf',v:'${v}'}})`); return app.ev('G().half'); };
  assert.equal(at({ points: pts }, '+'), 11);                    // 7–3, poi l'ottavo punto è l'undicesima meta
  assert.equal(at({ points: pts, hc: 7 }, '+'), 7);              // half a un punteggio diverso
  assert.equal(at({ points: pts.slice(0, 5) }, '+'), 1);         // non ci è arrivata nessuna squadra: si parte dalla prima
  assert.equal(at({ points: pts, half: 11 }, '+'), 12); assert.equal(at({ points: pts, half: 11 }, '-'), 10); assert.equal(at({ points: pts, half: 1 }, '-'), null);
});
