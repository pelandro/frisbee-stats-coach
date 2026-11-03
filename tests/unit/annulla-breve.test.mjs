// undoShort (js/08-vista-home.js): cosa toglierebbe «Annulla» adesso, in breve, per il pulsante «↩ Annulla · Goal #8 Hugo».
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { E, mkPoint, mkGame, makeRoster } from '../fixtures/builders.mjs';

const roster = makeRoster(4, { gender: false });   // #1 Anna, #2 Bruno…
const app = loadApp({ state: { roster, games: [], events: [], teams: [] } });
const p = i => roster[i].id;
const u = g => app.call('undoShort', g);

test('niente da annullare: stringa vuota', () => {
  assert.equal(u(mkGame({ cur: null, points: [] })), '');
});
test('meta appena iniziata senza eventi: «inizio meta»', () => {
  assert.equal(u(mkGame({ cur: mkPoint('O', []) })), 'inizio meta');
});
test('ultimo evento della meta in corso: tipo e giocatore', () => {
  const g = mkGame({ cur: mkPoint('O', [E.to(p(1), 'p')]) });
  assert.match(u(g), /^Turnover .*Bruno/);
  const g2 = mkGame({ cur: mkPoint('D', [E.pull(p(0), false), E.def(p(2), 'n')]) });
  assert.match(u(g2), /^Difesa .*Carla/);
});
test('eventi senza giocatore: solo il tipo', () => {
  assert.equal(u(mkGame({ cur: mkPoint('D', [E.opp()]) })), 'Errore avversario');
});
test('senza meta in corso annulla l\'ultimo evento dell\'ultima meta chiusa', () => {
  const g = mkGame({ cur: null, points: [mkPoint('O', [E.goal(p(0), p(1), 'n')])] });
  assert.match(u(g), /^Goal .*Anna/);
  assert.equal(u(mkGame({ cur: null, points: [mkPoint('O', [E.them()])] })), 'Meta subita');
});
test('giocatore non attribuibile o non ricordato: non si scrive', () => {
  assert.equal(u(mkGame({ cur: mkPoint('O', [E.goal('unk', null, 'n')]) })), 'Goal');
});
