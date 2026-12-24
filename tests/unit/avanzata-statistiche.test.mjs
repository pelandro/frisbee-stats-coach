// Registrazione avanzata — statistiche (js/27b-avanzata-statistiche.js): numeri calcolati a mano su partite piccole, denominatori, somma fra partite,
// coerenza interna sulle partite sintetiche, partite con cambio di modalità, soglia huck e misure del campo. Formule: docs/STATISTICHE-AVANZATE.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { E, mkPoint, genGame, makeRoster, BASE_TS } from '../fixtures/builders.mjs';
import { toAvanzata } from '../fixtures/avanzata.mjs';

const APP = process.env.APP_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app');
const M = await import(pathToFileURL(path.join(APP, 'js/27a-avanzata-modello.js')).href);
const S = await import(pathToFileURL(path.join(APP, 'js/27b-avanzata-statistiche.js')).href);
const C = a => M.trkEnc(a);
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-9, (m || '') + ' atteso ' + b + ' ottenuto ' + a);
const PL = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
const ps = (f, r, c) => Object.assign({ t: 'ps', r }, f ? { f } : {}, c ? { c: C(c) } : {});
const withC = (e, c) => Object.assign({}, e, { c: C(c) });
const pt = (type, events, ra = 0, players = PL) => Object.assign(mkPoint(type, events, { players }), ra == null ? {} : { ra });
const game = (points, extra = {}) => Object.assign({ id: 'g1', name: 'Prova', mode: 'grass', points, cur: null, tos: [] }, extra);

// Partita fatta a mano. Campo 100 × 37 m: 1000 unità = 100 m in lunghezza, 37 m in larghezza. Soglia huck 30 m.
//  Meta 1 (attacco): a→b [100,500→300,500] 20 m · b→c [→700,500] 40 m HUCK · c→d (senza posizione) · d→a [→800,300] (senza partenza nota) · goal di e, assist a [→950,400] da (800,300)
//  Meta 2 (difesa): pull · difesa di c in (400,500) · c→d [→600,500] 20 m · turnover di d, lancio sbagliato [→650,400] · meta subita
//  Meta 3 (attacco, registrata in semplice): goal di b, assist c
//  Meta 4 (attacco): a→b [100,500→150,500] · drop di c (lanciava b) [→300,500] · meta subita
const G1 = game([
  pt('O', [ps('a', 'b', [100, 500, 300, 500]), ps(null, 'c', [700, 500]), ps(null, 'd'), ps(null, 'a', [800, 300]), withC(E.goal('e', 'a', 'n'), [950, 400])]),
  pt('D', [E.pull('f'), withC(E.def('c'), [400, 500]), ps('c', 'd', [600, 500]), withC(E.to('d', 'l'), [650, 400]), E.them()]),
  pt('O', [E.goal('b', 'c', 'n')], null),
  pt('O', [ps('a', 'b', [100, 500, 150, 500]), withC(E.to('c', 'p'), [300, 500]), E.them()])
]);

test('statistiche a mano: lanci, ricezioni, tocchi, geometria e huck di una partita piccola', () => {
  const { P, T } = S.trkStatG(G1);
  // lanci: 5 + 2 + (meta 4) 2 = 9 tentati nei possessi tracciati; completati 5 + 1 + 1 = 7; incompleti non per drop 1 (d); per drop 1 (b → c)
  assert.deepEqual([T.lt, T.lc, T.li, T.ld], [9, 7, 1, 1]);
  assert.equal(T.lt, T.lc + T.li + T.ld);
  assert.deepEqual([P.a.lt, P.a.lc, P.a.li, P.a.ld], [3, 3, 0, 0]);    // a: a→b, assist a→e, a→b (meta 4)
  assert.deepEqual([P.b.lt, P.b.lc, P.b.li, P.b.ld], [2, 1, 0, 1]);    // b: b→c, e il lancio a c lasciato cadere
  assert.deepEqual([P.c.lt, P.c.lc], [2, 2]);                          // c: c→d (meta 1), c→d (meta 2)
  assert.deepEqual([P.d.lt, P.d.lc, P.d.li], [2, 1, 1]);               // d: d→a, e il lancio sbagliato
  assert.equal(T.unk, 0);
  // ricezioni: b 2, c 1 (meta 1; il drop non è una ricezione), d 2 (meta 1 e 2), a 1, e 1 (goal)
  assert.deepEqual([P.b.rc, P.c.rc, P.d.rc, P.a.rc, P.e.rc], [2, 1, 2, 1, 1]);
  assert.equal(P.c.rd, 1); assert.equal(P.c.ri, 0);                    // c ha lasciato cadere un lancio
  // tocchi = ricezioni + riprese: riprese di a (meta 1: primo lancio), c (meta 2: ha recuperato il disco), a (meta 4)
  assert.deepEqual([P.a.pk, P.c.pk, P.b.pk], [2, 1, 0]);
  assert.deepEqual([P.a.tc, P.b.tc, P.c.tc, P.d.tc, P.e.tc], [3, 2, 2, 2, 1]);
  assert.equal(T.tc, 6 + 2 + 2, 'tocchi di squadra: meta 1 → 6, meta 2 → 2, meta 4 → 2');
  assert.equal(P.a.tc + P.b.tc + P.c.tc + P.d.tc + P.e.tc, T.tc);
  // posizioni: ps1 (4 numeri), ps2 (partenza ricavata), goal (partenza ricavata); ps3 e ps4 no (ps3 senza arrivo; ps4 senza partenza); meta 2: ps, to; meta 4: ps, drop
  assert.equal(T.gn, 3 + 2 + 2);
  assert.equal(T.cn, 3 + 1 + 1); near(T.cf, 20 + 40 + 15 + 20 + 5);
  assert.deepEqual([T.hn, T.hc, T.ha], [1, 1, 0]);                     // un solo huck: b→c, 40 m in avanti, completato
  assert.deepEqual([P.b.hn, P.b.hc, P.a.hn], [1, 1, 0]);
  assert.equal(P.a.gn, 3); assert.equal(P.a.gd, undefined);              // la lunghezza dei lanci non si calcola più: conta solo l'avanzamento verso la meta
  assert.deepEqual([P.e.rn, P.d.rn], [1, 1]); near(P.e.rf, 15); near(P.d.rf, 20);   // d: solo la ricezione della meta 2 ha la tratta (quella della meta 1 no)
  assert.deepEqual([P.b.rn, P.c.rn], [2, 1]); near(P.c.rf, 40);                            // c: la ricezione di b→c ha la tratta (partenza ricavata da b)
});

test('statistiche a mano: partecipazione, denominatore dell\'uso, possessi per origine, passaggi per possesso', () => {
  const { P, T } = S.trkStatG(G1);
  assert.equal(P.a.mp, 3); assert.equal(P.g.mp, 3);                    // 3 mete con possessi tracciati (la meta 3 è in modalità semplice)
  assert.equal(P.a.tcT, 6 + 2 + 2);                                    // tocchi della squadra nelle mete tracciate: 6 + 2 + 2
  near(S.trkPct(P.a.tc, P.a.tcT), 3 / 10);
  assert.deepEqual(T.cov, { pt: 4, pk: 3, poss: 4, tr: 3, gm: 1, gk: 1 });
  // possessi (TUTTI, anche della meta 3): inizio attacco 3 (goal, goal, meta 4 → turnover per drop), dopo difesa 1 (turnover)

  // possessi tracciati chiusi: 4 (meta 1, meta 2, meta 4: il primo termina col goal, gli altri col turnover) → n 3
  assert.equal(T.tp.n, 3); assert.equal(T.tp.g, 1); assert.equal(T.tp.t, 2);
  assert.equal(T.tp.pass, 5 + 1 + 1);                                  // passaggi completati: 4 ps + assist; 1; 1
  assert.deepEqual(T.tp.ps.map(x => x[0]).sort((a, b) => a - b), [1, 1, 5]); assert.equal(T.tp.ps.reduce((n, x) => n + x[1], 0), 1);   // passaggi di ogni possesso chiuso e se è finito a goal (servono alle fasce adattive)
  assert.equal(T.op.n, 3);                                             // possessi avversari chiusi: dopo il pull (finito con la difesa di c), dopo il turnover di d e dopo il drop di c; la durata non si sa
  assert.equal(T.op.durN, 0); assert.equal(T.tp.durN, 0);
});

test('denominatori: nessun dato → null, mai 0 %; una partita tutta in semplice non ha statistiche dei passaggi ma ha i possessi', () => {
  assert.equal(S.trkPct(0, 0), null); assert.equal(S.trkAvg(0, 0), null); assert.equal(S.trkPct(0, 4), 0); assert.equal(S.trkAvg(10, 4), 2.5);
  const semplice = game([pt('O', [E.goal('a', 'b', 'n')], null), pt('D', [E.pull('c'), E.def('d'), E.to('a', 'l'), E.them()], null)]);
  const { P, T } = S.trkStatG(semplice);
  assert.deepEqual(Object.keys(P), []); assert.equal(T.lt, 0); assert.equal(T.tc, 0);
  assert.deepEqual(T.cov, { pt: 2, pk: 0, poss: 2, tr: 0, gm: 1, gk: 0 });
   // i possessi si ricavano dagli eventi di sempre
  assert.equal(T.tp.n, 0);
});

test('Callahan: è una ripresa (un tocco) di chi segna; non è un lancio; il possesso conta come «Callahan», chiuso a goal', () => {
  const g = game([pt('D', [E.pull('f'), withC(E.callahan('b'), [900, 400])])]);
  const { P, T } = S.trkStatG(g);
  assert.deepEqual([P.b.pk, P.b.tc, T.tc, T.lt], [1, 1, 1, 0]);

  assert.equal(T.tp.n, 1); assert.deepEqual(T.tp.ps, [[0, 1]]);          // 0 passaggi, a goal
});

test('«non ricordo»: conta per la squadra ma non per nessun giocatore; lo stall non è un lancio', () => {
  const g = game([pt('O', [ps('a', 'unk'), ps('b', 'c'), E.goal('d', 'unk', 'n')]), pt('O', [ps('a', 'b'), E.to('b', 's')])]);
  const { P, T } = S.trkStatG(g);
  assert.equal(T.lt, 4);                                                // a→unk, b→c, goal (assist ignoto), a→b ; lo stall non c'è
  assert.equal(T.unk, 1);                                               // il lancio dell'assist non ricordato non si attribuisce a nessuno
  assert.equal(P.unk, undefined); assert.equal(P.team, undefined);
  assert.equal(T.tc, 6, 'ricezioni 4 (unk, c, d, b) + riprese 2 (a, a) = 6 tocchi di squadra');
  assert.equal(P.b.rc, 1); assert.equal(P.c.rc, 1); assert.equal(P.d.rc, 1);
  assert.equal(P.a.tc, 2);                                              // due riprese di a (primo lancio di ciascun possesso)
});

test('somma fra partite: statistiche(partita A + partita B) = somma dei contatori; l\'ordine non conta', () => {
  const A = S.trkStatG(G1), B = S.trkStatG(Object.assign({}, G1, { id: 'g2' })), ab = S.trkStatMerge([A, B]), ba = S.trkStatMerge([B, A]);
  assert.deepEqual(ab, ba);
  assert.equal(ab.T.lt, 18); assert.equal(ab.P.a.lt, 6); assert.equal(ab.T.cov.gm, 2); assert.equal(ab.T.tp.n, 6);
  near(ab.T.cf, 2 * A.T.cf); assert.equal(ab.T.tp.ps.length, 6);
  assert.deepEqual(S.trkStatAll([G1, G1]), S.trkStatMerge([A, A]));
  assert.deepEqual(S.trkStatMerge([]).T.cov, { pt: 0, pk: 0, poss: 0, tr: 0, gm: 0, gk: 0 });
});

test('trkAny (c\'è almeno un possesso registrato passo per passo) dice sempre la stessa cosa delle statistiche complete, anche con la meta in corso', { skip: process.env.APP_TARGET === 'app' ? false : 'solo app' }, () => {
  const bare = Object.assign({}, G1, { points: G1.points.map(p => Object.assign({}, p, { events: p.events.filter(e => e.t !== 'ps'), trk: undefined, rz: 0 })) });
  const live = Object.assign({}, G1, { points: [], cur: G1.points[0] }), empty = Object.assign({}, G1, { points: [], cur: null });
  for (const L of [[], [G1], [bare], [bare, G1], [live], [empty], [empty, live]]) assert.equal(S.trkAny(L), S.trkStatAll(L).T.cov.tr > 0);
  assert.equal(S.trkAny([G1]), true); assert.equal(S.trkAny([empty]), false);
});

test('soglia huck e misure del campo: stessi dati, altre misure → altre distanze e altri huck; il resto non cambia', () => {
  const base = S.trkStatG(G1).T, hk50 = S.trkStatG(Object.assign({}, G1, { hk: 50 })).T, corto = S.trkStatG(Object.assign({}, G1, { fld: { L: 60, W: 37, Z: 12 } })).T;
  assert.equal(base.hn, 1); assert.equal(hk50.hn, 0); assert.equal(hk50.lt, base.lt);          // con soglia 50 m il lancio da 40 m non è un huck
  assert.equal(corto.hn, 0); near(corto.cf, base.cf * 0.6, 'avanzamento su un campo lungo 60 m');   // 60/100: le distanze in avanti scalano; la larghezza resta
  assert.equal(S.trkStatG(Object.assign({}, G1, { hk: 20 })).T.hn, 3);                         // con 20 m sono huck anche a→b (20 m) e c→d (20 m): la soglia è «pari o oltre»
});

test('partita con cambio di modalità: i possessi prima di `ra` e quelli semplici non entrano nelle statistiche dei passaggi', () => {
  const g = game([
    pt('O', [E.to('a', 'l'), E.def('b'), ps('b', 'c'), ps(null, 'd'), E.goal('e', 'd', 'n')], 2),   // ra = 2: il primo possesso (turnover) è semplice, quello dopo la difesa è tracciato
    pt('O', [E.goal('a', 'b', 'n')], null)
  ]);
  const { P, T } = S.trkStatG(g);
  assert.equal(T.lt, 3); assert.equal(T.lc, 3);                          // solo il secondo possesso: b→c, c→d, assist d→e
  assert.deepEqual([P.a.lt, P.a.tc, P.a.mp], [0, 0, 1]);                 // a ha perso il disco nel possesso semplice: nessun lancio contato; ma era in campo in una meta con possessi tracciati
  assert.deepEqual(T.cov, { pt: 2, pk: 1, poss: 3, tr: 1, gm: 1, gk: 1 });

});

test('mete in corso: il possesso aperto non entra nei rapporti (né nei passaggi per possesso) ma i suoi lanci già registrati sì', () => {
  const g = game([], { cur: pt('O', [ps('a', 'b'), ps(null, 'c')]) });
  const { P, T } = S.trkStatG(g);
  assert.equal(T.lt, 2); assert.equal(T.tp.n, 0); assert.equal(P.a.mp, 1);
});

test('coerenza su 6 partite sintetiche (Open e Mixed, con e senza passaggio a metà): invarianti dei contatori', () => {
  const roster = makeRoster(12);
  for (let seed = 1; seed <= 6; seed++) {
    const g0 = genGame({ id: 'g' + seed, name: 'vs Prova ' + seed, roster, seed, nPoints: 16, startTs: BASE_TS, cat: seed % 2 ? 'O' : 'M' });
    const g = toAvanzata(g0, { seed, from: seed === 3 ? 6 : 0 }), { P, T } = S.trkStatG(g);
    const sum = k => Object.values(P).reduce((s, x) => s + x[k], 0);
    assert.equal(T.lt, T.lc + T.li + T.ld, 'lanci ' + seed);
    assert.equal(T.lt, sum('lt') + T.unk, 'ogni lancio o è di un giocatore o è non attribuibile ' + seed);
    assert.ok(sum('tc') <= T.tc, 'i tocchi dei giocatori non superano quelli della squadra ' + seed);
    assert.equal(sum('rd'), T.ld, 'ogni drop ha un ricevitore e un lanciatore noti ' + seed);
    assert.equal(T.tp.n, T.tp.g + T.tp.t); assert.equal(T.tp.ps.length, T.tp.n);

    assert.ok(T.gn <= T.lt && T.cn <= T.lc && T.hn <= T.gn && T.hc <= T.cn && T.ha <= T.hc);
    Object.values(P).forEach(x => { assert.ok(x.tc <= x.tcT || x.tcT === 0, 'uso ≤ 100 %'); assert.ok(x.mp <= T.cov.pk); assert.equal(x.lt, x.lc + x.li + x.ld); });
    // i goal con assist nei possessi tracciati = lanci «goal» completati: stesso numero contato dai due livelli
    const goalsA = g.points.filter(p => p.ra != null).flatMap(p => p.events).filter(e => e.t === 'goal' && e.a).length;
    const asst = g.points.filter(p => p.ra != null).reduce((s, p) => s + M.trkThrows(p).filter(t => t.tr && t.kind === 'goal').length, 0);
    assert.equal(asst, goalsA);
  }
});

test('mete filtrate (periodo/contesto): si passano a trkStatG come una partita normale', () => {
  const half = Object.assign({}, G1, { points: G1.points.slice(0, 2) });
  const { T } = S.trkStatG(half);
  assert.equal(T.cov.pt, 2); assert.equal(T.lt, 7);
});

// ---- le schede (dentro l'app caricata) ----
import { loadApp } from './helpers/load-original.mjs';
import { emptyGame } from '../fixtures/builders.mjs';
const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const app = loadApp();
const ros = makeRoster(8).slice(0, 7).map((p, i) => Object.assign({}, p, { id: PL[i], name: 'Giocatore ' + PL[i].toUpperCase(), num: i + 1 }));
const mkG = (id, points, extra = {}) => Object.assign(emptyGame({ id, name: 'Partita ' + id, roster: ros, ids: PL }), { points: JSON.parse(JSON.stringify(points)), first: 'O', tend: 1 }, extra);
const load = games => app.setS({ roster: ros, games, events: [], teams: [], gid: games[0].id, tab: 'stats' });
const html = (fn, g) => { app.sb.__g = JSON.parse(JSON.stringify(g)); return app.ev(`${fn}(__g)`); };

test('scheda dei passaggi: i numeri della partita di prova, ognuno con il suo denominatore', APP_ONLY, () => {
  const g = mkG('g1', G1.points); load([g]);
  const h = html('trkStatsHtml', g);
  assert.match(h, /Passaggi registrati in <b>3<\/b> mete su 4 · <b>3<\/b> possessi su 4/);
  assert.match(h, /Lanci completati<\/div><div class="kv"><b>78%<\/b><\/div><div class="ks">7 su 9</);                  // 7/9
  assert.doesNotMatch(h, /[Pp]recisione/); assert.doesNotMatch(h, /Possessi chiusi a goal|per come iniziano|Dopo un recupero/);   // niente schede che ripetono hold, break e break chance                                                                  // la «precisione» (esclusi i drop) non c'è più
  assert.match(h, /Tocchi<\/div><div class="kv"><b>10<\/b>/);
  assert.match(h, /Passaggi per possesso<\/div><div class="kv"><b>2,3<\/b><\/div><div class="ks">7 passaggi in 3 possessi/);
  assert.doesNotMatch(h, /Lunghezza/);                                                                     // niente lunghezza: interessa quanto il lancio si avvicina alla meta
  assert.match(h, /Avanzamento medio dei lanci completati <small>[^<]*<\/small><\/div><div class="kv"><b>20,0 m<\/b><\/div><div class="ks">5 completati con posizione su 7/);
  assert.match(h, /Avanzamento totale <small>[^<]*<\/small><\/div><div class="kv"><b>100 m<\/b><\/div><div class="ks">5 lanci completati con posizione su 7/);   // le «yards»: 5 lanci per 20 m di media = 100 m
  assert.match(h, /Huck completati<\/div><div class="kv"><b>100%<\/b><\/div><div class="ks">1 su 1 · huck assist 0/);
  assert.doesNotMatch(h, /Durata media dei nostri possessi<\/div>/); assert.match(h, /Senza dati per ora: [^<]*durata media dei nostri possessi/);   // nessun tempo noto: niente tessera con «–» (né 0), una riga dice cosa manca


  assert.match(h, /Per le fasce servono almeno 8 possessi chiusi[^<]*\(ora: 3\)/);                           // con 3 possessi le fasce adattive non si fanno (campione troppo piccolo)
  assert.doesNotMatch(h, /NaN|Infinity|undefined/);
});

test('scheda per giocatore: tocchi, uso, lanci, presa e huck; i giocatori senza dati non compaiono; ordine per tocchi', APP_ONLY, () => {
  const g = mkG('g1', G1.points); load([g]);
  const h = html('trkPlayersSection', g), rows = [...h.matchAll(/<tr><td class='pname'><button class='stx tdb' data-a='pl' data-v='(\w)'>([^<]*)<\/button><\/td>((?:<td[^>]*>[^<]*<\/td>)+)<\/tr>/g)].map(m => [m[1], m[3].match(/<td[^>]*>([^<]*)<\/td>/g).map(x => x.replace(/<[^>]*>/g, ''))]);   // le colonne secondarie hanno class='cx'
  const by = Object.fromEntries(rows);
  // colonne: Mete, Tocchi, Uso, Lanci, Compl., Ric., Drop, Presa, Ass.2, Huck, Avanz., m lanci, m ric., m tot.
  assert.deepEqual(by.a, ['3', '3', '30%', '3/3', '100%', '1', '0', '100%', '0', '–', '13,3', '40', '–', '40']);   // lunghezza media (20 + 15,45 + 5) / 3; avanzamento (20 + 15 + 5) / 3
  assert.equal(by.c[7], '50%'); assert.equal(by.c[6], '1'); assert.equal(by.c[2], '20%');            // c: 1 ricezione + 1 drop → presa 1 su 2; uso 2/10
  assert.deepEqual(by.b.slice(9, 10), ['1/1']); assert.equal(by.d[8], '1');   // d ha lanciato il passaggio prima dell'assist (d→a, poi assist di a)
                                                           // b ha lanciato l'unico huck
  assert.equal(by.d[3], '1/2'); assert.equal(by.d[4], '50%');                                           // d: 1 completato su 2 tentati
  assert.equal(rows[0][0], 'a'); assert.ok(rows.length >= 5);
  assert.ok(!('g' in by) || by.g[1] === '0', 'chi non ha toccato il disco ha 0 tocchi');
  assert.doesNotMatch(h, /NaN|Infinity|undefined/);
});

test('la scheda non compare per partite registrate in modo semplice, né senza possessi tracciati; compare solo nella vista «Avanzate»', APP_ONLY, () => {
  const sem = mkG('g2', [pt('O', [E.goal('a', 'b', 'n')], null), pt('D', [E.pull('c'), E.def('d'), E.goal('a', 'd', 'n')], null)]); load([sem]);
  assert.equal(html('trkStatsHtml', sem), '');
  const g = mkG('g1', G1.points); load([g]);
  app.ev('UI.SHOWX=false'); assert.doesNotMatch(html('advHtml', g), /passaggi/);                      // vista «Base»: nulla di nuovo
  app.ev('UI.SHOWX=true'); assert.match(app.ev('advHtml(__g,false)'), /Avanzate · passaggi per giocatore/);
});

test('statistiche generali: più partite si sommano (mete, lanci, possessi), anche con partite semplici in mezzo', APP_ONLY, () => {
  const a = mkG('g1', G1.points), b = mkG('g2', G1.points, { name: 'Seconda' }), s = mkG('g3', [pt('O', [E.goal('a', 'b', 'n')], null)]);
  load([a, b, s]); app.ev('UI.SHOWX=true');
  const h = app.ev('trkStatsHtml(agg())');
  assert.match(h, /Passaggi registrati in <b>6<\/b> mete su 9 · <b>6<\/b> possessi su 9 · 2 partite su 3/);
  assert.match(h, /Lanci completati<\/div><div class="kv"><b>78%<\/b><\/div><div class="ks">14 su 18</);

  assert.match(app.ev('advHtml(agg(),false)'), /Avanzate · passaggi/);
});

test('legenda: si apre e si chiude con il tasto di sempre, e sta subito dopo la tabella dei passaggi per giocatore', APP_ONLY, () => {
  const g = mkG('g1', G1.points); load([g]); app.ev('UI.SHOWX=true');
  const adv = () => app.ev('advHtml(__g,false)');
  app.sb.__g = JSON.parse(JSON.stringify(g)); app.ev('delete OPEN.legp'); assert.doesNotMatch(adv(), /class='legend mu'/);
  app.ev('OPEN.legp=true'); const h = adv(); assert.match(h, /class='legend mu'>Mete reg. = mete con passaggi registrati/); app.ev('delete OPEN.legp');
  // il tasto segue la tabella dei passaggi per giocatore (non sta in fondo dopo le analisi) e compare una volta sola
  const iT = h.indexOf('Avanzate · passaggi per giocatore'), iL = h.indexOf("data-v='legp'");
  assert.ok(iT > 0 && iL > iT, 'legenda dopo la tabella'); assert.equal(h.split("data-v='legp'").length, 2);
  assert.ok(h.indexOf('</table>', iT) < iL, 'subito dopo la tabella'); assert.doesNotMatch(html('trkStatsHtml', g), /data-v='legp'/);
});


test('fasce adattive dei passaggi per possesso: quartili dei possessi registrati; poche partite o tutti uguali = nessuna fascia', () => {
  const mk = list => list.map((n, i) => [n, i % 3 === 0 ? 1 : 0]);
  assert.deepEqual(S.trkBands(mk([1, 2, 3])), []);                                              // meno di 8 possessi: campione troppo piccolo
  assert.deepEqual(S.trkBands(mk([4, 4, 4, 4, 4, 4, 4, 4])), []);                               // tutti uguali: nessuna fascia
  const short = S.trkBands(mk([0, 1, 1, 2, 2, 3, 4, 5])), long = S.trkBands(mk([10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25]));
  assert.ok(short.length >= 2 && long.length >= 2);
  assert.equal(long[0].a, 10); assert.equal(long[long.length - 1].b, null);                        // possessi da 10 a 25 passaggi: le fasce partono da 10, non da 0–2
  assert.equal(long.reduce((n, b) => n + b.n, 0), 16); assert.equal(short.reduce((n, b) => n + b.n, 0), 8);   // ogni possesso sta in una sola fascia
  assert.ok(long.every(b => b.n >= 3 && b.n <= 5), 'circa un quarto per fascia');
  const a = S.trkBands(mk([1, 1, 1, 1, 9, 9, 9, 9]));
  assert.deepEqual(a.map(b => [b.a, b.b, b.n]), [[1, 1, 4], [2, null, 4]]);                     // con valori ripetuti le fasce doppie si fondono
});

test('scheda per giocatore: ogni colonna si può usare per riordinare; senza dato va sempre in fondo', APP_ONLY, () => {
  const g = mkG('g1', G1.points); load([g]);
  const order = k => { app.ev(`UI.SORTP=${JSON.stringify(k)}`); const h = html('trkPlayersSection', g); return [...h.matchAll(/data-a='pl' data-v='(\w)'>/g)].map(m => m[1]); };
  const base = order({ k: null, d: -1 });
  assert.equal(base[0], 'a');                                                                    // di base per tocchi
  const rd = order({ k: 'rd', d: -1 }); assert.equal(rd[0], 'c');                                // più drop: c
  const adv = order({ k: 'adv', d: -1 }), advUp = order({ k: 'adv', d: 1 });
  assert.equal(adv.length, advUp.length); assert.equal(adv[adv.length - 1], advUp[advUp.length - 1]);   // chi non ha il dato resta ultimo in entrambi i versi
  assert.deepEqual(adv.slice(0, 3).sort(), advUp.slice(0, 3).sort());                            // chi ha il dato sta sempre davanti, qualunque sia il verso
  assert.equal(order({ k: 'name', d: 1 })[0], 'a'); assert.equal(order({ k: 'name', d: -1 })[0], base.slice().sort().pop());   // per nome, in entrambi i versi
  const h = html('trkPlayersSection', g); assert.match(h, /<th class='thc'><button class='stx tdb' data-a='sort' data-v='p:tc' title='Ricezioni più riprese del disco' aria-label='Tocchi: Ricezioni più riprese del disco'>Tocchi/); assert.doesNotMatch(h, /<th class='thc' aria-sort[^>]*><button[^>]*p:tc/);   // solo la colonna ordinata dichiara aria-sort
  app.ev('UI.SORTP={k:"tc",d:-1}'); assert.match(html('trkPlayersSection', g), /<th class='thc sorted' aria-sort='descending'><button class='stx tdb' data-a='sort' data-v='p:tc' title='Ricezioni più riprese del disco' aria-label='Tocchi: Ricezioni più riprese del disco'>Tocchi ▼<\/button>/);
  app.ev('UI.SORTP={k:null,d:-1}');
});

test('tipo di lancio nelle statistiche: solo Backhand, Forehand e «Altri» (hammer, scoober, blade, altro insieme); lanci senza tipo non contano', APP_ONLY, () => {
  const y = (e, t) => Object.assign(e, t ? { y: t } : {});
  const g = mkG('g1', [pt('O', [y(ps('a', 'b', [100, 500, 300, 500]), 'bh'), y(ps(null, 'c', [400, 500]), 'bh'), y(ps(null, 'd', [500, 500]), 'fh'), y(ps(null, 'e', [600, 500]), 'ha'), y(ps(null, 'a', [650, 500]), 'sc'), y(ps(null, 'b', [700, 500]), 'bl'), y(ps(null, 'c', [720, 500]), 'ot'), ps(null, 'd', [730, 500]), E.goal('e', 'd', 'n')])]); load([g]);
  const h = html('trkStatsHtml', g);
  assert.match(h, /<b>Tipo di lancio<\/b>/);
  assert.match(h, /Backhand<\/td><td><b>100%<\/b><\/td><td class="mu">2 su 2 lanci/); assert.match(h, /Forehand<\/td><td><b>100%<\/b><\/td><td class="mu">1 su 1 lanci/);
  assert.match(h, /Altri <small>\(hammer, scoober, blade, altro\)<\/small><\/td><td><b>100%<\/b><\/td><td class="mu">4 su 4 lanci/);   // ha + sc + bl + ot
  assert.doesNotMatch(h, /Hammer<|Scoober<|Blade</);
  assert.match(h, /Solo i lanci con il tipo indicato \(7 su \d+\)/);                                                               // 7 con tipo sul totale dei lanci
  const none = mkG('g2', [pt('O', [ps('a', 'b', [100, 500, 300, 500]), E.goal('c', 'b', 'n')])]); load([none]);
  assert.doesNotMatch(html('trkStatsHtml', none), /Tipo di lancio/);                                                                      // nessun tipo registrato: la scheda non compare
});

// Assist secondario: il passaggio completato subito prima dell'assist, nello stesso possesso. Meta 1 di G1: a→b, b→c, c→d, d→a, assist a→e → l'assist secondario è di d (d→a).
test('assist secondari: lo conta chi ha lanciato il passaggio preso da chi fa l\'assist; mai inventato', () => {
  const { P, T } = S.trkStatG(G1);
  assert.deepEqual([T.sa, T.ga], [1, 1]); assert.equal(P.d.sa, 1);
  assert.equal(Object.keys(P).filter(id => P[id].sa).length, 1, 'solo d');
  // il goal senza assist (Callahan o meta registrata in semplice) non ha assist secondario; l'assist di chi ha ripreso il disco subito (nessun passaggio prima) neanche
  const solo = game([pt('O', [Object.assign(E.goal('e', 'a', 'n'), {}), ], 0)]);
  const R = S.trkStatG(solo); assert.deepEqual([R.T.sa, R.T.ga], [0, 1]);
  // lanciatore «non ricordo» o ignoto: niente assist secondario a nessuno
  const unk = game([pt('O', [ps('unk', 'a'), E.goal('e', 'a', 'n')], 0)]);
  const U = S.trkStatG(unk); assert.equal(U.T.sa, 0);
  // si somma fra partite
  assert.equal(S.trkStatAll([G1, G1]).P.d.sa, 2); assert.equal(S.trkStatAll([G1, G1]).T.sa, 2);
});
