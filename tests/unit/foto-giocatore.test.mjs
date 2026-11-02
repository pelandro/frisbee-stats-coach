// Foto del giocatore: solo un JPEG piccolo fatto dall'app; ogni altro testo in `img` si toglie (importazione, sincronizzazione, lettura dei dati).
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { genGame, makeRoster, BASE_TS } from '../fixtures/builders.mjs';
const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const app = loadApp();
const JPG = 'data:image/jpeg;base64,' + 'A'.repeat(2000) + '==';
const clean = o => { app.sb.__o = JSON.parse(JSON.stringify(o)); return JSON.parse(app.ev("(()=>{const st={fields:0};const c=impClean(__o,'',0,st);return JSON.stringify({c,f:st.fields})})()")); };

test('importazione e sincronizzazione: la foto JPEG resta, qualunque altro valore di img viene tolto', APP_ONLY, () => {
  const ok = clean({ id: 'p1', name: 'Anna', img: JPG });
  assert.equal(ok.f, 0); assert.equal(ok.c.img, JPG);
  for (const bad of ['"><img src=x onerror=alert(1)>', 'javascript:alert(1)', 'data:image/svg+xml;base64,' + 'A'.repeat(100), 'data:image/jpeg;base64,' + 'A'.repeat(100) + '"onload="x', 'data:image/jpeg;base64,' + 'A'.repeat(70000), 'https://esempio.it/a.jpg']) {
    const r = clean({ id: 'p1', name: 'Anna', img: bad });
    assert.equal(r.c.img, undefined, bad.slice(0, 40)); assert.equal(r.f, 1);
  }
});
test('lettura dei dati: una foto non valida si toglie, una valida resta', APP_ONLY, () => {
  const r = JSON.parse(app.ev(`(()=>{S.roster=[{id:'a',name:'A',img:${JSON.stringify(JPG)}},{id:'b',name:'B',img:'"><b>'},{id:'c',name:'C'}];normS();return JSON.stringify(S.roster.map(p=>!!p.img))})()`));
  assert.deepEqual(r, [true, false, false]);
});
test('scheda giocatore: con la foto compare il tondo con la foto e «Rimuovi foto», senza resta il numero', APP_ONLY, () => {
  const ros = makeRoster(8).slice(0, 7), g = genGame({ id: 'g1', name: 'vs Prova', roster: ros, seed: 3, nPoints: 6, startTs: BASE_TS });
  const h = img => { app.setS({ roster: ros.map((p, i) => Object.assign({}, p, i === 0 && img ? { img: JPG } : {})), games: [JSON.parse(JSON.stringify(g))], events: [], teams: [], gid: null, tab: 'all' }); return app.ev(`(()=>{UI.PLY=${JSON.stringify(ros[0].id)};return playerHtml()})()`); };
  const senza = h(false); assert.match(senza, /class='pn'/); assert.doesNotMatch(senza, /Rimuovi foto|<img src="data/);
  const con = h(true); assert.match(con, /<img src="data:image\/jpeg;base64,/); assert.match(con, /data-a='pimgx'/);
});

test('rosa in Squadra: tondo con la foto (o l\'iniziale) per ogni giocatore, toccabile per aggiungerla o cambiarla', APP_ONLY, () => {
  const ros = makeRoster(3).map((p, i) => Object.assign({}, p, i === 0 ? { img: JPG } : {}));
  app.setS({ roster: ros, games: [], events: [], teams: [], gid: null, tab: 'team' });
  const h = app.ev('teamHtml()');
  assert.equal((h.match(/class="pav2/g) || []).length, 3);
  assert.match(h, new RegExp(`data-a="pimgt" data-v="${ros[0].id}"[^>]*><img src="data:image/jpeg;base64,`));
  assert.match(h, new RegExp(`data-a="pimgt" data-v="${ros[1].id}"[^>]*>${ros[1].name.charAt(0)}</button>`));
});
