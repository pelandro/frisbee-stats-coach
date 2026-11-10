// «Ultima linea in attacco/difesa»: con linee diverse per attacco e difesa, tra una meta e l'altra si ripropone la linea dell'ultima meta
// giocata partendo come quella che sta per cominciare (js/16-aggregati-linee.js lastLineOf, js/11-vista-partita.js, azione sellast con indice).
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { E, mkPoint, mkGame, makeRoster } from '../fixtures/builders.mjs';

const roster = makeRoster(14, { gender: false }), I = roster.map(p => p.id);
const O = I.slice(0, 7), D = I.slice(7, 14);
// meta 1 in attacco (linea O) segnata → meta 2 in difesa (linea D) subita → la meta 3 parte in attacco
const pts = [mkPoint('O', [E.goal(O[0], O[1], 'n')], { players: O }), mkPoint('D', [E.them()], { players: D })];
const boot = (extra = {}) => loadApp({ state: { roster, games: [mkGame({ id: 'g1', roster, points: pts, maxp: 7, ...extra })], events: [], teams: [] } });

test('lastLineOf: trova l’ultima meta del tipo chiesto, con la sua linea', () => {
  const app = boot();
  assert.deepEqual(JSON.parse(app.ev("JSON.stringify(lastLineOf(S.games[0],'O'))")), { i: 0, line: O });
  assert.deepEqual(JSON.parse(app.ev("JSON.stringify(lastLineOf(S.games[0],'D'))")), { i: 1, line: D });
});
test('lastLineOf: null se quel tipo di meta non è ancora stato giocato; esclude chi non è più in rosa', () => {
  const app = loadApp({ state: { roster, games: [mkGame({ id: 'g1', roster: roster.slice(1), points: [pts[0]] })], events: [], teams: [] } });
  assert.equal(app.ev("lastLineOf(S.games[0],'D')"), null);
  assert.deepEqual(JSON.parse(app.ev("JSON.stringify(lastLineOf(S.games[0],'O').line)")), O.slice(1));
});
test('tra una meta e l’altra: se la prossima parte in attacco e la precedente era in difesa, compare «Ultima linea in attacco · meta 1» prima di «Stessa linea»', () => {
  const app = boot(); app.ev("S.gid='g1'");
  assert.equal(app.ev('selType(S.games[0])'), 'O', 'dopo una meta subita si riparte in attacco');
  const h = app.ev('gameHtml(S.games[0])');
  assert.match(h, /data-a="sellast" data-v="0">🔄 Ultima linea in attacco · meta 1</);
  assert.match(h, /data-a="sellast">🔄 Stessa linea della meta 2</);
  assert.ok(h.indexOf('Ultima linea in attacco') < h.indexOf('Stessa linea della meta 2'), 'la linea del tipo giusto viene prima');
});
test('la proposta sparisce quando quella linea è già scelta, e non compare se la meta precedente era dello stesso tipo', () => {
  let app = boot({ sel: O }); app.ev("S.gid='g1'");
  assert.doesNotMatch(app.ev('gameHtml(S.games[0])'), /Ultima linea in attacco/);
  // due mete in attacco di fila (la prima subita): la precedente è già del tipo giusto
  app = loadApp({ state: { roster, games: [mkGame({ id: 'g1', roster, points: [mkPoint('O', [E.them()], { players: O })] })], events: [], teams: [] } }); app.ev("S.gid='g1'");
  const h = app.ev('gameHtml(S.games[0])');
  assert.doesNotMatch(h, /Ultima linea in/); assert.match(h, /Stessa linea della meta 1/);
});
