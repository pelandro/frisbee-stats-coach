// Plurali con il numero (nPl in js/05-helper-partita.js) e scheda giocatore senza mete: si vede comunque di chi è (js/37-vista-modifica.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';

test('nPl: singolare solo con 1', () => {
  const app = loadApp({ state: { roster: [], games: [], events: [], teams: [] } });
  assert.equal(app.ev("nPl(1,'meta','mete')"), '1 meta');
  assert.equal(app.ev("nPl(0,'meta','mete')"), '0 mete');
  assert.equal(app.ev("nPl(2,'partita','partite')"), '2 partite');
});
test('scheda giocatore senza mete giocate: nome, numero e foto in testa, poi «Nessun dato»', () => {
  const app = loadApp({ state: { roster: [{ id: 'p1', name: 'Anna', num: '7' }], games: [], events: [], teams: [] } });
  app.ev("UI.PLY='p1'");
  const h = app.ev('playerHtml()');
  assert.match(h, /class='hn'>Anna</);
  assert.match(h, /class='pn'>7</);
  assert.match(h, /data-a='pimg'/, 'la foto si può aggiungere anche senza partite');
  assert.match(h, /Nessun dato/);
});
