// Statistiche di squadra: punteggio, hold/break, clean hold, break chance, turnover, difese, pull, durata media.
// Tutti i valori attesi sono calcolati A MANO dalle regole (vedi commenti), non copiati dall'output.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { E, mkPoint, mkGame } from '../fixtures/builders.mjs';

import { REF } from './helpers/ref-game.mjs';

test('punteggio: 3 mete nostre, 2 subite', () => {
  const app = loadApp();
  assert.deepEqual(app.call('score', REF()), [3, 2]);
});

test('teamNums sulla partita di riferimento', () => {
  const n = loadApp().call('teamNums', REF());
  // mete in attacco = 1,3,5 → no 3 · mete in difesa = 2,4 → nd 2
  assert.equal(n.no, 3); assert.equal(n.nd, 2);
  // hold = attacchi segnati (1,3) · clean = senza turnover (solo la 1)
  assert.equal(n.hold, 2); assert.equal(n.cl, 1);
  // break = difese segnate (solo la 2) · break chance = difesa(b) della 2 → 1 (il goal con assist non conta) · mete con almeno una chance → 1
  assert.equal(n.brk, 1); assert.equal(n.bc, 1); assert.equal(n.bcp, 1);
  // turnover: presa 1 (meta 3) + lancio 1 (meta 5)
  assert.equal(n.tot, 2); assert.equal(n.pr, 1); assert.equal(n.l, 1); assert.equal(n.so, 0); assert.equal(n.d, 0);
  // difese: meta 2 e 3, normali
  assert.equal(n.df, 2); assert.equal(n.tf, 0); assert.equal(n.sd, 0); assert.equal(n.oe, 0);
  // pull: 2 totali, 1 dentro (l'altro è fuori)
  assert.equal(n.pl, 2); assert.equal(n.pin, 1);
  // nessun "non ricordo"
  assert.equal(n.gu + n.au + n.tu + n.dun + n.pu, 0);
  // durata media: 5 mete da 60 s
  assert.equal(n.avg, 60000);
});

test('Callahan (goal senza assist in una meta partita in difesa): conta come break e come break chance', () => {
  const g = mkGame({ points: [mkPoint('D', [E.pull('a'), E.callahan('c')])] });
  const n = loadApp().call('teamNums', g);
  assert.equal(n.brk, 1); assert.equal(n.nd, 1); assert.equal(n.bc, 1); assert.equal(n.bcp, 1);
});

test('più break chance nella stessa meta: bc le conta tutte, bcp conta la meta una volta sola', () => {
  // difesa(a) → turnover nostro → errore avversario (disco recuperato) → difesa(b) → goal con assist
  const g = mkGame({ points: [mkPoint('D', [E.pull('a'), E.def('a'), E.to('b', 'l'), E.opp(), E.def('b'), E.goal('c', 'd', 'n')])] });
  const n = loadApp().call('teamNums', g);
  assert.equal(n.bc, 3); // def + opp + def
  assert.equal(n.bcp, 1);
  assert.equal(n.oe, 1);
});

test('"Non ricordo": conteggiato a livello squadra, non assegnato a nessun giocatore', () => {
  const g = mkGame({ points: [
    mkPoint('D', [E.pull('unk'), Object.assign(E.def('unk'), { k: null }), E.to('unk', 'l'), E.opp(), E.goal('a', 'unk')]),
    mkPoint('O', [E.goal('unk', 'unk')])
  ] });
  const app = loadApp(), n = app.call('teamNums', g);
  assert.equal(n.pu, 1); assert.equal(n.dun, 1); assert.equal(n.tu, 1); assert.equal(n.au, 2); assert.equal(n.gu, 1);
  const rows = app.call('stats', g), byId = Object.fromEntries(rows.map(r => [r.id, r]));
  assert.equal(byId.a.g, 1); assert.equal(byId.a.a, 0);   // il goal di a conta, ma l'assist "non ricordo" non va a nessuno
  assert.equal(rows.reduce((s, r) => s + r.g, 0), 1);       // il goal di "unk" non è di nessun giocatore
});

test('la meta in corso conta negli eventi ma non nelle mete giocate', () => {
  const g = mkGame({ points: [mkPoint('O', [E.goal('a', 'b', 'n')])], cur: mkPoint('O', [E.to('c', 'l')], { t1: null }) });
  const n = loadApp().call('teamNums', g);
  assert.equal(n.no, 1);   // solo la meta conclusa
  assert.equal(n.tot, 1);  // il turnover della meta in corso sì
  assert.equal(n.avg, 60000);
});

test('percentuali con denominatore zero', () => {
  const g = mkGame({ points: [mkPoint('O', [E.goal('a', 'b', 'n')])] });
  const n = loadApp().call('teamNums', g);
  assert.equal(n.nd, 0); assert.equal(n.brk, 0);
  assert.equal(loadApp().call('pct', n.brk, n.nd), '–');
});
