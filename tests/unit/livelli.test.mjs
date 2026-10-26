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
const load = g => { app.setS({ roster: ros, games: [g], events: [], teams: [], gid: g.id, tab: 'stats' }); app.ev("UI.PER='all';UI.CTX='all';UI.LV='r';UI.LVS='at';Object.keys(OPEN).forEach(k=>delete OPEN[k])"); };
const page = (lv, g = null, sec = null) => { if (g) load(g); app.ev(`UI.LV='${lv}'`); if (sec) app.ev(`UI.LVS='${sec}'`); return app.ev('statsHtml(G())'); };
const txt = h => h.replace(/<svg[\s\S]*?<\/svg>/g, '[grafico]').replace(/<(br|\/div|\/tr|\/h2|\/p|\/button|\/small)[^>]*>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

test('Riepilogo: sei numeri chiave con il loro denominatore, calcolati a mano', APP_ONLY, () => {
  const t = txt(page('r', G()));
  assert.match(t, /Hold mete segnate partendo in attacco 75% 3 su 4/);                       // 1, 2, 4 su 4 mete in attacco
  assert.match(t, /Break mete segnate partendo in difesa 33% 1 su 3/);                       // meta 5 su 3 mete in difesa
  assert.match(t, /Clean hold hold senza turnover 67% 2 su 3/);                              // 1 e 4 sui 3 hold
  assert.match(t, /Break chance convertite .* 100% 1 su 1/);                                 // una difesa (meta 5) → un break
  assert.match(t, /Turnover per meta nostri, su tutte le mete 0,57 4 in 7 mete/);            // c, d, a, a
  assert.match(t, /Difese per meta nostre, su tutte le mete 0,14 1 in 7 mete/);
  assert.match(t, /7 mete giocate \(4 in attacco · 3 in difesa\)/);
  assert.equal((page('r').match(/class="kpi"/g) || []).length, 6);                           // 4-6 numeri chiave: sei
});

test('Riepilogo: il campione è sempre scritto («x su N», «in N mete»), nessuna etichetta; senza dati «–» e «nessun dato», mai 0 %', APP_ONLY, () => {
  const h = page('r', G());
  assert.match(h, /3 su 4/); assert.match(h, /4 in 7 mete/); assert.doesNotMatch(h, /pochi dati|lowd/);
  const big = G({}, Array.from({ length: 6 }, () => pt('O', [E.goal('a', 'b', 'n')])));
  const t = page('r', big); assert.match(t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), /Hold .* 100% 6 su 6 /);
  const tt = txt(page('r', big));
  assert.match(tt, /Break mete segnate partendo in difesa – nessun dato/);                   // nessuna meta in difesa
  assert.doesNotMatch(tt, /Break mete segnate partendo in difesa 0%/);
});

test('Riepilogo: «contro zona o contro uomo?» risponde con numeri, denominatori e avviso di campione piccolo', APP_ONLY, () => {
  const t = txt(page('r', G()));
  assert.match(t, /Contro zona o contro uomo\?/);
  assert.match(t, /Il nostro attacco: contro uomo e contro zona Vs uomo Vs zona Mete in attacco 2 2 Turnover nostri per meta 0,50 \(1 in 2 mete\) 1,00 \(2 in 2 mete\) Hold 2\/2 \(100%\) 1\/2 \(50%\)/);
  assert.match(t, /Turnover per meta: contro zona 1,00, contro uomo 0,50 \(\+0,50 contro zona\)\./);
  assert.match(t, /La nostra difesa: a uomo e a zona Noi a uomo Noi a zona Mete in difesa 1 2 Turnover nostri per meta 0,00 \(0 in 1 meta\) 0,50 \(1 in 2 mete\) Break 1\/1 \(100%\) 0\/2 \(0%\)/);
  assert.match(t, /Meno di 5 mete in una delle due colonne/);
  // senza mete «a zona» il confronto non c'è, e il testo dice come averlo
  const noZ = G({}, G().points.map(p => { const q = JSON.parse(JSON.stringify(p)); delete q.z; return q; }));
  const t2 = txt(page('r', noZ)); assert.doesNotMatch(t2, /Contro zona o contro uomo\?/); assert.match(t2, /Per confrontare uomo e zona, scegli “Zona” nelle mete in cui viene usata/);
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

test('Riepilogo: «Da guardare» elenca confronti fra numeri, ognuno con denominatore, senza giudizi', APP_ONLY, () => {
  const t = txt(page('r', G({ half: 4 })));
  assert.match(t, /Il valore più basso tra hold, break e clean hold Break 1 su 3 \(33%\) Hold 3 su 4 \(75%\) · Clean hold 2 su 3 \(67%\)/);
  assert.match(t, /Il tipo di turnover più frequente Lancio 3 su 4 turnover \(75%\) Presa 1/);
  assert.match(t, /Dove si perde il disco In meta 1 · centro campo 3 su 4 turnover con posizione \(25% in meta\)/);
  assert.match(t, /Sono confronti fra i numeri di questa selezione, senza giudizi/);
  assert.equal((page('r').match(/data-a="lvgo"/g) || []).length, 3);                          // ognuna rimanda alla sua sezione dell'Analisi
  assert.match(page('r'), /data-a="lvgo" data-v="di"/); assert.match(page('r'), /data-a="lvgo" data-v="to"/);
  // a pari merito si dice «ciascuno», per non far credere che il numero sia la somma
  const tie = G({}, [pt('O', [E.to('a', 'l', 'c'), E.to('b', 'p', 'c'), E.goal('a', 'b', 'n')]), pt('O', [E.goal('a', 'b', 'n')])]);
  assert.match(txt(page('r', tie)), /Lancio e Presa, ciascuno 1 su 2 turnover \(50%\)/);
  // senza abbastanza mete non bastano per confrontare
  const t2 = txt(page('r', G({}, [pt('O', [E.goal('a', 'b', 'n')])]))); assert.match(t2, /Servono più mete per confrontare i numeri/);
});

test('Riepilogo: «Cosa è cambiato» confronta i due half con i valori, i denominatori e la differenza, dalla variazione più grande', APP_ONLY, () => {
  const P = [pt('O', [E.goal('a', 'b', 'n')]), pt('O', [E.goal('a', 'b', 'n')]), pt('D', [E.pull('a'), E.goal('b', 'a', 'n')]), pt('D', [E.pull('a'), E.them()]),
    pt('O', [E.to('a', 'l', 'c'), E.them()]), pt('O', [E.goal('a', 'b', 'n')]), pt('D', [E.pull('a'), E.them()]), pt('D', [E.pull('a'), E.them()])];
  const t = txt(page('r', G({ half: 4 }, P)));
  assert.match(t, /Cosa è cambiato Break 1° half 50% \(1 su 2\) → 2° half 0% \(0 su 2\) ▼ −50 punti Turnover per meta 1° half 0,00 \(0 in 4 mete\) → 2° half 0,25 \(1 in 4 mete\) ▲ \+0,25 Hold 1° half 100% \(2 su 2\) → 2° half 50% \(1 su 2\) ▼ −50 punti/);
  assert.match(t, /1° half: 4 mete · 2° half: 4 mete/);
  // senza half, o con un periodo vuoto, la scheda non c'è; col filtro di periodo nemmeno
  assert.doesNotMatch(txt(page('r', G())), /Cosa è cambiato/);
  load(G({ half: 4 }, P)); app.ev("UI.PER='h1'"); assert.doesNotMatch(txt(page('r')), /Cosa è cambiato/); app.ev("UI.PER='all'");
});

test('Riepilogo generale: «Cosa è cambiato» confronta l\'ultima partita con quelle prima', APP_ONLY, () => {
  const g1 = G(), g2 = Object.assign(G({}, Array.from({ length: 6 }, () => pt('O', [E.goal('a', 'b', 'n')]))), { id: 'g2', name: 'vs Milano' });
  app.setS({ roster: ros, games: [g1, g2], events: [], teams: [], gid: null, tab: 'all' }); app.ev("UI.PER='all';UI.CTX='all';UI.LV='r';S.exc=[]");
  const t = txt(app.ev('allHtml()'));
  assert.match(t, /Cosa è cambiato Turnover per meta Partita prima 0,57 \(4 in 7 mete\) → Ultima partita 0,00 \(0 in 6 mete\) ▼ −0,57 Hold Partita prima 75% \(3 su 4\) → Ultima partita 100% \(6 su 6\) ▲ \+25 punti/); assert.match(t, /Partita prima: 7 mete · Ultima partita: 6 mete/);
  app.ev("UI.LV='r'");
});

test('modalità campo: due scelte nella card Aspetto, solo su questo dispositivo; «ridotte» spegne anche le animazioni scritte in JavaScript', APP_ONLY, () => {
  app.ev('S.fxr=false;S.hic=false'); const h = app.ev('lookCard()');
  assert.match(h, /Modalità campo/); assert.match(h, /data-a="fld" data-v="fx:1"/); assert.match(h, /data-a="fld" data-v="hc:1"/); assert.match(h, /data-v="fx:0" aria-pressed="true" class="on">Normale/);
  app.ev('S.fxr=true;S.hic=true'); const h2 = app.ev('lookCard()'); assert.match(h2, /data-v="fx:1" aria-pressed="true" class="on">Ridotte/); assert.match(h2, /data-v="hc:1" aria-pressed="true" class="on">Alto/);
  assert.equal(app.ev('RM()'), true); app.ev('S.fxr=false;S.hic=false'); assert.equal(app.ev('RM()'), false);
});

test('barra dei livelli: tre voci, quella scelta è «on»; Riepilogo di base; Dettagli non ha la barra Base/Avanzate appiccicosa', APP_ONLY, () => {
  const h = page('r', G());
  assert.match(h, /data-a="lv" data-v="r"[^>]*aria-selected="true" class="on">Riepilogo/); assert.match(h, /data-a="lv" data-v="a"[^>]*aria-selected="false" class="">Analisi/); assert.match(h, /data-a="lv" data-v="d"[^>]*>Dettagli/);
  assert.equal((h.match(/class="vbar"/g) || []).length, 1);
  const d = page('d'); assert.equal((d.match(/class="vbar"/g) || []).length, 1); assert.match(d, /data-a="view" data-v="b"/);   // una sola barra fissa (quella dei livelli)
  assert.match(page('a'), /data-v="a"[^>]*aria-selected="true" class="on">Analisi/);
});

test('Dettagli è la pagina completa di sempre; Riepilogo e Analisi non hanno tabelle lunghe, filtri e cronologia', APP_ONLY, () => {
  const d = page('d', G());
  for (const k of ['id="sqh"', 'id="plh"', 'class=\'ptab\'', 'Recap per meta', 'data-a="per"', 'data-a="view"', 'Esporta', 'data-a="pdf"']) assert.ok(d.includes(k), 'Dettagli contiene ' + k);
  for (const lv of ['r', 'a']) { const h = page(lv); for (const k of ['Recap per meta', 'data-a="per"', 'data-a="pdf"', 'id="exh"']) assert.ok(!h.includes(k), lv + ' non contiene ' + k); }
  assert.ok(page('r').length < d.length / 2, 'il Riepilogo è molto più corto del Dettagli');
});

test('Analisi: una sezione alla volta, sei sezioni, la prima è Attacco; una sezione sconosciuta torna ad Attacco', APP_ONLY, () => {
  const h = page('a', G());
  for (const [k, l] of [['at', 'Attacco'], ['di', 'Difesa'], ['gi', 'Giocatori'], ['zo', 'Zona'], ['to', 'Turnover'], ['pa', 'Passaggi']]) assert.match(h, new RegExp(`data-a="lvs" data-v="${k}">${l}<`));
  assert.match(h, /class="chip on" role="tab" aria-selected="true" data-a="lvs" data-v="at">Attacco/);
  const t = txt(h);
  assert.match(t, /Hold mete segnate partendo in attacco 75% 3 su 4/); assert.match(t, /Clean hold sugli hold hold senza turnover 67% 2 su 3/); assert.match(t, /Clean hold sulle mete in attacco .* 50% 2 su 4/);
  assert.match(t, /Turnover per meta in attacco solo nelle mete partite in attacco 0,75 3 in 4 mete/);       // c, d, a nelle 4 mete in attacco
  assert.doesNotMatch(t, /Break mete segnate/);                                                               // le altre sezioni non sono qui
  assert.equal(txt(page('a', null, 'xx')), t);
});

test('Analisi · Difesa, Turnover, Zona, Giocatori: numeri e denominatori', APP_ONLY, () => {
  load(G({ half: 4 }));
  const di = txt(page('a', null, 'di'));
  assert.match(di, /Break mete segnate partendo in difesa 33% 1 su 3/); assert.match(di, /Pull dentro pull finiti in campo 100% 3 su 3/);
  assert.match(di, /Difese per meta in difesa solo nelle mete partite in difesa 0,33 1 in 3 mete/); assert.match(di, /Difese: 1 \(tuffo 0 · stall out 0\) · errori avversari 0/);
  const to = txt(page('a', null, 'to'));
  assert.match(to, /Turnover per meta nostri, su tutte le mete 0,57 4 in 7 mete/);
  assert.match(to, /Per tipo Turnover Sul totale \(4\) Lancio 3 75% Intercetto 0 0% Presa 1 25% Stall out 0 0%/);
  assert.match(to, /Turnover per zona di campo Centro campo 3 75% In meta 1 25% Non indicato 0 0%/);
  assert.match(to, /Nei due half 1° half 2° half Turnover per meta 0,75 \(3 in 4 mete\) 0,33 \(1 in 3 mete\)/); assert.match(to, /Meno di 5 mete in un half/);
  const zo = txt(page('a', null, 'zo'));
  assert.match(zo, /Mete: attacco vs uomo 2 · vs zona 2 · noi a uomo 1 · noi a zona 2/); assert.match(zo, /Confronto completo/);
  const gi = page('a', null, 'gi'); assert.match(gi, /class='ptab'/); assert.match(gi, /Giocatore A/); assert.match(txt(gi), /sono in Dettagli/);
  // nessuna meta a zona: la sezione lo dice
  const noZ = G({}, G().points.map(p => { const q = JSON.parse(JSON.stringify(p)); delete q.z; return q; }));
  assert.match(txt(page('a', noZ, 'zo')), /Nessuna meta segnata come “Zona”/);
});

test('Analisi · Passaggi: senza passaggi registrati dice come averli; con passaggi mostra le schede dei passaggi', APP_ONLY, () => {
  assert.match(txt(page('a', G(), 'pa')), /Nessun passaggio registrato/);
  const c = a => app.call('trkEnc', a);
  const adv = G({}, [Object.assign(pt('O', [{ t: 'ps', r: 'b', f: 'a', c: c([100, 500, 300, 500]) }, Object.assign(E.goal('c', 'b', 'n'), { c: c([950, 400]) })]), { ra: 0 })]);
  const h = page('a', adv, 'pa'); assert.match(txt(h), /Avanzate · passaggi/); assert.match(txt(h), /Lanci completati/); assert.doesNotMatch(txt(h), /Nessun passaggio registrato/);
});

test('filtro attivo (periodo o contesto) fuori da Dettagli: lo si dice e c\'è il modo di toglierlo; con tutto attivo non compare', APP_ONLY, () => {
  load(G({ half: 4 }));
  assert.doesNotMatch(page('r'), /Filtro attivo/);
  app.ev("UI.PER='h1'"); let h = page('r'); assert.match(txt(h), /Filtro attivo: 1° half I numeri qui sotto contano solo queste mete/); assert.match(h, /data-a="fclr"/);
  assert.match(txt(h), /4 mete giocate/);                                                    // il Riepilogo rispetta il filtro: solo le prime 4 mete
  app.ev("UI.CTX='az'"); h = page('a'); assert.match(txt(h), /Filtro attivo: 1° half · attacco vs zona/);
  assert.match(page('d'), /data-a="per"/); assert.doesNotMatch(page('d'), /Filtro attivo/);   // in Dettagli i filtri sono la barra di sempre
  app.ev("UI.PER='all';UI.CTX='all'");
});

test('statistiche generali: stessi tre livelli, con l\'andamento delle partite nel Riepilogo e le tabelle per evento e avversario in Dettagli', APP_ONLY, () => {
  const g1 = G(), g2 = Object.assign(G(), { id: 'g2', name: 'vs Milano' });
  app.setS({ roster: ros, games: [g1, g2], events: [], teams: [], gid: null, tab: 'all' }); app.ev("UI.PER='all';UI.CTX='all';UI.LV='r';S.exc=[]");
  let t = txt(app.ev('allHtml()')); assert.match(t, /2 partite/); assert.match(t, /Hold mete segnate partendo in attacco 75% 6 su 8/); assert.match(t, /14 mete giocate|14 mete/); assert.match(t, /Andamento partite/);
  app.ev("UI.LV='a'"); t = txt(app.ev('allHtml()')); assert.match(t, /Hold mete segnate partendo in attacco 75% 6 su 8/); assert.doesNotMatch(t, /Per avversario/);
  app.ev("UI.LV='d'"); t = txt(app.ev('allHtml()')); assert.match(t, /Per avversario/); assert.match(t, /Per giocatore/);
  app.ev("UI.LV='r'");
});
