// Macroarea 5: gli errori hanno il loro avviso (annuncio immediato) e non si confondono con le conferme.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { mkGame, makeRoster } from '../fixtures/builders.mjs';

const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const ros = makeRoster(4);
const cap = () => { const app = loadApp(); app.setS({ roster: ros, games: [mkGame({ id: 'g1', roster: ros, tend: 5, t0: 1000 })], events: [], teams: [], gid: null, tab: 'home' }); app.ev('render=()=>{}; var __t=[]; toast=(m,o)=>{__t.push([m,o||null])}'); return app; };
const T = app => JSON.parse(JSON.stringify(app.ev('__t')));

test('import con dati più recenti dell\'app: il rifiuto è un errore', APP_ONLY, async () => {
  const app = cap(); app.ev('SYS.NEWER=true'); app.sb.__f = []; await app.ev('impFiles(__f)');
  const t = T(app); assert.equal(t.length, 1); assert.match(t[0][0], /versione più recente/); assert.deepEqual(t[0][1], { err: 1 });
});

test('vento: se la lettura online fallisce l\'avviso è un errore; se riesce è una conferma normale', APP_ONLY, async () => {
  const app = cap(); app.ev('windFetch=async()=>{throw new Error("Non riesco a collegarmi al meteo")}'); app.sb.__g = JSON.parse(JSON.stringify(app.ev('S.games[0]')));
  await app.ev('windRead(S.games[0])'); let t = T(app); assert.deepEqual(t[0], ['Non riesco a collegarmi al meteo', { err: 1 }]);
  const ok = cap(); ok.ev('windFetch=async()=>({s:12,d:90,src:"o",t:Date.now()})'); await ok.ev('windRead(S.games[0])'); t = T(ok);
  assert.match(t[0][0], /^Vento: .* ✓$/); assert.equal(t[0][1], null);
});

test('lettura del vento in corso: il pulsante è occupato (aria-busy) e dice cosa sta facendo', APP_ONLY, () => {
  const app = cap(); app.sb.__g = JSON.parse(JSON.stringify(app.ev('S.games[0]')));
  assert.doesNotMatch(app.ev('windCard(__g)'), /aria-busy/);
  app.ev('UI.WINDBUSY=1'); const h = app.ev('windCard(__g)'); assert.match(h, /data-a="wd_q" disabled aria-busy="true">Cerco il vento…/);
});
