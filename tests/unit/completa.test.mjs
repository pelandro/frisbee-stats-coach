// «Completa» (js/36c-completa.js): tipo e posizione dei turnover registrati in fretta. Si scorre uno alla volta e non si tocca nient'altro.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { E, mkPoint, mkGame, makeRoster } from '../fixtures/builders.mjs';

const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const app = loadApp(), ros = makeRoster(4), [A, B] = ros.map(p => p.id);
const J = v => JSON.parse(JSON.stringify(v));
// 0: senza tipo e posizione · 1: di nessuno, senza posizione · 2: completo · 3: con il tipo, senza posizione
const GAME = () => mkGame({ id: 'g1', name: 'vs Torino', roster: ros, tend: 5, points: [
  mkPoint('O', [{ t: 'to', p: A }, E.goal(B, A, 'n')]), mkPoint('O', [{ t: 'to', p: 'team' }, E.them()]), mkPoint('O', [E.to(B, 'l', 'c'), E.goal(B, A, 'n')]), mkPoint('D', [E.pull(A), E.to(B, 'p'), E.them()])
] });
const boot = () => { app.setS({ roster: ros, games: [GAME()], events: [], teams: [], gid: 'g1', tab: 'stats' }); app.ev('UI.P=null'); };
const act = (a, v = '') => app.ev(`fillAct(${JSON.stringify(a)},${JSON.stringify(v)},G())`), P = () => J(app.ev('UI.P')), ev = (pi, ei) => J(app.ev(`G().points[${pi}].events[${ei}]`));
const html = () => app.ev('fillHtml(G())').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('elenco: solo i turnover a cui manca qualcosa; il tipo non si chiede a quelli di nessuno', APP_ONLY, () => {
  boot(); assert.deepEqual(J(app.ev("fillList('g1')")), [{ pi: 0, ei: 0 }, { pi: 1, ei: 0 }, { pi: 3, ei: 1 }]);
  act('fill'); assert.match(html(), /1 di 3 .*Come .*Errore di lancio.*Dove .*Centro campo/);
  act('fln', 'n'); const h = html(); assert.match(h, /non attribuibile/); assert.doesNotMatch(h, / Come /); assert.match(h, / Dove /);
  act('flv', 'loc:m'); assert.equal(P().at, 2, 'di nessuno e con la posizione: è completo, si passa oltre');
  assert.equal(ev(1, 0).k, undefined);
});

test('due tocchi e si passa da solo al prossimo; tutto il resto della partita resta com\'era', APP_ONLY, () => {
  boot(); const was = J(app.ev('G()')); act('fill');
  act('flv', 'k:i'); assert.equal(P().at, 0, 'manca ancora il dove'); act('flv', 'loc:c'); assert.equal(P().at, 1);
  act('flv', 'loc:c'); act('flv', 'loc:m'); assert.equal(app.ev('UI.P'), null, 'finiti: il foglio si chiude'); assert.equal(app.ev("fillList('g1').length"), 0);
  const want = J(was); Object.assign(want.points[0].events[0], { k: 'i', loc: 'c' }); want.points[1].events[0].loc = 'c'; want.points[3].events[1].loc = 'm';
  assert.deepEqual(J(app.ev('G()')), want);
});

test('«Precedente» torna indietro e una correzione non fa saltare avanti; «Salta» lascia com\'è', APP_ONLY, () => {
  boot(); act('fill'); act('flv', 'k:l'); act('flv', 'loc:c'); act('fln', 'p'); assert.equal(P().at, 0);
  act('flv', 'k:p'); assert.equal(P().at, 0, 'era già completo: si sta correggendo'); assert.equal(ev(0, 0).k, 'p');
  act('fln', 'n'); act('fln', 'n'); act('fln', 'n'); assert.equal(app.ev('UI.P'), null); assert.equal(app.ev("fillList('g1').length"), 2, 'quelli saltati restano da completare');
});

test('un valore che non esiste non si salva, e senza il foglio aperto non succede nulla', APP_ONLY, () => {
  boot(); act('flv', 'k:l'); assert.equal(ev(0, 0).k, undefined);
  act('fill'); for (const v of ['k:x', 'loc:z', 'p:b', '', 'k', '__proto__:c']) act('flv', v); assert.deepEqual(ev(0, 0), J(GAME().points[0].events[0])); assert.equal(P().at, 0);
});

test('cambiare il tipo segue le stesse regole di «Modifica»: uno stall non tiene le posizioni di un lancio, e al riavvio non cambia più nulla', APP_ONLY, () => {
  const to = { t: 'to', p: A, k: 'p', f: B, c: 'e68al55c', y: 'bh', q: 1, d: 4 }, put = e => { boot(); app.ev(`G().rec='a';G().points[0].ra=0;G().points[0].events[0]=${JSON.stringify(e)}`); act('fill'); };
  const same = () => { const p = J(app.ev('G().points[0].events[0]')); app.setS(J(app.ev('S'))); app.ev('normS()'); assert.deepEqual(J(app.ev('G().points[0].events[0]')), p, 'dopo il riavvio è uguale'); return p; };
  put(to); act('flv', 'k:s'); assert.deepEqual(same(), { t: 'to', p: A, k: 's', q: 1, d: 4 });
  put(to); act('flv', 'k:l'); assert.deepEqual(same(), { t: 'to', p: A, k: 'l', c: 'e68al55c', y: 'bh', q: 1, d: 4 });
  put(to); act('flv', 'k:p'); assert.deepEqual(same(), to, 'lo stesso tipo: non cambia niente');
  const { k, f, ...senza } = to; put(senza); act('flv', 'k:i'); assert.deepEqual(same(), { ...senza, k: 'i' }, 'tipo aggiunto dopo: la posizione resta');
});
