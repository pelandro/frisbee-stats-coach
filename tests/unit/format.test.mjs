// Funzioni di formattazione.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';

const app = loadApp();
const c = (f, ...a) => app.call(f, ...a);

test('fmt: durata m:ss e h:mm:ss', () => {
  assert.equal(c('fmt', 0), '0:00');
  assert.equal(c('fmt', 5000), '0:05');
  assert.equal(c('fmt', 65000), '1:05');
  assert.equal(c('fmt', 599000), '9:59');
  assert.equal(c('fmt', 3600000), '1:00:00');
  assert.equal(c('fmt', 3725000), '1:02:05');
  assert.equal(c('fmt', -5000), '0:00');       // mai negativo
  assert.equal(c('fmt', 1499), '0:01');         // arrotonda al secondo
});

test('pct: percentuale intera o trattino se il denominatore è 0', () => {
  assert.equal(c('pct', 1, 3), '33%'); assert.equal(c('pct', 2, 3), '67%'); assert.equal(c('pct', 0, 4), '0%');
  assert.equal(c('pct', 4, 4), '100%'); assert.equal(c('pct', 1, 0), '–');
});

test('dec: virgola decimale all\'italiana', () => {
  assert.equal(c('dec', 1.256, 2), '1,26'); assert.equal(c('dec', 3, 1), '3,0'); assert.equal(c('dec', 0.4, 2), '0,40');
});

test('fpm: segno esplicito, meno tipografico (−)', () => {
  assert.equal(c('fpm', 3), '+3'); assert.equal(c('fpm', -2), '−2'); assert.equal(c('fpm', 0), '0');
});

test('esc: protegge i caratteri HTML', () => {
  assert.equal(c('esc', `<b a="x">&'</b>`), '&lt;b a=&quot;x&quot;&gt;&amp;&#39;&lt;/b&gt;');
  assert.equal(c('esc', 5), '5');
});

test('dn: "#numero nome" solo se il numero c\'è', () => {
  assert.equal(c('dn', { num: 7, name: 'Anna' }), '#7 Anna'); assert.equal(c('dn', { num: 0, name: 'Zero' }), '#0 Zero');
  assert.equal(c('dn', { num: null, name: 'Anna' }), 'Anna'); assert.equal(c('dn', { num: '', name: 'Anna' }), 'Anna');
});

test('date: conversioni gg/mm/aaaa ⇄ aaaa-mm-gg', () => {
  assert.equal(c('toISO', '5/3/2026'), '2026-03-05'); assert.equal(c('toISO', 'boh'), '');
  assert.equal(c('fromISO', '2026-03-05'), '05/03/2026'); assert.equal(c('fromISO', ''), '');
});
