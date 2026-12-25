// Ottimizzazioni con tante partite: i calcoli ripetuti si fanno una volta sola DENTRO un disegno (e mai fuori), le partite della Home si disegnano a gruppi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { createEngine } from '../../ios/engine/test/harness.mjs';
import { E, eid, genGame, gid, makeRoster, makeState, mkGame, mkPoint } from '../fixtures/builders.mjs';

const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const app = loadApp(), ros = makeRoster(8), id = ros[0].id;
const games = (n, extra = () => ({})) => Array.from({ length: n }, (_, i) => Object.assign(genGame({ id: gid(i + 1), name: 'vs ' + (i + 1), roster: ros, seed: i + 1, nPoints: 3 }), extra(i)));

test('una volta sola dentro un disegno, sempre da capo fuori', APP_ONLY, () => {
  const r = app.ev(`(()=>{let n=0;const o={},p={},f=()=>++n,L=[];
    L.push(unaVolta('x',o,f),unaVolta('x',o,f));                                      /* fuori: ricalcola */
    perDisegno(()=>{L.push(unaVolta('x',o,f),unaVolta('x',o,f),unaVolta('y',o,f),unaVolta('x',p,f));perDisegno(()=>L.push(unaVolta('x',o,f)))});
    perDisegno(()=>L.push(unaVolta('x',o,f)));                                        /* un altro disegno riparte da zero */
    try{perDisegno(()=>{unaVolta('x',o,f);throw new Error('rotto')})}catch(e){}
    L.push(unaVolta('x',o,f));return L.join()})()`);
  assert.equal(r, '1,2,3,3,4,5,3,6,8');
});

test('statistiche: dopo una modifica i numeri sono quelli nuovi, e ordinare un elenco non cambia gli altri', APP_ONLY, () => {
  const g = mkGame({ id: 'g1', roster: ros, points: [mkPoint('O', [E.goal(id, ros[1].id, 'n')])] });
  app.setS({ roster: ros, games: [g], events: [], teams: [], gid: 'g1', tab: 'stats' });
  const goal = () => app.ev(`perDisegno(()=>stats(G())).find(r=>r.id==='${id}').g`);
  assert.equal(goal(), 1); app.ev(`G().points.push(JSON.parse(JSON.stringify(G().points[0])))`); assert.equal(goal(), 2);
  assert.equal(app.ev(`perDisegno(()=>{const a=stats(G()),k=a.map(r=>r.id).join();a.reverse();return stats(G()).map(r=>r.id).join()===k&&a[0]===stats(G()).pop()})`), true);
});

test('Home e pagina di un evento: fino a venti partite niente gruppi, oltre gruppi da dieci con tutte le partite nello stesso ordine', APP_ONLY, async () => {
  const ev = { id: eid(1), name: 'Campionato' };
  for (const n of [20, 21, 45]) for (const inEv of [false, true]) {
    const h = await createEngine({ seed: makeState({ roster: ros, events: [ev], games: games(n, () => (inEv ? { ev: ev.id, day: 1 } : {})) }) }); if (inEv) await h.act('evo', ev.id);
    const html = h.call('screenHtml'), ids = [...html.matchAll(/<div class="card gc" data-v="(\w+)"/g)].map(m => m[1]);
    assert.equal(ids.length, n); assert.equal(new Set(ids).size, n);
    assert.equal((html.match(/<div class="gck">/g) || []).length, n > 20 ? Math.ceil(n / 10) : 0);
    const seen = new Set(); JSON.stringify(h.call('view'), (k, x) => { if (x && x.a === 'opg') seen.add(x.v); return x; });
    assert.ok(ids.every(i => seen.has(i)), `iPhone: mancano partite (${n}${inEv ? ', evento' : ''})`);
  }
});
