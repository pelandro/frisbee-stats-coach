// «Annulla» e «Ripristina», timeout compresi; avvisi dopo una meta; fine partita in parità (js/06, 33).
// I tocchi passano dal gestore vero della pagina: qui si prova il motore iOS, che usa gli stessi moduli e accetta azioni dirette.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from '../../ios/engine/test/harness.mjs';

const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
async function game(first = 'O') {
  const h = await createEngine();
  await h.act('tab', 'team');
  for (const n of ['Anna', 'Bruno', 'Carla', 'Dario', 'Elena', 'Fabio', 'Giulia', 'Hugo']) { await h.set('#np', n); await h.act('add'); }
  await h.act('tab', 'home'); await h.act('newg'); await h.act('nfm', 'grass'); await h.act('nff', first); await h.act('nfc');
  const ids = await h.ids(); await start(h, ids);
  return { h, ids };
}
const start = async (h, ids) => { for (const id of ids.slice(0, 7)) await h.act('tog', id); await h.act('start'); };
const G = async h => (await h.state()).games[0];
const toast = h => h.lastToast;
const plain = g => { const o = JSON.parse(JSON.stringify(g)); delete o.u; return o; };

test('Ripristina rimette la partita esattamente com\'era: evento, meta chiusa, inizio meta', APP_ONLY, async () => {
  const { h, ids: [a, b] } = await game();
  await h.act('to'); await h.act('popt', 'tk:l'); await h.act('pick', a);
  const con = plain(await G(h));
  await h.act('undo'); assert.equal((await G(h)).cur.events.length, 0);
  assert.deepEqual([toast(h).message, toast(h).label], ['Turnover annullato', 'Ripristina']);
  await h.act('tundo'); assert.deepEqual(plain(await G(h)), con);
  await h.act('def'); await h.act('pick', b); await h.act('goal'); await h.act('pick', a); await h.act('pick', b);
  const chiusa = plain(await G(h)); assert.equal(chiusa.points.length, 1);
  await h.act('undo'); assert.equal((await G(h)).points.length, 0); await h.act('tundo'); assert.deepEqual(plain(await G(h)), chiusa);
});

test('tre «Annulla» di fila si ripristinano uno alla volta, nell\'ordine giusto', APP_ONLY, async () => {
  const { h, ids: [a, b] } = await game();
  const passi = [plain(await G(h))];
  await h.act('to'); await h.act('popt', 'tk:l'); await h.act('pick', a); passi.push(plain(await G(h)));
  await h.act('def'); await h.act('pick', b); passi.push(plain(await G(h)));
  await h.act('to'); await h.act('popt', 'tk:p'); await h.act('pick', b); passi.push(plain(await G(h)));
  for (let i = 0; i < 3; i++) await h.act('undo');
  assert.deepEqual(plain(await G(h)), passi[0]);
  for (let i = 1; i <= 3; i++) { await h.act('tundo'); assert.deepEqual(plain(await G(h)), passi[i], 'passo ' + i); }
  assert.equal(toast(h).message, 'Ripristinato'); assert.equal(toast(h).undo, false);
});

test('se dopo «Annulla» si registra altro, «Ripristina» non cancella nulla e lo dice', APP_ONLY, async () => {
  const { h, ids: [a, b] } = await game();
  await h.act('to'); await h.act('popt', 'tk:l'); await h.act('pick', a);
  await h.act('undo');
  h.ctx.FS_call('act', JSON.stringify({ a: 'inj' })); await h.drain(); await h.act('pick', a); await h.act('pick', (await h.ids())[7]);
  const ora = plain(await G(h));
  await h.act('tundo'); assert.deepEqual(plain(await G(h)), ora); assert.match(toast(h).message, /è cambiata/);
});

test('timeout: «Annulla» toglie quello se è l\'ultima cosa fatta, altrimenti l\'evento venuto dopo', APP_ONLY, async () => {
  const { h, ids: [a] } = await game();
  await h.act('tmo', 'us'); assert.match(h.call('view').live.undo.label, /timeout noi/);
  await h.act('to'); await h.act('popt', 'tk:l'); await h.act('pick', a); await h.act('tmo', 'them');
  await h.act('undo'); assert.deepEqual((await G(h)).tos.map(x => x.team), ['us']); assert.equal((await G(h)).cur.events.length, 1);
  await h.act('undo'); assert.equal((await G(h)).cur.events.length, 0); assert.equal((await G(h)).tos.length, 1);
  await h.act('undo'); assert.equal((await G(h)).tos.length, 0); assert.ok((await G(h)).cur);
  await h.act('tundo'); assert.deepEqual((await G(h)).tos.map(x => x.team), ['us']);
  await h.act('undo'); await h.act('undo'); assert.equal((await G(h)).cur, null);
});

test('timeout fuori regola: si registra, si avverte, si toglie con un tocco', APP_ONLY, async () => {
  const { h } = await game();
  await h.act('tmo', 'us'); await h.act('tmo', 'us');
  assert.equal((await G(h)).tos.length, 2); assert.match(toast(h).message, /registrato lo stesso\. Timeout già usato in questo tempo/); assert.equal(toast(h).label, 'Annulla');
  await h.act('tundo'); assert.equal((await G(h)).tos.length, 1);
});

test('meta subita: l\'avviso dice il risultato e la toglie subito', APP_ONLY, async () => {
  const { h, ids: [a] } = await game();
  await h.act('to'); await h.act('popt', 'tk:l'); await h.act('pick', a); await h.act('them');
  assert.deepEqual([toast(h).message, toast(h).label], ['Meta subita · 0–1', 'Annulla']);
  await h.act('tundo'); assert.equal((await G(h)).points.length, 0); assert.equal((await G(h)).cur.events.length, 1);
  assert.equal(toast(h).label, 'Ripristina');
  await h.act('tundo'); assert.equal((await G(h)).points.length, 1);
});

test('goal: «Correggi» riapre marcatore e assist (3 tocchi) e cambia solo quelli', APP_ONLY, async () => {
  const { h, ids: [a, b, c, d] } = await game();
  await h.act('goal'); await h.act('pick', a); await h.act('pick', b);
  assert.match(toast(h).message, /^Goal .*, assist .* · 1–0$/); assert.equal(toast(h).label, 'Correggi');
  const t1 = (await G(h)).points[0].t1;
  await h.act('tundo'); await h.act('pick', c); await h.act('pick', d);
  const g = await G(h); assert.equal(g.points.length, 1); assert.deepEqual(g.points[0].events, [{ t: 'goal', s: c, a: d, k: 'n' }]); assert.equal(g.points[0].t1, t1); assert.equal(g.cur, null);
});

test('fine in parità: si può terminare 1–1, conta come «pari» ovunque; senza mete no', APP_ONLY, async () => {
  const { h, ids } = await game();
  assert.match(h.call('view').live.end.why, /almeno una meta/);
  await h.act('goal'); await h.act('pick', ids[0]); await h.act('pick', ids[1]);
  await start(h, ids); await h.act('pull'); await h.act('pick', ids[0]); await h.act('them');
  assert.ok(!h.call('view').live.end.off);
  await h.act('endg'); assert.match(JSON.stringify(h.call('view').modal), /1–1, pareggio/); await h.tick(600); await h.act('cfmgo');
  assert.ok((await G(h)).tend);
  assert.match(JSON.stringify(h.call('view')), /PAREGGIO/);
  await h.act('back'); assert.deepEqual([h.call('view').home.games[0].status, h.call('view').home.games[0].statusLabel], ['drawn', 'PARI']);
  await h.act('tab', 'all'); assert.match(JSON.stringify(h.call('view')), /0 vinte · 1 pari · 0 perse/);
});

test('numero di timeout per squadra: si cambia dalla partita, anche con la meta in corso, e vale per la regola', APP_ONLY, async () => {
  const { h } = await game();
  const lim = () => h.call('view').live.timeouts;
  assert.deepEqual([lim().limit.label, lim().limit.value], ['Timeout per squadra', '2']);
  await h.act('gtmax', '+'); await h.act('gtmax', '+'); assert.equal((await G(h)).tmax, 4); assert.ok((await G(h)).cur, 'la meta in corso resta');
  assert.match(lim().buttons[0].label, /0\/4/);
  h.lastToast = null; for (let i = 0; i < 4; i++) await h.act('tmo', 'us');
  assert.equal(h.lastToast, null, 'quattro timeout con limite 4: nessun avviso');
  await h.act('tmo', 'us'); assert.match(toast(h).message, /Timeout finiti \(4\/4\)/);
  for (let i = 0; i < 6; i++) await h.act('gtmax', '-'); assert.equal((await G(h)).tmax, 0);
  for (let i = 0; i < 12; i++) await h.act('gtmax', '+'); assert.equal((await G(h)).tmax, 9);
});

test('meta scartata (fine partita e «Riapri») o eliminata: nella meta nuova «Annulla» toglie l\'ultima azione, non il vecchio timeout', APP_ONLY, async () => {
  for (const via of ['fine', 'elimina']) {
    const { h, ids } = await game();
    await h.act('to'); await h.act('popt', 'tk:l'); await h.act('pick', ids[0]); await h.act('def'); await h.act('pick', ids[1]);
    await h.act('goal'); await h.act('pick', ids[0]); await h.act('pick', ids[1]);                                    // 1–0: la partita si può terminare
    await start(h, ids); await h.act('tmo', 'us');                                                                     // timeout a meta iniziata, senza eventi (e = 0)
    if (via === 'fine') { await h.act('endg'); await h.tick(400); await h.act('cfmgo'); await h.act('reopen'); await h.tick(400); await h.act('cfmgo'); }
    else { await h.act('ed', undefined, { i: 1 }); await h.act('epdel'); await h.tick(400); await h.act('cfmgo'); }
    let g = await G(h); assert.equal(g.cur, null, via); assert.equal(g.tos.length, 1); assert.ok(!g.tend, via);
    if (g.sel.length === 7) await h.act('start'); else await start(h, ids);                                            // la linea scelta per la meta scartata è ancora pronta
    assert.ok((await G(h)).cur, via);
    await h.act('undo'); g = await G(h);
    assert.equal(g.tos.length, 1, via + ': il timeout chiamato prima resta'); assert.equal(g.cur, null, via + ': è l\'inizio della meta a essere annullato');
  }
});

test('evento eliminato e ripristinato dall\'avviso: anche il timeout chiamato dopo torna al suo posto', APP_ONLY, async () => {
  const { h, ids: [a, b] } = await game();
  await h.act('to'); await h.act('popt', 'tk:l'); await h.act('pick', a); await h.act('def'); await h.act('pick', b); await h.act('tmo', 'us');
  const prima = plain(await G(h)); assert.equal(prima.tos[0].e, 2);
  await h.act('ed', undefined, { i: 0 }); await h.act('edel', undefined, { i: 0 }); assert.equal((await G(h)).tos[0].e, 1);
  await h.act('tundo'); assert.deepEqual(plain(await G(h)), prima);
  // meta chiusa: togliendo un evento il timeout segue, così se la meta riprende «Annulla» lo trova
  await h.act('edx'); await h.act('goal'); await h.act('pick', a); await h.act('pick', b); assert.equal((await G(h)).points.length, 1);
  await h.act('ed', undefined, { i: 0 }); await h.act('edel', undefined, { i: 0 }); await h.act('edx');
  assert.equal((await G(h)).tos[0].e, 1); await h.act('undo'); await h.act('undo');
  const g = await G(h); assert.equal(g.tos.length, 0, 'prima si toglie il timeout'); assert.equal(g.cur.events.length, 1, 'l\'evento resta');
});

test('partita già salvata con un timeout rimasto legato a una meta scartata: alla riapertura «Annulla» funziona', APP_ONLY, async () => {
  const { h, ids } = await game(); await h.act('goal'); await h.act('pick', ids[0]); await h.act('pick', ids[1]);
  const s = JSON.parse(JSON.stringify(await h.state())); s.games[0].tos = [{ team: 'us', pt: 0, h: 1, e: 0 }, { team: 'them', pt: 1, h: 1, e: 0 }];
  const k = await createEngine({ seed: s }), g = (await k.state()).games[0];
  assert.deepEqual(JSON.parse(JSON.stringify(g.tos.map(x => x.e))), [0, -1], 'si corregge solo quello della meta che non c\'è più');
});

test('annullando una meta finita fino al suo inizio si ritrova la linea che era in campo', APP_ONLY, async () => {
  const { h, ids } = await game(); const line = ids.slice(0, 7);
  await h.act('goal'); await h.act('pick', ids[0]); await h.act('pick', ids[1]); assert.deepEqual([...(await G(h)).sel], [], 'finita la meta si sceglie una linea nuova');
  await h.act('undo'); await h.act('undo');
  const g = await G(h); assert.equal(g.cur, null); assert.equal(g.points.length, 0); assert.deepEqual([...g.sel], line);
  await h.act('start'); assert.deepEqual([...(await G(h)).cur.players], line);
  // un cambio per infortunio: torna la linea di partenza, non chi è entrato dopo
  await h.act('inj'); await h.act('pick', ids[0]); await h.act('pick', ids[7]); await h.act('goal'); await h.act('pick', ids[1]); await h.act('pick', ids[2]);
  await h.act('undo'); await h.act('undo'); await h.act('undo'); assert.deepEqual([...(await G(h)).sel], line);
});
