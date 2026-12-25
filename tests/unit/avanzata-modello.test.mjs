// Registrazione avanzata — modello dei dati (js/27a-avanzata-modello.js): campo e coordinate, distanze e huck, forma degli eventi, possessi derivati,
// coerenza della catena dei passaggi, pulizia alla lettura, e il punto più importante: la modalità semplice NON cambia (stesse statistiche con o senza i dati avanzati).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadApp } from './helpers/load-original.mjs';
import { E, mkPoint, mkGame, genGame, makeRoster, BASE_TS } from '../fixtures/builders.mjs';
import { toAvanzata, toSemplice } from '../fixtures/avanzata.mjs';

const APP = process.env.APP_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app');
const T = await import(pathToFileURL(path.join(APP, 'js/27a-avanzata-modello.js')).href);   // dalla copia con il difetto, se c'è
const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const C = a => T.trkEnc(a);
const ps = (f, r, c) => Object.assign({ t: 'ps', r }, f ? { f } : {}, c ? { c: C(c) } : {});   // f = null: il lanciatore si ricava dal passaggio precedente
const pt = (type, events, ra = 0, extra = {}) => Object.assign(mkPoint(type, events, { players: ['a', 'b', 'c', 'd'] }), ra == null ? {} : { ra }, extra);
const gen = (seed, o = {}) => genGame(Object.assign({ id: 'g' + seed, name: 'vs Prova ' + seed, roster: makeRoster(12), seed, nPoints: 14, startTs: BASE_TS }, o));

test('campo: grass 100×37 con end zone da 18 m; beach 75×25 con end zone da 15 m; misure personalizzate; valori assurdi ignorati', () => {
  assert.deepEqual(T.trkFld({ mode: 'grass' }), { L: 100, W: 37, Z: 18, prov: 0 });
  assert.deepEqual(T.trkFld({ mode: 'beach' }), { L: 75, W: 25, Z: 15, prov: 0 });   // misure del beach scelte dall'utente (end zone 15 m ≈ 16 yard)
  assert.deepEqual(T.trkFld({ mode: 'beach', fld: { L: 5, W: 25 } }), { L: 75, W: 25, Z: 15, prov: 0 });   // misure assurde: si torna a quelle del beach, non a quelle del grass
  assert.deepEqual(T.trkFld({ mode: 'beach', fld: { L: 70, W: 28, Z: 99 } }), { L: 70, W: 28, Z: 15, prov: 0 });   // end zone enorme: si torna a quella del beach
  assert.deepEqual(T.trkFld({ mode: 'grass', fld: { L: 90, W: 35, Z: 16 } }), { L: 90, W: 35, Z: 16, prov: 0 });
  assert.deepEqual(T.trkFld({ mode: 'grass', fld: { L: 5, W: 35 } }), { L: 100, W: 37, Z: 18, prov: 0 });
  assert.deepEqual(T.trkFld({ mode: 'grass', fld: { L: 'x', W: 35 } }), { L: 100, W: 37, Z: 18, prov: 0 });
  assert.equal(T.trkFld({ mode: 'grass', fld: { L: 90, W: 35, Z: 80 } }).Z, 18);   // end zone enorme: si torna al valore di partenza
  assert.equal(T.trkFld(null).L, 100);
  assert.equal(T.trkMode({ rec: 'a' }), 'a'); assert.equal(T.trkMode({}), 's'); assert.equal(T.trkMode({ rec: 'x' }), 's'); assert.equal(T.trkMode(null), 's');
});

test('coordinate: interi 0…1000, numero giusto di punti; dallo schermo si normalizza e si limita ai bordi', () => {
  assert.equal(T.trkCo([0, 0, 1000, 1000], 2), true); assert.equal(T.trkCo([10, 20], 1), true);
  assert.equal(T.trkCo([10, 20], 2), false); assert.equal(T.trkCo([1001, 0], 1), false); assert.equal(T.trkCo([-1, 0], 1), false);
  assert.equal(T.trkCo([1.5, 2], 1), false); assert.equal(T.trkCo(['1', 2], 1), false); assert.equal(T.trkCo(null, 1), false); assert.equal(T.trkCo([NaN, 1], 1), false);
  assert.deepEqual(T.trkNorm(.5, .25), [500, 250]); assert.deepEqual(T.trkNorm(-.2, 1.4), [0, 1000]); assert.deepEqual(T.trkNorm(.3335, .6665), [334, 667]);
});

test('distanze: da coordinate e dimensioni del campo, mai da misure fisse; avanzamento in avanti col segno', () => {
  const g = { mode: 'grass' };                                   // 100 m × 37 m
  assert.equal(T.trkFwd(g, [100, 500, 400, 500]), 30);           // 300/1000 × 100 m
  assert.equal(T.trkFwd(g, [400, 500, 100, 500]), -30);          // indietro
  const h = { mode: 'grass', fld: { L: 60, W: 30, Z: 10 } };     // campo ridotto: stessi numeri, metri diversi
  assert.equal(T.trkFwd(h, [100, 500, 400, 500]), 18);
});

test('huck: guadagno in avanti pari o oltre la soglia (35 m di partenza, configurabile); un lancio laterale lungo non lo è', () => {
  const g = { mode: 'grass' };
  assert.equal(T.trkHuck(g, [100, 500, 450, 500]), true);        // 35 m esatti
  assert.equal(T.trkHuck(g, [100, 500, 449, 500]), false);       // 34,9 m
  assert.equal(T.trkHuck(g, [100, 0, 100, 1000]), false);        // 37 m di traverso, 0 in avanti
  assert.equal(T.trkHuck(g, [400, 500, 100, 500]), false);       // lungo ma all'indietro
  assert.equal(T.trkHuck(Object.assign({ hk: 40 }, g), [100, 500, 450, 500]), false);
  assert.equal(T.trkHuck(Object.assign({ hk: 40 }, g), [100, 500, 400, 500]), false);
  assert.equal(T.trkHuck(Object.assign({ hk: 25 }, g), [100, 500, 400, 500]), true);
  assert.equal(T.trkHuckM({ hk: 2 }), 35); assert.equal(T.trkHuckM({ hk: 'x' }), 35);   // soglia assurda: si torna a 35
  assert.equal(T.trkHuck(g, [1, 2]), false); assert.equal(T.trkHuck(g, null), false);   // senza coordinate non è un huck (e non si inventa)
});

test('zone: end zone che attacchiamo, che difendiamo, centro; segue le misure del campo', () => {
  const g = { mode: 'grass' };   // Z/L = 18% → 180
  assert.deepEqual([0, 180, 181, 819, 820, 1000].map(x => T.trkZona(g, x)), ['dif', 'dif', 'mid', 'mid', 'att', 'att']);
  assert.equal(T.trkZona({ mode: 'grass', fld: { L: 100, W: 37, Z: 25 } }, 760), 'att');
});

test('forma degli eventi: quante coordinate per tipo (tutti i punti o il solo arrivo, o nessuna); tipo di lancio, id e tempo validi', () => {
  assert.equal(T.trkEvOk(ps('a', 'b', [1, 2, 3, 4])), ''); assert.equal(T.trkEvOk(ps('a', 'b')), '');
  assert.equal(T.trkEvOk(ps('a', 'b', [1, 2])), '');                                     // il solo arrivo: la partenza è l'arrivo dell'evento prima
  assert.match(T.trkEvOk(ps('a', 'b', [1, 2, 3, 4, 5, 6])), /coordinate/); assert.match(T.trkEvOk(Object.assign(ps('a', 'b'), { c: 'abc' })), /coordinate/);
  assert.match(T.trkEvOk({ t: 'ps', f: 'a' }), /senza ricevitore/);
  assert.equal(T.trkEvOk({ t: 'ps', r: 'b' }), '');                                      // il lanciatore si può ricavare: non è obbligatorio qui
  assert.equal(T.trkEvOk({ t: 'goal', s: 'a', a: 'b', c: C([1, 2, 3, 4]) }), '');
  assert.equal(T.trkEvOk({ t: 'goal', s: 'a', a: null, c: C([1, 2]) }), '');                // Callahan: un solo punto
  assert.match(T.trkEvOk({ t: 'goal', s: 'a', a: null, c: C([1, 2, 3, 4]) }), /coordinate/);
  assert.equal(T.trkEvOk({ t: 'to', p: 'a', k: 'l', c: C([1, 2, 3, 4]) }), ''); assert.equal(T.trkEvOk({ t: 'to', p: 'a', k: 'l', c: C([1, 2]) }), '');
  assert.equal(T.trkEvOk({ t: 'goal', s: 'a', a: 'b', c: C([1, 2]) }), '');                 // goal con assist: anche il solo arrivo
  assert.equal(T.trkEvOk({ t: 'to', p: 'a', k: 's', c: C([1, 2]) }), '');                   // stall: dove si tiene il disco
  assert.match(T.trkEvOk({ t: 'to', p: 'a', k: 's', c: C([1, 2, 3, 4]) }), /coordinate/);
  assert.equal(T.trkEvOk({ t: 'def', p: 'a', k: 'n', c: C([5, 5]) }), ''); assert.match(T.trkEvOk({ t: 'them', c: C([1, 2]) }), /coordinate/);
  assert.match(T.trkEvOk({ t: 'def', p: 'a', c: C([5, 5, 1, 1]) }), /coordinate/);
  assert.equal(T.trkEvOk(Object.assign(ps('a', 'b'), { y: 'bh', q: 3, d: 45 })), '');
  assert.match(T.trkEvOk(Object.assign(ps('a', 'b'), { y: 'zz' })), /lancio/); assert.match(T.trkEvOk(Object.assign(ps('a', 'b'), { q: 0 })), /identificativo/);
  assert.match(T.trkEvOk(Object.assign(ps('a', 'b'), { d: -1 })), /tempo/); assert.match(T.trkEvOk(Object.assign(ps('a', 'b'), { d: 1.5 })), /tempo/);   // i tempi sono secondi interi
  assert.match(T.trkEvOk({ t: 'goal', s: 'a', a: 'b', c: 'zzzzzzzz' }), /coordinate/);   // 'zz' = 1295: oltre 1000
  assert.equal(T.trkEvOk({ t: 'goal', s: 'a', a: 'b' }), '');                            // senza coordinate va benissimo: la posizione è facoltativa
});

test('id e tempi: progressivo per partita mai riusato; tempo in secondi dall\'inizio della meta', () => {
  const g = { sq: 0 }, p = { t0: 10000 };
  const a = T.trkStamp(g, p, ps('a', 'b'), 14000), b = T.trkStamp(g, p, ps('b', 'c'), 72400);
  assert.deepEqual([a.q, a.d, b.q, b.d, g.sq], [1, 4, 2, 62, 2]);
  const x = T.trkStamp({}, { t0: null }, ps('a', 'b'));   // partita senza contatore, meta senza inizio: id sì, tempo no
  assert.equal(x.q, 1); assert.equal(x.d, undefined);
  assert.equal(T.trkStamp({ sq: 7 }, { t0: 5000 }, ps('a', 'b'), 4000).d, undefined);   // orologio indietro: nessun tempo negativo
});

test('possessi: attacco con 3 passaggi e goal con assist → un possesso, 4 passaggi completati', () => {
  const Q = T.trkPoss(pt('O', [ps('a', 'b'), ps('b', 'c'), E.goal('d', 'c', 'n')]));
  assert.equal(Q.length, 1);
  assert.deepEqual([Q[0].di, Q[0].from, Q[0].a, Q[0].b, Q[0].n, Q[0].end, Q[0].tr], ['us', 'start', 0, 2, 3, 'goal', true]);   // 2 ps + il passaggio dell'assist
});

test('possessi: turnover, recupero con difesa e goal → noi, loro, noi', () => {
  const Q = T.trkPoss(pt('O', [ps('a', 'b'), E.to('b', 'l'), E.def('c'), ps('c', 'd'), E.goal('a', 'd', 'n')]));
  assert.deepEqual(Q.map(q => [q.di, q.from, q.end, q.n]), [['us', 'start', 'to', 1], ['them', 'to', 'def', 0], ['us', 'def', 'goal', 2]]);
  assert.deepEqual(Q.map(q => [q.a, q.b]), [[0, 1], [2, 2], [3, 4]]);
});

test('possessi: meta in difesa — loro possesso dopo il pull, poi recupero per errore avversario e goal', () => {
  const Q = T.trkPoss(pt('D', [E.pull('a'), E.opp(), ps('b', 'c'), E.goal('d', 'c', 'n')]));
  assert.deepEqual(Q.map(q => [q.di, q.from, q.end]), [['them', 'pull', 'opp'], ['us', 'opp', 'goal']]);
  assert.equal(Q[1].tr, true);
  assert.equal(T.trkPoss(pt('D', [E.pull('a'), E.them()]))[0].end, 'them');
  assert.deepEqual(T.trkPoss(pt('D', [])), []);   // nessun pull: nessun possesso
  const cp = T.trkPoss(pt('D', [E.opp(), ps('b', 'c'), E.goal('d', 'c', 'n')], 0, { np: 1 }));   // continuous play: senza pull il disco è a terra e lo raccoglie l'avversario
  assert.deepEqual(cp.map(q => [q.di, q.from, q.end]), [['them', 'cont', 'opp'], ['us', 'opp', 'goal']]);
  assert.deepEqual(T.trkPoss(pt('D', [E.pull('a'), E.opp()], 0, { np: 1 })).map(q => q.from), ['pull', 'opp']);   // se il pull c'è comunque, vale il pull
});

test('possessi: Callahan = il possesso loro finisce, il disco passa a noi e si segna, senza passaggi', () => {
  const Q = T.trkPoss(pt('D', [E.pull('a'), E.callahan('b')]));
  assert.deepEqual(Q.map(q => [q.di, q.from, q.end, q.n]), [['them', 'pull', 'callahan', 0], ['us', 'callahan', 'goal', 0]]);
});

test('possessi: un possesso in corso resta aperto; un goal senza assist noto conta comunque il passaggio (assist non ricordato)', () => {
  const Q = T.trkPoss(pt('O', [ps('a', 'b')]));
  assert.deepEqual([Q[0].end, Q[0].b, Q[0].n], [null, null, 1]);
  assert.equal(T.trkPoss(pt('O', [E.goal('a', 'unk', 'n')]))[0].n, 1);
  assert.equal(T.trkPoss(pt('O', [E.goal('a', null)]))[0].n, 0);
});

test('tracciato: solo i possessi che iniziano da `ra` — registrare in avanzato a metà meta non rende «completo» il possesso già iniziato', () => {
  const ev = [ps('a', 'b'), E.to('b', 'l'), E.def('c'), ps('c', 'd'), E.goal('a', 'd', 'n')];
  assert.deepEqual(T.trkPoss(pt('O', ev, 0)).filter(q => q.di === 'us').map(q => q.tr), [true, true]);
  assert.deepEqual(T.trkPoss(pt('O', ev, 2)).filter(q => q.di === 'us').map(q => q.tr), [false, true]);   // cambio dopo 2 eventi: il primo possesso era già iniziato
  assert.deepEqual(T.trkPoss(pt('O', ev, 3)).filter(q => q.di === 'us').map(q => q.tr), [false, true]);   // cambio proprio alla ripresa (dopo la difesa): il secondo possesso inizia da zero
  assert.deepEqual(T.trkPoss(pt('O', ev, 4)).filter(q => q.di === 'us').map(q => q.tr), [false, false]);  // cambio a metà del secondo possesso: nemmeno quello è completo
  assert.deepEqual(T.trkPoss(pt('O', ev, null)).filter(q => q.di === 'us').map(q => q.tr), [false, false]);   // mai avanzata
  assert.equal(T.trkPoss(pt('O', ev, 0)).find(q => q.di === 'them').tr, false);   // dei possessi avversari non si tracciano i passaggi
});

test('durate: solo se si conoscono inizio e fine, mai stimate', () => {
  const Q = T.trkPoss(pt('D', [Object.assign(E.pull('a'), { d: 1 }), Object.assign(E.def('b'), { d: 9 }), ps('b', 'c'), Object.assign(E.goal('d', 'c', 'n'), { d: 20 })]));
  assert.equal(T.trkDur(Q[0]), 8); assert.equal(T.trkDur(Q[1]), 11);   // secondi
  const R2 = T.trkPoss(pt('O', [Object.assign(E.to('a', 'l'), { d: 5 })]));
  assert.equal(T.trkDur(R2[0]), null);   // il primo possesso in attacco non ha un tempo di inizio
  assert.equal(T.trkDur(T.trkPoss(pt('D', [E.pull('a'), E.def('b')]))[0]), null);   // eventi senza tempo (partita semplice)
});

test('copertura: mete e possessi nostri tracciati su totali', () => {
  const pts = [pt('O', [ps('a', 'b'), E.goal('c', 'b', 'n')], 0), pt('O', [E.to('a', 'l'), E.def('b'), E.goal('c', 'b', 'n')], null), pt('O', [E.goal('a', 'b', 'n')], 0)];
  assert.deepEqual(T.trkCover(pts), { pt: 3, pk: 2, poss: 4, tr: 2 });
});

test('coerenza: la catena dei passaggi (il ricevitore è il lanciatore successivo) si controlla solo nei possessi tracciati', () => {
  assert.deepEqual(T.trkIssues(pt('O', [ps('a', 'b'), ps('b', 'c'), E.goal('d', 'c', 'n')])), []);
  assert.match(T.trkIssues(pt('O', [ps('a', 'b'), ps('c', 'd'), E.goal('a', 'd', 'n')]))[0], /Azione 2: il lanciatore non è chi ha ricevuto/);
  assert.match(T.trkIssues(pt('O', [ps('a', 'b'), E.goal('d', 'c', 'n')]))[0], /Azione 2: chi fa assist/);
  assert.match(T.trkIssues(pt('O', [ps('a', 'b'), E.to('c', 'l')]))[0], /Azione 2: chi lancia/);
  assert.deepEqual(T.trkIssues(pt('O', [ps('a', 'b'), Object.assign(E.to('c', 'p'), { f: 'b' })])), []);   // drop: chi lancia (f) è il ricevitore precedente, `p` è chi ha lasciato cadere
  assert.match(T.trkIssues(pt('O', [ps('a', 'b'), Object.assign(E.to('c', 'p'), { f: 'a' })]))[0], /chi lancia/);
  assert.deepEqual(T.trkIssues(pt('O', [ps('a', 'b'), ps('c', 'd'), E.goal('a', 'd', 'n')], null)), []);   // meta non tracciata: nessun controllo sulla catena
  assert.deepEqual(T.trkIssues(pt('O', [ps('a', 'b'), E.to('b', 'l'), E.def('c'), ps('x', 'd'), E.goal('a', 'd', 'n')])), []);   // dopo un recupero chi riprende il disco è libero
  assert.deepEqual(T.trkIssues(pt('O', [ps('a', 'unk'), ps('q', 'b'), E.goal('c', 'b', 'n')])), []);   // un ricevitore «non ricordo» non fa scattare l'errore
});

test('coerenza: passaggio senza avere il disco, stesso lanciatore e ricevitore, coordinate non valide', () => {
  assert.match(T.trkIssues(pt('D', [E.pull('a'), ps('b', 'c')]))[0], /senza avere il disco/);
  assert.match(T.trkIssues(pt('O', [E.to('a', 'l'), ps('b', 'c')]))[0], /senza avere il disco/);
  assert.match(T.trkIssues(pt('O', [ps('a', 'a'), E.goal('b', 'a', 'n')]))[0], /coincidono/);
  assert.match(T.trkIssues(pt('O', [ps('a', 'b', [1, 2, 3, 4, 5, 6]), E.goal('c', 'b', 'n')]))[0], /coordinate non valide/);
  assert.match(T.trkIssues(pt('O', [E.goal('a', 'b', 'n'), ps('b', 'c')]))[0], /senza avere il disco/);   // passaggio dopo la fine della meta
});

test('pulizia alla lettura: coordinate/tipo/id/tempo non validi si tolgono, tutto il resto resta; il contatore non scende sotto l\'id più alto', () => {
  const bad = Object.assign(ps('a', 'b', [1, 2, 3]), { y: 'zz', q: -4, d: 'x' }), ok = Object.assign(ps('b', 'c', [1, 2, 3, 4]), { y: 'bh', q: 9, d: 30 });
  const p = T.trkNormP({ events: [bad, ok, E.goal('d', 'c', 'n')], ra: -2 });
  assert.deepEqual(p.events[0], { t: 'ps', f: 'a', r: 'b' });   // coordinate (dispari), tipo, id e tempo non validi: tolti; il resto resta assert.deepEqual(p.events[1], ok); assert.equal(p.ra, undefined);
  const g = T.trkNormG({ rec: 'x', fld: { L: 'a' }, hk: 3, sq: 2, points: [{ events: [ok] }], cur: null });
  assert.deepEqual([g.rec, g.fld, g.hk, g.sq], [undefined, undefined, undefined, 9]);
  const h = T.trkNormG({ rec: 'a', fld: { L: 90, W: 40 }, hk: 35, points: [], cur: null });
  assert.deepEqual([h.rec, h.fld.L, h.hk, h.sq], ['a', 90, 35, undefined]);
  assert.equal(T.trkNormG({ points: [], cur: null }).sq, undefined);   // una partita semplice non guadagna campi
});

test('partite sintetiche avanzate: nessun problema di coerenza (né nuovo né vecchio), id unici e progressivi, coordinate valide, tutte le mete tracciate', () => {
  for (const seed of [3, 7, 11, 19]) {
    const g = toAvanzata(gen(seed, { nPoints: 20 }), { seed });
    const all = g.points;
    all.forEach((p, i) => { assert.deepEqual(T.trkIssues(p), [], `seed ${seed} meta ${i}`); p.events.forEach(e => assert.equal(T.trkEvOk(e), '', `seed ${seed} meta ${i}`)); });
    const qs = all.flatMap(p => p.events.map(e => e.q)).filter(Boolean); assert.equal(new Set(qs).size, qs.length, 'id unici ' + seed);
    const ids = all.flatMap(p => p.events.map(e => e.q)).filter(Boolean);
    assert.deepEqual(ids, ids.map((_, k) => k + 1)); assert.equal(g.sq, ids.length);
    const C = T.trkCover(all); assert.equal(C.tr, C.poss);   // ogni nostro possesso è tracciato (le mete in difesa subite subito non ne hanno: pk può essere < pt)
    assert.equal(C.pk, all.filter(p => T.trkPoss(p).some(q => q.di === 'us')).length);
    assert.ok(all.flatMap(p => p.events).filter(e => e.t === 'ps').length > 30, 'servono passaggi veri');
  }
});

test('partita con cambio di modalità: le mete semplici prima, le avanzate dopo; le statistiche dei passaggi vedrebbero solo le seconde', () => {
  const g = toAvanzata(gen(5, { nPoints: 10 }), { seed: 5, from: 4 });
  assert.equal(g.points.slice(0, 4).some(p => p.events.some(e => e.t === 'ps')), false);
  assert.equal(g.points.slice(4).some(p => p.events.some(e => e.t === 'ps')), true);
  const C = T.trkCover(g.points); assert.equal(C.pt, 10); assert.equal(C.pk, g.points.slice(4).filter(p => T.trkPoss(p).some(q => q.di === 'us')).length); assert.ok(C.tr < C.poss && C.tr > 0);
});

test('NESSUNA COLLISIONE con gli eventi di prima: l\'evento `inj` (che usa `i`) attraversa pulizia e controlli senza perdere nulla', () => {
  const vecchi = ['t', 's', 'a', 'k', 'p', 'loc', 'out', 'o', 'i', 'n'], nuovi = ['q', 'd', 'c', 'f', 'r', 'y', 'ic'];   // i nomi dei campi di prima e quelli nuovi non si incrociano mai
  assert.deepEqual(vecchi.filter(k => nuovi.includes(k)), []);
  const inj = { t: 'inj', o: 'a', i: 'e', n: true };   // esce a, entra e (nuovo in meta)
  assert.equal(T.trkEvOk(inj), '');
  const p = T.trkNormP({ events: [inj, E.goal('b', 'c', 'n')] });
  assert.deepEqual(p.events[0], { t: 'inj', o: 'a', i: 'e', n: true });
  assert.deepEqual(T.trkIssues(pt('O', [inj, ps('a', 'b'), E.goal('c', 'b', 'n')], null)), []);
  assert.equal(T.trkNormG({ points: [{ events: [inj] }], cur: null }).sq, undefined);   // l'`i` di un cambio non è un progressivo: il contatore non parte
});

test('coordinate salvate come testo base 36: andata e ritorno su tutto l\'intervallo; testo non valido rifiutato', () => {
  for (const v of [0, 1, 35, 36, 500, 999, 1000]) assert.deepEqual(T.trkDec(T.trkEnc([v, 1000 - v])), [v, 1000 - v]);
  assert.equal(T.trkEnc([0, 1000]), '00rs'); assert.deepEqual(T.trkDec('e88c8d9u'), [512, 300, 301, 354]);   // 'e8' = 14·36+8 = 512 · 'rs' = 27·36+28 = 1000
  const R = (a => () => (a = (a * 1664525 + 1013904223) >>> 0) / 4294967296)(7);
  for (let k = 0; k < 300; k++) { const c = [0, 1, 2, 3].map(() => Math.floor(R() * 1001)); assert.deepEqual(T.trkDec(T.trkEnc(c)), c); }
  for (const bad of ['', 'abc', 'abcde', 'ABCD', 'zzzz', 'ab cd', null, 12, [1, 2]]) assert.equal(T.trkDec(bad), null, String(bad));
  assert.deepEqual(T.trkC({ c: '00rs' }), [0, 1000]); assert.equal(T.trkC({}), null); assert.equal(T.trkC({ c: 'zz' }), null);
});

test('lanci: il lanciatore si ricava dal ricevitore precedente; si salva solo al primo lancio del possesso', () => {
  const Th = trkThrows => trkThrows.map(t => [t.kind, t.ok, t.f, t.r]);
  assert.deepEqual(Th(T.trkThrows(pt('O', [ps('a', 'b'), ps(null, 'c'), ps(null, 'd'), E.goal('e', 'd', 'n')]))),
    [['ps', true, 'a', 'b'], ['ps', true, 'b', 'c'], ['ps', true, 'c', 'd'], ['goal', true, 'd', 'e']]);
  // dopo un turnover e un recupero, chi riprende il disco è libero: il primo lancio lo deve indicare
  const t2 = T.trkThrows(pt('O', [ps('a', 'b'), E.to('b', 'l'), E.def('c'), ps('x', 'd'), ps(null, 'e'), E.goal('a', 'e', 'n')]));
  assert.deepEqual(Th(t2), [['ps', true, 'a', 'b'], ['to', false, 'b', null], ['ps', true, 'x', 'd'], ['ps', true, 'd', 'e'], ['goal', true, 'e', 'a']]);
  assert.deepEqual(t2.map(t => t.err || null), [null, 't', null, null, null]);
});

test('lanci: drop = errore del ricevitore (lancia chi ha ricevuto prima, `p` è chi lascia cadere); lancio sbagliato = errore del lanciatore; stall non è un lancio', () => {
  const T1 = T.trkThrows(pt('O', [ps('a', 'b'), E.to('c', 'p')]));   // b lancia a c, c lascia cadere: f si ricava
  assert.deepEqual([T1[1].kind, T1[1].ok, T1[1].err, T1[1].f, T1[1].r], ['to', false, 'r', 'b', 'c']);
  const T2 = T.trkThrows(pt('O', [Object.assign(E.to('c', 'p'), { f: 'a' })]));   // senza passaggi prima: il lanciatore va scritto
  assert.deepEqual([T2[0].f, T2[0].r, T2[0].err], ['a', 'c', 'r']);
  const T3 = T.trkThrows(pt('O', [ps('a', 'b'), Object.assign(E.to('b', 'l'), { r: 'c' })]));   // b sbaglia il lancio verso c (ricevitore previsto)
  assert.deepEqual([T3[1].err, T3[1].f, T3[1].r], ['t', 'b', 'c']);
  const T4 = T.trkThrows(pt('O', [ps('a', 'b'), E.to('b', 's', 'c')]));
  assert.deepEqual([T4[1].kind, T4[1].ok, T4[1].f], ['stall', null, 'b']);
  assert.equal(T.trkThrows(pt('O', [ps('a', 'b'), E.to('b', 'd')]))[1].err, 't');   // grande difesa avversaria: il lancio non è riuscito, ma non si perde la distinzione
});

test('lanci: coordinate lette come numeri; senza coordinate il lancio esiste lo stesso (distanza ignota, non inventata)', () => {
  const t = T.trkThrows(pt('O', [ps('a', 'b', [100, 500, 400, 500]), ps('b', 'c'), E.goal('d', 'c', 'n')]));
  assert.deepEqual(t[0].c, [100, 500, 400, 500]); assert.equal(t[1].c, null); assert.equal(t[2].c, null);
  assert.equal(t.length, 3);
});

test('catena: lanciatore mancante al primo lancio, lanciatore scritto che non torna, drop con lanciatore sbagliato', () => {
  assert.match(T.trkIssues(pt('O', [ps(null, 'b'), E.goal('c', 'b', 'n')]))[0], /senza lanciatore: il primo lancio/);
  assert.match(T.trkIssues(pt('O', [ps('a', 'b'), ps('z', 'c'), E.goal('d', 'c', 'n')]))[0], /il lanciatore non è chi ha ricevuto/);
  assert.deepEqual(T.trkIssues(pt('O', [ps('a', 'b'), ps('b', 'c'), E.goal('d', 'c', 'n')])), []);   // `f` scritto ma uguale a quello che si ricaverebbe: va bene
  assert.deepEqual(T.trkIssues(pt('O', [ps('a', 'b'), ps(null, 'c'), E.goal('d', 'c', 'n')])), []);
  assert.deepEqual(T.trkIssues(pt('O', [ps('a', 'b'), E.to('c', 'p')])), []);
  assert.match(T.trkIssues(pt('O', [ps('a', 'b'), Object.assign(E.to('c', 'p'), { f: 'a' })]))[0], /chi lancia/);
  assert.deepEqual(T.trkIssues(pt('O', [Object.assign(E.to('c', 'p'), { f: 'a' })])), []);   // primo evento del possesso: il lanciatore del drop è libero
});

test('CONFRONTO FRA I DUE LIVELLI: assist, turnover e difese contati dai lanci coincidono con quelli contati dagli eventi di sempre (nessun doppio conteggio)', () => {
  for (const seed of [2, 5, 9, 14, 21]) {
    const g = toAvanzata(gen(seed, { nPoints: 22, cat: seed % 2 ? 'M' : 'O' }), { seed, kmin: 1, kspan: 7 });
    let assist = 0, hold = 0, tov = 0, blocks = 0, ps0 = 0, goals = 0, calla = 0;
    g.points.forEach(p => {
      const th = T.trkThrows(p);
      assist += th.filter(t => t.kind === 'goal' && t.f !== 'unk').length;
      tov += th.filter(t => t.kind === 'to' || t.kind === 'stall').length;
      ps0 += th.filter(t => t.kind === 'ps').length;
      p.events.forEach(e => { if (e.t === 'goal') { goals++; if (!e.a) calla++; } if (e.t === 'def') blocks++; });
      hold += T.trkPoss(p).filter(q => q.di === 'us' && q.end === 'goal').length;
    });
    const legacyAssists = g.points.flatMap(p => p.events).filter(e => e.t === 'goal' && e.a && e.a !== 'unk').length;
    const legacyTo = g.points.flatMap(p => p.events).filter(e => e.t === 'to').length;
    assert.equal(assist, legacyAssists, 'assist, seed ' + seed); assert.equal(tov, legacyTo, 'turnover, seed ' + seed);
    assert.equal(hold, goals, 'ogni goal chiude esattamente un nostro possesso, seed ' + seed);   // Callahan compreso: il suo possesso (n = 0) finisce in goal
    assert.equal(g.points.flatMap(p => p.events).filter(e => e.t === 'ps').length, ps0, 'i passaggi sono i `ps`, non altro');
    const poss = g.points.flatMap(p => T.trkPoss(p));   // ogni nostro possesso si chiude con goal, turnover o è l'ultimo (meta in corso): mai due fini
    poss.filter(q => q.di === 'us').forEach(q => assert.ok(['goal', 'to'].includes(q.end) || q.end === null, 'fine possesso ' + q.end));
    assert.equal(poss.filter(q => q.di === 'us' && q.end === 'to').length, legacyTo, 'ogni nostro turnover chiude un nostro possesso');
    assert.ok(blocks <= poss.filter(q => q.di === 'us').length);
  }
});

test('spazio con id REALI dei giocatori (17 caratteri) e passaggi realistici: peso per passaggio e per partita da 28 mete', () => {
  const roster = makeRoster(12).map((p, i) => Object.assign(p, { id: 'p' + (1729440000000 + i * 1137) + String(100 + i * 7) }));
  const g0 = genGame({ id: 'g' + BASE_TS, name: 'vs Torino', roster, seed: 7, nPoints: 28 }), ga = toAvanzata(g0, { seed: 7, kmin: 2, kspan: 7 });
  const n = ga.points.flatMap(p => p.events).filter(e => e.t === 'ps').length, s0 = JSON.stringify(g0).length, sa = JSON.stringify(ga).length, per = (sa - s0) / n;
  console.log(`  ↳ id reali: semplice ${s0} B · avanzata ${sa} B · ${n} passaggi · ${per.toFixed(0)} B per passaggio · 100 partite avanzate ≈ ${(sa * 100 / 1e6).toFixed(1)} MB (formato prima della compattazione: 116 B per passaggio, 3,5 MB)`);
  assert.ok(per < 85, 'un passaggio deve pesare meno di 85 byte con id reali: ' + per);
  assert.ok(sa < 36000, 'una partita avanzata da 28 mete deve restare sotto i 36 KB: ' + sa);
});

// ---- integrazione con l'app (caricata come negli altri test) ----
const app = loadApp();
const same = (a, b) => assert.deepEqual(a, b);

test('MODALITÀ SEMPLICE INVARIATA: stats, teamNums, punteggio ed esito sono identici con o senza i dati avanzati (stessa partita, due modi di registrarla)', APP_ONLY, () => {
  for (const seed of [2, 8, 13]) {
    const g0 = gen(seed, { nPoints: 18, cat: seed === 8 ? 'M' : 'O' }), ga = toAvanzata(g0, { seed });
    same(app.call('stats', ga), app.call('stats', g0)); same(app.call('teamNums', ga), app.call('teamNums', g0)); same(app.call('score', ga), app.call('score', g0));
    same(app.call('stats', toSemplice(ga)), app.call('stats', g0));   // la strada inversa (togliere i dati avanzati) ridà la partita di prima
    ga.points.forEach((p, i) => { same(app.call('poss', p), app.call('poss', g0.points[i])); same(app.call('bcOf', p), app.call('bcOf', g0.points[i])); same(app.call('issues', p), []); });
  }
});

test('le mete avanzate passano anche i controlli di coerenza dell\'app (issues), che ora includono la catena dei passaggi', APP_ONLY, () => {
  const g = toAvanzata(gen(4, { nPoints: 12 }), { seed: 4 });
  g.points.forEach(p => same(app.call('issues', p), []));
  const p = JSON.parse(JSON.stringify(g.points.find(q => q.events.some((e, i) => e.t === 'ps' && i && q.events[i - 1].t === 'ps')))); const k = p.events.findIndex((e, i) => e.t === 'ps' && i && p.events[i - 1].t === 'ps');
  p.events[k].f = 'fantasma';   // un lanciatore che non è in campo e non ha ricevuto il disco (il primo lancio di un possesso è libero: serve un passaggio che ne segue un altro)
  const m = app.call('issues', p); assert.ok(m.some(x => /giocatore non in linea/.test(x))); assert.ok(m.some(x => /lanciatore non è chi ha ricevuto/.test(x)));
});

test('annulla: toglie l\'ultimo passaggio (con la sua etichetta) e le statistiche semplici non si muovono', APP_ONLY, () => {
  const g = toAvanzata(gen(6, { nPoints: 6 }), { seed: 6 });
  const cur = JSON.parse(JSON.stringify(g.points.pop())); cur.events = cur.events.slice(0, cur.events.findIndex(e => e.t === 'ps') + 1); delete cur.t1;
  g.cur = cur; const n = cur.events.length;
  assert.equal(app.call('undoLabel', g), 'Passaggio annullato');
  assert.equal(app.mut('undo', g).cur.events.length, n - 1);
});

test('lettura dei dati (normS): i campi avanzati validi si conservano, quelli malformati si tolgono senza errori', APP_ONLY, () => {
  const g = toAvanzata(gen(9, { nPoints: 8 }), { seed: 9 });
  const bad = JSON.parse(JSON.stringify(g)); bad.id = 'gbad'; bad.sq = 1; bad.points[0].events.find(e => e.t === 'ps').c = [1, 2, 3]; bad.rec = 'z'; bad.points[1].ra = 'x';
  app.setS({ roster: makeRoster(12), games: [g, bad], events: [], teams: [] });
  const S = app.S(), a = S.games.find(x => x.id === g.id), b = S.games.find(x => x.id === 'gbad');
  same(a, g);   // identica: nessuna perdita, nessun campo aggiunto
  assert.equal(b.rec, undefined); assert.equal(b.points[1].ra, undefined); assert.equal(b.points[0].events.find(e => e.t === 'ps').c, undefined);
  assert.ok(b.sq >= Math.max(...b.points.flatMap(p => p.events.map(e => e.q || 0))));
});

test('backup e sincronizzazione: la pulizia dei dati letti (impClean) non toglie nessun campo avanzato', APP_ONLY, () => {
  const g = toAvanzata(gen(10, { nPoints: 10 }), { seed: 10 });
  app.sb.__g = JSON.parse(JSON.stringify(g));
  const r = JSON.parse(app.ev("(()=>{const st={fields:0};const c=impClean(__g,'',0,st);return JSON.stringify({c,f:st.fields})})()"));
  assert.equal(r.f, 0); same(r.c, g);
});

test('spazio: misura reale di una partita avanzata rispetto alla semplice (28 mete)', () => {
  const g0 = gen(7, { nPoints: 28, ids: makeRoster(12).map(p => p.id) }), ga = toAvanzata(g0, { seed: 7 });
  const s0 = JSON.stringify(g0).length, sa = JSON.stringify(ga).length, n = ga.points.flatMap(p => p.events).filter(e => e.t === 'ps').length;
  console.log(`  ↳ spazio: semplice ${s0} B · avanzata ${sa} B (${n} passaggi, ${((sa - s0) / n).toFixed(0)} B per passaggio) · 100 partite avanzate ≈ ${(sa * 100 / 1e6).toFixed(1)} MB`);
  assert.ok(sa < 60000, 'una partita avanzata deve restare sotto i 60 KB: ' + sa);
  assert.ok((sa - s0) / n < 130, 'ogni passaggio deve pesare meno di 130 byte: ' + ((sa - s0) / n));
});

test('ritorno al semplice a metà meta (`rz`): il possesso che finisce dopo `rz` (o è ancora aperto) non è più tracciato; quelli già chiusi restano', () => {
  const ev = [ps('a', 'b'), E.to('b', 'l'), E.def('c'), ps('c', 'd'), E.goal('a', 'd', 'n')];
  const tr = rz => T.trkPoss(pt('O', ev, 0, rz == null ? {} : { rz })).filter(q => q.di === 'us').map(q => q.tr);
  assert.deepEqual(tr(null), [true, true]);
  assert.deepEqual(tr(2), [true, false]);    // il turnover (indice 1) è prima di rz: il primo possesso resta; il secondo finisce dopo
  assert.deepEqual(tr(1), [false, false]);   // rz subito prima del turnover: il primo possesso finisce dopo rz
  assert.deepEqual(tr(5), [true, true]);     // rz dopo tutto
  assert.deepEqual(T.trkPoss(pt('O', ev.slice(0, 4), 0, { rz: 4 })).filter(q => q.di === 'us').map(q => q.tr), [true, false]);   // possesso aperto al momento del ritorno: non è completo
  assert.deepEqual(T.trkCover([pt('O', ev, 0, { rz: 2 })]), { pt: 1, pk: 1, poss: 2, tr: 1 });
  const issues = T.trkIssues(pt('O', [ps('a', 'b'), ps(null, 'c'), E.goal('c', 'd', 'n')], 0, { rz: 2 }));   // dopo rz il goal è registrato «alla vecchia»: nessuna catena da controllare
  assert.deepEqual(issues, []);
});

test('ritorno al semplice: `rz` non valido si toglie alla lettura', () => {
  const p = T.trkNormP(pt('O', [ps('a', 'b')], 0, { rz: -1 })); assert.equal(p.rz, undefined);
  assert.equal(T.trkNormP(pt('O', [ps('a', 'b')], 0, { rz: 1.5 })).rz, undefined);
  assert.equal(T.trkNormP(pt('O', [ps('a', 'b')], 0, { rz: 3 })).rz, 3);
});

test('il disco adesso: inizio attacco, dopo un passaggio, dopo un recupero, dopo un turnover, in difesa', () => {
  const at = (type, ev, ra = 0) => T.trkDisc(pt(type, ev, ra));
  assert.deepEqual(at('O', [], 0), { us: true, h: null, x: null, q: T.trkPoss(pt('O', [], 0))[0], ez: false });       // inizio meta in attacco: il disco è nostro, ma non si sa di chi
  const p1 = at('O', [ps('a', 'b', [100, 500, 300, 400])]);
  assert.equal(p1.us, true); assert.equal(p1.h, 'b'); assert.deepEqual(p1.x, [300, 400]);
  const p2 = at('O', [ps('a', 'b'), ps(null, 'c')]);                                                      // senza posizioni: il portatore si sa, il punto no
  assert.equal(p2.h, 'c'); assert.equal(p2.x, null);
  assert.equal(at('O', [ps('a', 'b'), E.to('b', 'l')]).us, false);                                          // turnover: disco loro
  const rc = at('O', [ps('a', 'b'), E.to('b', 'l'), Object.assign(E.def('c'), { c: C([600, 300]) })]);     // recuperato con una difesa: nostro, il disco sta dove è stato preso, ma NON si sa chi lo prende
  assert.equal(rc.us, true); assert.equal(rc.h, null); assert.deepEqual(rc.x, [600, 300]);
  const ez = T.trkDisc(pt('O', [ps('a', 'b'), E.to('b', 'l'), Object.assign(E.def('c'), { c: C([900, 300]) })]), { mode: 'grass' });   // recuperato DENTRO la end zone che attacchiamo: si riparte dalla linea di meta
  assert.deepEqual(ez.x, [819, 300]); assert.equal(ez.ez, true); assert.equal(T.trkGoalX({ mode: 'grass' }), 819); assert.equal(T.trkGoalX({ mode: 'beach' }), 799);
  assert.deepEqual(T.trkRecov(null, [700, 100]), [700, 100]); assert.deepEqual(T.trkRecov(null, [950, 100]), [819, 100]); assert.equal(T.trkRecov(null, null), null);
  assert.equal(at('O', [ps('a', 'b'), E.to('b', 'l'), E.opp()]).x, null);                                   // errore avversario senza posizione
  assert.equal(at('D', []).us, false); assert.equal(at('D', [E.pull('a')]).us, false);                      // in difesa prima del pull e dopo: disco loro
  assert.equal(at('O', [ps('a', 'b'), E.goal('b', 'a', 'n')]).us, false);                                   // dopo il goal la meta è finita
  assert.equal(at('O', [ps('a', 'b'), { t: 'inj', o: 'b', i: 'z', n: false }]).h, 'b');                     // un cambio per infortunio non cambia il disco
  assert.equal(at('O', [ps('a', 'unk')]).h, null);                                                          // ricevitore «non ricordo»: non si sa chi lo ha
});

test('modifica di un evento: id, tempo, posizioni e tipo di lancio restano solo se l\'evento è dello stesso tipo e le posizioni tornano', () => {
  const old = { t: 'to', p: 'a', k: 'l', c: C([100, 200, 300, 400]), q: 7, d: 41, y: 'fh', r: 'b' };
  const k1 = T.trkKeep(old, { t: 'to', p: 'c', k: 'l' });
  assert.equal(k1.p, 'c'); assert.equal(k1.q, 7); assert.equal(k1.d, 41); assert.equal(k1.y, 'fh'); assert.equal(k1.r, 'b'); assert.equal(k1.c, old.c);
  const k2 = T.trkKeep(old, { t: 'to', p: 'a', k: 's' });                    // diventa uno stall: serve UN punto, non due → le posizioni si perdono, non si adattano
  assert.equal(k2.c, undefined); assert.equal(k2.q, 7); assert.equal(k2.r, undefined);
  const g0 = { t: 'goal', s: 'a', a: 'b', k: 'n', c: C([100, 200, 900, 400]), q: 3 };
  assert.equal(T.trkKeep(g0, { t: 'goal', s: 'c', a: 'b', k: 's' }).c, g0.c);
  assert.equal(T.trkKeep(g0, { t: 'goal', s: 'c', a: null, k: null }).c, undefined);   // Callahan: un solo punto
  assert.equal(T.trkKeep(g0, { t: 'to', p: 'c', k: 'l' }).q, undefined);              // tipo diverso: niente passa
  const sem = { t: 'goal', s: 'a', a: 'b', k: 'n' }, nuovo = { t: 'goal', s: 'c', a: 'b', k: 'n' };
  assert.deepEqual(T.trkKeep(sem, nuovo), { t: 'goal', s: 'c', a: 'b', k: 'n' });       // evento semplice: nulla cambia
  assert.deepEqual(T.trkKeep(undefined, nuovo), nuovo);
  assert.equal(T.trkKeep({ t: 'def', p: 'a', k: 'n', ic: 1, c: C([500, 500]) }, { t: 'def', p: 'b', k: 't' }).ic, 1);
  assert.equal(T.trkKeep({ t: 'to', p: 'a', k: 'p', f: 'b' }, { t: 'to', p: 'c', k: 'p' }).f, 'b');   // drop: il lanciatore scritto resta
  assert.equal(T.trkKeep({ t: 'to', p: 'a', k: 'p', f: 'b' }, { t: 'to', p: 'c', k: 'l' }).f, undefined);
});

test('campo sullo schermo: i quattro orientamenti ruotano senza toccare i dati; andata e ritorno esatti su tutto il campo', () => {
  // attacco verso destra: in alto = a sinistra guardando l'attacco
  assert.deepEqual(T.trkScr('r', 250, 100), [.25, .1]); assert.deepEqual(T.trkScr('l', 250, 100), [.75, .9]);
  assert.deepEqual(T.trkScr('u', 250, 100), [.1, .75]); assert.deepEqual(T.trkScr('d', 250, 100), [.9, .25]);
  // la linea di meta che attacchiamo (x = 1000) sta sempre dal lato verso cui si attacca
  assert.equal(T.trkScr('r', 1000, 500)[0], 1); assert.equal(T.trkScr('l', 1000, 500)[0], 0); assert.equal(T.trkScr('u', 1000, 500)[1], 0); assert.equal(T.trkScr('d', 1000, 500)[1], 1);
  for (const o of ['r', 'l', 'u', 'd']) for (let x = 0; x <= 1000; x += 37) for (let y = 0; y <= 1000; y += 41) {
    const [fx, fy] = T.trkScr(o, x, y); assert.ok(fx >= 0 && fx <= 1 && fy >= 0 && fy <= 1);
    assert.deepEqual(T.trkUnscr(o, fx, fy), [x, y], o + ' ' + x + ',' + y);
  }
  assert.deepEqual(T.trkUnscr('r', 1.4, -.2), [1000, 0]);   // fuori dal campo: si limita ai bordi
});

test('posizioni risolte: la partenza è l\'arrivo dell\'evento prima; scritta se c\'è; mai ricavata se la catena è interrotta o la posizione prima non si sa', () => {
  const th = ev => T.trkThrows(pt('O', ev)), c = t => t.c, s_ = t => t.s, e_ = t => t.e;
  // tre passaggi: il primo con partenza scritta, gli altri con il solo arrivo
  let t = th([ps('a', 'b', [100, 500, 300, 400]), ps(null, 'c', [600, 450]), ps(null, 'd', [800, 300])]);
  assert.deepEqual(t.map(c), [[100, 500, 300, 400], [300, 400, 600, 450], [600, 450, 800, 300]]);
  assert.deepEqual(t.map(s_), [[100, 500], [300, 400], [600, 450]]); assert.deepEqual(t.map(e_), [[300, 400], [600, 450], [800, 300]]);
  // un passaggio senza posizione: lì l\'arrivo non si sa e il passaggio dopo non ha partenza; quello dopo ancora riparte da zero
  t = th([ps('a', 'b', [100, 500, 300, 400]), ps(null, 'c'), ps(null, 'd', [800, 300]), ps(null, 'e', [900, 200])]);
  assert.deepEqual(t.map(c), [[100, 500, 300, 400], null, null, [800, 300, 900, 200]]);
  assert.deepEqual(t.map(e_), [[300, 400], null, [800, 300], [900, 200]]);            // l\'arrivo noto non si perde anche se la partenza manca
  assert.deepEqual(t.map(s_), [[100, 500], [300, 400], null, [800, 300]]);
  // catena interrotta (il lanciatore scritto non è chi ha ricevuto): niente partenza ricavata
  t = th([ps('a', 'b', [100, 500, 300, 400]), ps('z', 'c', [600, 450])]);
  assert.equal(t[1].s, null); assert.deepEqual(t[1].e, [600, 450]); assert.equal(t[1].c, null);
  t = th([ps('a', 'b', [100, 500, 300, 400]), ps('b', 'c', [600, 450])]);              // lanciatore scritto ma coerente: si ricava
  assert.deepEqual(t[1].s, [300, 400]);
  t = th([ps('a', 'unk', [100, 500, 300, 400]), ps('z', 'c', [600, 450])]);            // ricevitore «non ricordo»: non si può dire che la catena sia interrotta
  assert.deepEqual(t[1].s, [300, 400]);
  // dopo un recupero con posizione, il primo lancio parte da lì; all\'inizio dell\'attacco, no
  t = T.trkThrows(pt('O', [E.to('a', 'l'), Object.assign(E.def('c'), { c: C([650, 300]) }), ps('c', 'd', [800, 300])]));
  assert.deepEqual(t[1].s, [650, 300]); assert.deepEqual(t[1].c, [650, 300, 800, 300]);
  t = th([ps('a', 'b', [300, 400])]); assert.equal(t[0].s, null); assert.deepEqual(t[0].e, [300, 400]);
  // goal con assist e turnover: stessa regola; lo stall non ha partenza né arrivo
  t = th([ps('a', 'b', [100, 500, 300, 400]), Object.assign(E.goal('c', 'b', 'n'), { c: C([900, 450]) })]);
  assert.deepEqual(t[1].c, [300, 400, 900, 450]);
  t = th([ps('a', 'b', [100, 500, 300, 400]), Object.assign(E.to('b', 'l'), { c: C([500, 500]) })]);
  assert.deepEqual(t[1].c, [300, 400, 500, 500]);
  t = th([ps('a', 'b', [100, 500, 300, 400]), Object.assign(E.to('b', 's'), { c: C([300, 410]) })]);
  assert.equal(t[1].kind, 'stall'); assert.equal(t[1].c, null); assert.deepEqual(t[1].at, [300, 410]);
  t = th([ps('a', 'b', [100, 500, 300, 400]), Object.assign(E.to('c', 'p'), { c: C([320, 410]), f: 'b' })]);   // drop: lanciatore scritto coerente
  assert.deepEqual(t[1].s, [300, 400]);
});

test('il disco adesso con solo gli arrivi: sta dove ha ricevuto l\'ultimo passaggio, o non si sa', () => {
  assert.deepEqual(T.trkDisc(pt('O', [ps('a', 'b', [100, 500, 300, 400]), ps(null, 'c', [600, 450])])).x, [600, 450]);
  assert.equal(T.trkDisc(pt('O', [ps('a', 'b', [100, 500, 300, 400]), ps(null, 'c')])).x, null);
  assert.deepEqual(T.trkEnd(ps('a', 'b', [1, 2, 3, 4])), [3, 4]); assert.deepEqual(T.trkEnd(ps('a', 'b', [5, 6])), [5, 6]); assert.equal(T.trkEnd(ps('a', 'b')), null);
});
