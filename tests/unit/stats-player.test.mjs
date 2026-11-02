// Statistiche per giocatore (stats): mete, goal, assist, Callahan, sparo, difese, turnover, pull, ⭐/💀, +/−.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { E, mkPoint, mkGame } from '../fixtures/builders.mjs';
import { REF } from './helpers/ref-game.mjs';

const rows = (g, app = loadApp()) => Object.fromEntries(app.call('stats', g).map(r => [r.id, r]));

test('partita di riferimento: valori per giocatore', () => {
  const r = rows(REF());
  // tutti e 4 in campo in tutte le 5 mete: 3 in attacco, 2 in difesa
  for (const id of 'abcd') { assert.equal(r[id].pt, 5); assert.equal(r[id].pa, 3); assert.equal(r[id].pd, 2); }
  // goal: a=1 (meta 1) · c=2 (mete 2 e 3)
  assert.deepEqual(['a', 'b', 'c', 'd'].map(i => r[i].g), [1, 0, 2, 0]);
  // assist: b=1 (meta 1) · d=2 (mete 2 e 3), di cui 1 di sparo
  assert.deepEqual(['a', 'b', 'c', 'd'].map(i => r[i].a), [0, 1, 0, 2]);
  assert.equal(r.d.sp, 1); assert.equal(r.b.sp, 0);
  // goal + assist
  assert.deepEqual(['a', 'b', 'c', 'd'].map(i => r[i].ga), [1, 1, 2, 2]);
  // difese: b in meta 2 e 3
  assert.deepEqual(['a', 'b', 'c', 'd'].map(i => r[i].df), [0, 2, 0, 0]);
  // turnover: a due volte (presa al centro + lancio senza zona)
  assert.equal(r.a.to, 2); assert.equal(r.a.toc, 1); assert.equal(r.a.tom, 0);
  // pull: a due, uno dentro
  assert.equal(r.a.pl, 2); assert.equal(r.a.pin, 1);
  // +/− = goal + assist + difese − turnover
  assert.deepEqual(['a', 'b', 'c', 'd'].map(i => r[i].pm), [-1, 3, 2, 2]);
  // partite giocate e medie (partita singola)
  assert.equal(r.a.gp, 1); assert.equal(r.a.mpg, 5);
  assert.equal(r.c.gam, 0.4);
});

test('Callahan conta come goal E come assist, e viene contato a parte', () => {
  const g = mkGame({ points: [mkPoint('D', [E.pull('a'), E.callahan('c')])] });
  const r = rows(g);
  assert.equal(r.c.g, 1); assert.equal(r.c.a, 1); assert.equal(r.c.cal, 1); assert.equal(r.c.ga, 2);
  assert.equal(r.c.pm, 2);
});

test('stall out: difesa con k="s" e turnover con k="s" sono conteggiati separatamente', () => {
  const g = mkGame({ points: [mkPoint('D', [E.pull('a'), E.def('b', 's'), E.to('c', 's', 'm'), E.def('d', 't'), E.goal('a', 'b', 'n')])] });
  const r = rows(g), n = loadApp().call('teamNums', g);
  assert.equal(r.b.sd, 1); assert.equal(r.d.tf, 1); assert.equal(r.d.df, 1);
  assert.equal(r.c.to, 1); assert.equal(r.c.tom, 1);
  assert.equal(n.so, 1); assert.equal(n.sd, 1); assert.equal(n.tf, 1);
});

test('⭐ e 💀 (giocate spettacolari / "dio porco") si sommano per giocatore', () => {
  const g = mkGame({ points: [
    mkPoint('O', [E.goal('a', 'b', 'n')], { marks: { a: ['star', 'star', 'skull'], b: ['skull'] } }),
    mkPoint('O', [E.goal('a', 'b', 'n')], { marks: { a: ['star'] } })
  ] });
  const r = rows(g);
  assert.equal(r.a.st, 3); assert.equal(r.a.sk, 1); assert.equal(r.b.st, 0); assert.equal(r.b.sk, 1);
});

test('mete giocate per giocatore: conta solo chi era nella linea della meta', () => {
  const g = mkGame({ points: [
    mkPoint('O', [E.goal('a', 'b', 'n')], { players: ['a', 'b'] }),
    mkPoint('D', [E.pull('c'), E.them()], { players: ['c', 'd'] }),
    mkPoint('O', [E.goal('a', 'c', 'n')], { players: ['a', 'c', 'd'] })
  ] });
  const r = rows(g);
  assert.deepEqual(['a', 'b', 'c', 'd'].map(i => r[i].pt), [2, 1, 2, 2]);
  assert.deepEqual(['a', 'b', 'c', 'd'].map(i => r[i].pa), [2, 1, 1, 1]);
  assert.deepEqual(['a', 'b', 'c', 'd'].map(i => r[i].pd), [0, 0, 1, 1]);
});

test('un giocatore mai sceso in campo ha tutto a zero e media zero', () => {
  const r = rows(mkGame({ points: [mkPoint('O', [E.goal('a', 'b', 'n')], { players: ['a', 'b'] })] }));
  assert.equal(r.d.pt, 0); assert.equal(r.d.gp, 0); assert.equal(r.d.mpg, 0); assert.equal(r.d.gam, 0); assert.equal(r.d.pm, 0);
});

test('sostituzione per infortunio: la linea di inizio meta esclude il subentrato e include chi è uscito', () => {
  const app = loadApp();
  const p = mkPoint('O', [E.inj('c', 'd', true), E.goal('a', 'b', 'n')], { players: ['a', 'b', 'c', 'd'], field: ['a', 'b', 'd'] });
  assert.deepEqual(app.call('startLine', p), ['a', 'b', 'c']);
  // entrambi hanno "giocato" la meta (compaiono in players)
  const r = rows(mkGame({ points: [p] }), app);
  assert.equal(r.c.pt, 1); assert.equal(r.d.pt, 1);
});
