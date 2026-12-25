// js/31d-scorri-livelli.js: lo scorrimento orizzontale del dito cambia livello nelle Statistiche (Riepilogo ↔ Analisi ↔ Dettagli).
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';

const app = loadApp({ state: { roster: [], games: [], events: [], teams: [] } });
const dir = (dx, dy, dt) => app.ev(`swipeDir(${dx},${dy},${dt})`);

test('direzione: solo gesti chiaramente orizzontali, abbastanza lunghi e veloci', () => {
  assert.equal(dir(-120, 10, 250), 1, 'dito verso sinistra = livello successivo');
  assert.equal(dir(120, -10, 250), -1, 'dito verso destra = livello precedente');
  assert.equal(dir(-71, 0, 200), 0, 'troppo corto');
  assert.equal(dir(-72, 0, 200), 1, 'soglia: 72 px');
  assert.equal(dir(-120, 70, 250), 0, 'troppo storto (scorrimento verticale con una sbandata)');
  assert.equal(dir(-120, 61, 250), 0, 'oltre 60 px in verticale non è un cambio di livello');
  assert.equal(dir(-100, 50, 250), 1, 'fino a metà dello spostamento orizzontale in verticale va bene');
  assert.equal(dir(-100, 51, 250), 0);
  assert.equal(dir(-200, 0, 701), 0, 'troppo lento: è un trascinamento, non uno scorrimento');
  assert.equal(dir(0, 0, 100), 0);
});
test('livello successivo e precedente: niente giro ai due estremi', () => {
  assert.equal(app.ev("lvNext('r',1)"), 'a');
  assert.equal(app.ev("lvNext('a',1)"), 'g'); assert.equal(app.ev("lvNext('g',1)"), 'm');
  assert.equal(app.ev("lvNext('m',1)"), null, 'Mete / Storico è l’ultimo');
  assert.equal(app.ev("lvNext('m',-1)"), 'g'); assert.equal(app.ev("lvNext('g',-1)"), 'a');
  assert.equal(app.ev("lvNext('r',-1)"), null, 'Riepilogo è il primo');
  assert.equal(app.ev("lvNext('x',1)"), 'r', 'livello sconosciuto: si riparte dal primo');
});
