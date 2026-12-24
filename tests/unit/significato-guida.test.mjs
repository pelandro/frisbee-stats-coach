/* I colori dicono se è un bene o un male, non se il numero sale; e la guida sopra «Inizia meta» dice che cosa manca. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { makeRoster, makeState, genGame, gid } from '../fixtures/builders.mjs';

const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const app = loadApp();
const J = x => JSON.parse(JSON.stringify(x));
const nums = o => Object.assign({ hold: 0, no: 0, brk: 0, nd: 0, tot: 0 }, o);
const rows = (a, b) => Object.fromEntries(J(app.call('changeRows', { a, b, ma: a.no + a.nd, mb: b.no + b.nd })).map(r => [r.t, r]));

test('cosa è cambiato: meno turnover è meglio, più hold e più break sono meglio; uguale non è né l\'uno né l\'altro', APP_ONLY, () => {
  const up = rows(nums({ hold: 5, no: 10, brk: 2, nd: 10, tot: 12 }), nums({ hold: 8, no: 10, brk: 5, nd: 10, tot: 6 }));
  assert.deepEqual([up.Hold.ok, up.Break.ok, up['Turnover per meta'].ok], [true, true, true]);
  assert.ok(up['Turnover per meta'].d < 0, 'il numero scende, ma è un bene');
  const down = rows(nums({ hold: 8, no: 10, brk: 5, nd: 10, tot: 6 }), nums({ hold: 5, no: 10, brk: 2, nd: 10, tot: 12 }));
  assert.deepEqual([down.Hold.ok, down.Break.ok, down['Turnover per meta'].ok], [false, false, false]);
  const same = rows(nums({ hold: 5, no: 10, tot: 3 }), nums({ hold: 5, no: 10, tot: 3 }));
  assert.equal(same.Hold.ok, null); assert.equal(same['Turnover per meta'].ok, null);
});

test('cosa è cambiato: la differenza è fra i numeri che si leggono (75% → 71% fa −4, non −3)', APP_ONLY, () => {
  const r = rows(nums({ hold: 149, no: 200 }), nums({ hold: 71, no: 100 }));   // 74,5% (si legge 75%) → 71%
  assert.equal(r.Hold.d, -4);
  assert.equal(rows(nums({ hold: 711, no: 1000 }), nums({ hold: 709, no: 1000 })).Hold.ok, null, '71% e 71%: si legge uguale, niente giudizio');
});

test('il valore migliore di due: verso e dati mancanti', APP_ONLY, () => {
  const b = (x, y, d) => app.call('bestOf', x, y, d);
  assert.deepEqual([b(2, 1, 1), b(1, 2, 1), b(2, 1, -1), b(1, 2, -1)], [0, 1, 1, 0]);
  assert.deepEqual([b(1, 1, 1), b(null, 1, 1), b(1, null, -1), b(1, 2, 0)], [null, null, null, null]);
});

function setup({ mixed = false, sel = 0, n = 0, lines = true } = {}) {
  const roster = makeRoster(16).map((p, i) => Object.assign({}, p, { gen: i % 2 ? 'M' : 'F', line: !lines || i % 5 === 4 ? null : i % 2 ? 'O' : 'D' }));
  const g = genGame({ id: gid(9), name: 'vs Prova', roster, seed: 5, nPoints: n }); delete g.tend;
  if (!n) { g.points = []; g.t0 = null; g.A = null; g.mj = null; g.ov = null; g.first = null; }
  g.cat = mixed ? 'M' : 'O'; g.sel = roster.slice(0, sel).map(p => p.id); g.maxp = 7; g.cap = 15;
  app.setS({ ...makeState({ roster, games: [g] }), gid: g.id, tab: 'game' });
  return app.ev('G()');
}

test('che cosa fare per iniziare la meta, detto come un\'azione', APP_ONLY, () => {
  const why = (o, f) => { const g = setup(o); if (f) f(g); return app.call('startWhy', g); };
  assert.equal(why({ sel: 5 }), 'Scegli ancora 2 giocatori'); assert.equal(why({ sel: 6 }), 'Scegli ancora 1 giocatore'); assert.equal(why({ sel: 9 }), 'Togli 2 giocatori');
  assert.equal(why({ sel: 7 }), 'Scegli se si inizia in attacco o in difesa'); assert.equal(why({ sel: 7 }, g => { g.ov = 'O'; }), '');
  assert.equal(why({ sel: 5, mixed: true }), 'Scegli la maggioranza di questa meta');
  const mx = (m, f) => why({ mixed: true }, g => { g.mj = 'M'; g.ov = 'D'; const of = q => g.roster.filter(p => p.gen === q).map(p => p.id); g.sel = [...of('M').slice(0, m), ...of('F').slice(0, f)]; });
  assert.equal(mx(4, 3), ''); assert.equal(mx(3, 1), 'Scegli ancora 1 uomo e 2 donne'); assert.equal(mx(5, 2), 'Togli 1 uomo, scegli 1 donna'); assert.equal(mx(4, 4), 'Togli 1 donna');
  assert.equal(why({ sel: 7 }, g => { g.ov = 'O'; g.cap = 1; g.points = [{ type: 'O', players: [], events: [{ t: 'goal', s: 'x', a: null }] }]; }), 'Punteggio massimo raggiunto');
});

test('la guida: posti pieni, chi è scelto e le altre linee; nel Mixed porta al genere che manca', APP_ONLY, () => {
  const g = setup({ sel: 5 }); let q = J(app.call('lineGuide', g, null));
  assert.equal(q.type, ''); assert.deepEqual(q.slots, [{ t: '', n: 5, of: 7 }]); assert.equal(q.names.length, 5); assert.doesNotMatch(q.names.join(), /#/);
  assert.deepEqual(q.groups.map(x => x.t).sort(), ['Attacco', 'Difesa', 'Senza linea']); assert.equal(q.groups.reduce((s, x) => s + x.n, 0), 5); assert.equal(q.groups.reduce((s, x) => s + x.of, 0), g.roster.length);
  assert.deepEqual(J(app.call('lineGuide', setup({ lines: false }), null)).groups, [], 'una sola lista: niente scorciatoie');
  const m = setup({ mixed: true }); m.mj = 'M'; m.ov = 'O'; m.sel = m.roster.filter(p => p.gen === 'M').slice(0, 4).map(p => p.id);
  q = J(app.call('lineGuide', m, 'O')); assert.equal(q.type, 'O'); assert.deepEqual(q.slots, [{ t: 'Uomini', n: 4, of: 4 }, { t: 'Donne', n: 0, of: 3 }]);
  const groups = J(app.call('lineGroups', m, 'O')); assert.ok(q.groups.every(x => groups[x.go].gen === 'F' || !groups.some(y => y.line === x.k && y.gen === 'F')));
  // a linea completa i nomi, prima le scorciatoie
  assert.match(app.call('guideHtml', g, null), /data-a="go" data-v="ls\d"/); assert.match(app.call('guideHtml', setup({ sel: 7 }), null), /class="gdn"/);
});

test('nei fogli si legge che cosa si sta registrando; con il disco agli avversari il tasto «Loro errore» non ha il colore del nostro turnover', APP_ONLY, () => {
  const g = setup({ sel: 7 }); g.ov = 'O'; app.ev("(()=>{const g=G();g.cur={type:'O',players:g.sel.slice(),field:g.sel.slice(),events:[{t:'pull',p:'opp'}],t0:Date.now()}})()");
  const open = p => app.ev(`(()=>{UI.P=${p};const h=pickerHtml(G());UI.P=null;return h})()`);
  assert.match(open("{k:'g1'}"), /pkt goal">🎯 Goal · 1 di 2/); assert.match(open("{k:'g2',s:G().sel[0]}"), /pkt goal">🎯 Goal di [^<]* · 2 di 2/);
  assert.match(open("{k:'to1'}"), /pkt to">↻ Turnover/); assert.match(open("{k:'d1'}"), /pkt def">🛡 Difesa/);
  const key = () => app.ev('gameHtml(G())').match(/<button data-a="to"[^>]*>/)[0];
  assert.doesNotMatch(key(), /gain/); app.ev("G().cur.events.push({t:'to',p:G().sel[0],k:'l'})"); assert.match(key(), /gain/); assert.match(app.ev('gameHtml(G())'), /Disco loro: segna la difesa/);
});

test('come sta andando: vinte e perse, ultime partite dalla più vecchia; con meno di due partite finite non c\'è', APP_ONLY, () => {
  const roster = makeRoster(7), goal = { t: 'goal', s: roster[0].id, a: roster[1].id }, them = { t: 'them' };
  const mk = (i, evs) => ({ ...genGame({ id: gid(i), name: 'p' + i, roster, seed: i, nPoints: 1 }), tend: 1000 + i, points: evs.map(e => ({ type: 'O', players: [], events: [e] })) });
  app.setS({ ...makeState({ roster, games: [mk(3, [them]), mk(1, [goal]), mk(2, [goal, them])] }) });
  assert.deepEqual(J(app.ev('seasonNow()')), { text: '1 vinta · 1 pari · 1 persa', form: ['w', 'd', 'l'] });
  app.setS({ ...makeState({ roster, games: [mk(1, [goal])] }) }); assert.equal(app.ev('seasonNow()'), null);
});
