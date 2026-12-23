// Registrazione avanzata — esportazioni (js/27g-avanzata-esporta.js): CSV (escape, formule, BOM, separatore e decimali), righe di statistiche, eventi, passaggi, possessi, JSON; e i tasti nell'app.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { E, mkPoint, emptyGame, makeRoster } from '../fixtures/builders.mjs';
import { loadApp } from './helpers/load-original.mjs';

const APP = process.env.APP_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app');
const M = await import(pathToFileURL(path.join(APP, 'js/27a-avanzata-modello.js')).href);
const X = await import(pathToFileURL(path.join(APP, 'js/27g-avanzata-esporta.js')).href);
const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const C = a => M.trkEnc(a);
const PL = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
const ps = (f, r, c) => Object.assign({ t: 'ps', r }, f ? { f } : {}, c ? { c: C(c) } : {});
const withC = (e, c) => Object.assign({}, e, { c: C(c) });
const pt = (type, events, ra = 0) => Object.assign(mkPoint(type, events, { players: PL }), ra == null ? {} : { ra });
const game = (points, extra = {}) => Object.assign({ id: 'g1', name: 'Prova', mode: 'grass', points, cur: null, tos: [] }, extra);
const G1 = game([
  pt('O', [ps('a', 'b', [100, 500, 300, 500]), ps(null, 'c', [700, 500]), ps(null, 'd'), ps(null, 'a', [800, 300]), Object.assign(withC(E.goal('e', 'a', 'n'), [950, 400]), { q: 7, d: 31 })]),
  pt('D', [E.pull('f'), withC(E.def('c'), [400, 500]), ps('c', 'd', [600, 500]), withC(E.to('d', 'l'), [650, 400]), E.them()]),
  pt('O', [E.goal('b', 'c', 'n')], null),
  pt('O', [ps('a', 'b', [100, 500, 150, 500]), withC(E.to('c', 'p'), [300, 500]), E.them()])
]);
const NAMES = { a: "Anna D'Angelo", b: 'Zoë "Zo" Rossi; capitano', c: '=SOMMA(1;2)', d: '-Dario', e: 'Elena', f: 'Fabio', g: 'Giulia' };
const ctx = (games = [G1], rows = []) => ({ games, rows, name: id => NAMES[id] || id, num: id => PL.indexOf(id) + 1 });
// mini lettore di CSV per riprovare ciò che si scrive
function parse(t) {
  const rows = []; let r = [], c = '', q = false, sep = t.includes(';') && !t.split('\r\n')[0].includes(',') ? ';' : ',';
  t = t.replace(/^﻿/, '');
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"' && t[i + 1] === '"') { c += '"'; i++; } else if (ch === '"') q = false; else c += ch; }
    else if (ch === '"') q = true; else if (ch === sep) { r.push(c); c = ''; } else if (ch === '\r') { /* fine riga */ } else if (ch === '\n') { r.push(c); rows.push(r); r = []; c = ''; } else c += ch;
  }
  return rows;
}

test('CSV: virgolette, separatori, a capo, formule neutralizzate, apostrofi e accenti intatti, BOM e righe CRLF', () => {
  const o = { sep: ';' };
  assert.equal(X.trkCell("Anna D'Angelo", o), "Anna D'Angelo"); assert.equal(X.trkCell('Zoë è più', o), 'Zoë è più');
  assert.equal(X.trkCell('a;b', o), '"a;b"'); assert.equal(X.trkCell('dice "ciao"', o), '"dice ""ciao"""'); assert.equal(X.trkCell('riga1\nriga2', o), 'riga1 riga2');
  assert.equal(X.trkCell('=SOMMA(1;2)', o), '"\'=SOMMA(1;2)"'); assert.equal(X.trkCell('@cmd', o), "'@cmd"); assert.equal(X.trkCell('+39 333', o), "'+39 333"); assert.equal(X.trkCell('-Dario', o), "'-Dario");
  assert.equal(X.trkCell(null, o), ''); assert.equal(X.trkCell(undefined, o), ''); assert.equal(X.trkCell(NaN, o), ''); assert.equal(X.trkCell(Infinity, o), '');
  assert.equal(X.trkCell(0, o), '0'); assert.equal(X.trkCell(true, o), '1'); assert.equal(X.trkCell(false, o), '0');                         // 0 è un dato; vuoto è «non c'è»
  assert.equal(X.trkCell(12.5, { sep: ';' }), '12,5'); assert.equal(X.trkCell(12.5, { sep: ',' }), '12.5'); assert.equal(X.trkCell(1 / 3, { sep: ',' }), '0.333');
  assert.equal(X.trkCell(' spazi ', o), '" spazi "');
  const t = X.trkCsv([['a', 'b'], [1, 'x,y']], { sep: ',' }); assert.equal(t, '﻿a,b\r\n1,"x,y"\r\n');
  const back = parse(X.trkCsv([['n', 'x'], [NAMES.a, NAMES.b], [NAMES.c, 'riga1\nriga2']], { sep: ';' }));
  assert.deepEqual(back, [['n', 'x'], ["Anna D'Angelo", 'Zoë "Zo" Rossi; capitano'], ["'=SOMMA(1;2)", 'riga1 riga2']]);               // si rilegge uguale (la formula resta testo)
});

test('statistiche per giocatore: una riga a testa con i contatori, percentuali con un decimale, celle vuote senza casi', () => {
  const rows = [{ id: 'a', pt: 4, g: 0, a: 1, df: 0, to: 0 }, { id: 'c', pt: 4, g: 0, a: 1, df: 1, to: 1 }, { id: 'z', pt: 2, g: 1, a: 0, df: 0, to: 0 }];
  const R = X.trkRowsSta(ctx([G1], rows)), H = R[0], by = Object.fromEntries(R.slice(1).map(r => [r[0], Object.fromEntries(H.map((h, i) => [h, r[i]]))]));
  assert.equal(R.every(r => r.length === H.length), true);
  const a = by.a; assert.deepEqual([a.giocatore, a.numero, a.mete_giocate, a.assist, a.tocchi, a.riprese, a.ricezioni, a.lanci, a.lanci_completati], ["Anna D'Angelo", 1, 4, 1, 3, 2, 1, 3, 3]);
  assert.deepEqual([a.perc_completati, a.perc_presa, a.uso_perc, a.avanzamento_medio_m, a.huck_tentati], [100, 100, 30, 13.3, 0]);
  assert.deepEqual([a.avanzamento_lanci_m, a.avanzamento_ricevuto_m, a.avanzamento_totale_m], [40, 0, 40]);   // le «yards»: metri guadagnati lanciando + ricevendo
  assert.equal(by.b.avanzamento_totale_m, by.b.avanzamento_lanci_m + by.b.avanzamento_ricevuto_m);
  const c = by.c; assert.deepEqual([c.ricezioni, c.drop, c.perc_presa, c.lanci, c.lanci_completati], [1, 1, 50, 2, 2]);
  assert.equal(by.b.huck_tentati, 1); assert.equal(by.b.huck_completati, 1);
  assert.equal(by.z.mete_giocate, 2); assert.equal(by.z.lanci, 0); assert.equal(by.z.perc_completati, null); assert.equal(by.z.avanzamento_medio_m, null);          // chi ha solo dati di sempre: lanci 0 e percentuali vuote, non 0 %
});

test('eventi: una riga per evento, posizioni come registrate (un solo punto = arrivo), lanciatore ricavato, id e tempi', () => {
  const R = X.trkRowsEve(ctx()), H = R[0], row = i => Object.fromEntries(H.map((h, k) => [h, R[i][k]]));
  assert.equal(R.length - 1, 5 + 5 + 1 + 3);
  const e1 = row(1); assert.deepEqual([e1.partita, e1.meta, e1.tipo_meta, e1.n_evento, e1.evento, e1.giocatore, e1.lanciatore, e1.ricevitore, e1.x0, e1.y0, e1.x1, e1.y1], ['Prova', 1, 'O', 1, 'passaggio', 'Zoë "Zo" Rossi; capitano', "Anna D'Angelo", 'Zoë "Zo" Rossi; capitano', 100, 500, 300, 500]);
  const e2 = row(2); assert.deepEqual([e2.lanciatore, e2.x0, e2.y0, e2.x1, e2.y1], ['Zoë "Zo" Rossi; capitano', null, null, 700, 500]);   // lanciatore ricavato dal passaggio prima; un solo punto: l'arrivo
  const e3 = row(3); assert.deepEqual([e3.x0, e3.x1], [null, null]);                                                                       // senza posizione: celle vuote, non 0
  const g = row(5); assert.deepEqual([g.evento, g.giocatore, g.lanciatore, g.dettaglio, g.id_evento, g.tempo_s, g.x1, g.y1], ['goal', 'Elena', "Anna D'Angelo", 'assist', 7, 31, 950, 400]);
  const dr = R.map((r, i) => i && row(i)).filter(Boolean).find(r => r.evento === 'turnover' && r.dettaglio === 'errore di presa');
  assert.deepEqual([dr.giocatore, dr.ricevitore, dr.lanciatore], ['=SOMMA(1;2)', '=SOMMA(1;2)', 'Zoë "Zo" Rossi; capitano']);                // drop: giocatore = chi ha lasciato cadere; lanciatore ricavato
  assert.equal(R.map((r, i) => i && row(i)).filter(Boolean).find(r => r.meta === 3).tracciato, false);                                      // l'assist della meta in semplice c'è (evento di sempre) ma non è «tracciato»
  const pull = R.map((r, i) => i && row(i)).filter(Boolean).find(r => r.evento === 'pull'); assert.equal(pull.dettaglio, 'dentro');
});

test('passaggi: un lancio per riga con partenza e arrivo risolti, avanzamento in metri, huck, zona; gli stall non sono lanci', () => {
  const R = X.trkRowsPas(ctx()), H = R[0], rows = R.slice(1).map(r => Object.fromEntries(H.map((h, k) => [h, r[k]])));
  assert.equal(rows.length, 10); assert.equal(rows.filter(r => r.tracciato === false).length, 1);                    // 9 lanci tracciati + l'assist della meta 3 (registrata in semplice: nessuna posizione, «tracciato» = 0)
  const huck = rows.filter(r => r.huck === true); assert.equal(huck.length, 1); assert.deepEqual([huck[0].x0, huck[0].x1, huck[0].avanzamento_m, huck[0].completato], [300, 700, 40, true]);
  const first = rows[0]; assert.deepEqual([first.lancio, first.completato, first.errore_di, first.zona_arrivo, first.avanzamento_m], ['passaggio', true, null, 'centro', 20]);
  const nopos = rows.filter(r => r.x1 === null); assert.equal(nopos.length, 2); assert.equal(nopos.every(r => r.avanzamento_m === null && r.huck === null), true);   // c→d senza arrivo e l'assist della meta semplice: la riga c'è, le misure sono vuote
  const to = rows.filter(r => r.lancio === 'turnover'); assert.deepEqual(to.map(r => r.errore_di).sort(), ['lanciatore', 'ricevitore']);
  assert.equal(rows.find(r => r.lancio === 'assist').zona_arrivo, 'end zone che attacchiamo');
  const diag = rows.find(r => r.lancio === 'turnover' && r.errore_di === 'lanciatore'); assert.equal(diag.avanzamento_m, 5); assert.equal('lunghezza_m' in diag, false);   // lancio in diagonale: conta il guadagno verso la meta (5 m); la lunghezza non c'è
  const back = X.trkRowsPas(ctx([game([pt('O', [ps('a', 'b', [500, 500, 300, 500])])])])); assert.equal(back[1][18], -20);                                              // lancio all'indietro: avanzamento negativo
  const st = X.trkRowsPas(ctx([game([pt('O', [ps('a', 'b', [100, 500, 300, 500]), E.to('b', 's')])])])); assert.equal(st.length, 2);   // lo stall non è un lancio
  const sol = X.trkRowsPas(ctx([game([pt('O', [E.goal('a', 'b', 'n')], null)])])); assert.equal(sol.length, 2); assert.deepEqual([sol[1][4], sol[1][14], sol[1][16]], [false, null, null]);   // solo meta semplice: l'assist c'è, senza posizioni
});

test('possessi: origine, esito, passaggi, durata solo se nota; i possessi avversari non hanno il «tracciato»', () => {
  const R = X.trkRowsPos(ctx()), H = R[0], rows = R.slice(1).map(r => Object.fromEntries(H.map((h, k) => [h, r[k]])));
  assert.equal(rows.length, 7);                                                                                      // meta 1: 1 · meta 2: loro dopo il pull, noi dopo la difesa, loro dopo il turnover · meta 3: 1 · meta 4: noi, loro dopo il drop
  const p1 = rows[0]; assert.deepEqual([p1.di, p1.tracciato, p1.origine, p1.esito, p1.passaggi_completati, p1.durata_s], ['noi', true, 'inizio attacco', 'goal', 5, null]);
  const th = rows.find(r => r.di === 'avversari'); assert.equal(th.tracciato, null); assert.equal(th.passaggi_completati, null);
  assert.ok(rows.some(r => r.origine === 'dopo una difesa' && r.esito === 'turnover'));
  assert.equal(rows.find(r => r.meta === 3).tracciato, false);
});

test('JSON strutturato: partite → mete → possessi, lanci ed eventi; campo e soglia; copertura; si rilegge uguale', () => {
  const j = X.trkJson(ctx([Object.assign({}, G1, { fld: { L: 90, W: 35, Z: 16 }, hk: 25, rec: 'a', date: '20/10/2026' })]), Date.UTC(2026, 9, 24));
  const t = JSON.parse(JSON.stringify(j)); assert.deepEqual(t, j);
  assert.deepEqual([t.formato, t.versione, t.esportato], ['frisbee-stats-analisi', 1, '2026-10-24T00:00:00.000Z']);
  assert.deepEqual(t.copertura, { pt: 4, pk: 3, poss: 4, tr: 3, gm: 1, gk: 1 });
  const p = t.partite[0]; assert.deepEqual([p.modalita, p.campo, p.soglia_huck_m, p.data, p.mete.length], ['avanzata', { L: 90, W: 35, Z: 16 }, 25, '20/10/2026', 4]);
  assert.equal(p.mete[0].possessi.length, 1); assert.equal(p.mete[0].lanci.length, 5); assert.equal(p.mete[0].eventi.length, 5); assert.equal(p.mete[2].lanci.length, 1); assert.equal(p.mete[2].lanci[0].tracciato, false);
  assert.equal(p.mete[0].lanci[1].partenza.join(), '300,500'); assert.equal(p.mete[0].lanci[3].partenza, null);        // partenza non ricavabile → null, non inventata
  assert.deepEqual(Object.keys(t.statistiche.giocatori).sort(), ['a', 'b', 'c', 'd', 'e'].concat(['f', 'g']).filter(k => t.statistiche.giocatori[k]).sort());
  assert.doesNotMatch(JSON.stringify(t), /undefined|NaN/);
});

test('statistiche: percentuali con un decimale, precisione senza i drop, medie sui soli lanci con posizione', () => {
  const H = X.trkRowsSta(ctx())[0], by = rows => Object.fromEntries(rows.slice(1).map(r => [r[0], Object.fromEntries(H.map((h, i) => [h, r[i]]))]));
  const g = by(X.trkRowsSta(ctx()));
  assert.deepEqual([g.b.lanci, g.b.lanci_completati, g.b.lanci_incompleti_per_drop, g.b.perc_completati], [2, 1, 1, 50]);   // 1 completato su 2 (un lancio non è stato preso)
  assert.deepEqual([g.c.lanci, g.c.lanci_con_posizione, g.c.avanzamento_medio_m], [2, 1, 20]);                                         // due lanci, uno solo con posizione: la media è su quello, non su due
  assert.deepEqual([g.d.lanci, g.d.lanci_completati, g.d.lanci_con_posizione, g.d.avanzamento_medio_m], [2, 1, 1, null]);          // il solo lancio con posizione è incompleto: nessun avanzamento (vuoto, non 0)
  assert.equal(g.b.avanzamento_medio_m, 40);                                                                                // avanzamento solo sui completati
  const g2 = by(X.trkRowsSta(ctx([game([pt('O', [ps('a', 'b'), ps(null, 'a'), E.to('a', 'l')]), pt('O', [E.goal('b', 'a', 'n')])])])));
  assert.deepEqual([g2.a.lanci, g2.a.lanci_completati, g2.a.perc_completati], [3, 2, 66.7]);                              // 2/3 = 66,7 % (un decimale), non 67
});

test('la meta in corso si esporta come le altre; un possesso senza esito è «in corso» (mai chiuso a caso)', () => {
  const G = game([pt('O', [ps('a', 'b', [100, 500, 300, 500]), E.goal('b', 'c', 'n')])], { cur: pt('D', [E.pull('f'), withC(E.def('c'), [400, 500]), ps('c', 'd', [600, 500])]) });
  const eve = X.trkRowsEve(ctx([G])); assert.equal(eve.length - 1, 2 + 3); assert.deepEqual([...new Set(eve.slice(1).map(r => r[2]))], [1, 2]);
  const pas = X.trkRowsPas(ctx([G])); assert.equal(pas.length - 1, 2 + 1);
  const pos = X.trkRowsPos(ctx([G])), last = pos[pos.length - 1]; assert.deepEqual([last[2], last[4], last[7], last[8]], [2, 'noi', 'in corso', 1]);
  assert.equal(pos.slice(1).filter(r => r[7] === 'in corso').length, 1);
});

test('JSON: partite semplici indicate come tali, gli stall non sono lanci, i dati esportati sono copie (modificarli non tocca la partita)', () => {
  const S1 = game([pt('O', [E.goal('b', 'a', 'n')], null)], { id: 'g2', name: 'Semplice' }), A1 = Object.assign(game([pt('O', [ps('a', 'b', [100, 500, 300, 500]), E.to('b', 's')])], { id: 'g3', name: 'Con stall' }), { rec: 'a' });
  const j = X.trkJson(ctx([S1, A1]), 0); assert.deepEqual(j.partite.map(p => p.modalita), ['semplice', 'avanzata']);
  assert.equal(j.partite[1].mete[0].lanci.length, 1); assert.equal(j.partite[1].mete[0].eventi.length, 2);                                             // 1 lancio + lo stall (evento di sempre) fra gli eventi, non fra i lanci
  const before = JSON.stringify(G1), k = X.trkJson(ctx(), 0); k.partite[0].mete[0].eventi[0].r = 'ZZ'; k.partite[0].mete[0].giocatori.push('zz'); k.partite[0].mete[0].eventi.push({ t: 'x' });
  assert.equal(JSON.stringify(G1), before);
});

// ---- nell'app ----
const app = loadApp();
const ros = makeRoster(8).slice(0, 7).map((p, i) => Object.assign({}, p, { id: PL[i], name: i === 0 ? "Anna D'Angelo" : 'Giocatore ' + PL[i].toUpperCase(), num: i + 1 }));
const mkG = (id, name, points, extra = {}) => Object.assign(emptyGame({ id, name, roster: ros, ids: PL }), { points: JSON.parse(JSON.stringify(points)), first: 'O', tend: 1, rec: 'a', rv: 1, sq: 9 }, extra);
const load = games => app.setS({ roster: ros, games, events: [], teams: [], gid: games[0].id, tab: 'stats' });
const grab = async (a, v) => { app.ev('globalThis.__sv=null;saveFile=function(n,b){globalThis.__sv={n,b};return Promise.resolve({status:"downloaded"})}'); app.ev(`anAct(${JSON.stringify(a)},${JSON.stringify(v)},${v === 'GEN' ? 'null' : 'G()'})`); const sv = app.sb.__sv; if (!sv) return null; const by = new Uint8Array(await sv.b.arrayBuffer()); return { n: sv.n, t: new TextDecoder('utf-8', { ignoreBOM: true }).decode(by), type: sv.b.type, bom: by[0] === 0xEF && by[1] === 0xBB && by[2] === 0xBF }; };

test('tasti dell\'app: un file per tocco, nome sicuro, BOM, separatore scelto, solo ciò che si sta guardando (filtri compresi)', APP_ONLY, async () => {
  load([mkG('g1', 'vs Più Forti – è tardi! 2/3', G1.points)]); app.ev('UI.PER="all";UI.CTX="all";UI.AN.sp=";"');
  const f = await grab('an_ex', 'pas');
  assert.match(f.n, /^ultimate-vs-piu-forti-e-tardi-2-3-passaggi-\d{4}-\d\d-\d\d\.csv$/); assert.equal(f.type, 'text/csv;charset=utf-8'); assert.equal(f.bom, true);   // il file comincia con il BOM UTF-8 (Excel legge gli accenti)
  assert.equal(parse(f.t).length, 1 + 10); assert.match(f.t, /;100;500;300;500;20;0;centro/);                                       // separatore «;» e decimali con la virgola
  app.ev('anAct("an_sp",",",G())'); const f2 = await grab('an_ex', 'pas'); assert.match(f2.t.split('\r\n')[0], /^﻿partita,/); assert.match(f2.t, /,100,500,300,500,20,0,centro/);
  load([mkG('g1', 'Prova', G1.points, { half: 1 })]); app.ev('UI.PER="h1"'); const f3 = await grab('an_ex', 'eve'); assert.equal(parse(f3.t).length - 1, 5);   // 1° half = solo la meta 1
  app.ev('UI.PER="all"');
  const j = await grab('an_ex', 'jso'); assert.match(j.n, /-dati-.*\.json$/); assert.equal(j.type, 'application/json'); assert.equal(JSON.parse(j.t).formato, 'frisbee-stats-analisi');
  const s = await grab('an_ex', 'sta'); assert.match(s.n, /-statistiche-/); assert.match(parse(s.t)[1][1], /Anna D'Angelo/);
  assert.equal(await grab('an_ex', 'zzz'), null);                                                                // tipo sconosciuto: nulla
});

test('esportazione dalle statistiche generali: più partite, una colonna con il nome di ognuna', APP_ONLY, async () => {
  const a = mkG('g1', 'Prima', G1.points), b = mkG('g2', 'Seconda', G1.points); load([a, b]); app.ev('UI.PER="all";UI.CTX="all";UI.AN.sp=";"');
  const f = await grab('an_ex', 'GEN'); assert.equal(f, null);                                                  // «GEN» non è un tipo: serve il tipo vero
  app.ev('globalThis.__sv=null;saveFile=function(n,b){globalThis.__sv={n,b};return Promise.resolve({status:"downloaded"})}'); app.ev('anAct("an_ex","pos",null)');
  const t = await app.sb.__sv.b.text(), r = parse(t); assert.match(app.sb.__sv.n, /^ultimate-generali-possessi-/);
  assert.equal(new Set(r.slice(1).map(x => x[0])).size, 2); assert.equal(r.length - 1, 2 * 7);
});

test('i file dei dati stanno nella sezione «Esporta» (non più sotto le analisi): formato e i cinque file; solo se ci sono passaggi registrati', APP_ONLY, () => {
  load([mkG('g1', 'Prova', G1.points)]);
  let h = app.ev('(anMapsHtml(G())+anCmpHtml(G()))'); assert.doesNotMatch(h, /an_ex|Esporta dati/);                                      // le analisi non hanno più la scheda di esportazione
  h = app.ev('expCard(G().id,true,fv(G()))'); assert.match(h, /<h2 id="exh">Esporta<\/h2>/); assert.match(h, /data-a="pdf"/);
  assert.equal((h.match(/data-a="an_ex"/g) || []).length, 5); assert.match(h, /Excel italiano \(;\)/); assert.match(h, /Per il backup completo usa Impostazioni/);
  app.ev("UI.LV='d'"); assert.match(app.ev('statsHtml(G())'), /Dati per analisi \(Excel, JSON\)/); app.ev("UI.LV='r'");                                         // e compare davvero nella pagina delle statistiche
  assert.doesNotMatch(app.ev('expCard(G().id,true)'), /an_ex/);                                                     // senza dati da esportare non c'è
  load([mkG('g2', 'Semplice', [pt('O', [E.goal('a', 'b', 'n')], null)])]); assert.doesNotMatch(app.ev('expCard(G().id,true,fv(G()))'), /an_ex/);   // partita semplice: solo PDF e testo
});

test('azioni dell\'app: il formato accetta solo «;» o «,»; le statistiche generali escludono le partite senza mete; i nomi restano come scritti (anche con «#»)', APP_ONLY, async () => {
  load([mkG('g1', 'Prova', G1.points)]); app.ev('UI.AN.sp=";"');
  app.ev('anAct("an_sp","x",G())'); assert.equal(app.ev('UI.AN.sp'), ';'); app.ev('anAct("an_sp",",",G())'); assert.equal(app.ev('UI.AN.sp'), ','); app.ev('anAct("an_sp","\\t",G())'); assert.equal(app.ev('UI.AN.sp'), ';');
  load([mkG('g1', 'Prima', G1.points), mkG('g2', 'Vuota', []), mkG('g3', 'Terza', G1.points)]); app.ev('UI.PER="all";UI.CTX="all"');
  app.ev('globalThis.__sv=null;saveFile=function(n,b){globalThis.__sv={n,b};return Promise.resolve({status:"downloaded"})}'); app.ev('anAct("an_ex","jso",null)');
  const j = JSON.parse(await app.sb.__sv.b.text()); assert.deepEqual(j.partite.map(p => p.nome), ['Prima', 'Terza']);                                    // la partita senza mete non compare
  const r2 = ros.map((p, i) => i === 0 ? Object.assign({}, p, { name: '#7 Marco' }) : p); const g = Object.assign(mkG('g1', 'Prova', G1.points), { roster: r2 }); load([g]);
  const s = await grab('an_ex', 'sta'); assert.equal(parse(s.t)[1][1], '#7 Marco');                                                                      // il nome è quello scritto, senza toglierne pezzi
});

