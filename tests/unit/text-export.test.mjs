// Esportazione testuale ("Copia come testo") e riepilogo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { REF } from './helpers/ref-game.mjs';

const ROSTER = ['a', 'b', 'c', 'd'].map((id, i) => ({ id, name: id.toUpperCase(), num: i + 1, role: null, line: null, gen: null }));

test('textExport della partita di riferimento', () => {
  const g = REF(); g.id = 'g1';
  const app = loadApp({ state: { roster: ROSTER, games: [g], events: [], teams: [], tmv: 1, gid: 'g1', tab: 'stats' } });
  const t = app.call('textExport', g).split('\n');
  assert.equal(t[0], 'STATISTICHE – vs Test');
  assert.equal(t[1], 'Noi 3 - 2 Loro · durata 5:00');
  assert.ok(t.includes('Break (su mete partite in difesa): 1/2 (50%)'));
  assert.ok(t.includes('Break chance: 1 (convertite 100%)'));
  assert.ok(t.includes('Hold (su mete partite in attacco): 2/3 (67%)'));
  assert.ok(t.includes('Hold senza turnover (su mete partite in attacco): 1/3 (33%)'));
  assert.ok(t.includes('Pull dentro: 1/2'));
  assert.ok(t.includes('Turnover: 2 (lancio 1, presa 1, stall out 0)'));
  assert.ok(t.includes('Difese: 2 (tuffo 0, stall out 0, errori avversari 0)'));
  assert.ok(t.includes('Timeout: noi 0, loro 0'));
  assert.ok(t.includes('Giocatore | Mete | Goal | Assist | G+A | +/- | Sparo | TO | Difese | Tuffi | Stelle | Da dimenticare | Pull'));
  // riga di C (#3): 5 mete (3 att/2 dif), 2 goal, 0 assist, G+A 2, +/− +2, 0 sparo, 0 TO, 0 difese, 0 tuffi, 0 stelle, 0 💀, nessun pull
  assert.ok(t.includes('#3 C | 5 (3 att/2 dif) | 2 | 0 | 2 | +2 | 0 | 0 | 0 | 0 | 0 | 0 | -'));
  assert.ok(t.includes('Recap per meta'));
  assert.ok(t.includes('Meta 1 [Attacco] 1:00: #1 A, #2 B, #3 C, #4 D – 0 TO (goal)'));
  assert.ok(t.includes('Meta 2 [Difesa] 1:00: #1 A, #2 B, #3 C, #4 D – 0 TO (break fatto)'));
  assert.ok(t.includes('Meta 5 [Attacco] 1:00: #1 A, #2 B, #3 C, #4 D – 1 TO (break subito)'));
});
