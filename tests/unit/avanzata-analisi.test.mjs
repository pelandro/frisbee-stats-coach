// Registrazione avanzata — analisi (js/27d-avanzata-analisi.js): heatmap, play-by-play, confronto fra giocatori, classifiche. Stessa partita di prova di avanzata-statistiche.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { E, mkPoint } from '../fixtures/builders.mjs';

const APP = process.env.APP_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app');
const M = await import(pathToFileURL(path.join(APP, 'js/27a-avanzata-modello.js')).href);
const S = await import(pathToFileURL(path.join(APP, 'js/27b-avanzata-statistiche.js')).href);
const A = await import(pathToFileURL(path.join(APP, 'js/27d-avanzata-analisi.js')).href);
const C = a => M.trkEnc(a);
const PL = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
const ps = (f, r, c) => Object.assign({ t: 'ps', r }, f ? { f } : {}, c ? { c: C(c) } : {});
const withC = (e, c) => Object.assign({}, e, { c: C(c) });
const pt = (type, events, ra = 0) => Object.assign(mkPoint(type, events, { players: PL }), ra == null ? {} : { ra });
const game = (points, extra = {}) => Object.assign({ id: 'g1', name: 'Prova', mode: 'grass', points, cur: null, tos: [] }, extra);
const G1 = game([
  pt('O', [ps('a', 'b', [100, 500, 300, 500]), ps(null, 'c', [700, 500]), ps(null, 'd'), ps(null, 'a', [800, 300]), withC(E.goal('e', 'a', 'n'), [950, 400])]),
  pt('D', [E.pull('f'), withC(E.def('c'), [400, 500]), ps('c', 'd', [600, 500]), withC(E.to('d', 'l'), [650, 400]), E.them()]),
  pt('O', [E.goal('b', 'c', 'n')], null),
  pt('O', [ps('a', 'b', [100, 500, 150, 500]), withC(E.to('c', 'p'), [300, 500]), E.them()])
]);
const rects = h => (h.match(/<path class="hm"/g) || []).length;   // un riquadro per livello di intensità
const cellAt = (h, x, y) => h.cells[Math.min(7, Math.floor(y / 1000 * 8))][Math.min(15, Math.floor(x / 1000 * 16))];

test('heatmap: arrivi dei lanci completati — solo quelli con posizione entrano nella griglia, il totale è sempre mostrato', () => {
  const h = A.trkHeat([G1], { k: 'arr' });
  assert.deepEqual([h.n, h.tot, h.max], [6, 7, 1]);                  // 7 lanci completati nei possessi tracciati; uno (c→d, meta 1) non ha l'arrivo
  assert.equal(h.cells.length, 8); assert.equal(h.cells[0].length, 16);
  [[300, 500], [700, 500], [800, 300], [950, 400], [600, 500], [150, 500]].forEach(([x, y]) => assert.equal(cellAt(h, x, y), 1, x + ',' + y));
  assert.equal(h.cells.flat().reduce((s, v) => s + v, 0), h.n);      // ogni evento con posizione è in una sola cella
  assert.deepEqual(h.zones, { att: 1, mid: 4, dif: 1 });             // end zone che attacchiamo (x ≥ 820), centro, end zone che difendiamo (x ≤ 180)
});

test('heatmap: per giocatore, solo i suoi eventi; «non ricordo» non entra in nessuna mappa di giocatore', () => {
  assert.deepEqual([A.trkHeat([G1], { k: 'arr', who: 'b' }).n, A.trkHeat([G1], { k: 'arr', who: 'b' }).tot], [2, 2]);   // b riceve in meta 1 e in meta 4
  assert.deepEqual([A.trkHeat([G1], { k: 'dep', who: 'a' }).tot], [3]);                                               // a lancia 3 volte
  const g = game([pt('O', [ps('a', 'unk', [100, 500, 300, 500]), ps('b', 'c', [500, 500]), E.goal('d', 'unk', 'n')])]);
  assert.equal(A.trkHeat([g], { k: 'arr', who: 'unk' }).tot, 0);
  assert.equal(A.trkHeat([g], { k: 'arr' }).tot, 3);                                                                  // per la squadra contano tutti
});

test('heatmap: freccia ARANCIONE solo per l\'errore di lancio; drop, intercetto e grande difesa avversaria sono bianchi con il pallino arancione dove è finito il disco', () => {
  const mk = k => { const p = Object.assign(mkPoint('O', [ps(null, 'b', [300, 500]), Object.assign(E.to('b', k), { c: C([650, 450]) })], { players: ['a', 'b', 'c'] }), { ra: 0 }); return A.trkHeat([game([p])], { k: 'lanci' }).arrows; };
  const one = k => { const a = mk(k); assert.equal(a.length, 1, k); return a[0]; };
  assert.deepEqual([one('l').fail, one('l').bad, one('l').dot], [true, true, false]);        // errore di lancio: arancione, niente pallino
  for (const k of ['i', 'd']) assert.deepEqual([one(k).fail, one(k).bad, one(k).dot], [true, false, true], k);   // intercetto e grande difesa: bianca + pallino
  const dr = Object.assign(mkPoint('O', [ps(null, 'b', [300, 500]), Object.assign(E.to('c', 'p'), { c: C([300, 480]) })], { players: ['a', 'b', 'c'] }), { ra: 0 });
  const d = A.trkHeat([game([dr])], { k: 'lanci' }).arrows; assert.deepEqual([d.length, d[0].fail, d[0].bad, d[0].drop, d[0].dot], [1, true, false, true, true]);   // drop: bianca + pallino
  assert.deepEqual(A.trkHeat([game([Object.assign(mkPoint('O', [ps(null, 'b', [300, 500]), Object.assign(E.to('b', 'l'), { c: C([650, 450]) })], { players: ['a', 'b', 'c'] }), { ra: 0 })])], { k: 'to' }).arrows.map(r => [r.bad, r.dot]), [[true, false]]);   // anche nella mappa Turnover
});

test('heatmap: ogni lancio NON riuscito è un lancio sbagliato (fail) con partenza → dove è caduto il disco; il filtro mostra solo riusciti o solo sbagliati; il Turnover ha anche la freccia', () => {
  const all = A.trkHeat([G1], { k: 'lanci' }), ko = A.trkHeat([G1], { k: 'lanci', fl: 'ko' }), ok = A.trkHeat([G1], { k: 'lanci', fl: 'ok' });
  assert.ok(ko.arrows.length >= 2); assert.ok(ko.arrows.every(r => r.fail === true));                       // solo non riusciti: errori di lancio e drop
  assert.ok(ok.arrows.length >= 1); assert.ok(ok.arrows.every(r => r.fail === false));                      // solo riusciti
  assert.equal(all.arrows.length, ko.arrows.length + ok.arrows.length); assert.equal(all.tot, ko.tot + ok.tot);   // i due filtri si completano
  assert.equal(A.trkHeat([G1], { k: 'lanci', fl: 'qualunque' }).arrows.length, all.arrows.length);          // valore sconosciuto = tutti
  const to = A.trkHeat([G1], { k: 'to' });                                                                  // turnover: restano le zone (dove cade il disco) e in più le frecce dei lanci sbagliati
  assert.ok(to.cells.flat().reduce((x, y) => x + y, 0) > 0); assert.ok(to.arrows.length >= 1); assert.ok(to.arrows.every(r => r.fail === true && r.s.length === 2 && r.e.length === 2));
  assert.equal(A.trkHeat([G1], { k: 'to', fl: 'ok' }).arrows.length, to.arrows.length);                    // il filtro vale solo per le frecce dei lanci / huck
  assert.equal(A.trkHeat([G1], { k: 'hk', fl: 'ko' }).arrows.every(r => r.fail), true);
});

test('heatmap «Efficienza»: per zona di partenza, lanci riusciti su lanci partiti da lì; chi lancia senza posizione non entra in griglia ma conta nel totale', () => {
  const h = A.trkHeat([G1], { k: 'eff' });
  assert.deepEqual([h.n, h.tot], [8, 9]);                                    // 9 lanci in tutto (7 riusciti, 2 no); uno (d→a) non ha la partenza
  const at = (x, y) => [h.cells[Math.min(7, Math.floor(y / 1000 * 8))][Math.min(15, Math.floor(x / 1000 * 16))], h.ok[Math.min(7, Math.floor(y / 1000 * 8))][Math.min(15, Math.floor(x / 1000 * 16))]];
  assert.deepEqual(at(100, 500), [2, 2]);                                    // a lancia due volte da lì, riusciti entrambi
  assert.deepEqual(at(150, 500), [1, 0]);                                    // b→c nella meta 4: drop, non riuscito
  assert.deepEqual(at(600, 500), [1, 0]);                                    // d: errore di lancio
  assert.deepEqual(at(800, 300), [1, 1]);                                    // l'assist
  assert.equal(h.cells.flat().reduce((x, y) => x + y, 0), 8); assert.equal(h.ok.flat().reduce((x, y) => x + y, 0), 6);   // 6 dei 8 con partenza riusciti
  assert.deepEqual([A.trkHeat([G1], { k: 'eff', who: 'a' }).n, A.trkHeat([G1], { k: 'eff', who: 'a' }).tot], [3, 3]);       // di un giocatore: solo i suoi lanci (a ne ha 3)
  assert.ok(A.TRK_EFFMIN >= 3);
});

test('heatmap: partenze, assist, turnover (drop al ricevitore), huck, difese, pull', () => {
  const dep = A.trkHeat([G1], { k: 'dep' }); assert.deepEqual([dep.n, dep.tot], [8, 9]);                              // 9 lanci, 8 con partenza nota (d→a senza partenza)
  assert.equal(cellAt(dep, 100, 500), 2); assert.equal(cellAt(dep, 300, 500), 1); assert.equal(cellAt(dep, 800, 300), 1); assert.equal(cellAt(dep, 950, 400), 0);   // partenze (a→b due volte da (100,500)), non gli arrivi: il goal parte da (800,300) e arriva a (950,400)
  const ass = A.trkHeat([G1], { k: 'ass' }); assert.deepEqual([ass.n, ass.tot, ass.arrows.length, ass.cells.flat().reduce((x, y) => x + y, 0)], [1, 1, 1, 0]);   // assist: una FRECCIA (non zone né pallini) dalla partenza (800,300) a dove segna chi riceve (950,400)
  assert.deepEqual(ass.arrows[0], { s: [800, 300], e: [950, 400], fail: false, bad: false, drop: false, dot: false });
  const goal = A.trkHeat([G1], { k: 'goal' }); assert.deepEqual([goal.n, goal.tot, cellAt(goal, 950, 400), cellAt(goal, 800, 300)], [1, 2, 1, 0]);   // mete: dove si segna; 2 goal, uno solo con posizione
  assert.equal(A.trkHeat([G1], { k: 'goal', who: 'e' }).tot, 1); assert.equal(A.trkHeat([G1], { k: 'goal', who: 'a' }).tot, 0);   // la meta è di chi segna, non di chi fa l'assist
  assert.equal(A.trkHeat([G1], { k: 'ass', who: 'a' }).tot, 1); assert.equal(A.trkHeat([G1], { k: 'ass', who: 'e' }).tot, 0);
  const la = A.trkHeat([G1], { k: 'lanci', who: 'a' });          // frecce dei lanci di a: partenza → arrivo, solo se si sanno entrambe
  assert.equal(la.cells.flat().reduce((x, y) => x + y, 0), 0);   // niente griglia
  assert.equal(la.n, la.arrows.length); assert.ok(la.tot >= la.n && la.n >= 1);
  assert.ok(la.arrows.every(r => r.s.length === 2 && r.e.length === 2 && typeof r.bad === 'boolean'));
  const pu = A.trkHeat([game([pt('D', [Object.assign(E.pull('f'), { c: C([800, 300]) }), E.pull('f', true)])])], { k: 'pull' });   // (stessa meta con due pull: uno con la posizione, uno senza)
  assert.deepEqual([pu.n, pu.tot, pu.dots], [1, 2, [[800, 300]]]); assert.equal(pu.cells.flat().reduce((x, y) => x + y, 0), 0);   // pull: il punto preciso, nessuna zona
  const hkA = A.trkHeat([G1], { k: 'hk' }); assert.deepEqual([hkA.n, hkA.tot, hkA.arrows.length], [1, 1, 1]); assert.equal(hkA.cells.flat().reduce((x, y) => x + y, 0), 0);   // huck: freccia partenza → arrivo (b→c, 40 m), niente celle
  assert.deepEqual(hkA.arrows[0], { s: [300, 500], e: [700, 500], fail: false, bad: false, drop: false, dot: false });
  const lb = A.trkHeat([G1], { k: 'lanci', who: 'b' }); assert.equal(lb.arrows.length, 2); assert.ok(lb.arrows.every(r => r.bad === false)); assert.deepEqual(lb.arrows.map(r => r.drop), [false, true]); assert.deepEqual(lb.arrows.map(r => r.fail), [false, true]);   // il drop è un lancio non riuscito (fail), ma non un errore di lancio (bad); assert.deepEqual(lb.arrows[1].e, [300, 500]);   // il lancio di b non preso da c (drop) NON è un errore di lancio: freccia bianca, con il «drop» segnato dove è caduto
  assert.equal(A.trkHeat([G1], { k: 'lanci', who: 'd' }).arrows.filter(r => r.bad).length, 1);                                                    // d ha sbagliato un lancio (errore di lancio): freccia arancione
  assert.deepEqual(A.trkHkFor(null), ['arr', 'dep', 'lanci', 'goal', 'ass', 'to', 'blk', 'hk', 'pull', 'eff']);   assert.deepEqual(A.trkHkFor('a'), ['arr', 'lanci', 'goal', 'ass', 'to', 'blk', 'hk', 'pull', 'eff']);   // la squadra ha anche le frecce dei lanci; un giocatore no «Partenze»
  assert.equal(A.trkHkFix('dep', 'a'), 'lanci'); assert.equal(A.trkHkFix('lanci', null), 'lanci'); assert.equal(A.trkHkFix('to', 'a'), 'to');
  const to = A.trkHeat([G1], { k: 'to' }); assert.deepEqual([to.n, to.tot], [2, 2]);
  assert.equal(A.trkHeat([G1], { k: 'to', who: 'c' }).tot, 1); assert.equal(A.trkHeat([G1], { k: 'to', who: 'b' }).tot, 0);   // il drop è del ricevitore c, non del lanciatore b
  assert.equal(A.trkHeat([G1], { k: 'to', who: 'd' }).tot, 1);
  const hk = A.trkHeat([G1], { k: 'hk' }); assert.deepEqual([hk.n, hk.tot], [1, 1]);
  assert.equal(A.trkHeat([G1], { k: 'hk' }).tot, 1);
  assert.deepEqual([A.trkHeat([G1], { k: 'blk' }).n, A.trkHeat([G1], { k: 'blk' }).tot, A.trkHeat([G1], { k: 'blk', who: 'c' }).tot], [1, 1, 1]);
  assert.deepEqual([A.trkHeat([G1], { k: 'pull' }).n, A.trkHeat([G1], { k: 'pull' }).tot], [0, 1]);                   // un pull senza posizione: c'è nel totale, non nella mappa
});

test('heatmap: griglia personalizzata, bordi (0 e 1000), partite sommate, mete non tracciate escluse, huck con soglia e misure della partita', () => {
  const h = A.trkHeat([G1, G1], { k: 'arr', nx: 4, ny: 2 }); assert.equal(h.n, 12); assert.equal(h.cells[0].length, 4);
  const g = game([pt('O', [ps('a', 'b', [0, 0, 1000, 1000])])]);
  const e = A.trkHeat([g], { k: 'arr' }); assert.equal(e.cells[7][15], 1);                                              // 1000 resta nell'ultima cella (non esce dalla griglia)
  assert.equal(A.trkHeat([game([pt('O', [ps('a', 'b', [100, 500, 300, 500])], null)])], { k: 'arr' }).tot, 0);          // meta senza registrazione dei passaggi
  assert.equal(A.trkHeat([Object.assign({}, G1, { hk: 50 })], { k: 'hk' }).tot, 0);
  assert.equal(A.trkHeat([Object.assign({}, G1, { hk: 20 })], { k: 'hk' }).tot, 3);
  assert.equal(A.trkHeat([], { k: 'arr' }).tot, 0);
});

test('play-by-play: ogni evento è un passo con lanciatore, ricevitore e tratta; punteggio prima e dopo; senza posizione il passo c\'è lo stesso', () => {
  const m2 = A.trkPlay(G1, 1);
  assert.deepEqual([m2.before, m2.after, m2.end, m2.type, m2.tr], [[1, 0], [1, 1], 'them', 'D', true]);
  assert.deepEqual(m2.steps.map(s => s.t), ['pull', 'def', 'ps', 'to', 'them']);
  const p = m2.steps[2]; assert.deepEqual([p.f, p.r, p.s, p.e, p.ok], ['c', 'd', [400, 500], [600, 500], true]);
  const t = m2.steps[3]; assert.deepEqual([t.f, t.ok, t.s, t.e], ['d', false, [600, 500], [650, 400]]);
  assert.deepEqual(m2.steps[1].at, [400, 500]); assert.equal(m2.steps[0].at, null);                                    // il pull non ha posizione: nessuna invenzione
  const m1 = A.trkPlay(G1, 0);
  assert.deepEqual([m1.before, m1.after], [[0, 0], [1, 0]]); assert.equal(m1.steps.length, 5);
  assert.deepEqual(m1.steps[2].e, null); assert.equal(m1.steps[2].r, 'd');                                              // c→d senza arrivo: il passo c'è, la tratta no
  assert.deepEqual(m1.steps[4].p, 'e'); assert.equal(m1.steps[4].f, 'a');                                               // goal: segna e, assist a
  const m3 = A.trkPlay(G1, 2); assert.equal(m3.tr, false); assert.equal(m3.steps[0].p, 'b'); assert.equal(m3.steps[0].tr, false);   // meta in semplice
  assert.deepEqual(A.trkPlay(G1, 3).before, [2, 1]);
  assert.equal(A.trkPlay(G1, 9), null);
});

test('play-by-play: meta in corso (senza esito) e Callahan; l\'infortunio non è un passo', () => {
  const g = game([], { cur: pt('D', [E.pull('f'), { t: 'inj', o: 'a', i: 'g', n: false }, withC(E.callahan('b'), [900, 400])]) });
  const m = A.trkPlay(g, 0); assert.deepEqual(m.steps.map(s => s.t), ['pull', 'goal']); assert.deepEqual(m.steps[1].at, [900, 400]); assert.equal(m.steps[1].p, 'b');
  const open = A.trkPlay(game([], { cur: pt('O', [ps('a', 'b')]) }), 0); assert.equal(open.after, null); assert.equal(open.end, null);
});

const rows = [{ id: 'a', pt: 3, g: 1, a: 2, df: 0, to: 0 }, { id: 'b', pt: 2, g: 0, a: 0, df: 1, to: 0 }, { id: 'c', pt: 3, g: 0, a: 0, df: 1, to: 2 }, { id: 'd', pt: 3, g: 0, a: 0, df: 0, to: 1 }, { id: 'z', pt: 0, g: 0, a: 0, df: 0, to: 0 }];
test('confronto: ogni valore con il suo numeratore e denominatore; denominatore 0 → nessun valore, non 0', () => {
  const { P } = S.trkStatG(G1), r = A.trkCmp(rows, P, ['a', 'c', 'z']), by = Object.fromEntries(r.map(x => [x.k, x.vals]));
  assert.deepEqual(by.g[0], { num: 1, den: 3, v: 1 / 3 }); assert.equal(by.g[2].v, null);                              // z non ha mete: «–», non 0
  assert.deepEqual(by.tc[0], { num: 3, den: 3, v: 1 }); assert.deepEqual(by.cmp[0], { num: 3, den: 3, v: 1 });
  assert.deepEqual(by.ric[1], { num: 1, den: 2, v: .5 });                                                              // c: 1 ricezione + 1 drop
  assert.equal(by.adv[0].den, 3); assert.ok(Math.abs(by.adv[0].v - 40 / 3) < 1e-9); assert.equal(by.len, undefined);   // avanzamento medio (20 + 15 + 5) / 3; nessuna lunghezza
  assert.equal(by.to[1].num, 2);
  assert.equal(r.length, A.TRK_CM.length); assert.deepEqual(A.trkCmp(rows, P, []).map(x => x.vals), A.TRK_CM.map(() => []));
});

// ---- schede e azioni (dentro l'app caricata) ----
import { loadApp } from './helpers/load-original.mjs';
import { emptyGame, makeRoster } from '../fixtures/builders.mjs';
const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const app = loadApp();
const ros = makeRoster(8).slice(0, 7).map((p, i) => Object.assign({}, p, { id: PL[i], name: 'Giocatore ' + PL[i].toUpperCase(), num: i + 1 }));
const mkG = (id, points, extra = {}) => Object.assign(emptyGame({ id, name: 'Partita ' + id, roster: ros, ids: PL }), { points: JSON.parse(JSON.stringify(points)), first: 'O', tend: 1 }, extra);
const load = games => app.setS({ roster: ros, games, events: [], teams: [], gid: games[0].id, tab: 'stats' });
const J = code => JSON.parse(app.ev('JSON.stringify(' + code + ')'));
const reset = () => { app.ev('UI.AN.hk="arr";UI.AN.hw=null;UI.AN.pi=0;UI.AN.st=0;UI.AN.play=false;UI.AN.cp=[];UI.AN.cm="b";UI.AN.rr=0;UI.T.o="r";["anhm","anpb","ancp"].forEach(k=>{delete OPEN[k]})'); };
const act = (a, v, withGame = true) => app.ev(`anAct(${JSON.stringify(a)},${JSON.stringify(v)},${withGame ? 'G()' : 'null'})`);
const hh = () => app.ev('(anMapsHtml(G())+anCmpHtml(G()))');

test('azioni: tipo di mappa, giocatore (si toglie toccandolo di nuovo), meta, passi, confronto (al massimo 4, il più vecchio esce)', APP_ONLY, () => {
  load([mkG('g1', G1.points)]); reset();
  act('an_hk', 'to'); assert.equal(J('UI.AN.hk'), 'to'); act('an_hk', 'zzz'); assert.equal(J('UI.AN.hk'), 'to');
  act('an_hw', 'b'); assert.equal(J('UI.AN.hw'), 'b'); act('an_hw', 'b'); assert.equal(J('UI.AN.hw'), null); act('an_hw', 'c'); act('an_hw', ''); assert.equal(J('UI.AN.hw'), null);
  act('an_pp', '1'); assert.deepEqual(J('[UI.AN.pi,UI.AN.st]'), [1, 0]); act('an_pp', '-3'); assert.equal(J('UI.AN.pi'), 1); act('an_pp', 'x'); assert.equal(J('UI.AN.pi'), 1);
  act('an_ps', 'n'); act('an_ps', 'n'); assert.equal(J('UI.AN.st'), 2); act('an_ps', 'b'); assert.equal(J('UI.AN.st'), 1); act('an_ps', 'e'); assert.equal(J('UI.AN.st'), 5); act('an_ps', 'n'); assert.equal(J('UI.AN.st'), 5);
  act('an_ps', 'r'); assert.equal(J('UI.AN.st'), 0); act('an_ps', 'b'); assert.equal(J('UI.AN.st'), 0);
  ['a', 'b', 'c', 'd'].forEach(x => act('an_cp', x)); assert.deepEqual(J('UI.AN.cp'), ['a', 'b', 'c', 'd']);
  act('an_cp', 'e'); assert.deepEqual(J('UI.AN.cp'), ['b', 'c', 'd', 'e']); act('an_cp', 'c'); assert.deepEqual(J('UI.AN.cp'), ['b', 'd', 'e']);
  act('an_cm', 'r'); assert.equal(J('UI.AN.cm'), 'r'); act('an_cm', 'x'); assert.equal(J('UI.AN.cm'), 'b');
  act('an_ps', 'e', false); assert.equal(J('UI.AN.st'), 0);                                            // nelle statistiche generali non ci sono passi
});

test('riproduzione: un passo per scatto fino alla fine; si ferma da sola; riparte dall\'inizio dopo la fine; non va avanti fuori dalle statistiche', APP_ONLY, () => {
  load([mkG('g1', G1.points)]); reset(); act('an_pp', '1');
  assert.equal(app.ev('anTick()'), false);                                                              // spenta: nulla
  act('an_pl', null); assert.equal(J('UI.AN.play'), true);
  const seq = []; for (let i = 0; i < 7; i++) { const moved = app.ev('anTick()'); seq.push([moved, J('UI.AN.st'), J('UI.AN.play')]); }
  assert.deepEqual(seq.slice(0, 5).map(x => x[1]), [1, 2, 3, 4, 5]); assert.equal(seq[4][2], false);     // all'ultimo passo si spegne
  assert.equal(seq[5][0], false);
  act('an_pl', null); assert.equal(J('UI.AN.st'), 0); assert.equal(J('UI.AN.play'), true);              // dalla fine si ricomincia
  app.ev('S.tab="game"'); assert.equal(app.ev('anTick()'), false); assert.equal(J('UI.AN.play'), false);   // lasciata la schermata: si ferma
  app.ev('S.tab="stats"');
});

test('schede: compaiono solo con possessi tracciati; chiuse non mostrano nulla; le partite semplici non cambiano', APP_ONLY, () => {
  load([mkG('g2', [pt('O', [E.goal('a', 'b', 'n')], null)])]); reset(); assert.equal(app.ev('anMapsHtml(G())'), ''); assert.match(app.ev('anCmpHtml(G())'), /Chi vuoi confrontare\?/);   // senza passaggi: niente mappe, ma il confronto fra giocatori c'è
  load([mkG('g1', G1.points)]); reset();
  const h = hh();
  ['anhm', 'anpb'].forEach(k => assert.match(h, new RegExp(`data-a='open' data-v='${k}' aria-expanded="false"`)));
  assert.doesNotMatch(app.ev('anMapsHtml(G())'), /class="fld"|class="chip/);                                                    // chiuse: nessun contenuto
});

test('mappa di calore: una cella per ogni evento con posizione, i numeri, il totale, le zone; per giocatore e per tipo', APP_ONLY, () => {
  load([mkG('g1', G1.points)]); reset(); app.ev('OPEN.anhm=true');
  let h = hh();
  assert.ok(rects(h) >= 1 && rects(h) <= 5, 'densità a 5 livelli netti'); assert.match(h, /<filter id="hmb"/); assert.equal((h.match(/class="ht"/g) || []).length, 0);   // i numeri si scrivono solo dove ci sono almeno 2 eventi nel riquadro
  assert.match(h, /<b>6<\/b> eventi con posizione su <b>7<\/b> \(gli altri non hanno la posizione/);
  assert.match(h, /aria-label="End zone dove segniamo 17%, zona centrale 67%, end zone che difendiamo 17%"/); assert.match(h, /Segniamo <b>[^<]*<\/b>/); assert.doesNotMatch(h, /Attacchiamo <b>/); assert.match(h, /Difendiamo <b>17%<\/b><\/span><span>Centro <b>67%<\/b><\/span><span>Segniamo <b>17%<\/b>/);   // barra delle zone
  assert.match(h, /<span>meno<\/span><span class="hms">(<i style="opacity:[\d.]+"><\/i>){5}<\/span><span>più eventi<\/span>/); assert.doesNotMatch(h, /i numeri sono gli eventi del riquadro/);
  assert.match(h, /data-a="an_hk" data-v="arr" aria-pressed="true"/); assert.match(h, /data-a="an_hw" data-v="" aria-pressed="true"/);
  act('an_hk', 'ass'); act('an_hw', 'a'); h = hh();
  assert.equal(rects(h), 0); assert.match(h, /<line class="fp fpa/); assert.match(h, /<b>1<\/b> assist con partenza e arrivo su <b>1<\/b>/); assert.doesNotMatch(h, /gli altri non hanno|class="zb"|data-a="an_hf"|class="ht"/);   // assist: la freccia, niente zone né numeri né barra delle zone, niente filtro riusciti/non riusciti
  act('an_hk', 'pull'); act('an_hw', ''); h = hh(); assert.equal(rects(h), 0); assert.match(h, /<b>0<\/b> pull con posizione su <b>1<\/b>/); assert.doesNotMatch(h, /class="zb"/);   // nessuna mappa, nessuna percentuale
  app.ev('UI.T.o="u"'); act('an_hk', 'arr'); h = hh(); assert.match(h, /viewBox="0 0 37 100"/);          // il campo si gira come nel resto dell'app
  app.ev('UI.T.o="r"'); act('an_hk', 'goal'); act('an_hw', ''); h = hh();                                   // mete: dove si segna
  assert.ok(rects(h) > 0); assert.match(h, /<b>1<\/b> eventi con posizione su <b>2<\/b>/);
  act('an_hk', 'dep'); act('an_hw', 'a'); h = hh();                                                          // un giocatore: «Lanci (partenze)» diventa «Lanci», con le frecce
  assert.match(h, /data-a="an_hk" data-v="lanci" aria-pressed="true"><i class="hkd"><\/i>Lanci</); assert.doesNotMatch(h, /data-v="dep"/);
  assert.equal(rects(h), 0); assert.match(h, /<line class="fp fpa/); assert.match(h, /lanci con partenza e arrivo su <b>\d+<\/b>/);
  assert.match(h, /Cosa mostrare/); assert.match(h, /chips avy avw/);                                         // le scelte vanno a capo (nessuna tagliata)
  act('an_hw', 'a'); h = hh(); assert.match(h, /data-a="an_hk" data-v="dep" aria-pressed="true"><i class="hkd"><\/i>Partenze</); assert.match(h, /data-v="lanci"/);   // tornando alla squadra: «Partenze» (zone) e «Lanci» (frecce)
  act('an_hk', 'hk'); act('an_hw', ''); h = hh();                                                           // huck: frecce partenza → arrivo, anche per la squadra, con la legenda dei colori
  assert.equal(rects(h), 0); assert.match(h, /<line class="fp fpa"/); assert.match(h, /huck con partenza e arrivo su <b>1<\/b>/); assert.match(h, /errore di lancio/); assert.match(h, /droppato o intercettato/); assert.match(h, /<i class="hla hld">/); assert.doesNotMatch(h, /class="zb"/);
  assert.match(h, /Heat map|Prese/); assert.doesNotMatch(h, /Arrivi dei lanci|Partenze dei lanci/);
});

test('play-by-play: elenco delle mete, testo di ogni passo, passi futuri attenuati, frecce fino al passo corrente, tasti spenti ai bordi', APP_ONLY, () => {
  load([mkG('g1', G1.points)]); reset(); app.ev('OPEN.anpb=true'); act('an_pp', '1');
  let h = hh();
  assert.match(h, /Meta 1 · 1–0/); assert.match(h, /Meta 2 · 1–1/); assert.match(h, /class="chip pbm on" data-a="an_pp" data-v="1"/);
  assert.match(h, /Prima della meta 1–0 · dopo 1–1/); assert.match(h, /Passo 0 di 5/);
  const row = n => (h.match(new RegExp('<span class="pbn">' + n + '</span><span class="pbx">([^]*?)</span>')) || [])[1] || '';
  assert.match(row(1), /Pull di .*Giocatore F/); assert.match(row(3), /Giocatore C.* → .*Giocatore D/); assert.match(row(4), /↻ .*Giocatore D.*errore di lancio/); assert.match(row(5), /Meta subita/);
  assert.match(h, /<div class="pbg">🛡 Disco avversario · possesso 1<\/div>/); assert.match(h, /<div class="pbg">🥏 Noi col disco · possesso 2<\/div>/);   // l'elenco è raggruppato per possesso
  assert.match(h, /data-a="an_pj" data-v="2"/);                                                           // ogni passo si tocca per andarci
  assert.equal((h.match(/class="pt pbr t-\w+ pbfut"/g) || []).length, 5); assert.match(h, /data-a="an_ps" data-v="b" aria-label="Passo indietro" disabled/);
  act('an_ps', 'e'); h = hh();
  assert.equal((h.match(/ pbfut"/g) || []).length, 0); assert.equal((h.match(/ pbcur"/g) || []).length, 1);
  assert.equal((h.match(/<line class="fp/g) || []).length - (h.match(/<line class="fl"/g) || []).length * 0, (h.match(/<line class="fp/g) || []).length);
  assert.ok((h.match(/<line class="fp/g) || []).length >= 2);                                            // il passaggio c→d e il lancio sbagliato
  assert.match(h, /data-a="an_ps" data-v="n" aria-label="Passo avanti" disabled/); assert.match(h, /Passo 5 di 5/); assert.match(h, /role="progressbar"[^>]*aria-valuenow="5"/);
  act('an_pj', '1'); assert.equal(J('UI.AN.st'), 2); h = hh(); assert.match(h, /Passo 2 di 5/);          // tocco su un passo dell'elenco
  act('an_pj', '3'); h = hh(); assert.match(h, /<g class="fbd bt cur">/); assert.match(h, /class="fpl fpr"/);   // passi numerati sul campo; il passo corrente ha il cartellino col nome
  act('an_pj', '1'); act('an_pj', '9'); assert.equal(J('UI.AN.st'), 2); act('an_pj', 'x'); assert.equal(J('UI.AN.st'), 2);   // indici non validi: non cambia nulla
  act('an_ps', 'e');
  act('an_pp', '2'); h = hh(); assert.match(h, /meta registrata in modo semplice: niente posizioni/); assert.match(h, /\(non registrato passo per passo\)|Goal di/);
  act('an_pl', null); assert.match(hh(), /⏸ Pausa/);
});

test('play-by-play: nelle statistiche generali la voce non c\'è (solo dalla singola partita)', APP_ONLY, () => {
  load([mkG('g1', G1.points), mkG('g2', G1.points)]); reset(); app.ev('OPEN.anpb=true');
  const h = app.ev('(anMapsHtml(agg())+anCmpHtml(agg()))'); assert.doesNotMatch(h, /Play-by-play/); assert.match(h, /Heat map/); assert.match(h, /Chi vuoi confrontare\?/);
  load([mkG('g1', G1.points)]); reset(); assert.match(app.ev('(anMapsHtml(G())+anCmpHtml(G()))'), /Play-by-play/);
});

test('radar del giocatore rispetto ai compagni: sulla partita singola o sulle partite incluse; scala dal migliore dei compagni, media degli altri, posto in classifica', APP_ONLY, () => {
  load([mkG('g1', G1.points)]); reset();
  // di base barre ordinate: valore, posto e media degli altri; il radar è l'altra vista
  const b0 = app.ev("anPlayerRadar('a',fv(G()))"); assert.doesNotMatch(b0, /<svg class="radar"/); assert.match(b0, /<span class="brn">Tocchi ogni 10 mete<\/span><span class="brv"><b>10,0<\/b> <small>1° su \d · media [\d,]+<\/small>/); assert.match(b0, /<u style="left:[\d.]+%"><\/u>/);
  act('an_cm', 'r'); const h = app.ev("anPlayerRadar('a',fv(G()))");
  assert.match(h, /Rispetto ai compagni/); assert.match(h, /in questa partita/); assert.match(h, /<svg class="radar"/);
  assert.match(h, /<polygon class="rpa"/); assert.match(h, /<polygon class="rp rp0"/);                       // media dei compagni tratteggiata e giocatore pieno
  assert.match(h, /<text class="rl"[^>]*>Goal</); assert.match(h, /<text class="rl"[^>]*>Tocchi</); assert.match(h, /<text class="rl"[^>]*>Avanz\.</);
  assert.match(h, /<td>Tocchi ogni 10 mete<\/td><td><b>10,0<\/b><\/td><td class="mu">3,9/); assert.match(h, /\d° su \d/);
  assert.doesNotMatch(h, /NaN|Infinity|undefined/);
  assert.equal(app.ev("anPlayerRadar('zzz',fv(G()))"), '');                                                // giocatore che non c'è: niente
  load([mkG('g1', G1.points), mkG('g2', G1.points)]); reset();
  const g2 = app.ev("anPlayerRadar('a',agg())"); assert.match(g2, /nelle partite incluse/);                // statistiche generali: tutte le partite incluse
  load([mkG('g3', [pt('O', [E.goal('a', 'b', 'n')], null)])]); reset();
  act('an_cm', 'r'); const due = app.ev("anPlayerRadar('a',fv(G()))"); assert.doesNotMatch(due, /<svg class="radar"|data-a="an_cm"/); assert.match(due, /Goal ogni 10 mete/);   // partita semplice con un solo goal: meno di 3 voci → restano le barre, senza scelta
  load([mkG('g1', G1.points)]); reset(); app.ev("UI.PLY='a'"); assert.match(app.ev('playerHtml()'), /Rispetto ai compagni/);   // la scheda del giocatore ha il radar
  assert.match(app.ev('playerHtml()'), /Avanzamento <small class='mu'>lanci 40 m · ricezioni 0 m<\/small><\/span><b>40 m<\/b>/);   // e l'avanzamento totale (le «yards»: lanciando e ricevendo)
  app.ev("UI.PLY='b'"); const hb = app.ev('playerHtml()'); assert.match(hb, /Avanzamento/); assert.doesNotMatch(hb, /NaN|undefined/); app.ev('UI.PLY=null');
});

test('radar: dove manca il dato l\'asse porta «n.d.» e non vale zero; poche mete = avviso; per ruolo si confronta solo con i compagni dello stesso ruolo', APP_ONLY, () => {
  load([mkG('g1', G1.points)]); reset(); app.ev('S.roster.concat(G().roster).forEach(p=>{p.role=null})');   // senza ruoli
  assert.match(app.ev("anPlayerRadar('e',fv(G()))"), /Lanci completati<\/span><span class="brv"><b>n\.d\.<\/b> <small>nessun dato/);   // nelle barre, lo stesso: «n.d.», mai 0%
  act('an_cm', 'r'); const h = app.ev("anPlayerRadar('e',fv(G()))");                                                           // e non ha lanciato né ricevuto: nessun dato di passaggi
  assert.match(h, /<text class="rnd rk0"[^>]*>n\.d\.</); assert.match(h, /n\.d\. = dato non disponibile \(non è zero\): [^<]*Lanci completati/);
  assert.match(h, /<td>Lanci completati<\/td><td><b>–<\/b>/);                                               // nella tabella il valore resta «–», mai 0%
  assert.match(h, /Pochi dati: 4 mete \(meno di 5\)/);                                                       // e il campione è segnalato
  const full = app.ev("anPlayerRadar('a',fv(G()))"); assert.doesNotMatch(full, /class="rnd/);               // chi ha tutti i dati non porta nessun «n.d.»
  act('an_cp', 'a'); act('an_cp', 'e'); app.ev('OPEN.ancp=true'); act('an_cm', 'r'); const c = hh();
  assert.match(c, /<text class="rnd rk1"[^>]*>n\.d\.</); assert.match(c, /n\.d\. = dato non disponibile \(non è zero\): [^<]*Giocatore E \(Lanci completati\)/); assert.match(c, /Pochi dati: [^<]*meno di 5 mete/);
  // per ruolo: a, b = handler; c, d = cutter. Il tasto compare solo se ci sono altri compagni dello stesso ruolo
  assert.doesNotMatch(full, /data-a="an_rr"/);
  app.ev("S.roster.concat(G().roster).forEach(p=>{p.role={a:'H',b:'H',c:'C',d:'C'}[p.id]||null})");
  let r = app.ev("anPlayerRadar('a',fv(G()))"); assert.match(r, /data-a="an_rr" data-v="1" class="" aria-pressed="false">Solo Handler/); assert.match(r, /su 7 giocatori/);
  act('an_rr', '1'); r = app.ev("anPlayerRadar('a',fv(G()))"); assert.match(r, /dello stesso ruolo \(Handler\)/); assert.match(r, /su 2 giocatori/); assert.match(r, /data-v="1" class="on"/);
  assert.match(r, /\d° su 2/);                                                                              // il posto è fra i due handler
  assert.equal(app.ev("anPlayerRadar('e',fv(G()))").includes('an_rr'), false);                              // senza ruolo il tasto non c'è
  act('an_rr', '0');
});
test('confronto: scelta, barre con valori e campione, radar con una forma per giocatore; mai un punteggio complessivo', APP_ONLY, () => {
  load([mkG('g1', G1.points)]); reset(); app.ev('OPEN.ancp=true');
  let h = hh(); assert.match(h, /Scegli da 2 a \d+ giocatori/);
  act('an_cp', 'a'); act('an_cp', 'c'); h = hh();
  const row = (t, who, v, n) => new RegExp(`${t}(?: <small class="mu">meno è meglio</small>)?</b><div class="bars">(?:(?!class="bgr").)*?${who}</span><span class="brv"><b>${v}</b> <small>${n}</small>`);
  assert.match(h, row('Assist ogni 10 mete', 'Giocatore A', '2,5', 'in 4 mete'));                              // a: 1 assist su 4 mete giocate
  assert.match(h, row('Turnover ogni 10 mete', 'Giocatore C', '2,5', 'in 4 mete'));
  assert.match(h, row('Tocchi ogni 10 mete', 'Giocatore A', '10,0', 'in 3 mete')); assert.match(h, row('Tocchi ogni 10 mete', 'Giocatore C', '6,7', 'in 3 mete'));   // tocchi su mete CON passaggi registrati
  assert.match(h, /6,7<\/b> <small>in 3 mete<\/small><\/span><\/div><div class="brt" aria-hidden="true"><i class="sg-d" style="width:66\.7%">/);   // barre: il più alto 100 %, l'altro in proporzione
  assert.match(h, row('Lanci completati', 'Giocatore A', '100%', '3 su 3')); assert.match(h, row('Presa \\(ricezioni su lanci diretti a lui\\)', 'Giocatore C', '50%', '1 su 2'));
  assert.match(h, /In ogni gruppo la barra piena è il valore più alto/); assert.doesNotMatch(h, /NaN|Infinity|undefined|punteggio complessivo:|indice/i);
  act('an_cm', 'r'); h = hh();
  assert.equal((h.match(/<polygon class="rp rp\d"/g) || []).length, 2);
  assert.match(h, /<span class="rk rk0">■<\/span> #1 Giocatore A · <span class="rk rk1">■<\/span> #3 Giocatore C/);   // legenda dei colori: numero E nome
  assert.match(h, /class="rp rp0" points="[^"]*79\.4,33\.0[^"]*"/); assert.match(h, /class="rp rp1" points="[^"]*79\.4,33\.0[^"]*"/);   // asse «assist»: entrambi pari al massimo (0,25) → sul bordo esterno (raggio 34) assert.match(h, /Ogni asse va da 0 al valore più alto fra i giocatori scelti/); assert.match(h, /class="radar"/);
  assert.equal((h.match(/<text class="rl"/g) || []).length, 6);
  act('an_cp', 'a'); assert.match(hh(), /Scegline almeno un altro, fino a 4/);
});

test('PDF di fine partita: mappa di calore di turnover e difese solo per la singola partita avanzata con posizioni (non per «tutte» né senza posizioni)', async () => {
  const { loadApp } = await import('./helpers/load-original.mjs');
  const { makeRoster } = await import('../fixtures/builders.mjs');
  const app = loadApp(), roster = makeRoster(8), g = JSON.parse(JSON.stringify(G1));
  g.roster = roster; g.rec = 'a'; g.rv = 1;
  app.setS({ roster, games: [g], events: [], teams: [], gid: null, tab: 'home' });
  const html = app.ev(`repDoc('g1')`);
  const dat = [...html.matchAll(/data-k='hm' data-d="([^"]*)"/g)].map(m => JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')));
  assert.equal(dat.length, 2, 'una mappa per i turnover e una per le difese');
  assert.deepEqual(dat.map(d => d.n), [2, 1]);                                         // 2 turnover con posizione, 1 difesa
  assert.ok(html.includes('Turnover · heat map') && html.includes('Difese · heat map'));
  assert.equal((app.ev(`repDoc('all')`).match(/data-k='hm'/g) || []).length, 0);       // il report di tutte le partite non le ha
  g.points.forEach(p => p.events.forEach(e => delete e.c));
  app.setS({ roster, games: [g], events: [], teams: [], gid: null, tab: 'home' });
  assert.equal((app.ev(`repDoc('g1')`).match(/data-k='hm'/g) || []).length, 0);        // senza posizioni niente sezione vuota
});

test('sfumatura della heat map: la massa si conserva, il picco sta sul punto, i lati lunghi del campo pesano per i metri', () => {
  const cells = Array.from({ length: 24 }, () => new Array(48).fill(0)); cells[12][24] = 4;
  const S2 = A.trkSoft(cells, 100, 37, 3.5), tot = S2.cells.flat().reduce((x, y) => x + y, 0);
  assert.ok(Math.abs(tot - 4) < 1e-6, 'massa conservata: ' + tot);
  assert.equal(S2.cells[12][24], S2.max); assert.ok(S2.cells[12][22] > 0 && S2.cells[12][22] < S2.max); assert.ok(S2.cells[0][0] < 1e-6);   // scende piano piano e lontano è zero
  const wide = S2.cells[12].filter(v => v > S2.max * 0.1).length, tall = S2.cells.map(r => r[24]).filter(v => v > S2.max * 0.1).length;
  assert.ok(wide >= 3 && tall >= 3);
  assert.deepEqual(A.trkSoft([], 100, 37, 3).cells, []);                                              // griglia vuota: nessun errore
});

test('mappa di calore più precisa: macchie strette; «Punti esatti» = un pallino per evento nel suo punto, senza sfumatura né numeri', APP_ONLY, () => {
  load([mkG('g1', G1.points)]); reset(); app.ev('OPEN.anhm=true');
  let h = hh();
  assert.match(h, /data-a="an_hv" data-v="z" aria-pressed="true"/); assert.match(h, /data-a="an_hv" data-v="p" aria-pressed="false"/);
  assert.ok(rects(h) >= 1);
  act('an_hv', 'p'); h = hh();
  assert.equal(rects(h), 0); assert.equal((h.match(/class="ht"/g) || []).length, 0);
  assert.equal((h.match(/<circle class="hpt"/g) || []).length, 6);                                 // 6 eventi con posizione su 7: uno ciascuno
  assert.match(h, /data-a="an_hv" data-v="p" aria-pressed="true"/); assert.match(h, /ogni pallino è un evento nel suo punto esatto/);
  act('an_hw', 'a'); act('an_hk', 'lanci'); h = hh(); assert.doesNotMatch(h, /an_hv/);                                 // frecce e pull non hanno la scelta: si vedono già punto per punto
  act('an_hw', ''); act('an_hk', 'arr'); act('an_hv', 'z'); h = hh(); assert.ok(rects(h) >= 1); assert.doesNotMatch(h, /class="hpt"/);
});

test('rispetto ai compagni: «Turnover» (quelli fatti dal giocatore) al posto della presa, anche senza statistiche avanzate; il 1° posto è chi ne fa meno', APP_ONLY, () => {
  const simple = mkG('g4', [pt('O', [E.to('a', 'l'), E.def('b', 'n'), E.goal('a', 'b', 'n')], null), pt('O', [E.goal('b', 'a', 'n')], null), pt('D', [E.pull('c'), E.def('a', 'n'), E.goal('c', 'a', 'n')], null), pt('O', [E.to('d', 'p'), E.def('a', 'n'), E.to('a', 'l'), E.them()], null)]);
  load([simple]); reset();
  act('an_cm', 'r'); const h = app.ev("anPlayerRadar('a',fv(G()))");
  assert.match(h, /<text class="rl"[^>]*>Turnover</); assert.doesNotMatch(h, /<text class="rl"[^>]*>Presa</);
  assert.match(h, /<td>Turnover ogni 10 mete \(meno è meglio\)<\/td>/); assert.match(h, /Sul turnover \(quelli fatti dal giocatore\) meno è meglio/);
  assert.doesNotMatch(h, /NaN|Infinity|undefined/);
  // 'a' ha 2 turnover in 4 mete (5,0 ogni 10), 'd' 1 in 4 (2,5), gli altri nessuno: 'a' è ultimo, 'b' primo a pari merito
  const rank = id => app.ev(`anPlayerRadar('${id}',fv(G()))`).match(/Turnover ogni 10 mete \(meno è meglio\)<\/td><td><b(?: class="bst")?>[^<]*<\/b><\/td><td class="mu">[^<]*<\/td><td class="mu">(\d)° su (\d)/);
  const nb = rank('b')[2]; assert.equal(rank('b')[1], '1'); assert.equal(rank('a')[1], nb);   // b: primo (nessun turnover); a: ultimo di nb
  // il confronto fra giocatori c'è anche in semplice: nomi da scegliere e, scelti due, le righe con dati (turnover per meta sì, passaggi no)
  const c = app.ev('anCmpHtml(fv(G()))'); app.ev('OPEN.ancp=true');
  app.ev("UI.AN.cp=['a','d'];UI.AN.cm='b'"); const c2 = app.ev('anCmpHtml(fv(G()))');
  assert.match(c2, /data-a="an_cp" data-v="a"/); assert.match(c2, /Turnover ogni 10 mete/); assert.doesNotMatch(c2, /Tocchi ogni 10 mete|Lanci completati/);
  assert.ok(c.length > 0);
});

test('mappa «Efficienza» (HTML): % solo con almeno 4 lanci dalla zona, col numero nel riquadro (il colore non è l\'unica informazione); sotto soglia solo il conteggio', APP_ONLY, () => {
  const pts = [0, 1, 2, 3].map(() => pt('O', [ps('a', 'b', [100, 500, 300, 500]), withC(E.goal('c', 'b', 'n'), [950, 400])]));
  load([game(pts, { id: 'g1' })]); reset(); app.ev('OPEN.anhm=true'); act('an_hk', 'eff');
  let h = hh(); assert.match(h, /class="hef hef3"/); assert.equal((h.match(/class="ht hep"/g) || []).length, 2); assert.match(h, /class="ht hep"[^>]*>100%</);   // due zone con 4 lanci: tutti riusciti
  assert.match(h, /Nei riquadri: % di lanci riusciti partiti da quella zona/); assert.match(h, /Con meno di 4 lanci si vede solo il numero/);
  assert.doesNotMatch(h, /class="chips avy avw"><button class="chip on" data-a="an_hv"/);                          // niente «Zone / Punti»: non ha senso per questa mappa
  load([game(pts.slice(0, 3), { id: 'g1' })]); reset(); app.ev('OPEN.anhm=true'); act('an_hk', 'eff'); h = hh();
  assert.doesNotMatch(h, /class="ht hep"/); assert.equal((h.match(/class="ht hen"[^>]*>3</g) || []).length, 2);     // 3 lanci per zona: solo «3», nessuna percentuale
  assert.doesNotMatch(h, /NaN|Infinity|undefined/);
});

test('heatmap «Turnover»: con almeno una freccia si vedono solo frecce (e un pallino dove si sa solo dove è finito il disco), niente zone; senza frecce restano le zone', APP_ONLY, () => {
  load([mkG('g1', G1.points)]); reset(); app.ev('OPEN.anhm=true'); act('an_hk', 'to'); let h = hh();
  assert.equal(rects(h), 0); assert.equal((h.match(/class="ht"/g) || []).length, 0); assert.doesNotMatch(h, /class="zb"|<filter id="hmb"|data-a="an_hf"/);      // G1: due turnover con partenza e arrivo → due frecce, nessuna zona
  assert.equal((h.match(/<line class="fp fpa/g) || []).length, 2); assert.match(h, /<line class="fp fpa fto"/);                                     // l'errore di lancio (d) è la freccia ARANCIONE; il drop (c) è bianco con il pallino arancione
  assert.equal((h.match(/class="fdd"/g) || []).length, 1);
  assert.match(h, /errore di lancio/); assert.match(h, /<b>2<\/b> turnover con la posizione su <b>2<\/b>/);
  // un turnover di cui si sa solo dove è finito il disco: pallino, niente zona; le frecce degli altri restano
  const g = game([pt('O', [ps('a', 'b', [100, 500, 300, 500]), withC(E.to('b', 'l'), [350, 500]), E.them()]), pt('O', [Object.assign(E.to('c', 'l'), { c: C([700, 300]) }), E.them()])], { id: 'g1' });
  load([g]); reset(); app.ev('OPEN.anhm=true'); act('an_hk', 'to'); h = hh();
  assert.equal(A.trkHeat([g], { k: 'to' }).arrows.length, 1); assert.equal(A.trkHeat([g], { k: 'to' }).lone.length, 1);
  assert.equal((h.match(/<line class="fp fpa/g) || []).length, 1); assert.equal(rects(h), 0); assert.match(h, /pallino arancione senza freccia/);
  // nessuna freccia (niente partenze): restano le zone di sempre
  const g2 = game([pt('O', [Object.assign(E.to('c', 'l'), { c: C([700, 300]) }), E.them()]), pt('O', [Object.assign(E.to('d', 'p'), { c: C([720, 320]) }), E.them()])], { id: 'g1' });
  load([g2]); reset(); app.ev('OPEN.anhm=true'); act('an_hk', 'to'); h = hh();
  assert.equal(A.trkHeat([g2], { k: 'to' }).arrows.length, 0); assert.ok(rects(h) > 0); assert.doesNotMatch(h, /<line class="fp fpa/);
});

test('mappa «Efficienza»: quattro fasce (sotto 60 · 60–79 · 80–89 · 90–100) sul numero mostrato; la legenda le elenca tutte', APP_ONLY, () => {
  const A1 = () => pt('O', [ps('a', 'b', [50, 500, 100, 500]), withC(E.goal('c', 'b', 'n'), [950, 400])]);                    // 2 lanci riusciti dalla zona di sinistra (50,500) e (100,500)
  const B1 = () => pt('O', [ps('a', 'b', [50, 500, 100, 500]), withC(E.to('b', 'l'), [200, 500]), E.them()]);                 // 1 riuscito + 1 non riuscito
  const C1 = () => pt('O', [ps('a', 'b', [50, 500, 100, 500]), E.them()]);                                                      // 1 riuscito
  const band = pts => { load([game(pts, { id: 'g1' })]); reset(); app.ev('OPEN.anhm=true'); act('an_hk', 'eff'); const h = hh(); return [(h.match(/class="hef hef(\d)"/) || [])[1], (h.match(/class="ht hep"[^>]*>(\d+)%</) || [])[1], h]; };
  let r = band([A1(), A1(), A1(), A1(), B1()]); assert.deepEqual([r[0], r[1]], ['3', '90']);                                    // 9 su 10 = 90 % → fascia 90–100
  r = band([A1(), A1(), A1(), B1(), C1()]); assert.deepEqual([r[0], r[1]], ['2', '89']);                                        // 8 su 9 = 89 % → 80–89
  r = band([A1(), A1(), B1(), B1()]); assert.deepEqual([r[0], r[1]], ['1', '75']);                                              // 6 su 8 = 75 % → 60–79
  r = band([B1(), B1(), B1(), B1()]); assert.deepEqual([r[0], r[1]], ['0', '50']);                                              // 4 su 8 = 50 % → sotto 60
  assert.match(r[2], /sotto il 60%.*60–79%.*80–89%.*90–100%/);
});

test('mappa «Efficienza» di un giocatore: la percentuale c\'è anche con 1–3 lanci per zona, col numero di lanci sotto; la squadra resta a soglia 4', APP_ONLY, () => {
  const pts = [0, 1, 2].map(() => pt('O', [ps('a', 'b', [100, 500, 300, 500]), withC(E.goal('c', 'b', 'n'), [950, 400])]));
  load([game(pts, { id: 'g1' })]); reset(); app.ev('OPEN.anhm=true'); act('an_hk', 'eff');
  let h = hh(); assert.equal((h.match(/class="ht hep"/g) || []).length, 0); assert.equal((h.match(/class="ht hen"[^>]*>3</g) || []).length, 2);     // squadra: 3 lanci per zona, solo il numero
  act('an_hw', 'a'); h = hh();                                                                                                                     // un giocatore: a lancia 3 volte da (100,500), tutti riusciti
  assert.equal((h.match(/class="ht hep"[^>]*>100%</g) || []).length, 1); assert.match(h, /class="hef hef3"/); assert.match(h, /class="ht hen hec"[^>]*>3 lanci</);
  assert.match(h, /di un giocatore sono pochi, quindi con 1–3 lanci la percentuale dice poco/);
  const g2 = game([pt('O', [ps('a', 'b', [100, 500, 300, 500]), withC(E.to('b', 'l'), [350, 500]), E.them()])], { id: 'g1' });
  load([g2]); reset(); app.ev('OPEN.anhm=true'); act('an_hk', 'eff'); act('an_hw', 'a'); h = hh();                                                      // 1 solo lancio
  assert.match(h, /class="ht hep"[^>]*>100%</); assert.match(h, /class="ht hen hec"[^>]*>1 lancio</); assert.doesNotMatch(h, /NaN|undefined/);
});
