/* Conto alla rovescia dei timeout, confronto fra due partite, immagine per la chat, andamento del giocatore, home senza doppioni. Solo dati inventati. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { createEngine } from '../../ios/engine/test/harness.mjs';
const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };

const ROS = ['a', 'b', 'c'].map((id, i) => ({ id, name: 'Nome ' + id.toUpperCase(), num: i + 1 }));
const goal = (s, a) => ({ t: 'goal', s, a }), them = { t: 'them' };
const P = (type, ...events) => ({ type, players: ['a', 'b', 'c'], events, marks: {}, t0: 0, t1: 60000 });
const G = (id, name, points, extra) => Object.assign({ id, name, mode: 'grass', cap: 15, tmax: 2, date: '01/02/2027', t0: 1, tend: 2, roster: ROS, points, tos: [], cur: null, sel: [] }, extra);
const boot = (games, extra) => loadApp({ state: Object.assign({ roster: ROS, events: [], teams: [], games, gid: null, tab: 'home' }, extra) });
const J = (app, c) => JSON.parse(app.ev(`JSON.stringify(${c})`));

test('timeout: parte il conto, la durata si cambia e resta, si chiude; togliere il timeout lo ferma; nei dati della partita non entra nulla', APP_ONLY, async () => {
  const h = await createEngine();
  await h.act('tab', 'team'); for (const n of ['Anna', 'Bruno', 'Carla', 'Dario', 'Elena', 'Fabio', 'Giulia']) { await h.set('#np', n); await h.act('add'); }
  await h.act('tab', 'home'); await h.act('newg'); await h.act('nfm', 'grass'); await h.act('nff', 'O'); await h.act('nfc');
  const conto = () => h.view().live.timeouts.countdown;
  assert.equal(conto(), null); await h.act('tmo', 'us');
  assert.equal(conto().label, 'Timeout noi'); assert.equal(conto().end - conto().start, 75000); assert.match(h.call('screenHtml'), /id="tmct"[^>]*>1:1[45]</);
  await h.act('tmcd', '+'); assert.equal(conto().end - conto().start, 90000); assert.equal((await h.state()).tod, 90);
  await h.act('tmcx'); assert.equal(conto(), null); assert.equal((await h.state()).games[0].tos.length, 1);
  await h.act('tmo', 'them'); assert.equal(conto().end - conto().start, 90000); await h.act('tmundo'); assert.equal(conto(), null);
  assert.ok(!/tmc|tod/i.test(JSON.stringify((await h.state()).games)));
});

test('timeout: «Annulla» ferma anche il conto; finisce quando si riprende a giocare, ma non per un cambio di giocatore', APP_ONLY, async () => {
  const h = await createEngine();
  await h.act('tab', 'team'); for (const n of ['Anna', 'Bruno', 'Carla', 'Dario', 'Elena', 'Fabio', 'Giulia', 'Hugo']) { await h.set('#np', n); await h.act('add'); }
  await h.act('tab', 'home'); await h.act('newg'); await h.act('nfm', 'grass'); await h.act('nff', 'O'); await h.act('nfc');
  const conto = () => h.view().live.timeouts.countdown, ids = (await h.state()).roster.map(p => p.id), giocatori = async () => (await h.state()).games[0].cur.players;
  for (const id of ids.slice(0, 7)) await h.act('tog', id);
  await h.act('start'); assert.ok((await h.state()).games[0].cur, 'meta iniziata');
  await h.act('tmo', 'us'); assert.equal(conto().label, 'Timeout noi');
  await h.act('undo'); assert.equal((await h.state()).games[0].tos.length, 0); assert.equal(conto(), null);
  await h.act('tmo', 'us'); await h.act('inj'); await h.act('pick', ids[0]); await h.act('pick', ids[7]);
  assert.ok((await giocatori()).includes(ids[7]), 'cambio fatto'); assert.ok(conto(), 'il cambio non ferma il conto');
  await h.act('to'); await h.act('pick', ids[1]); assert.equal(conto(), null);
});

test('confronto: partite o eventi, stessi numeri del Riepilogo, scelte che restano valide', APP_ONLY, () => {
  const app = boot([G('g3000000000000', 'vs Tre', [P('O', them), P('D', them)]), G('g2000000000000', 'vs Due', [P('O', goal('a', 'b')), P('O', { t: 'to', p: 'a', k: 'l' }, them), P('D', { t: 'def', p: 'b' }, goal('b', 'a'))], { ev: 'e1' }), G('g1000000000000', 'vs <Uno>', [P('O', goal('a', 'b'))])], { events: [{ id: 'e1', name: 'Coppa' }], tab: 'all' });
  assert.deepEqual(J(app, 'cfItems().map(x=>x.id)'), ['e:e1', 'g:g3000000000000', 'g:g2000000000000', 'g:g1000000000000']);
  assert.deepEqual(J(app, 'cfPick(cfItems()).map(x=>x.name)'), ['vs Due', 'vs Tre']);
  assert.deepEqual(J(app, 'cfNums(cfItems()[2].gs)').rows, [['Mete segnate–subite', '2–1'], ['Hold', '1/2 (50%)'], ['Clean hold', '1/1 (100%)'], ['Break', '1/1 (100%)'], ['Break chance convertite', '1/1 (100%)'], ['Efficienza offensiva', '2/3 (67%)'], ['Turnover per meta', '0,33 (1 in 3 mete)'], ['Difese per meta', '0,33 (1 in 3 mete)']]);
  app.ev("cfAct('cfo','a');cfAct('cfv','g:g1000000000000')"); const h = app.ev('cfHtml()'); assert.match(h, /vs &lt;Uno&gt;/); assert.doesNotMatch(h, /<Uno>/);
  assert.deepEqual(J(app, 'cfPick(cfItems()).map(x=>x.name)'), ['vs <Uno>', 'vs Tre']);
  app.ev("UI.LV='a';UI.LVS='cf'"); assert.match(app.ev('allHtml()'), /Efficienza offensiva/);
  assert.ok(!J(boot([G('g1', 'Una', [P('O', goal('a', 'b'))])], { tab: 'all' }), 'anSecs(agg()).map(x=>x[0])').includes('cf'), 'con una sola partita la voce non c\'è');
});

test('immagine per la chat: risultato, quattro numeri, i tre migliori per plus/minus', APP_ONLY, () => {
  const app = boot([G('g1', 'vs Uno', [P('O', goal('a', 'b')), P('O', goal('a', 'c')), P('D', them), P('O', { t: 'to', p: 'c', k: 'p' }, them)])]);
  const d = J(app, 'cardData(S.games[0])');
  assert.deepEqual([d.result, d.us, d.them], ['PAREGGIO', 2, 2]); assert.deepEqual(d.tiles.map(t => t.label + ' ' + t.value), ['Hold 2/3', 'Break 0/1', 'Turnover 1', 'Difese 0']);
  assert.deepEqual(d.top.map(t => t.value), ['+2', '+1', '0']);
});

test('andamento del giocatore: plus/minus e turnover per partita, dalla più vecchia; con una sola partita non c\'è', APP_ONLY, () => {
  const g1 = G('g1000000000000', 'Uno', [P('O', goal('a', 'b'))]), g2 = G('g2000000000000', 'Due', [P('O', { t: 'to', p: 'a', k: 'l' }, them)]);
  const app = boot([g2, g1]); app.ev("UI.PLY='a'");
  const h = app.ev('playerHtml()'); assert.match(h, /aria-label="Plus\/minus, partita per partita dalla più vecchia\. 1: \+1, 2: meno 1\."/); assert.match(h, /aria-label="Turnover, [^"]*1: 0, 2: \+1\."/);
  const una = boot([g1]); una.ev("UI.PLY='a'"); assert.doesNotMatch(una.ev('playerHtml()'), /<h2>Andamento<\/h2>/);
});

test('home: la partita in corso sta solo in evidenza, con il suo menu; un evento vuoto dice «Nessuna partita»', APP_ONLY, () => {
  const app = boot([G('g2', 'Aperta', [P('O', goal('a', 'b'))], { tend: null }), G('g1', 'Finita', [P('O', goal('a', 'b'))])], { events: [{ id: 'e1', name: 'Coppa' }] });
  const h = app.ev('homeX()'); assert.equal((h.match(/data-a="opg" data-v="g2"/g) || []).length, 1); assert.match(h, /data-a="menu" data-v="g2"/); assert.match(h, /data-a="opg" data-v="g1"/); assert.match(h, /Nessuna partita/);
});

test('timeout: quando il conto si chiude da solo (logica della PWA)', APP_ONLY, () => {
  const g = G('g1', 'vs Uno', [], { tend: null, cur: { type: 'O', players: ['a', 'b', 'c'], field: ['a', 'b', 'c'], events: [], marks: {}, t0: 1 } }), app = boot([g]);
  const via = () => app.ev("S.games[0].tos.push({team:'us',pt:0,e:0});tmcStart(S.games[0],'us')"), acceso = () => app.ev('!!tmcNow(S.games[0])');
  via(); assert.equal(acceso(), true);
  app.ev("S.games[0].cur.events.push({t:'inj',o:'a',i:'b'})"); assert.equal(acceso(), true, 'un cambio non riprende il gioco');
  app.ev("S.games[0].cur.events.push({t:'to',p:'b'})"); assert.equal(acceso(), false, 'il gioco è ripreso');
  via(); app.ev('S.games[0].tos.pop()'); assert.equal(acceso(), false, 'timeout annullato');
});
