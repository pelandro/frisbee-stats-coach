/* Hold e break con il giocatore in campo, grafici a parole, backup con una meta in corso. Solo dati inventati. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp, TARGET } from './helpers/load-original.mjs';
const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };

const ROS = ['a', 'b', 'c', 'd'].map((id, i) => ({ id, name: 'Nome ' + id.toUpperCase(), num: i + 1 }));
const goal = (s, a) => ({ t: 'goal', s, a }), them = { t: 'them' }, to = (p, k) => ({ t: 'to', p, k });
const P = (type, players, ...events) => ({ type, players, events, marks: {}, t0: 0, t1: 60000 });
const boot = (points, extra = {}) => {
  const g = Object.assign({ id: 'g1', name: 'Prova', mode: 'grass', cap: 15, tmax: 2, date: '01/02/2027', t0: 1, roster: ROS, points, tos: [], cur: null, sel: [] }, extra);
  const app = loadApp({ state: { roster: ROS, events: [], teams: [], games: [g], gid: 'g1', tab: 'stats' } }); return app;
};
const list = (app, code) => JSON.parse(app.ev(`JSON.stringify(${code})`));

test('hold e break con il giocatore in campo: solo mete concluse, percentuale da cinque mete in su', APP_ONLY, () => {
  const app = boot([...Array(5)].map((_, i) => P('O', ['a', 'b'], i < 4 ? goal('a', 'b') : them)).concat([P('D', ['a', 'c'], { t: 'def', p: 'a' }, goal('a', 'c')), P('D', ['a', 'c'], them)]), { cur: P('O', ['a', 'd']) });
  const r = Object.fromEntries(list(app, 'stats(G())').map(x => [x.id, x]));
  assert.deepEqual([r.a.no, r.a.ho, r.a.nd, r.a.bd], [5, 4, 2, 1]); assert.equal(r.a.pa, 6, 'la meta in corso conta fra le giocate, non nella percentuale');
  assert.equal(r.a.hp, .8); assert.equal(r.a.bp, -1); assert.equal(r.d.hp, -1);
  const h = app.ev("UI.TB='i',ptable(G(),true,false)"); assert.match(h, /80%/); assert.match(h, /Media della squadra: hold 80%, break 50%/);
  app.ev("UI.PLY='a'"); const p = app.ev('playerHtml()'); assert.match(p, /La squadra con questo giocatore in campo/); assert.match(p, /<b>80%<\/b> <small>4 su 5 · squadra 80%<\/small>/); assert.doesNotMatch(p, /Break in difesa/);
});

test('grafici a parole per VoiceOver: i valori stanno nell\'etichetta', APP_ONLY, () => {
  const app = boot([P('O', ['a'], goal('a', 'b')), P('D', ['a'], them), P('D', ['a'], them)]);
  assert.match(app.ev('lvSummary(fv(G()),false)'), /role="img" aria-label="Vantaggio dopo ogni meta\. meta 1: \+1, meta 2: pari, meta 3: meno 1\."/);
});

test('backup con una meta in corso: il messaggio dice che non è inclusa', APP_ONLY, async () => {
  const files = [], pts = [P('O', ['a'], goal('a', 'b'))];
  for (const [cur, re] of [[null, /^Backup pronto ✓$/], [P('D', ['a']), /^Backup pronto ✓ Senza la meta in corso/]]) {
    const app = boot(pts, { cur }); assert.match(await app.ev('backupDl()'), re); files.push(app);
  }
});
