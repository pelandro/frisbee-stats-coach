// Le statistiche ricalcolate da capo, senza usare nessuna formula dell'app: si leggono solo gli eventi grezzi, meta per meta.
// Partite casuali (con zeri, dati mancanti, «non ricordo», pull saltati, turnover senza tipo, infortuni, pareggi, half assente), filtri, somme di più partite, modifiche ed eliminazioni.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { makeRoster, genGame, gid, rng, BASE_TS } from '../fixtures/builders.mjs';

const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const roster = makeRoster(12);

function mkGame(k) {
  const R = rng(900 + k), g = genGame({ id: gid(k), name: k % 3 ? 'vs Squadra ' + k % 4 : 'vs squadra ' + k % 4, roster, seed: 300 + k, nPoints: R.int(20), first: R() < .5 ? 'O' : 'D', startTs: BASE_TS - k * 864e5, zoneP: R() < .3 ? 0 : .3, live: k % 9 === 0, finish: k % 7 !== 0, ev: k % 2 ? 'e1' : null });
  g.points.forEach(p => {
    if (R() < .15) delete p.t1;
    p.events.forEach(e => { if (e.t === 'pull' && R() < .1) { delete e.p; delete e.out; e.x = 1; } else if (e.t === 'to' && R() < .2) e.k = null; else if (e.t !== 'goal' && e.p && R() < .1) { e.p = R() < .5 ? 'unk' : 'team'; if (e.t !== 'to') e.p = 'unk'; } else if (e.t === 'goal' && R() < .05) e.s = 'unk'; });
    if (R() < .1 && p.players.length > 6) { const o = p.players[0], i = roster.find(x => !p.players.includes(x.id)); if (i) { p.players.push(i.id); p.field = p.field.map(x => x === o ? i.id : x); p.events.unshift({ t: 'inj', o, i: i.id, n: true }); } }
  });
  return g;
}
const end = p => { const e = p.events[p.events.length - 1]; return e && (e.t === 'goal' ? 1 : e.t === 'them' ? -1 : 0) || 0; };

// tutto quello che si può contare leggendo gli eventi: P = mete concluse, C = meta in corso (o niente)
function count(P, C) {
  const t = { us: 0, them: 0, no: 0, nd: 0, hold: 0, brk: 0, cl: 0, bc: 0, bcp: 0, tot: 0, l: 0, pr: 0, d: 0, ix: 0, so: 0, df: 0, tf: 0, sd: 0, oe: 0, pl: 0, pin: 0, poss: 0, possGoal: 0, possTo: 0, rec: 0, recG: 0, dur: [], unk: 0 };
  const pl = {}, who = id => pl[id] || (pl[id] = { pt: 0, pa: 0, pd: 0, g: 0, a: 0, cal: 0, sp: 0, to: 0, toc: 0, tom: 0, df: 0, tf: 0, sd: 0, pl: 0, pin: 0, st: 0, sk: 0, no: 0, ho: 0, nd: 0, bd: 0 });
  const point = (p, done) => {
    const r = end(p), att = p.type === 'O'; let ball = att, recovered = false, turned = false, chances = 0;
    if (done) { if (r > 0) t.us++; else if (r < 0) t.them++; if (att) { t.no++; if (r > 0) t.hold++; } else { t.nd++; if (r > 0) t.brk++; } if (p.t1) t.dur.push(p.t1 - p.t0); if (ball) t.poss++; }
    for (const id of p.players) { const w = who(id); w.pt++; if (att) w.pa++; else w.pd++; if (r) { if (att) { w.no++; if (r > 0) w.ho++; } else { w.nd++; if (r > 0) w.bd++; } } }
    for (const [id, m] of Object.entries(p.marks || {})) for (const x of m) if (x === 'star') who(id).st++; else if (x === 'skull') who(id).sk++;
    for (const e of p.events) {
      const real = e.p && e.p !== 'unk' && e.p !== 'team' ? who(e.p) : null;
      if (e.p === 'unk') t.unk++;
      if (e.t === 'pull' && !e.x) { t.pl++; if (!e.out) t.pin++; if (real) { real.pl++; if (!e.out) real.pin++; } }
      else if (e.t === 'to') { t.tot++; turned = true; if (e.k === 'l') t.l++; if (e.k === 'p') t.pr++; if (e.k === 'd') t.d++; if (e.k === 'i') t.ix++; if (e.k === 's') t.so++; if (real) { real.to++; if (e.loc === 'c') real.toc++; if (e.loc === 'm') real.tom++; } if (done && ball) t.possTo++; ball = false; recovered = false; }
      else if (e.t === 'def' || e.t === 'opp') { if (e.t === 'def') { t.df++; if (e.k === 't') t.tf++; if (e.k === 's') t.sd++; if (real) { real.df++; if (e.k === 't') real.tf++; if (e.k === 's') real.sd++; } } else t.oe++; if (!att) chances++; if (done && !ball) { t.poss++; t.rec++; } if (!ball) { ball = true; recovered = true; } }
      else if (e.t === 'goal') {
        if (e.s === 'unk') t.unk++; if (e.a === 'unk') t.unk++;
        const s = e.s !== 'unk' ? who(e.s) : null; if (s) s.g++;
        if (!e.a) { if (s) { s.a++; s.cal++; } if (!att) chances++; } else if (e.a !== 'unk') { who(e.a).a++; if (e.k === 's') who(e.a).sp++; }
        if (done) { if (!ball) t.poss++; t.possGoal++; if (ball && recovered) t.recG++; }
      }
    }
    if (done) { if (att && r > 0 && !turned) t.cl++; t.bc += chances; if (chances) t.bcp++; }
  };
  P.forEach(p => point(p, true)); if (C) point(C, false);
  return { t, pl };
}
const TEAM = ['no', 'nd', 'hold', 'brk', 'cl', 'bc', 'bcp', 'tot', 'l', 'pr', 'd', 'ix', 'so', 'df', 'tf', 'sd', 'oe', 'pl', 'pin'];
function same(app, view, P, C, label) {
  const { t, pl } = count(P, C), n = app.call('teamNums', view), q = app.call('possNums', view), rows = app.call('stats', view);
  for (const k of TEAM) assert.equal(n[k], t[k], `${label}: ${k}`);
  assert.equal(n.gu + n.au + n.tu + n.dun + n.pu, t.unk, label + ': non ricordo');
  assert.ok(Math.abs(n.avg - (t.dur.length ? t.dur.reduce((a, b) => a + b, 0) / t.dur.length : 0)) < 1e-6, label + ': durata');
  assert.deepEqual([q.np, q.go, q.to, q.rec, q.recG], [t.poss, t.possGoal, t.possTo, t.rec, t.recG], label + ': possessi');
  assert.deepEqual(app.call('score', view), [t.us, t.them], label + ': punteggio');
  for (const r of rows) {
    const w = pl[r.id] || count([], null).pl[r.id] || {};
    for (const k of ['pt', 'pa', 'pd', 'g', 'a', 'cal', 'sp', 'to', 'toc', 'tom', 'df', 'tf', 'sd', 'pl', 'pin', 'st', 'sk', 'no', 'ho', 'nd', 'bd']) assert.equal(r[k], w[k] || 0, `${label}: ${r.name} ${k}`);
    assert.equal(r.pm, (w.g || 0) + (w.a || 0) + (w.df || 0) - (w.to || 0), label + ': plus/minus');
    assert.equal(r.hp, (w.no || 0) < 5 ? -1 : w.ho / w.no); assert.equal(r.bp, (w.nd || 0) < 5 ? -1 : w.bd / w.nd);
  }
  for (const v of Object.values(n)) assert.ok(Number.isFinite(v), label + ': numero non finito');
}
// i filtri, scritti di nuovo
const HALF = { all: () => true, h1: (g, i) => g.half == null || i < g.half, h2: (g, i) => g.half != null && i >= g.half };
const CTX = { all: () => true, ao: p => p.type === 'O' && !p.z, az: p => p.type === 'O' && p.z, do: p => p.type === 'D' && !p.z, dz: p => p.type === 'D' && p.z };
const cut = (g, per, ctx) => ({ P: g.points.filter((p, i) => HALF[per](g, i) && CTX[ctx](p)), C: g.cur && HALF[per](g, g.points.length) && CTX[ctx](g.cur) ? g.cur : null });

test('ogni partita, con ogni filtro, dà gli stessi numeri del ricalcolo indipendente', APP_ONLY, () => {
  const games = Array.from({ length: 60 }, (_, k) => mkGame(k + 1)), app = loadApp({ state: { roster, games, events: [{ id: 'e1', name: 'Torneo' }], teams: [], tmv: 1, schema: 3 } });
  let n = 0;
  app.S().games.forEach((g, k) => { for (const per of Object.keys(HALF)) for (const ctx of Object.keys(CTX)) { if ((k + n++) % 3 && per !== 'all') continue; app.ev(`PER='${per}';CTX='${ctx}'`); const c = cut(g, per, ctx); same(app, app.call('fv', g), c.P, c.C, `partita ${k} ${per}/${ctx}`); } });
});

test('Generali = somma delle partite incluse; per evento, per avversario e confronto tornano con il totale', APP_ONLY, () => {
  const games = Array.from({ length: 40 }, (_, k) => mkGame(k + 100)); [5, 9].forEach(k => { const g = games[k], q = g.points.filter(p => end(p) > 0).slice(0, 2), z = g.points.filter(p => end(p) < 0).slice(0, 2), m = Math.min(q.length, z.length); g.points = q.slice(0, m).concat(z.slice(0, m)); g.cur = null; g.half = null; g.tend = g.tend || 2; });   // due pareggi
  const app = loadApp({ state: { roster, games, events: [{ id: 'e1', name: 'Torneo' }], teams: [], exc: [gid(103), gid(110)], tmv: 1, schema: 3 } });
  const inc = app.S().games.filter(g => ![gid(103), gid(110)].includes(g.id));
  for (const per of ['all', 'h1', 'h2']) for (const ctx of ['all', 'ao', 'dz']) {
    app.ev(`PER='${per}';CTX='${ctx}'`);
    const cuts = inc.map(g => cut(g, per, ctx)), P = cuts.flatMap(c => c.P), a = app.ev('JSON.parse(JSON.stringify(agg()))');
    // nel totale la meta in corso non entra: è una scelta dell'app, vale per tutte le voci
    same(app, a, P, null, `totale ${per}/${ctx}`);
    const w = count(P, null).t;
    for (const kind of ['e', 'o']) { const r = app.call('grpRows', kind); assert.equal(r.reduce((s, x) => s + x.gf, 0), w.us, kind); assert.equal(r.reduce((s, x) => s + x.ga, 0), w.them, kind); assert.equal(r.reduce((s, x) => s + x.n.hold, 0), w.hold); assert.equal(r.reduce((s, x) => s + x.n.brk, 0), w.brk); }
    const cf = app.ev('cfNums(inc())'); assert.equal(cf.m, w.no + w.nd); assert.equal(cf.rows[0][1], w.us + '–' + w.them);
  }
  app.ev(`PER='all';CTX='all'`);
  const b = JSON.parse(app.ev('JSON.stringify(bilancio(inc()))')), want = { w: 0, l: 0, d: 0 };
  inc.forEach(g => { if (!g.tend || !g.points.length) return; const { us, them } = count(g.points, null).t; want[us > them ? 'w' : us < them ? 'l' : 'd']++; });
  assert.deepEqual(b, want); assert.ok(want.w && want.l && want.d, 'servono vittorie, sconfitte e pareggi: ' + JSON.stringify(want));
});

test('dopo modifiche casuali di mete ed eventi, e dopo aver eliminato mete, i numeri restano quelli degli eventi', APP_ONLY, () => {
  const app = loadApp({ state: { roster, games: [mkGame(201), mkGame(202), mkGame(203)], events: [], teams: [], tmv: 1, schema: 3 } }), R = rng(7); let gone = 0;
  app.ev('render=()=>{}; toast=()=>{}');
  const tap = (a, v, i) => { app.sb.__d = Object.assign({ a }, v == null ? {} : { v }, i == null ? {} : { i }); app.ev('act2({dataset:__d})'); };
  for (let k = 0; k < 250; k++) {
    const g = R.pick(app.S().games); if (!g.points.length) continue;
    app.ev(`S.gid='${g.id}'; ED=${R.int(g.points.length)}`);
    const p = g.points[app.ev('ED')], ei = R.int(Math.max(1, p.events.length)), what = R.pick(['etyp', 'ezone', 'epl', 'edel', 'eup', 'edown', 'eadd', 'eres', 'ghalf', 'gfirst', 'epdel']);
    if (what === 'etyp' || what === 'gfirst') tap(what, R.pick(['O', 'D'])); else if (what === 'ezone') tap(what, R.pick(['m', 'z'])); else if (what === 'epl') tap(what, R.pick(roster).id);
    else if (what === 'eadd') tap(what, 'opp'); else if (what === 'eres') tap(what, 'them'); else if (what === 'ghalf') tap(what, R.pick(['+', '-'])); else if (what === 'epdel') { if (k % 5) continue; const n0 = g.points.length; tap(what); app.ev(`cfmRun(CFM,${app.ev('ED')})`); gone += n0 - app.S().games.find(x => x.id === g.id).points.length; } else tap(what, null, ei);
    if (k % 10 === 0) app.S().games.forEach((x, j) => same(app, x, x.points, x.cur, `modifica ${k}, partita ${j}`));
  }
  assert.ok(gone >= 3, 'mete eliminate davvero: ' + gone);
});

test('valori vuoti: senza casi si mostra un trattino, mai 0% o NaN', APP_ONLY, () => {
  const g = Object.assign(mkGame(300), { points: [], cur: null, tend: null, half: null }), app = loadApp({ state: { roster, games: [g], events: [], teams: [], tmv: 1, schema: 3 } });
  assert.equal(app.ev('pct(0,0)'), '–'); assert.equal(app.ev('pct(0,4)'), '0%');
  app.ev(`S.gid='${g.id}'; S.tab='stats'`);
  for (const lv of ['r', 'a', 'd']) { app.ev(`LV='${lv}'`); const h = app.ev('statsHtml(S.games[0])+allHtml()'); assert.doesNotMatch(h, /NaN|undefined|Infinity|null%/); }
  // una sola meta, subita in attacco: break e difesa non hanno casi
  app.sb.__p = { players: roster.slice(0, 7).map(p => p.id), field: roster.slice(0, 7).map(p => p.id), type: 'O', t0: 1, t1: 60001, events: [{ t: 'to', p: 'p1', k: 'l' }, { t: 'them' }] };
  app.ev('S.games[0].points=[__p]');
  for (const lv of ['r', 'a', 'd']) for (const ctx of ['all', 'do', 'dz', 'az']) { app.ev(`LV='${lv}';CTX='${ctx}';SHOWX=true`); const h = app.ev('statsHtml(S.games[0])+allHtml()'); assert.doesNotMatch(h, /NaN|undefined|Infinity|null%/, lv + ctx); }
});
