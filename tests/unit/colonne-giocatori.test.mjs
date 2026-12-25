// Tabelle dei giocatori: nomi estesi delle colonne abbreviate.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { mkGame, makeRoster, mkPoint, E } from '../fixtures/builders.mjs';

const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const ros = makeRoster(6, { gender: true });
const game = () => mkGame({ id: 'g1', name: 'vs Torino', roster: ros, tend: 5, points: [mkPoint('O', [E.goal('a', 'b', 'n')]), mkPoint('D', [E.goal('a', 'b', 'n')])] });
const boot = () => { const app = loadApp(); app.setS({ roster: ros, games: [game()], events: [], teams: [], gid: 'g1', tab: 'stats' }); app.ev("UI.LV='g';UI.TB='x'"); return app; };

test('colonne abbreviate: nome esteso come tooltip e come nome accessibile (che comincia con il testo visibile)', APP_ONLY, () => {
  const app = boot(); const h = app.ev('ptable(G(),false,false)');
  assert.match(h, /data-v='pa' title='Mete giocate partendo in attacco' aria-label='M\.Att: Mete giocate partendo in attacco'>M\.Att/);
  assert.match(h, /data-v='gam' title='Goal più assist ogni 10 mete giocate' aria-label='[^']+: Goal più assist/);
  assert.match(h, /data-v='g'>Goal/);   // «Goal» è già esteso: nessun doppione
  for (const m of h.matchAll(/aria-label='([^:']+): [^']+'>([^<]+)</g)) assert.ok(m[2].replace(/ [▲▼]$/, '').startsWith(m[1]) || m[2].includes(m[1]), m[0]);
});

test('colonne abbreviate delle avanzate: nome esteso come tooltip e nome accessibile', APP_ONLY, () => {
  const app = boot(); assert.match(app.ev('PCOLN.rd'), /non presi/); assert.match(app.ev('PCOLN.hn'), /Huck/);
  const P = { a: { mp: 3, tc: 4, lt: 2, lc: 1, rc: 2, rd: 1, pk: 3, cn: 1, cf: 5, rn: 1, rf: 3, hn: 0, hc: 0, tcT: 20, sa: 0 } };
  app.sb.__P = JSON.parse(JSON.stringify(P)); const h = app.ev('trkPlayersHtml(__P)');
  assert.match(h, /data-v='p:rd' title='Lanci diretti a lui non presi' aria-label='Drop: Lanci diretti a lui non presi'>Drop/);
  assert.match(h, /data-v='p:mp' title=/);
});
