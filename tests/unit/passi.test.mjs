// «−» e «+» dei numeri (stepBtns/stepRow in js/01-util.js): al minimo e al massimo il tasto è spento, ovunque; e il tasto acceso cambia sempre qualcosa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { createEngine } from '../../ios/engine/test/harness.mjs';
import { pieno } from '../fixtures/archivio.mjs';
import { E, mkGame, mkPoint, makeRoster } from '../fixtures/builders.mjs';

const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const app = loadApp(), ros = makeRoster(8);
/* i tasti di un pezzo di pagina: {azione+valore: acceso?} */
const keys = h => Object.fromEntries([...String(h).matchAll(/<button data-a="(\w+)" data-v="(\w?[-+])" aria-label="([^"]+)"( disabled)?>/g)].map(m => { assert.match(m[3], /: (meno|più)$/); return [m[1] + m[2], !m[4]]; }));
const pts = n => Array.from({ length: n }, () => mkPoint('O', [E.goal(ros[0].id, ros[1].id, 'n')]));
const boot = (o = {}) => { const g = mkGame(Object.assign({ id: 'g1', roster: ros }, o)); app.setS({ roster: ros, games: [g], events: [{ id: 'e1', name: 'Coppa' }], teams: [], gid: 'g1', tab: 'game' }); app.ev('OPEN.ob=true'); return g; };

test('un tasto è spento solo al suo limite', APP_ONLY, () => {
  assert.deepEqual(keys(app.ev("stepRow('x','Nome',5,5,0,9)")), { 'x-': true, 'x+': true });
  assert.deepEqual(keys(app.ev("stepRow('x','Nome',0,0,0,9)")), { 'x-': false, 'x+': true });
  assert.deepEqual(keys(app.ev("stepRow('x','Nome',9,9,0,9)")), { 'x-': true, 'x+': false });
  assert.deepEqual(keys(app.ev("fmtRow('l','Z','Mete','Z',6,20)")), { 'lZ-': true, 'lZ+': false });      // la zona di meta non supera un terzo del campo
});

test('dati della partita: timeout, giorno, half, campo e vento', APP_ONLY, () => {
  boot({ tmax: 0, ev: 'e1', day: 1, points: pts(3) }); let k = keys(app.ev('metaInner(G())'));
  assert.deepEqual([k['gtmax-'], k['gtmax+'], k['gday-'], k['gday+'], k['ghalf-'], k['ghalf+'], k['wd_s-'], k['wd_s+']], [false, true, false, true, false, true, false, true]);
  boot({ tmax: 9, ev: 'e1', day: 30, half: 3, points: pts(3), wind: { s: 100, src: 'm' } }); k = keys(app.ev('metaInner(G())'));
  assert.deepEqual([k['gtmax-'], k['gtmax+'], k['gday-'], k['gday+'], k['ghalf-'], k['ghalf+'], k['wd_s-'], k['wd_s+']], [true, false, true, false, true, false, true, false]);
  assert.equal(k['av_fldL-'], true); assert.equal(k['av_fldL+'], true);
});

test('obiettivo durante la partita: non sotto il punteggio più alto + 1', APP_ONLY, () => {
  boot({ cap: 4, points: pts(3), half: 2 }); let k = keys(app.ev('objRow(G())')); assert.deepEqual(k, { 'gtcap-': false, 'gtcap+': true });
  app.ev("capSet(G(),'+')"); k = keys(app.ev('objRow(G())')); assert.equal(k['gtcap-'], true);
  for (let i = 0; i < 30; i++) app.ev("capSet(G(),'+')"); k = keys(app.ev('objRow(G())')); assert.equal(k['gtcap+'], false);
});

test('un tasto acceso cambia sempre il valore: i limiti scritti nella pagina sono quelli delle azioni', APP_ONLY, () => {
  const F = [['L', 'av_fld'], ['W', 'av_fld'], ['Z', 'av_fld'], ['H', 'av_fld']], now = () => JSON.stringify([app.ev('trkFld(G())'), app.ev('trkHuckM(G())')]);
  boot({ rec: 'a' });
  for (const [f] of F) for (const d of ['+', '-']) for (let i = 0; i < 200; i++) {
    const on = keys(app.ev('trkFldHtml(G())'))['av_fld' + f + d], was = now(); app.ev(`trkFldSet(G(),'${f}${d}')`); assert.equal(now() !== was, on, f + d + ' al passo ' + i); if (!on) break;
  }
});

test('Generali, «Scegli partite»: «Tutte» e «Nessuna» si spengono quando non cambierebbero nulla; gli eventi senza partite non si propongono', APP_ONLY, () => {
  const G = (id, ev) => mkGame({ id, ev, roster: ros, tend: 5, points: pts(2) }); const put = exc => app.setS({ roster: ros, games: [G('g1', 'e1'), G('g2')], events: [{ id: 'e1', name: 'Coppa' }, { id: 'e2', name: 'Vuoto' }], teams: [], gid: null, tab: 'all', exc });
  const of = () => { const h = app.ev('UI.SELOPEN=true;OPEN.filt=true;allBar(false)'); return [/data-a='selall' disabled/.test(h), /data-a='selnone' disabled/.test(h), (h.match(/data-a='exev' data-v='\w+' aria-pressed='\w+'/g) || []).map(x => x.replace(/.*data-v='(\w+)'.*pressed='(\w+)'/, '$1 $2')).join()]; };
  put([]); assert.deepEqual(of(), [true, false, 'e1 false']); put(['g2']); assert.deepEqual(of(), [false, false, 'e1 true']); put(['g1', 'g2']); assert.deepEqual(of(), [false, true, 'e1 false']);
});

test('Generali, «Solo un evento»: un tocco tiene solo quelle partite, ritoccandolo tornano tutte', APP_ONLY, async () => {
  const h = await createEngine({ seed: pieno() }), ev = pieno().events[0].id, fuori = async () => (await h.state()).exc.length;
  await h.act('tab', 'all'); await h.act('open', 'filt'); await h.act('selopen');
  assert.match(h.call('screenHtml'), /data-a='exev'/); await h.act('exev', ev); assert.equal(await fuori(), 4); await h.act('exev', ev); assert.equal(await fuori(), 0);
});

test('Generali, «Solo un evento»: non compare se tutte le partite sono di quell\'evento', APP_ONLY, async () => {
  const st = pieno(); st.games.forEach(g => { g.ev = st.events[0].id; }); const h = await createEngine({ seed: st });
  await h.act('tab', 'all'); await h.act('open', 'filt'); await h.act('selopen'); assert.doesNotMatch(h.call('screenHtml'), /exev|Solo un evento/);
});
