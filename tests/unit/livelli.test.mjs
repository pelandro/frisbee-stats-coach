// Statistiche su tre livelli (js/27h-statistiche-livelli.js): Riepilogo, Analisi, Dettagli. Numeri calcolati a mano su una partita piccola, denominatori,
// avvisi di campione piccolo, confronto uomo/zona, andamento, segnalazioni, sezioni dell'analisi e fatto che «Dettagli» sia la pagina di sempre.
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
const load = g => { app.setS({ roster: ros, games: [g], events: [], teams: [], gid: g.id, tab: 'stats' }); app.ev("UI.PER='all';UI.CTX='all';UI.LV='r';UI.LVS='at';UI.LVI={};Object.keys(OPEN).forEach(k=>delete OPEN[k])"); };
const page = (lv, g = null, sec = null) => { if (g) load(g); app.ev(`UI.LV='${lv}'`); if (sec) app.ev(`UI.LVS='${sec}'`); return app.ev('statsHtml(G())'); };
const txt = h => h.replace(/<svg[\s\S]*?<\/svg>/g, '[grafico]').replace(/<(br|\/div|\/tr|\/h2|\/p|\/button|\/small)[^>]*>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

test('Riepilogo: tre domande (attacco, difesa, dove perdiamo efficienza), ogni tessera col suo denominatore, calcolata a mano; niente barre', APP_ONLY, () => {
  const t = txt(page('r', G()));
  assert.match(t, /Come abbiamo attaccato\? Hold 75% 3 su 4 Clean hold 67% 2 su 3 Efficienza offensiva 67% 4 su 6/);   // 3 hold su 4 · 2 puliti su 3 · 4 goal su 6 possessi (4 a inizio meta + il Callahan della meta 2 + il recupero della meta 5)
  assert.match(t, /Come abbiamo difeso\? Break 33% 1 su 3 Break chance convertite 100% 1 su 1 Recuperi trasformati in goal 100% 1 su 1/);
  assert.match(t, /Dove abbiamo perso efficienza\? Possessi non convertiti 2 su 6 possessi nostri Mete con recupero non segnate 0 su 1 mete in difesa con un recupero/);
  assert.match(t, /4 mete in attacco · 6 possessi nostri, 4 chiusi in goal/); assert.match(t, /3 mete in difesa · 1 recupero del disco \(1 per difesa, 0 per errore avversario\)\. Difese 1\./); assert.doesNotMatch(t, /tuffo|Callahan|sparo/i);   // giocate rare: non nel Riepilogo/
  assert.ok(t.indexOf('Come abbiamo attaccato?') < t.indexOf('Come abbiamo difeso?') && t.indexOf('Come abbiamo difeso?') < t.indexOf('Dove abbiamo perso efficienza?'));
  const h = page('r'); assert.equal((h.match(/class="kt"/g) || []).length, 11); assert.doesNotMatch(h, /class="kpi"|class="bar"/);   // 3 + 3 + 2 tessere + 3 di «dove perdiamo il disco»
  assert.doesNotMatch(t, /Numeri chiave|Turnover per meta 0,57|Difese per meta 0,14/);                                         // «per meta» sono ora in Analisi (Attacco, Difesa, Turnover)
  // le definizioni stanno nelle legende, che si aprono con il tasto di sempre
  assert.doesNotMatch(h, /class='legend mu'|class="legend mu"/); app.ev('OPEN.lgk=true'); assert.match(page('r'), /Efficienza offensiva = possessi nostri chiusi in goal/); app.ev('delete OPEN.lgk');
  app.ev('OPEN.lgd=true'); assert.match(page('r'), /Recuperi trasformati in goal = di tutti i dischi recuperati/); app.ev('delete OPEN.lgd');
});

test('Riepilogo: tipi di turnover (con le percentuali) e «dove» in una riga che si apre; tutte le informazioni di prima restano in Analisi', APP_ONLY, () => {
  const t = txt(page('r', G()));
  assert.match(t, /Turnover per tipo Turnover Sul totale \(4\) Lancio 3 75% Intercetto 0 0% Presa 1 25% Stall out 0 0%/);
  assert.match(t, /Dove perdiamo il disco Centro campo 3 75% dei turnover Zona di meta 1 25% dei turnover Non indicato 0 0% dei turnover/);   // sempre visibile, non in una riga che si apre
  assert.doesNotMatch(page('r'), /data-v="rsL"/);
  // «per meta» e le altre percentuali complete restano accessibili nell'Analisi
  assert.match(txt(page('a', null, 'at')), /Turnover per meta in attacco/); assert.match(txt(page('a', null, 'di')), /Difese per meta in difesa/); assert.match(txt(page('a', null, 'to')), /Turnover per meta 0,57/);
});

test('Riepilogo: il campione è sempre scritto («x su N», «in N mete»), nessuna etichetta; senza dati «–» e «nessun dato», mai 0 %; sotto 5 mete compare l\'avviso del campione', APP_ONLY, () => {
  const h = page('r', G());
  assert.match(h, /3 su 4/); assert.match(h, /4 su 6/); assert.match(txt(h), /Pochi dati: 4 mete in attacco \(meno di 5\)/); assert.match(txt(h), /Pochi dati: 3 mete in difesa \(meno di 5\)/);
  const big = G({}, Array.from({ length: 6 }, () => pt('O', [E.goal('a', 'b', 'n')])));
  const tb = txt(page('r', big));
  assert.match(tb, /Hold 100% 6 su 6 Clean hold 100% 6 su 6 Efficienza offensiva 100% 6 su 6/); assert.match(tb, /Break – nessun dato Break chance convertite – nessun dato Recuperi trasformati in goal – nessun dato/);   // nessuna meta in difesa
  assert.doesNotMatch(tb, /Break 0%|Pochi dati: \d+ mete in attacco/);                                                         // 6 mete: campione sufficiente
  assert.match(tb, /Mete con recupero non segnate – nessun dato/); assert.match(tb, /Nessun turnover registrato/);
});

test('Riepilogo: contro uomo / contro zona dentro attacco e difesa, in una riga che si apre, con numeri, denominatori e un solo avviso sul campione per parte', APP_ONLY, () => {
  const t0 = txt(page('r', G()));
  assert.match(t0, /Contro uomo e contro zona/); assert.match(t0, /A uomo e a zona/); assert.doesNotMatch(t0, /Vs uomo/);              // chiusi di base
  app.ev('OPEN.rsA=true;OPEN.rsD=true'); const t = txt(page('r'));
  assert.match(t, /Il nostro attacco Vs uomo Vs zona Mete in attacco 2 2 Turnover nostri per meta 0,50 1 in 2 mete 1,00 2 in 2 mete Hold 2\/2 100% 1\/2 50%/);
  assert.match(t, /La nostra difesa A uomo A zona Mete in difesa 1 2 Turnover avversari causati per meta 1,00 1 in 1 meta 0,00 0 in 2 mete Break 1\/1 100% 0\/2 0%/);
  assert.equal((t.match(/Meno di 5 mete in una delle due colonne/g) || []).length, 2);                                           // uno per attacco e uno per difesa
  assert.ok(t.indexOf('Il nostro attacco') < t.indexOf('Come abbiamo difeso?') && t.indexOf('La nostra difesa') > t.indexOf('Come abbiamo difeso?'));
  assert.doesNotMatch(t, /Contro zona o contro uomo\?/);
  // senza mete «a zona» il confronto non c'è (e il perché si legge nella sezione Zona)
  const noZ = G({}, G().points.map(p => { const q = JSON.parse(JSON.stringify(p)); delete q.z; return q; }));
  assert.doesNotMatch(txt(page('r', noZ)), /Contro uomo e contro zona|A uomo e a zona/); assert.match(txt(page('a', null, 'zo')), /Nessuna meta segnata come “Zona”/);
  app.ev('delete OPEN.rsA;delete OPEN.rsD');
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

test('Riepilogo: andamento (differenza punti, serie più lunghe, parziali dei due half) con numeri', APP_ONLY, () => {
  const t = txt(page('r', G()));
  assert.match(t, /Andamento della partita Differenza punti dopo ogni meta \[grafico\] Noi 4 · Loro 3 dopo 7 mete/);   // 1 N, 2 N, 3 L, 4 N, 5 N, 6 L, 7 L
  assert.match(t, /Serie più lunghe: 2 mete segnate di fila \(dalla 1ª alla 2ª\) · 2 subite di fila \(dalla 6ª alla 7ª\)/);
  assert.doesNotMatch(t, /1° half \d/);                                                      // senza half niente parziali
  const t2 = txt(page('r', G({ half: 4 })));
  assert.match(t2, /1° half 3–1 · 2° half 1–2/);                                             // mete 1-4: N N L N; mete 5-7: N L L
  assert.match(page('r'), /stroke-dasharray/);                                              // la linea dell'half
  const one = txt(page('r', G({}, [pt('O', [E.goal('a', 'b', 'n')])]))); assert.doesNotMatch(one, /Andamento della partita/);   // con una sola meta non c'è un andamento
});

test('Riepilogo: niente «Da guardare» né frasi di confronto; i link all\'Analisi non ci sono più', APP_ONLY, () => {
  const h = page('r', G({ half: 4 }));
  assert.doesNotMatch(txt(h), /Da guardare|Sono confronti fra i numeri/); assert.doesNotMatch(h, /data-a="lvgo"/);
});

test('Riepilogo: «Cosa è cambiato» confronta i due half con i valori, i denominatori e la differenza, dalla variazione più grande', APP_ONLY, () => {
  const P = [pt('O', [E.goal('a', 'b', 'n')]), pt('O', [E.goal('a', 'b', 'n')]), pt('D', [E.pull('a'), E.goal('b', 'a', 'n')]), pt('D', [E.pull('a'), E.them()]),
    pt('O', [E.to('a', 'l', 'c'), E.them()]), pt('O', [E.goal('a', 'b', 'n')]), pt('D', [E.pull('a'), E.them()]), pt('D', [E.pull('a'), E.them()])];
  const t = txt(page('r', G({ half: 4 }, P)));
  assert.match(t, /Cosa è cambiato Break ▼ −50 punti · peggio 1° half 50% 1 su 2 → 2° half 0% 0 su 2 Turnover per meta ▲ \+0,25 · peggio 1° half 0,00 0 in 4 mete → 2° half 0,25 1 in 4 mete Hold ▼ −50 punti · peggio 1° half 100% 2 su 2 → 2° half 50% 1 su 2/);
  assert.match(t, /1° half: 4 mete · 2° half: 4 mete/);
  // senza half, o con un periodo vuoto, la scheda non c'è; col filtro di periodo nemmeno
  assert.doesNotMatch(txt(page('r', G())), /Cosa è cambiato/);
  load(G({ half: 4 }, P)); app.ev("UI.PER='h1'"); assert.doesNotMatch(txt(page('r')), /Cosa è cambiato/); app.ev("UI.PER='all'");
});

test('Riepilogo generale: «Cosa è cambiato» confronta l\'ultima partita con quelle prima', APP_ONLY, () => {
  const g1 = G(), g2 = Object.assign(G({}, Array.from({ length: 6 }, () => pt('O', [E.goal('a', 'b', 'n')]))), { id: 'g2', name: 'vs Milano' });
  app.setS({ roster: ros, games: [g1, g2], events: [], teams: [], gid: null, tab: 'all' }); app.ev("UI.PER='all';UI.CTX='all';UI.LV='r';S.exc=[]");
  const t = txt(app.ev('allHtml()'));
  assert.match(t, /Cosa è cambiato Turnover per meta ▼ −0,57 · meglio Partita prima 0,57 4 in 7 mete → Ultima partita 0,00 0 in 6 mete Hold ▲ \+25 punti · meglio Partita prima 75% 3 su 4 → Ultima partita 100% 6 su 6/); assert.match(t, /Partita prima: 7 mete · Ultima partita: 6 mete/);
  app.ev("UI.LV='r'");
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

test('barra dei livelli: tre voci, quella scelta è «on»; una sola barra fissa; filtri in una riga', APP_ONLY, () => {
  const h = page('r', G());
  assert.match(h, /data-a="lv" data-v="r"[^>]*aria-selected="true" class="on">Riepilogo/); assert.match(h, /data-a="lv" data-v="a"[^>]*aria-selected="false" class="">Analisi/); assert.match(h, /data-a="lv" data-v="d"[^>]*>Dettagli/);
  for (const lv of ['r', 'a', 'd']) { const x = page(lv); assert.equal((x.match(/class="vbar"/g) || []).length, 1); assert.match(x, /class="card flt"/); assert.match(txt(x), /Filtri nessuno/); }   // la riga dei filtri c'è ovunque, chiusa
  assert.doesNotMatch(h, /data-a="per"/);                                                    // i comandi compaiono solo aprendola
  app.ev('OPEN.filt=true'); assert.match(page('a'), /data-a="per" data-v="h1"/); app.ev('delete OPEN.filt');
  assert.match(page('a'), /data-v="a"[^>]*aria-selected="true" class="on">Analisi/);
});

test('Dettagli: tabelle complete, cronologia, esportazioni; Riepilogo e Analisi non hanno tabelle per giocatore, cronologia né esportazioni', APP_ONLY, () => {
  const d = page('d', G());
  for (const k of ['id="sqh"', 'id="plh"', 'class=\'ptab\'', 'Recap per meta', 'data-a="view"', 'Esporta', 'data-a="pdf"']) assert.ok(d.includes(k), 'Dettagli contiene ' + k);
  for (const lv of ['r', 'a']) { const h = page(lv); for (const k of ['Recap per meta', 'data-a="pdf"', 'id="exh"', "class='ptab'"]) assert.ok(!h.includes(k), lv + ' non contiene ' + k); }
  assert.ok(page('r').length < d.length * 0.8, 'il Riepilogo è più corto del Dettagli');   // il Riepilogo non cresce con i giocatori (tabelle, cronologia): resta la lettura in breve
});

test('Dettagli: «Statistiche avanzate» è un interruttore (role switch), non una scelta Base/Avanzate', APP_ONLY, () => {
  app.ev('UI.SHOWX=false'); const off = page('d', G());
  assert.match(off, /class="swi" role="switch" aria-checked="false"[^>]*data-a="view" data-v="t"/); assert.doesNotMatch(off, /aria-label="Vista statistiche"|>Base<\/button>/);
  assert.doesNotMatch(off, /Avanzate · passaggi per giocatore/);
  app.ev('UI.SHOWX=true'); const on = page('d'); assert.match(on, /class="swi on" role="switch" aria-checked="true"/); assert.match(on, /Avanzate · passaggi per giocatore/); assert.match(on, /Nessun passaggio registrato: compaiono per le partite in registrazione avanzata/);   // partita semplice: l'interruttore dice cosa serve
  app.ev('UI.SHOWX=false');
});

test('ogni numero ha una casa: le tessere e i confronti non si ripetono in Dettagli, e Dettagli non ripete ciò che sta in Analisi', APP_ONLY, () => {
  const d = page('d', G()); app.ev('UI.SHOWX=true'); const da = page('d');
  for (const x of [d, da]) { assert.doesNotMatch(x, /class="kt"|class="kpi"/); assert.doesNotMatch(x, /Contro zona|Confronto completo|Turnover per zona di campo|Heat map|Passaggi di squadra|Confronto giocatori|Cosa è cambiato|Andamento della partita/); }
  assert.match(txt(d), /Squadra \[grafico\] Mete giocate 7 4 in attacco · 3 in difesa Break chance 1 avute su 3 mete in difesa Turnover 4 lancio 3 · presa 1/);   // il quadro dei conteggi resta
  assert.match(da, /Avanzate · passaggi per giocatore/);
  app.ev('UI.SHOWX=false');
  // Analisi non ripete le tabelle: i giocatori sono nel confronto, la tabella completa è in Dettagli
  assert.doesNotMatch(page('a', null, 'gi'), /class='ptab'/);
});

test('Analisi: una sezione alla volta, in una barra scorrevole, la prima è Attacco; una sezione sconosciuta torna ad Attacco; Passaggi solo con la registrazione avanzata (Giocatori c\'è sempre)', APP_ONLY, () => {
  const h = page('a', G());
  for (const [k, l] of [['at', 'Attacco'], ['di', 'Difesa'], ['zo', 'Zona'], ['to', 'Turnover']]) assert.match(h, new RegExp(`data-a="lvs" data-v="${k}">${l}<`));
  assert.match(h, /data-v="gi"/); assert.doesNotMatch(h, /data-v="pa"/);   // partita semplice: il confronto fra giocatori c'è (goal, assist, difese, turnover), i Passaggi no
  app.ev("UI.LVS='pa'"); assert.match(txt(app.ev('statsHtml(G())')), /Hold/);   // sezione non disponibile: si torna ad Attacco
  assert.match(h, /<nav class="secx lvc"/); assert.match(h, /class="chip on sm" role="tab" aria-selected="true" data-a="lvs" data-v="at">Attacco/);
  const t = txt(h);
  assert.match(t, /Hold 75% 3 su 4 Clean hold sugli hold 67% 2 su 3 Clean hold sulle mete in attacco 50% 2 su 4 Turnover per meta in attacco 0,75 3 in 4 mete/);   // c, d, a nelle 4 mete in attacco
  assert.doesNotMatch(t, /Break 33%/);                                                                        // le altre sezioni non sono qui
  app.ev('OPEN.lga=true'); assert.match(page('a'), /stessi goal, denominatore diverso/); app.ev('delete OPEN.lga');   // la legenda distingue le due «clean hold»
  assert.equal(txt(page('a', null, 'xx')), t);
});

test('Analisi: con la registrazione avanzata compaiono Giocatori e Passaggi', APP_ONLY, () => {
  assert.match(page('a', G({}, [Object.assign(pt('O', [{ t: 'ps', r: 'b', f: 'a', c: app.call('trkEnc', [100, 500, 300, 500]) }, Object.assign(E.goal('c', 'b', 'n'), { c: app.call('trkEnc', [950, 400]) })]), { ra: 0 })])), /data-v="gi">Giocatori<[\s\S]*data-v="pa">Passaggi</);
});

test('Analisi · Difesa, Turnover, Zona, Giocatori: numeri, denominatori e nessun doppione', APP_ONLY, () => {
  load(G({ half: 4 }));
  const di = txt(page('a', null, 'di'));
  assert.match(di, /Break 33% 1 su 3 Break chance convertite 100% 1 su 1 Break chance convertite per meta 100% 1 su 1 Break chance per meta 0,33 1 in 3 mete Pull dentro 100% 3 su 3 Difese per meta in difesa 0,33 1 in 3 mete/);
  assert.match(di, /Difese 1 \(tuffo 0 · stall out 0\) · errori avversari 0/);
  assert.doesNotMatch(di, /Contro zona|Noi a zona|A zona/);                                   // il confronto con la zona sta solo in «Zona»
  const to = txt(page('a', null, 'to'));
  assert.match(to, /Turnover per meta 0,57 4 in 7 mete Per tipo Turnover Sul totale \(4\) Lancio 3 75% Intercetto 0 0% Presa 1 25% Stall out 0 0%/);
  assert.match(to, /Turnover per zona di campo Centro campo 3 75% Zona di meta 1 25% Non indicato 0 0%/);
  assert.match(to, /Nei due half 1° half 2° half Turnover per meta 0,75 3 in 4 mete 0,33 1 in 3 mete/); assert.match(to, /Meno di 5 mete in un half/);
  const zo = txt(page('a', null, 'zo'));
  assert.match(zo, /Meno di 5 mete in un confronto/);
  assert.match(zo, /Turnover avversari causati per meta \(difese \+ errori avversari\) 1,00 0,00/);   // la riga dei turnover avversari è nel confronto completo
  assert.equal((zo.match(/Il nostro attacco: contro uomo e contro zona/g) || []).length, 1);          // un solo confronto per l'attacco e uno per la difesa
  const gi = page('a', G({}, [Object.assign(pt('O', [{ t: 'ps', r: 'b', f: 'a', c: app.call('trkEnc', [100, 500, 300, 500]) }, Object.assign(E.goal('c', 'b', 'n'), { c: app.call('trkEnc', [950, 400]) })]), { ra: 0 })]), 'gi'); assert.match(txt(gi), /Confronto giocatori/); assert.match(txt(gi), /Tabella completa per giocatore: Dettagli/); assert.doesNotMatch(gi, /class='ptab'/);
  assert.match(gi, /data-v='ancp' aria-expanded="true"/);                                      // la prima volta il confronto è già aperto
  const noZ = G({}, G().points.map(p => { const q = JSON.parse(JSON.stringify(p)); delete q.z; return q; }));
  assert.match(txt(page('a', noZ, 'zo')), /Nessuna meta segnata come “Zona”/);
});

test('Analisi · Passaggi: senza passaggi dice come averli; con passaggi schede di squadra e mappe (la heat map già aperta); la tabella per giocatore resta in Dettagli', APP_ONLY, () => {
  assert.doesNotMatch(page('a', G(), 'pa'), /data-v="pa"|Passaggi di squadra|Nessun passaggio registrato/);   // partita semplice: la voce non c'è
  const c = a => app.call('trkEnc', a);
  const adv = G({}, [Object.assign(pt('O', [{ t: 'ps', r: 'b', f: 'a', c: c([100, 500, 300, 500]) }, Object.assign(E.goal('c', 'b', 'n'), { c: c([950, 400]) })]), { ra: 0 })]);
  const h = page('a', adv, 'pa'); assert.match(txt(h), /Passaggi di squadra/); assert.match(txt(h), /Lanci completati/); assert.doesNotMatch(txt(h), /Nessun passaggio registrato/);
  assert.match(h, /data-v='anhm' aria-expanded="true"/); assert.match(txt(h), /Heat map/); assert.doesNotMatch(txt(h), /Confronto giocatori/);   // il confronto è in «Giocatori»
  app.ev('UI.SHOWX=true'); const d = txt(page('d')); assert.match(d, /passaggi per giocatore/); assert.doesNotMatch(d, /Heat map|Passaggi di squadra/); app.ev('UI.SHOWX=false');
});

test('filtri: una riga con ciò che è attivo e «Azzera»; si apre per cambiarli; valgono in tutti e tre i livelli', APP_ONLY, () => {
  load(G({ half: 4 }));
  assert.match(txt(page('r')), /Filtri nessuno/); assert.doesNotMatch(page('r'), /data-a="fclr"/);
  app.ev("UI.PER='h1'"); let h = page('r'); assert.match(txt(h), /Filtri 1° half/); assert.match(h, /data-a="fclr"/);
  assert.match(txt(h), /4 mete in attacco/); assert.match(txt(h), /0 mete in difesa/);                                                    // il Riepilogo rispetta il filtro: solo le prime 4 mete
  app.ev("UI.CTX='az'"); h = page('a'); assert.match(txt(h), /Filtri 1° half · attacco vs zona/);
  assert.match(page('d'), /Filtri/); assert.match(txt(page('d')), /Filtri 1° half · attacco vs zona/);
  app.ev('OPEN.filt=true'); h = page('d'); assert.match(h, /data-a="per"/); assert.match(h, /data-a="ctx" data-v="az"/); assert.match(txt(h), /I filtri valgono per tutte le statistiche/); app.ev('delete OPEN.filt');
  assert.match(h, /data-a="fclr">Azzera</); 
  app.ev("UI.PER='all';UI.CTX='all'");
});

test('tabelle dei giocatori: tutte le colonne sempre visibili (niente «Altre colonne»), senza sparo/tuffo/stall/Callahan; G+A/meta accanto a G+A e Mete/partita solo nelle generali; nessuna riga persa', APP_ONLY, () => {
  load(G({ half: 4 })); const cols = h => [...h.matchAll(/<button class='stx tdb' data-a='sort' data-v='(\w+)'/g)].map(m => m[1]);
  let h = app.ev('ptable(G(),true,false)'), c = cols(h);
  assert.deepEqual(c, ['name', 'pt', 'pm', 'g', 'a', 'to', 'df', 'ga', 'gam', 'pa', 'pd', 'hp', 'bp', 'st', 'sk', 'pl']);        // una sola tabella: prima le colonne più utili
  assert.doesNotMatch(h, /Altre colonne|Meno colonne|class='cx|cxw|xall|cxb/);
  assert.ok(!['sp', 'tf', 'sd', 'cal'].some(k => c.includes(k)), 'sparo, tuffo, stall e Callahan non sono colonne');
  assert.deepEqual(cols(app.ev('ptable(G(),true,true)')), c.concat(['mpg']));                             // generali: anche Mete/partita
  app.ev('OPEN.leg=true'); const lg = txt(app.ev('ptable(G(),true,false)')); app.ev('delete OPEN.leg'); assert.match(lg, /G\+A\/meta = goal \+ assist per meta giocata/); assert.doesNotMatch(lg, /Sp = assist di sparo|Tf =|Stall =|Callahan =/);
  app.ev('UI.SORT={k:"gam",d:-1}'); assert.match(app.ev('ptable(G(),true,false)'), /<th class='thc sorted' aria-sort='descending'><button class='stx tdb' data-a='sort' data-v='gam' title='Goal più assist per meta giocata' aria-label='G\+A\/meta: Goal più assist per meta giocata'>G\+A\/meta ▼/); app.ev('UI.SORT={k:null,d:-1}');
  assert.equal((h.match(/<tr>/g) || []).length, 1 + app.ev('stats(G()).filter(r=>r.pt).length'));                      // intestazione + una riga per ogni giocatore che ha giocato
});

test('statistiche generali: stessi tre livelli, con l\'andamento delle partite nel Riepilogo e le tabelle per evento e avversario in Dettagli', APP_ONLY, () => {
  const g1 = G(), g2 = Object.assign(G(), { id: 'g2', name: 'vs Milano' });
  app.setS({ roster: ros, games: [g1, g2], events: [], teams: [], gid: null, tab: 'all' }); app.ev("UI.PER='all';UI.CTX='all';UI.LV='r';S.exc=[]");
  let t = txt(app.ev('allHtml()')); assert.match(t, /2 partite/); assert.match(t, /Hold 75% 6 su 8/); assert.match(t, /8 mete in attacco/); assert.match(t, /6 mete in difesa/); assert.match(t, /Andamento partite/);
  app.ev("UI.LV='a'"); t = txt(app.ev('allHtml()')); assert.match(t, /Hold 75% 6 su 8/); assert.doesNotMatch(t, /Per avversario/);
  app.ev("UI.LV='d'"); t = txt(app.ev('allHtml()')); assert.match(t, /Per avversario/); assert.match(t, /Per giocatore/); assert.doesNotMatch(t, /Andamento partite/);   // l'andamento sta solo nel Riepilogo
  app.ev("UI.LV='r'");
});
