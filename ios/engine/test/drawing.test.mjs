// Tutti i disegni (grafici e campi) di tutte le sezioni delle statistiche si traducono in forme, senza classi sconosciute.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from './harness.mjs';
import { parseHtml } from '../src/minidom.js';
import { drawing, isDrawing, pathData, RULES, NEUTRAL } from '../src/views/drawing.js';
import { makeRoster, makeState, genGame, gid } from '../../../tests/fixtures/builders.mjs';
import { toAvanzata } from '../../../tests/fixtures/avanzata.mjs';

process.env.TZ = 'Europe/Rome';
const known = new Set(RULES.flatMap(([c, , a]) => c.concat(a)).concat(NEUTRAL));

test('tracciati: comandi relativi e assoluti', () => {
  assert.equal(pathData('M1 2h3v4H1z'), 'M 1 2 L 4 2 L 4 6 L 1 6 Z');
  assert.equal(pathData('m1 1 2 2'), 'M 1 1 L 3 3');
  assert.throws(() => pathData('M0 0A1 1 0 0 1 2 2'));
});

test('ogni disegno delle statistiche e della scheda giocatore si traduce', async () => {
  const roster = makeRoster(8);
  const games = [1, 2, 3].map(i => toAvanzata(genGame({ id: gid(i), name: 'vs Prova ' + i, roster, seed: 40 + i, nPoints: 12 }), { seed: i, full: true }));
  const h = await createEngine({ seed: makeState({ roster, games }) });
  const kinds = new Set(); let count = 0;
  const scan = where => {
    for (const svg of parseHtml(h.call('screenHtml')).find(isDrawing)) {
      const d = drawing(svg); count++; kinds.add(svg.attrs.class.split(' ')[0]);
      assert.ok(d && d.ops.length, where + ': disegno vuoto');
      assert.ok(d.ops.every(o => (o.k === 'text' ? typeof o.s === 'string' : /^M /.test(o.d))), where + ': forma non valida');
      const all = svg.find(n => n.attrs.class).concat(svg).flatMap(n => n.attrs.class.split(/\s+/));
      for (const c of all) assert.ok(!c || known.has(c), where + ': classe senza stile «' + c + '»');
    }
  };
  const openAll = async where => { for (const v of parseHtml(h.call('screenHtml')).find(n => n.attrs['data-a'] === 'open' && n.attrs['aria-expanded'] === 'false').map(n => n.attrs['data-v'])) await h.act('open', v); scan(where); };
  const tour = async where => {
    for (const [lv, act, secs] of [['r', null, [null]], ['a', 'lvs', ['at', 'di', 'to', 'zo', 'pa']], ['g', 'lvg', ['ta', 'cp', 'ln']], ['m', null, [null]]]) {
      await h.act('lv', lv);
      for (const sec of secs) {
        if (sec) await h.act(act, sec);
        if (sec === 'cp') { for (const p of roster.slice(0, 3)) await h.act('an_cp', p.id); await h.act('an_cm', 'r'); }
        scan(where); await openAll(where + ' ' + lv + ' ' + sec);
      }
    }
  };
  await h.act('tab', 'all'); await tour('generali');
  await h.act('tab', 'home'); await h.act('opg', games[0].id); await h.act('tab', 'stats'); await tour('partita');
  await h.act('tab', 'game'); await h.act('back'); await h.act('tab', 'team'); await h.act('pl', roster[0].id); await openAll('scheda giocatore');
  assert.ok(count > 5, 'disegni trovati: ' + count);
  for (const k of ['chart', 'fld', 'radar']) assert.ok(kinds.has(k), 'manca un esempio di ' + k);
  assert.deepEqual(h.errors, []);
});
