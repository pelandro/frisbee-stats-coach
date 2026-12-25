// Tra una meta e l'altra e durante la meta: linee salvate, chi è fresco, numeri rapidi, pull saltato, turnover in due tocchi, nuovo obiettivo (js/06, 28, 28a, 33).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from '../../ios/engine/test/harness.mjs';

const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const NOMI = ['Anna', 'Bruno', 'Carla', 'Dario', 'Elena', 'Fabio', 'Giulia', 'Hugo', 'Irene'];
async function game(first = 'O') {
  const h = await createEngine();
  await h.act('tab', 'team');
  for (const n of NOMI) { await h.set('#np', n); await h.act('add'); }
  const ids = (await h.state()).roster.map(p => p.id);
  await h.act('tab', 'home'); await h.act('newg'); await h.act('nfm', 'grass'); await h.act('nff', first); await h.act('nfc');
  return { h, ids };
}
const line = async (h, ids) => { const g = await G(h); if (g.sel.length) await h.act('selclr'); for (const id of ids) await h.act('tog', id); };
const G = async h => (await h.state()).games[0];
const goal = async (h, a, b) => { await h.act('goal'); await h.act('pick', a); await h.act('pick', b); };
const live = h => h.view().live;

test('linee salvate: si salva quella scelta, si rinomina in Squadra, un tocco la richiama', APP_ONLY, async () => {
  const { h, ids } = await game();
  assert.equal((await h.state()).lines, undefined, 'chi non le usa non ha dati in più');
  await line(h, ids.slice(0, 7)); await h.act('lnsave');
  let L = (await h.state()).lines; assert.equal(L.length, 1); assert.deepEqual(L[0].ids, ids.slice(0, 7)); assert.equal(L[0].name, 'Linea 1');
  await h.act('back'); await h.act('tab', 'team'); await h.act('lned', L[0].id); await h.set('#lnn', 'Attacco', { change: true }); await h.act('lntog', ids[0]); await h.act('lntog', ids[8]);
  L = (await h.state()).lines; assert.equal(L[0].name, 'Attacco'); assert.deepEqual(L[0].ids, ids.slice(1, 7).concat(ids[8]));
  await h.act('tab', 'home'); await h.act('opg', (await G(h)).id); await h.act('selclr'); await h.act('lnuse', L[0].id);
  assert.deepEqual((await G(h)).sel, L[0].ids);
});

test('linee salvate: si elimina con Annulla, un giocatore tolto dalla rosa esce dalle linee, non si duplicano', APP_ONLY, async () => {
  const { h, ids } = await game();
  await line(h, ids.slice(0, 7)); await h.act('lnsave'); await h.act('lnsave');
  assert.equal((await h.state()).lines.length, 1);
  const id = (await h.state()).lines[0].id;
  await h.act('tab', 'team'); await h.act('lned', id); await h.act('lndel'); assert.equal((await h.state()).lines.length, 0);
  await h.act('tundo'); assert.equal((await h.state()).lines.length, 1);
  await h.act('del', ids[2]); await h.tick(400); await h.act('cfmgo'); assert.equal((await h.state()).lines[0].ids.includes(ids[2]), false);
});

test('chi è fresco: «N di fila», «fuori da N», e si nota chi gioca da tre mete', APP_ONLY, async () => {
  const { h, ids } = await game();
  const f = id => live(h).setup.sections.flatMap(s => s.players).find(p => p.id === id);
  assert.equal(f(ids[0]).fresh, null);
  await line(h, ids.slice(0, 7)); await h.act('start'); await goal(h, ids[0], ids[1]);
  assert.deepEqual([f(ids[0]).fresh, f(ids[8]).fresh], ['ultima meta', '0 mete']);
  await line(h, ids.slice(1, 8)); await h.act('start'); await h.act('pskip'); await h.act('them');
  await line(h, ids.slice(2, 9)); await h.act('start'); await goal(h, ids[3], ids[4]);
  assert.deepEqual([f(ids[0]).fresh, f(ids[1]).fresh, f(ids[3]).fresh, f(ids[3]).tired, f(ids[8]).fresh], ['fuori da 2', 'fuori da 1', '3 di fila', true, 'ultima meta']);
});

test('«Salta» fa ripartire il gioco e non entra nel conteggio dei pull', APP_ONLY, async () => {
  const { h, ids } = await game('D');
  await line(h, ids.slice(0, 7)); await h.act('start'); assert.equal(live(h).point.possession, 'pull');
  await h.act('pskip'); assert.equal(live(h).point.possession, 'them'); assert.match(live(h).point.events[0].text, /Pull non registrato/);
  await h.act('them'); await h.act('open', 'qn');
  const pull = live(h).quick.rows.find(r => r.label === 'Pull dentro'); assert.deepEqual([pull.value, pull.note], ['0', 'su 0']);
});

test('turnover in due tocchi: basta il nome; il tipo si aggiunge dall\'avviso senza creare un altro evento', APP_ONLY, async () => {
  const { h, ids: [a, ...o] } = await game();
  await line(h, [a, ...o.slice(0, 6)]); await h.act('start');
  await h.act('to'); await h.act('pick', a);
  assert.deepEqual((await G(h)).cur.events, [{ t: 'to', p: a, k: null }]); assert.equal(live(h).point.possession, 'them');
  assert.match(live(h).point.events[0].text, /tipo da precisare/); assert.equal(h.lastToast.label, 'Aggiungi il tipo');
  await h.act('tundo'); await h.act('pick', 'p');
  assert.deepEqual((await G(h)).cur.events, [{ t: 'to', p: a, k: 'p' }]);
  await h.act('def'); await h.act('pick', a); await h.act('to'); await h.act('popt', 'tk:l'); await h.act('pick', a);
  assert.deepEqual((await G(h)).cur.events.at(-1), { t: 'to', p: a, k: 'l' }, 'il tipo si può ancora scegliere prima');
});

test('nuovo obiettivo: il time cap è il punteggio più alto + 1, l\'half non scatta da solo, si torna indietro', APP_ONLY, async () => {
  const { h, ids } = await game();
  const p = async () => { await line(h, ids.slice(0, 7)); await h.act('start'); if (live(h).point.possession === 'pull') { await h.act('pskip'); await h.act('def'); await h.act('pick', ids[2]); } await goal(h, ids[0], ids[1]); };
  await p(); await p();
  await h.act('gtcap', 't'); let g = await G(h); assert.deepEqual([g.cap, g.hc, g.cap0, g.half], [3, 8, 15, null]);
  await h.act('tundo'); g = await G(h); assert.deepEqual([g.cap, g.hc, g.cap0], [15, undefined, undefined]);
  await h.act('gtcap', 't'); await h.act('gtcap', '+'); assert.equal((await G(h)).cap, 4);
  await p(); g = await G(h); assert.equal(g.half, null, 'l\'half non si segna da solo perché l\'obiettivo si è abbassato'); assert.equal(live(h).setup.capReached, false);
  await h.act('gtcap', '-'); assert.equal((await G(h)).cap, 4, 'mai sotto il punteggio più alto + 1');
  await p(); assert.equal(live(h).setup.capReached, true);
});

test('half cap: l\'half scatta al nuovo punteggio', APP_ONLY, async () => {
  const { h, ids } = await game();
  const p = async () => { await line(h, ids.slice(0, 7)); await h.act('start'); if (live(h).point.possession === 'pull') { await h.act('pskip'); await h.act('def'); await h.act('pick', ids[2]); } await goal(h, ids[0], ids[1]); };
  await p(); await h.act('ghcap', 't'); assert.equal((await G(h)).hc, 2);
  await p(); assert.equal((await G(h)).half, 2);
});
