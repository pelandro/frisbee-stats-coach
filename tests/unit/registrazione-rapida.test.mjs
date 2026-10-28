// Registrazione veloce (js/06-regole-partita.js, 15-conferme-selettori.js, 38-azioni-modifica.js): ogni evento ha UN foglio. Le opzioni (tipo di difesa, tipo di assist, tipo e «dove» del turnover,
// pull dentro/fuori) si scelgono PRIMA di toccare il nome, con il valore di partenza già evidenziato; il nome registra. Qui si contano i tocchi e si controlla che nessuna informazione vada persa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { emptyGame, makeRoster, BASE_TS } from '../fixtures/builders.mjs';

const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const roster = makeRoster(8), ids = roster.slice(0, 7).map(p => p.id), [A, B, C, D] = ids;
const app = loadApp();
const R = code => app.ev(code);
R('globalThis.__t=(fn)=>{const g=G();fn(g);return g};');

function live({ type = 'O', events = [] } = {}) {
  const g = emptyGame({ id: 'g1', roster, ids: roster.map(p => p.id) });
  g.t0 = BASE_TS; g.first = type;
  g.cur = { players: ids.slice(), field: ids.slice(), events, type, t0: Date.now() - 20000 };
  app.setS({ roster, games: [g], events: [], teams: [], gid: 'g1', tab: 'game' });
  R('UI.P=null;UI.ED=null');
}
const cur = () => app.S().games[0].cur, game = () => app.S().games[0];
const open = p => R(`UI.P=${JSON.stringify(p)}`);                          // il foglio aperto dal tasto (Goal, Difesa…), con le opzioni eventualmente già scelte
const pk = v => R(`__t(g=>pick(g,${JSON.stringify(v)}))`);
const picker = () => R('UI.P');
const html = () => R('pickerHtml(G())');

test('DIFESA: «Difesa» + il nome = 2 tocchi (tipo normale di partenza, evidenziato); con il tipo scelto prima resta 2 tocchi dopo «Difesa»; il tipo non si perde', APP_ONLY, () => {
  live({ type: 'D' });
  open({ k: 'd1' }); assert.match(html(), /data-a="popt" data-v="dk:n" aria-pressed="true"/); assert.match(html(), /data-a="popt" data-v="dk:t" aria-pressed="false"/);   // «Normale» evidenziato
  pk(B); assert.equal(picker(), null); assert.deepEqual(cur().events.at(-1), { t: 'def', p: B, k: 'n' });
  open({ k: 'd1', dk: 't' }); assert.match(html(), /data-v="dk:t" aria-pressed="true"/); pk(C); assert.deepEqual(cur().events.at(-1), { t: 'def', p: C, k: 't' });   // in tuffo
  open({ k: 'd1', dk: 's' }); pk(D); assert.deepEqual(cur().events.at(-1), { t: 'def', p: D, k: 's' });                                                       // stall out
  open({ k: 'd1', dk: 't' }); pk('unk'); assert.deepEqual(cur().events.at(-1), { t: 'def', p: 'unk', k: null });                                             // «Non ricordo»: come prima, nessun tipo
});

test('GOAL (semplice): «Goal» + chi segna + assist = 3 tocchi (erano 4); il tipo di assist (normale / sparo) è sul foglio dell\'assist; Callahan e «non ricordo» come prima', APP_ONLY, () => {
  live();
  open({ k: 'g1' }); pk(A); assert.equal(picker().k, 'g2'); assert.match(html(), /data-v="ak:n" aria-pressed="true"/); assert.match(html(), /data-v="ak:s" aria-pressed="false"/);
  pk(B); assert.deepEqual(game().points[0].events.at(-1), { t: 'goal', s: A, a: B, k: 'n' }); assert.equal(game().cur, null);
  live(); open({ k: 'g1' }); pk(A); R('UI.P.ak="s"'); pk(B); assert.deepEqual(game().points[0].events.at(-1), { t: 'goal', s: A, a: B, k: 's' });          // sparo scelto prima di toccare l'assist
  live(); open({ k: 'g1' }); pk(A); pk('unk'); assert.deepEqual(game().points[0].events.at(-1), { t: 'goal', s: A, a: 'unk', k: null });                    // assist «non ricordo»
  live({ events: [{ t: 'to', p: A, k: 'l' }] }); R('G().cur.type="D"'); open({ k: 'g1' }); pk(C); assert.equal(picker().k, 'cal');                              // senza disco: Callahan, invariato
});

test('TURNOVER (semplice): tipo (e «dove», facoltativo) sul foglio + il nome = «Turnover» + 2 tocchi (erano 4 con «Salta»); senza tipo il nome non registra e compare l\'avviso', APP_ONLY, () => {
  live();
  open({ k: 'to1' }); assert.match(html(), /data-v="tk:l" aria-pressed="false"/); assert.match(html(), /data-v="tw:c" aria-pressed="false"/);   // nessun tipo preselezionato: va scelto
  pk(A); assert.equal(picker().k, 'to1'); assert.equal(picker().hint, 1); assert.equal(cur().events.length, 0); assert.match(html(), /Scegli prima il tipo di turnover/);
  open({ k: 'to1', tk: 'l' }); pk(A); assert.equal(picker(), null); assert.deepEqual(cur().events.at(-1), { t: 'to', p: A, k: 'l' });                          // senza «dove»: nessuna località
  open({ k: 'to1', tk: 'p', tw: 'm' }); pk(B); assert.deepEqual(cur().events.at(-1), { t: 'to', p: B, k: 'p', loc: 'm' });                                      // errore di presa in meta
  open({ k: 'to1', tk: 'i', tw: 'c' }); pk(C); assert.deepEqual(cur().events.at(-1), { t: 'to', p: C, k: 'i', loc: 'c' });
  open({ k: 'to1' }); pk('unk'); assert.deepEqual(cur().events.at(-1), { t: 'to', p: 'unk', k: null });                                                        // «Non ricordo»: nessun tipo richiesto, come prima
  open({ k: 'to1' }); pk('opp'); assert.deepEqual(cur().events.at(-1), { t: 'opp' });                                                                           // errore avversario
});

test('PULL: «Pull» + il nome = 2 tocchi (dentro il campo di partenza, evidenziato); «Fuori» si sceglie prima', APP_ONLY, () => {
  live({ type: 'D' });
  open({ k: 'pl1' }); assert.match(html(), /data-v="po:in" aria-pressed="true"/); assert.match(html(), /data-v="po:out" aria-pressed="false"/);
  pk(A); assert.deepEqual(cur().events.at(-1), { t: 'pull', p: A, out: false });
  open({ k: 'pl1', po: 'out' }); pk(B); assert.deepEqual(cur().events.at(-1), { t: 'pull', p: B, out: true });
  open({ k: 'pl1', po: 'out' }); pk('unk'); assert.deepEqual(cur().events.at(-1), { t: 'pull', p: 'unk', out: true });
});

test('CORREZIONE IMMEDIATA: ✏ su un evento della meta in corso apre lo stesso foglio con le opzioni dell\'evento; cambiando solo il giocatore tipo, dove, sparo e dentro/fuori restano', APP_ONLY, () => {
  live({ type: 'D', events: [{ t: 'pull', p: A, out: true }, { t: 'def', p: B, k: 't' }, { t: 'to', p: C, k: 'p', loc: 'm' }, { t: 'opp' }] });
  const lve = i => R(`act2({dataset:{a:'lve',i:'${i}'}})`);
  lve(0); assert.deepEqual([picker().k, picker().po, picker().ed.pi, picker().ed.ei], ['pl1', 'out', 0, 0]); pk(D); assert.deepEqual(cur().events[0], { t: 'pull', p: D, out: true });   // stesso pull fuori, un altro giocatore
  lve(1); assert.equal(picker().dk, 't'); pk(A); assert.deepEqual(cur().events[1], { t: 'def', p: A, k: 't' });                                                                     // stessa difesa in tuffo
  lve(2); assert.deepEqual([picker().tk, picker().tw], ['p', 'm']); pk(D); assert.deepEqual(cur().events[2], { t: 'to', p: D, k: 'p', loc: 'm' });
  lve(3); assert.equal(picker(), null);                                                                                                                                              // «errore avversario»: niente da correggere
  assert.equal(cur().events.length, 4); assert.equal(game().points.length, 0);                                                                                                       // nessun evento in più, nessuna meta chiusa
  lve(2); R('UI.P.tk="l"'); R('UI.P.tw=""'); pk(D); assert.deepEqual(cur().events[2], { t: 'to', p: D, k: 'l' });                                                                      // e si può cambiare il tipo
});

test('i valori delle opzioni non toccano i dati: dentro la modifica della meta un goal con sparo resta di sparo se si cambia solo chi ha segnato', APP_ONLY, () => {
  live({ events: [{ t: 'goal', s: A, a: B, k: 's' }] });
  R('UI.ED=0;G().points.push(G().cur);G().cur=null');                       // la meta è chiusa: si corregge dalla scheda «Modifica meta»
  R(`act2({dataset:{a:'eedit',i:'0'}})`); assert.equal(picker().ak, 's'); pk(C); pk(D);
  const e = game().points[0].events[0]; assert.deepEqual([e.s, e.a, e.k], [C, D, 's']);
});
