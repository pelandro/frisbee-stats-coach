// Vento facoltativo (js/38b-vento.js, 03-stato-dati.js): forma dei dati, lettura dal meteo (sulla risposta già scaricata: qui non c'è rete), scheda, azioni e confronto per fascia nelle statistiche generali.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { E, mkPoint, mkGame, makeRoster } from '../fixtures/builders.mjs';

const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const app = loadApp();
const ros = makeRoster(8).slice(0, 4).map((p, i) => Object.assign({}, p, { id: 'abcd'[i], name: 'Giocatore ' + 'ABCD'[i], num: i + 1 }));
const pt = (type, events) => mkPoint(type, events);
const txt = h => h.replace(/<svg[\s\S]*?<\/svg>/g, '[g]').replace(/<(br|\/div|\/tr|\/h2|\/p|\/button|\/small)[^>]*>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const R = c => app.ev(c), J = c => { const v = app.ev(c); return v === undefined ? v : JSON.parse(JSON.stringify(v)); };   // J: copia nel mondo del test (gli oggetti vengono da un altro contesto)

test('forma dei dati: velocità 0–200, direzione in gradi 0–359, origine m/o; valori strani = niente vento, mai un errore', APP_ONLY, () => {
  assert.deepEqual(J("windNorm({s:12.4,d:370,src:'o',t:1700000000000})"), { s: 12, d: 10, src: 'o', t: 1700000000000 });
  assert.deepEqual(J("windNorm({s:5})"), { s: 5, src: 'm' });                                                 // direzione e ora facoltative
  assert.deepEqual(J("windNorm({s:0,d:-45})"), { s: 0, d: 315, src: 'm' });                                   // calmo = 0 km/h è un dato valido
  ['null', '{}', '{s:-1}', '{s:201}', "{s:'x'}", '{s:NaN}', '5', "'forte'"].forEach(v => assert.equal(R(`windNorm(${v})`), null, v));
  assert.equal(R('windPoint(0)') + R('windPoint(44)') + R('windPoint(46)') + R('windPoint(225)') + R('windPoint(359)'), 'N' + 'NE' + 'NE' + 'SO' + 'N');
  assert.equal(R('windBand(9.9)')[0] + R('windBand(10)')[0] + R('windBand(24.9)')[0] + R('windBand(25)')[0] + R('windBand(80)')[0], 'cmmff');   // soglie: 10 e 25
  assert.equal(R("windText({s:18,d:315,src:'m'})"), '18 km/h da NO · moderato'); assert.equal(R('windText(null)'), '');
});

test('caricamento dei dati: una partita con vento non valido lo perde, una valida lo tiene; le altre partite non cambiano', APP_ONLY, () => {
  const g1 = mkGame({ id: 'g1', roster: ros, points: [pt('O', [E.goal('a', 'b', 'n')])], wind: { s: 20, d: 90, src: 'o' } }), g2 = mkGame({ id: 'g2', roster: ros, points: [pt('O', [E.goal('a', 'b', 'n')])], wind: { s: 'molto' } }), g3 = mkGame({ id: 'g3', roster: ros, points: [] });
  app.setS({ roster: ros, games: [g1, g2, g3], events: [], teams: [], gid: null, tab: 'home' }); R('normS()');
  assert.deepEqual(J('S.games[0].wind'), { s: 20, d: 90, src: 'o' }); assert.equal(R("'wind' in S.games[1]"), false); assert.equal(R("'wind' in S.games[2]"), false);
});

test('lettura online: ora più vicina entro 90 minuti, posizione arrotondata a un decimo, partite troppo vecchie e dati mancanti = nessun valore', APP_ONLY, () => {
  const u = R('windUrl(45.46427,9.18951)'); assert.match(u, /^https:\/\/api\.open-meteo\.com\/v1\/forecast\?latitude=45\.5&longitude=9\.2&hourly=wind_speed_10m,wind_direction_10m&wind_speed_unit=kmh&past_days=30/);
  assert.doesNotMatch(u, /45\.46|9\.18/);                                                                    // la posizione esatta non esce dal telefono
  const j = { hourly: { time: ['2026-10-20T08:00', '2026-10-20T09:00', '2026-10-20T10:00'], wind_speed_10m: [8.2, 14.6, 30], wind_direction_10m: [270, 315, 0] } };
  const ts = Date.parse('2026-10-20T09:20:00Z');
  const w = R(`windPick(${JSON.stringify(j)},${ts})`); assert.equal(w.s, 15); assert.equal(w.d, 315); assert.equal(w.src, 'o'); assert.ok(w.t > 0);   // 9:00 è l'ora più vicina a 9:20
  assert.equal(R(`windPick(${JSON.stringify(j)},${Date.parse('2026-10-20T13:00:00Z')})`), null);            // nessuna ora entro 90 minuti
  assert.equal(R(`windPick({hourly:{time:['2026-10-20T09:00'],wind_speed_10m:[null]}},${ts})`), null);       // il meteo non ha il valore
  assert.equal(R('windPick({},1)'), null); assert.equal(R('windPick(null,1)'), null);
  assert.equal(R(`windPick({hourly:{time:['2026-10-20T09:00'],wind_speed_10m:[7]}},${ts})`).d, undefined);   // senza direzione: solo la velocità
});

test('scheda nei dati della partita e azioni: ± 5 km/h, direzione che si toglie ritoccandola, «Togli», l\'origine torna «a mano» se si ritocca', APP_ONLY, () => {
  const g = mkGame({ id: 'g1', roster: ros, points: [pt('O', [E.goal('a', 'b', 'n')])] });
  app.setS({ roster: ros, games: [g], events: [], teams: [], gid: 'g1', tab: 'stats' }); R('UI.SHEET=null;UI.WINDBUSY=0');
  let h = R('windCard(G())'); assert.match(txt(h), /Non indicato/); assert.doesNotMatch(h, /data-a="wd_d"/); assert.doesNotMatch(h, /data-a="wd_x"/); assert.match(h, /data-a="wd_q"/);
  const act = (a, v) => R(`windAct(${JSON.stringify(a)},${JSON.stringify(v)},G())`);
  act('wd_s', '+'); assert.deepEqual(J('G().wind'), { s: 5, src: 'm' }); act('wd_s', '+'); act('wd_s', '+'); assert.equal(R('G().wind.s'), 15);
  act('wd_s', '-'); act('wd_s', '-'); act('wd_s', '-'); act('wd_s', '-'); assert.equal(R('G().wind.s'), 0);           // non scende sotto 0
  for (let i = 0; i < 25; i++) act('wd_s', '+'); assert.equal(R('G().wind.s'), 100);                                 // né sale oltre 100
  act('wd_d', '315'); assert.equal(R('G().wind.d'), 315); h = R('windCard(G())'); assert.match(h, /data-v="315" class="on" aria-pressed="true">NO/); assert.match(txt(h), /100 km\/h da NO · forte · inserito a mano/);
  act('wd_d', '315'); assert.equal(R("'d' in G().wind"), false);                                                       // ritoccata = tolta
  R("G().wind={s:12,d:90,src:'o',t:1700000000000}"); assert.match(txt(R('windCard(G())')), /preso dal meteo online alle/); act('wd_s', '+'); assert.deepEqual(J('G().wind'), { s: 17, d: 90, src: 'm' });
  act('wd_x'); assert.equal(R("'wind' in G()"), false); assert.equal(R('windAct("wd_s","+",null)'), undefined);        // senza partita non fa nulla
  act('wd_q'); assert.deepEqual(J('UI.SHEET'), { k: 'wind' }); const sh = R('sheetHtml()'); assert.match(sh, /Leggere il vento dal meteo\?/); assert.match(sh, /open-meteo\.com/); assert.match(sh, /approssimata/); assert.match(sh, /data-a="wd_go"/); assert.match(sh, /data-a="shx">Annulla/); R('UI.SHEET=null');
  R('UI.WINDBUSY=1'); assert.match(R('windCard(G())'), /disabled/); R('UI.WINDBUSY=0');
});

test('statistiche generali: partite con vento per fascia, numeri calcolati a mano, «pochi dati» sotto 3 partite; nulla se nessuna partita ha il vento', APP_ONLY, () => {
  // ogni partita: 2 mete. calma (5 km/h): attacco goal, difesa goal = hold 1/1 break 1/1 · moderata (15): attacco goal + attacco turnover/loro = hold 1/2 · 2 partite forti (30, 40): attacco loro, difesa loro
  const mk = (id, w, pts) => mkGame({ id, roster: ros, tend: 5, points: pts, wind: w });
  const calm = mk('g1', { s: 5, src: 'm' }, [pt('O', [E.goal('a', 'b', 'n')]), pt('D', [E.pull('a'), E.def('c'), E.goal('b', 'a', 'n')])]);
  const mod = mk('g2', { s: 15, d: 90, src: 'o' }, [pt('O', [E.goal('a', 'b', 'n')]), pt('O', [E.to('c', 'l', 'c'), E.them()])]);
  const f1 = mk('g3', { s: 30, src: 'm' }, [pt('O', [E.to('a', 'l', 'c'), E.them()]), pt('D', [E.pull('a'), E.them()])]), f2 = mk('g4', { s: 40, src: 'm' }, [pt('O', [E.to('b', 'p', 'm'), E.them()]), pt('D', [E.pull('a'), E.them()])]);
  const sen = mk('g5', undefined, [pt('O', [E.goal('a', 'b', 'n')])]);
  app.setS({ roster: ros, games: [calm, mod, f1, f2, sen], events: [], teams: [], gid: null, tab: 'all', exc: [] }); R('normS()');
  const t = txt(R('windHtmlAll()'));
  assert.match(t, /Come cambiano le partite con il vento 4 partite/); assert.equal(R('OPEN.wnd'), undefined); assert.doesNotMatch(t, /Hold/);   // chiusa di partenza
  R('OPEN.wnd=true'); const o = txt(R('windHtmlAll()'));
  assert.match(o, /Calmo meno di 10 km\/h 1 2 mete 100% 1 su 1 100% 1 su 1 0,00 0 in 2 pochi dati/);
  assert.match(o, /Moderato 10–24 km\/h 1 2 mete 50% 1 su 2 – 0 su 0 0,50 1 in 2 pochi dati/);
  assert.match(o, /Forte 25 km\/h o più 2 4 mete 0% 0 su 2 0% 0 su 2 0,50 2 in 4 pochi dati/);
  assert.match(o, /4 partite su 5 hanno il vento indicato/); assert.match(o, /non entra nei confronti/);
  R('delete OPEN.wnd');
  app.setS({ roster: ros, games: [sen], events: [], teams: [], gid: null, tab: 'all', exc: [] }); assert.equal(R('windHtmlAll()'), '');
});
