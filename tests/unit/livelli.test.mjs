// Statistiche su quattro livelli (js/27h-statistiche-livelli.js): Riepilogo, Analisi, Giocatori, Mete/Storico. Numeri calcolati a mano su una partita piccola,
// denominatori, avvisi sui pochi casi, confronti, sezioni, e regola «ogni numero ha una casa sola» (docs/PRESENTAZIONE-DATI.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { E, mkPoint, mkGame, makeRoster } from '../fixtures/builders.mjs';

const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const app = loadApp();
const ros = makeRoster(8).slice(0, 4).map((p, i) => Object.assign({}, p, { id: 'abcd'[i], name: 'Giocatore ' + 'ABCD'[i], num: i + 1 }));
const pt = (type, events, o = {}) => mkPoint(type, events, o);
// Partita fatta a mano (4 giocatori in campo). O = attacco, D = difesa, z = l'altra squadra difende / noi difendiamo a zona.
//  1 O          goal                                    → hold pulito
//  2 O          turnover (c, lancio, centro) · goal     → hold con un turnover
//  3 O  zona    turnover (d, presa, meta) · turnover (a, lancio, centro) · loro → break subito
//  4 O  zona    goal                                    → hold pulito contro zona
//  5 D          difesa di c · goal                      → break
//  6 D  zona    loro                                    → nessun break
//  7 D  zona    turnover (a, lancio, centro) · loro
const G = (extra = {}, points = null) => mkGame({
  id: 'g1', name: 'vs Torino', roster: ros, tend: 5, ...extra,
  points: points || [
    pt('O', [E.goal('b', 'a', 'n')]),
    pt('O', [E.to('c', 'l', 'c'), E.goal('b', 'c', 'n')]),
    pt('O', [E.to('d', 'p', 'm'), E.to('a', 'l', 'c'), E.them()], { z: true }),
    pt('O', [E.goal('a', 'b', 'n')], { z: true }),
    pt('D', [E.pull('a'), E.def('c'), E.goal('b', 'a', 'n')]),
    pt('D', [E.pull('a'), E.them()], { z: true }),
    pt('D', [E.pull('a'), E.to('a', 'l', 'c'), E.them()], { z: true })
  ]
});
const load = g => { app.setS({ roster: ros, games: [g], events: [], teams: [], gid: g.id, tab: 'stats' }); app.ev("UI.PER='all';UI.CTX='all';UI.LV='r';UI.LVS='at';UI.LVG='ta';UI.LVM='pa';UI.MF='all';UI.TB='p';UI.RX=null;Object.keys(OPEN).forEach(k=>delete OPEN[k])"); };
const page = (lv, g = null, sec = null) => { if (g) load(g); app.ev(`UI.LV='${lv}'`); if (sec) app.ev(`UI.LVS='${sec}'`); return app.ev('statsHtml(G())'); };
const txt = h => h.replace(/<svg[\s\S]*?<\/svg>/g, '[grafico]').replace(/<(br|\/div|\/tr|\/h2|\/p|\/button|\/small)[^>]*>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

test('scoreParts: ogni meta sta in una voce sola, e le voci danno il punteggio', APP_ONLY, () => {
  const s = JSON.parse(JSON.stringify(app.call('scoreParts', G())));
  assert.deepEqual([s.ho, s.ht, s.bs, s.bf, s.bw, s.bn], [2, 1, 1, 1, 0, 2]);                  // hold puliti, hold dopo un turnover, break subiti · break fatti, disco recuperato e non segnato, disco mai recuperato
  assert.equal(s.ho + s.ht + s.bf, 4); assert.equal(s.bs + s.bw + s.bn, 3);                       // 4–3
  const w = app.call('scoreParts', G({}, [pt('D', [E.pull('a'), E.def('c'), E.to('b', 'l', 'c'), E.them()])])); assert.deepEqual([w.bf, w.bw, w.bn], [0, 1, 0]);   // recuperato e riperso
});

test('Riepilogo: come è nato il risultato, con le sei voci, il saldo dei break e il campione sempre scritto', APP_ONLY, () => {
  const h = page('r', G()), t = txt(h);
  assert.match(t, /Come è nato il risultato 1 break fatto, 1 subito in pari In attacco 75% hold · 3 su 4 Hold senza turnover 2 Hold dopo un turnover 1 Break subiti 1 In difesa 33% break · 1 su 3 Break fatti 1 Disco recuperato, non segnato 0 Disco mai recuperato 2/);
  assert.match(t, /Pochi casi: 4 mete in attacco \(meno di 5\)/); assert.match(t, /Pochi casi: 3 mete in difesa \(meno di 5\)/);
  assert.match(h, /role="img" aria-label="In attacco: Hold senza turnover 2, Hold dopo un turnover 1, Break subiti 1, su 4 mete"/);   // la barra detta a parole
  assert.equal((h.match(/class="spb"/g) || []).length, 2); assert.equal((h.match(/<i class="sg-\w" style="flex:/g) || []).length, 5);   // le voci a zero non disegnano un segmento
  assert.doesNotMatch(t, /sparo|Da guardare|In breve/i);                                         // né giocate rare né frasi interpretative
  assert.doesNotMatch(h, /class="legend mu"/); app.ev('OPEN.lgk=true'); assert.match(page('r'), /Ogni meta sta in una sola voce/); app.ev('delete OPEN.lgk');
  // senza mete in difesa la barra della difesa non c'è; con almeno 5 mete niente avviso
  const big = txt(page('r', G({}, Array.from({ length: 6 }, () => pt('O', [E.goal('a', 'b', 'n')])))));
  assert.match(big, /In attacco 100% hold · 6 su 6/); assert.doesNotMatch(big, /In difesa|Pochi casi| 0%/); assert.match(big, /Nessun turnover registrato in 6 mete/);
  assert.match(txt(page('r', G({}, []))), /Ancora nessuna meta/); load(G({ half: 4 })); app.ev("UI.PER='h1';UI.CTX='do'"); assert.match(txt(page('r')), /Nessuna meta in questa selezione/); app.ev("UI.PER='all';UI.CTX='all'");
});

test('Riepilogo: turnover per tipo dal più frequente; il tipo mancante si dichiara e si può completare; «dove» sta in Analisi', APP_ONLY, () => {
  const t = txt(page('r', G()));
  assert.match(t, /Turnover Turnover per meta 0,57 4 in 7 mete Errore di lancio 3 75% Errore di presa 1 25%/); assert.doesNotMatch(t, /Stall out|Centro campo|Completa/);
  const g = G({}, [pt('O', [E.to('c', 'l', 'c'), E.goal('b', 'c', 'n')]), pt('O', [{ t: 'to', p: 'a' }, E.them()]), pt('O', [{ t: 'to', p: 'a', k: 'p' }, E.them()])]), h = page('r', g), u = txt(h);
  assert.match(u, /Errore di lancio 1 50% Errore di presa 1 50% Tipo indicato in 2 su 3\. Le percentuali contano solo quelli\./);
  assert.match(h, /data-a="fill">[^<]*Completa 2 turnover</);                                    // uno senza tipo e posizione, uno senza posizione
});

test('Riepilogo: il riferimento è la media delle altre partite finite della stessa squadra e categoria, e ne servono due', APP_ONLY, () => {
  const six = Array.from({ length: 6 }, () => pt('O', [E.goal('a', 'b', 'n')])), other = (id, o, p) => Object.assign(G({}, p), { id }, o), set = L => { load(G()); app.setS({ roster: ros, games: [G(), ...L], events: [], teams: [], gid: 'g1', tab: 'stats' }); return txt(page('r')); };
  assert.doesNotMatch(set([other('g2', {}, six)]), /altre \d partite/);
  const t = set([other('g2', {}, six), other('g3', {}, null)]);
  assert.match(t, /Media delle altre 2 partite: hold 90%/);                                       // 6 su 6 + 3 su 4 = 9 su 10
  assert.match(t, /Nelle altre 2 partite 0,31 media per meta/);                                    // 4 turnover in 13 mete
  assert.doesNotMatch(t, /altre 2 partite: break/);                                               // le mete in difesa delle altre sono 3: troppo poche
  assert.doesNotMatch(set([other('g2', {}, six), other('g3', { cat: 'M' }, null), other('g4', { team: 't9' }, null), other('g5', { tend: null }, null)]), /altre \d partite/);   // altra categoria, altra squadra, partita aperta
  const L = [G(), other('g2', {}, six), other('g3', {}, null), other('g4', {}, six)]; app.setS({ roster: ros, games: L, events: [], teams: [], gid: 'g1', tab: 'stats', exc: ['g4'] });
  assert.match(txt(page('r')), /Media delle altre 2 partite: hold 90%/);                          // la partita esclusa dai totali non entra nella media
});

test('Riepilogo: i migliori per goal, assist, difese e plus/minus; a pari merito tutti i nomi e la tabella ordinata', APP_ONLY, () => {
  const h = page('r', G());
  assert.match(txt(h), /I migliori #2 Giocatore B Goal 3 #1 Giocatore A Assist 2 #3 Giocatore C Difese 1 #2 Giocatore B Plus\/minus \(goal \+ assist \+ difese − turnover\) \+4/);
  assert.match(h, /data-a="pl" data-v="b"/);                                                      // uno solo: si apre la sua scheda
  const par = page('r', G({}, Array.from({ length: 6 }, () => pt('O', [E.goal('a', 'b', 'n')])))); assert.match(txt(par), /#1 Giocatore A, #2 Giocatore B Plus/); assert.match(par, /data-a="ldr" data-v="pm"/);
});

test('possessi (possNums): un possesso comincia a inizio meta in attacco o con un recupero e finisce con un nostro goal o un nostro turnover; il Callahan è possesso e goal insieme, non un recupero', APP_ONLY, () => {
  const g = mkGame({ id: 'p1', roster: ros, points: [
    pt('O', [E.goal('a', 'b', 'n')]),                                          // 1 possesso, goal
    pt('O', [E.to('a', 'l', 'c'), E.def('b'), E.goal('c', 'b', 'n')]),         // 2 possessi: turnover, poi recupero con difesa e goal
    pt('O', [E.to('c', 'p', 'm'), E.opp(), E.to('d', 'l', 'c'), E.them()]),    // 2 possessi: il primo finito in turnover, il secondo (recupero per errore avversario) pure
    pt('D', [E.pull('a'), E.def('c'), E.goal('b', 'c', 'n')]),                 // 1 possesso (recupero), goal
    pt('D', [E.pull('a'), E.goal('d', null, null)]),                           // Callahan: possesso preso e chiuso nello stesso gesto
    pt('D', [E.pull('a'), E.them()])                                           // nessun possesso nostro
  ] });
  assert.deepEqual(JSON.parse(JSON.stringify(app.call('possNums', g))), { np: 7, go: 4, to: 3, rec: 3, recG: 2, recDf: 2, recOe: 1 });
  assert.deepEqual(app.call('possNums', { points: [] }), { np: 0, go: 0, to: 0, rec: 0, recG: 0, recDf: 0, recOe: 0 });
  assert.deepEqual(JSON.parse(JSON.stringify(app.call('possNums', { points: [pt('O', [E.def('a')])] }))), { np: 1, go: 0, to: 0, rec: 0, recG: 0, recDf: 0, recOe: 0 });   // un recupero mentre abbiamo già il disco (dato incoerente) non crea un possesso
});

test('Riepilogo: andamento con i break segnati, i parziali dei due half e la serie più lunga (da tre mete in su)', APP_ONLY, () => {
  const h = page('r', G()), t = txt(h);
  assert.match(t, /Andamento ▲ break fatto ▼ break subito \[grafico\] Il vantaggio dopo ogni meta: sopra lo zero siamo avanti\./);
  assert.doesNotMatch(t, /1° half|Serie più lunga/); assert.match(txt(page('r', G({ half: 4 }))), /1° half 3–1, 2° half 1–2\./);
  assert.match(txt(page('r', G({}, Array.from({ length: 6 }, () => pt('O', [E.goal('a', 'b', 'n')]))))), /Serie più lunga: 6 mete di fila, dalla 1ª alla 6ª/);
  assert.doesNotMatch(txt(page('r', G({}, [pt('O', [E.goal('a', 'b', 'n')])]))), /Andamento/);   // con una sola meta non c'è un andamento
});

test('Riepilogo: i due half affiancati; in Generali l\'ultima partita e quelle prima; il migliore in verde solo con cinque casi per parte', APP_ONLY, () => {
  const h = page('r', G({ half: 4 }));
  assert.match(txt(h), /I due half 1° half 2° half Mete segnate–subite 3–1 1–2 Hold 75% 3 su 4 – Break – 33% 1 su 3 Turnover per meta 0,75 3 in 4 mete 0,33 1 in 3 mete Il migliore è in verde solo con almeno 5 casi per parte/);
  assert.doesNotMatch(h.slice(h.indexOf('id="peri"')), /class="bst"/);
  assert.doesNotMatch(txt(page('r', G())), /I due half/); load(G({ half: 4 })); app.ev("UI.PER='h1'"); assert.doesNotMatch(txt(page('r')), /I due half/); app.ev("UI.PER='all'");
  const L = (n, w) => Array.from({ length: n }, (_, i) => pt('O', i < w ? [E.goal('a', 'b', 'n')] : [E.to('a', 'l', 'c'), E.them()])), big = page('r', G({ half: 6 }, L(6, 3).concat(L(6, 5)))), s = big.slice(big.indexOf('id="peri"'));
  assert.match(txt(s), /Hold 50% 3 su 6 83% 5 su 6/); assert.equal((s.match(/class="bst"/g) || []).length, 2);   // 6 casi per parte: hold più alto e turnover più bassi, tutti e due nel 2° half
  const g2 = Object.assign(G({}, L(6, 6)), { id: 'g2', name: 'vs Milano' }); app.setS({ roster: ros, games: [G(), g2], events: [], teams: [], gid: null, tab: 'all' }); app.ev("UI.LV='r';S.exc=[]");
  assert.match(txt(app.ev('allHtml()')), /Ultima partita e quelle prima vs Milano Partita prima Ultima partita Hold 75% 3 su 4 100% 6 su 6 Break 33% 1 su 3 – Turnover per meta 0,57 4 in 7 mete 0,00 0 in 6 mete/);
});

test('modalità campo: due interruttori nella card Aspetto, solo su questo dispositivo; «ridotte» spegne anche le animazioni scritte in JavaScript', APP_ONLY, () => {
  app.ev('S.fxr=false;S.hic=false'); const h = app.ev('lookCard()');
  assert.match(h, /Modalità campo/); assert.match(h, /role="switch" aria-checked="false"[^>]*data-a="fld" data-v="fx:1"/); assert.match(h, /role="switch" aria-checked="false"[^>]*data-a="fld" data-v="hc:1"/);
  app.ev('S.fxr=true;S.hic=true'); const h2 = app.ev('lookCard()');
  assert.match(h2, /class="swi on" role="switch" aria-checked="true"[^>]*data-a="fld" data-v="fx:0"/); assert.match(h2, /class="swi on" role="switch" aria-checked="true"[^>]*data-a="fld" data-v="hc:0"/);   // acceso: il tocco lo spegne
  assert.equal(app.ev('RM()'), true); app.ev('S.fxr=false;S.hic=false'); assert.equal(app.ev('RM()'), false);
});

test('modalità campo dalla partita e dimensione del testo: stessi comandi della card Aspetto, tre livelli (0 normale, 1 grande, 2 molto grande), valore sconosciuto = normale', APP_ONLY, () => {
  app.ev('S.tz=0'); let h = app.ev('fieldControls()');
  assert.match(h, /Dimensione del testo/); assert.match(h, /data-v="tz:0" class="on" aria-pressed="true">Normale/); assert.match(h, /data-v="tz:1" class="" aria-pressed="false">Grande/); assert.match(h, /data-v="tz:2" class="" aria-pressed="false">Molto grande/);
  app.ev('S.tz=2'); h = app.ev('fieldControls()'); assert.match(h, /data-v="tz:2" class="on" aria-pressed="true"/); assert.doesNotMatch(h, /data-v="tz:0" class="on"/);
  app.ev('S.tz=7'); h = app.ev('fieldControls()'); assert.match(h, /data-v="tz:0" class="on"/);                                   // valore non valido: normale
  app.ev('S.tz=0'); assert.match(app.ev('lookCard()'), /data-v="tz:1"/);                                                           // la card Aspetto ha gli stessi comandi
  app.ev("UI.SHEET={k:'fldm'}"); const sh = app.ev('sheetHtml()'); assert.match(sh, /Modalità campo/); assert.match(sh, /data-v="fx:1"/); assert.match(sh, /data-v="tz:1"/); assert.match(sh, /data-a="shx">Fatto/); app.ev('UI.SHEET=null');
  assert.equal(app.ev("SHEETKEEP.includes('fld')"), true);   // cambiare un interruttore non chiude il foglio (si vede subito l'effetto)
});

test('barra dei livelli: quattro voci, quella scelta è «on»; una sola barra fissa; filtri in una riga', APP_ONLY, () => {
  const h = page('r', G());
  assert.match(h, /data-a="lv" data-v="r"[^>]*aria-selected="true" class="on">Riepilogo/); for (const [k, l] of [['a', 'Analisi'], ['g', 'Giocatori'], ['m', 'Mete']]) assert.match(h, new RegExp(`data-a="lv" data-v="${k}"[^>]*aria-selected="false" class="">${l}`));
  for (const lv of ['r', 'a', 'g', 'm']) { const x = page(lv); assert.equal((x.match(/class="vbar"/g) || []).length, 1); assert.match(x, /class="card flt"/); assert.match(txt(x), /Filtri nessuno/); }   // la riga dei filtri c'è ovunque, chiusa
  assert.doesNotMatch(h, /data-a="per"/);                                                    // i comandi compaiono solo aprendola
  app.ev('OPEN.filt=true'); assert.match(page('a'), /data-a="per" data-v="h1"/); app.ev('delete OPEN.filt');
  assert.match(page('zz'), /data-v="r"[^>]*aria-selected="true"/);                            // un livello che non c'è più (es. «Dettagli») torna al Riepilogo
});

test('ogni cosa ha una casa: tabella in Giocatori, eventi in Mete, note ed esportazioni nel Riepilogo', APP_ONLY, () => {
  const g = G({ half: 4 }), P = { r: page('r', g), a: page('a'), g: page('g'), m: page('m') }, home = (k, lv) => { for (const x of Object.keys(P)) assert.equal(P[x].includes(k), x === lv, `${k} in ${x}`); };
  home("class='ptab'", 'g'); home('class="recaps"', 'm'); home('data-a="pdf"', 'r'); home('id="gnote"', 'r'); home('id="orig"', 'r'); home('id="lead"', 'r'); home('data-a="lvs"', 'a'); home('data-a="lvg"', 'g'); home('data-a="mf"', 'm');
});

test('Mete: filtro per break, una meta aperta alla volta, tempi e timeout', APP_ONLY, () => {
  let h = page('m', G({ half: 4 }));
  assert.match(txt(h), /Tutte · 7 Break fatti · 1 Break subiti · 1/); assert.equal((h.match(/data-a="mop"/g) || []).length, 7); assert.equal((h.match(/data-a="ed"/g) || []).length, 0);
  assert.match(txt(h), /6 SUBITA 🛡 🔷 zona · disco mai recuperato 4 – 2/); assert.match(txt(h), /3 BREAK SUBITO ⚠ 🏃 🔷 zona · 2 turnover nostri 2 – 1/);
  assert.match(txt(h), /Tempi Durata media di una meta 1:00 Timeout nostri 0 su 2 Timeout loro 0 su 2/);
  app.ev("UI.MF='f'"); h = page('m'); assert.equal((h.match(/data-a="mop"/g) || []).length, 1); assert.match(txt(h), /5 BREAK/);
  app.ev("UI.MF='s'"); h = page('m'); assert.equal((h.match(/data-a="mop"/g) || []).length, 1); assert.match(txt(h), /3 BREAK SUBITO/); app.ev("UI.MF='all'");
  app.ev('UI.MO={n:7,i:2}'); assert.equal(app.ev('recapOpen(G(),null)'), 2); assert.equal(app.ev('recapOpen({points:G().points.concat(G().points[0])},null)'), null); app.ev('UI.MO=null');   // con una meta in più la riga aperta prima non conta
  assert.equal(app.ev("UI.MF='f';lvPoints({...G(),points:G().points.slice(0,2)}).includes('Nessun break fatto')"), true); app.ev("UI.MF='all'");
});

test('Analisi: una sezione alla volta, la prima è Attacco; una sezione sconosciuta torna ad Attacco; Passaggi solo con la registrazione avanzata, Mixed solo nel Mixed', APP_ONLY, () => {
  const h = page('a', G());
  for (const [k, l] of [['at', 'Attacco'], ['di', 'Difesa'], ['to', 'Turnover'], ['zo', 'Zona']]) assert.match(h, new RegExp(`data-a="lvs" data-v="${k}">${l}<`));
  assert.doesNotMatch(h, /data-v="pa"|data-v="mx"/); assert.match(page('a', G({ cat: 'M' })), /data-v="mx">Mixed</);
  load(G()); const at = page('a'), t = txt(at);
  assert.match(at, /<nav class="secx lvc" role="tablist"/); assert.match(at, /class="chip on sm" role="tab" aria-selected="true" data-a="lvs" data-v="at">Attacco/);
  assert.match(t, /Hold 75% 3 su 4 Hold senza turnover 50% 2 su 4 · 67% degli hold Efficienza offensiva 67% 4 su 6 possessi Turnover per meta in attacco 0,75 3 in 4 mete/);
  assert.doesNotMatch(t, /Break 33%/);                                                                        // le altre sezioni non sono qui
  app.ev('OPEN.lga=true'); assert.match(page('a'), /detto anche clean hold/); app.ev('delete OPEN.lga');
  assert.equal(txt(page('a', null, 'xx')), t); assert.equal(txt(page('a', null, 'pa')), t);
});

const ADV = () => G({}, [Object.assign(pt('O', [{ t: 'ps', r: 'b', f: 'a', c: app.call('trkEnc', [100, 500, 300, 500]) }, Object.assign(E.goal('c', 'b', 'n'), { c: app.call('trkEnc', [950, 400]) })]), { ra: 0 })]);

test('Analisi · Difesa, Turnover, Zona: numeri, denominatori e nessun doppione', APP_ONLY, () => {
  load(G({ half: 4 }));
  const di = txt(page('a', null, 'di'));
  assert.match(di, /Dal pull al break Mete partite in difesa 3 Con il disco recuperato 1 33% Break 1 33%/);
  assert.match(di, /Break chance per meta 0,33 1 in 3 mete Break chance convertite 100% 1 su 1 Recuperi trasformati in goal 100% 1 su 1 Difese per meta in difesa 0,33 1 in 3 mete Pull dentro 100% 3 su 3/);
  assert.match(di, /Come recuperiamo il disco Difesa 1 100% Tutte le mete: 1 recupero\./); assert.doesNotMatch(di, /Noi a zona|A zona/);   // il confronto con la zona sta solo in «Zona»
  const to = txt(page('a', null, 'to'));
  assert.match(to, /Nelle mete in attacco 0,75 3 in 4 mete Nelle mete in difesa 0,33 1 in 3 mete Turnover nostri per meta giocata: 4 turnover in 7 mete/);
  assert.match(to, /Come perdiamo il disco Errore di lancio 3 75% Errore di presa 1 25% Dove perdiamo il disco Centro campo 3 75% Zona di meta 1 25%/);
  assert.match(to, /Nei due half 1° half 2° half Turnover per meta 0,75 3 in 4 mete 0,33 1 in 3 mete/);
  const zo = txt(page('a', null, 'zo'));
  assert.match(zo, /Il nostro attacco: contro uomo e contro zona Vs uomo Vs zona Mete giocate 2 2 Hold 100% 2 su 2 50% 1 su 2/); assert.match(zo, /Break 100% 1 su 1 0% 0 su 2/); assert.match(zo, /Dischi recuperati per meta 1,00 1 in 1 meta 0,00 0 in 2 mete/);
  assert.match(zo, /solo con almeno 5 casi per parte/); assert.doesNotMatch(page('a', null, 'zo'), /class="bst"/); assert.equal((zo.match(/Il nostro attacco/g) || []).length, 1);
  const noZ = G({}, G().points.map(p => { const q = JSON.parse(JSON.stringify(p)); delete q.z; return q; }));
  assert.match(txt(page('a', noZ, 'zo')), /Nessuna meta segnata come “Zona”/);
});

test('Analisi · Passaggi: la mappa del campo è già aperta quando si avvia l\'app; il play-by-play si apre a richiesta', APP_ONLY, () => {
  assert.deepEqual(JSON.parse(loadApp().ev('JSON.stringify(OPEN)')), { anhm: true });
});

test('Analisi · Passaggi: schede di squadra e mappe; la tabella dei passaggi è un gruppo di colonne in Giocatori', APP_ONLY, () => {
  const h = page('a', ADV(), 'pa'); assert.match(h, /data-v="pa">Passaggi</); assert.match(txt(h), /Passaggi registrati in 1 meta su 1 · 1 possesso su 1 Lanci completati 100% 2 su 2/); assert.match(txt(h), /Heat map/); assert.doesNotMatch(txt(h), /Chi vuoi confrontare/);
  const g = page('g', ADV()); assert.match(g, /data-a="tbc" data-v="t"[^>]*>Passaggi</); assert.doesNotMatch(page('g', G()), /data-a="tbc" data-v="t"/);
  load(ADV()); app.ev("UI.TB='t'"); assert.match(page('g'), /data-v='p:tc'/); app.ev("UI.TB='p'");
});

test('Giocatori: Tabella, Confronto e Linee; Coppie solo in Generali; gli eventi «non ricordo» spiegati', APP_ONLY, () => {
  const h = page('g', G()); for (const [k, l] of [['ta', 'Tabella'], ['cp', 'Confronto'], ['ln', 'Linee']]) assert.match(h, new RegExp(`data-a="lvg" data-v="${k}">${l}<`)); assert.doesNotMatch(h, /data-v="co"/);
  app.ev("UI.LVG='cp'"); assert.match(txt(page('g')), /Chi vuoi confrontare\?/); app.ev("UI.LVG='ln'"); assert.match(txt(page('g')), /In attacco Giocatore A · Giocatore B · Giocatore C · Giocatore D 75% hold · 3 su 4/); app.ev("UI.LVG='ta'");
  assert.doesNotMatch(txt(h), /non ricordo/); assert.match(txt(page('g', G({}, [pt('O', [{ t: 'to', p: null }, E.goal('unk', 'unk', 'n')])]))), /Non assegnati a un giocatore \(«non ricordo»\): goal 1 · assist 1/);
});

test('filtri: una riga con ciò che è attivo e «Azzera»; si apre per cambiarli; valgono in tutti i livelli', APP_ONLY, () => {
  load(G({ half: 4 }));
  assert.match(txt(page('r')), /Filtri nessuno/); assert.doesNotMatch(page('r'), /data-a="fclr"/);
  app.ev("UI.PER='h1'"); let h = page('r'); assert.match(txt(h), /Filtri 1° half/); assert.match(h, /data-a="fclr"/);
  assert.match(txt(h), /hold · 3 su 4/); assert.doesNotMatch(txt(h), /In difesa/);                       // il Riepilogo rispetta il filtro: solo le prime 4 mete, tutte in attacco
  assert.match(txt(page('m')), /Tutte · 4/);
  app.ev("UI.CTX='az'"); for (const lv of ['a', 'g', 'm']) assert.match(txt(page(lv)), /Filtri 1° half · attacco vs zona/, lv); assert.match(txt(page('m')), /Tutte · 2/);
  app.ev('OPEN.filt=true'); h = page('g'); assert.match(h, /data-a="per"/); assert.match(h, /data-a="ctx" data-v="az"/); assert.match(h, /data-a="fclr">Azzera</); app.ev('delete OPEN.filt');
  app.ev("UI.PER='all';UI.CTX='all'");
});

test('tabelle dei giocatori: colonne a gruppi, il primo è il conto del plus/minus; «Tutte» le mette in fila; nessuna riga persa', APP_ONLY, () => {
  load(G({ half: 4 })); const cols = h => [...h.matchAll(/<button class='stx tdb' data-a='sort' data-v='(\w+)'/g)].map(m => m[1]), of = (tb, gen) => { app.ev(`UI.TB='${tb}'`); return cols(app.ev(`ptable(G(),true,${!!gen})`)); };
  assert.deepEqual(of('p'), ['name', 'pt', 'g', 'a', 'df', 'to', 'pm']); assert.deepEqual(of('i'), ['name', 'pt', 'pa', 'pd', 'hp', 'bp']); assert.deepEqual(of('i', true), ['name', 'pt', 'pa', 'pd', 'hp', 'bp', 'mpg']); assert.deepEqual(of('r'), ['name', 'ga', 'gam', 'st', 'sk', 'pl']);
  const all = of('x', true); for (const k of ['p', 'i', 'r']) for (const c of of(k, true)) assert.ok(all.includes(c), c + ' è in Tutte');
  assert.ok(!['sp', 'tf', 'sd', 'cal'].some(k => all.includes(k)), 'sparo, tuffo, stall e Callahan non sono colonne');
  const h = (app.ev("UI.TB='p'"), app.ev('ptable(G(),true,false)')); assert.equal((h.match(/<tr>/g) || []).length, 1 + app.ev('stats(G()).filter(r=>r.pt).length'));   // intestazione + una riga per ogni giocatore che ha giocato
  app.ev("OPEN.leg=true;UI.TB='r'"); const lg = txt(app.ev('ptable(G(),true,false)')); app.ev('delete OPEN.leg'); assert.match(lg, /ogni 10 mete/); assert.doesNotMatch(lg, /TO = turnover/);   // la legenda spiega solo le colonne che si vedono
  app.ev("UI.TB='r'"); const row = app.ev('ptable(G(),true,false)').split('<tr>').find(r => r.includes("data-v='b'")); assert.match(txt(row), /Giocatore B 4 5,7 /);   // 3 goal e 1 assist in 7 mete = 5,7 ogni 10 mete
  // cambiando gruppo, un ordine su una colonna che non si vede più si toglie
  app.ev('UI.SORT={k:"gam",d:-1}'); assert.match(app.ev('ptable(G(),true,false)'), /aria-sort='descending'><button class='stx tdb' data-a='sort' data-v='gam'/);
  app.ev("tbSet('p')"); assert.equal(app.ev('UI.SORT.k'), null); app.ev("UI.SORT={k:'name',d:1};tbSet('i')"); assert.equal(app.ev('UI.SORT.k'), 'name'); app.ev("UI.SORT={k:null,d:-1};UI.TB='p'");
});

test('statistiche generali: stessi quattro livelli; l\'ultimo è lo Storico, con partite, eventi, avversari e confronto', APP_ONLY, () => {
  const g1 = G(), g2 = Object.assign(G(), { id: 'g2', name: 'vs Milano' });
  app.setS({ roster: ros, games: [g1, g2], events: [], teams: [], gid: null, tab: 'all' }); app.ev("UI.PER='all';UI.CTX='all';UI.LV='r';S.exc=[]");
  let t = txt(app.ev('allHtml()')); assert.match(t, /Storico/); assert.match(t, /2 partite · 2 vinte · 0 perse/); assert.match(t, /Come nascono le mete/); assert.match(t, /hold · 6 su 8/); assert.match(t, /Partita per partita/); assert.doesNotMatch(t, /altre \d partite/);
  app.ev("UI.LV='a'"); t = txt(app.ev('allHtml()')); assert.match(t, /Hold 75% 6 su 8/); assert.doesNotMatch(t, /Partita per partita/);
  app.ev("UI.LV='g'"); assert.match(app.ev('allHtml()'), /data-a="lvg" data-v="co">Coppie</);
  app.ev("UI.LV='m'"); const h = app.ev('allHtml()'); t = txt(h); assert.match(t, /2\. vs Milano 20\/10\/2026 4–3 75% 3 su 4 33% 1 su 3 0,57 1\. vs Torino/); assert.match(h, /data-a="opg" data-r="s" data-v="g2"/);   // dalla più recente; il tocco apre le statistiche della partita
  assert.doesNotMatch(h, /data-v="ev">|data-v="ve">/);                                         // nessun evento, nessun vento: le voci vuote non ci sono
  app.ev("UI.LVM='av'"); assert.match(txt(app.ev('allHtml()')), /V–P Mete Hold Break/); app.ev("UI.LVM='pa';UI.LV='r'");
});
