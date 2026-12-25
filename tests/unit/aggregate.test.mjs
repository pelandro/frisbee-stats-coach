// Statistiche aggregate ("Generali"): inclusioni/esclusioni, Open/Mixed separati, filtro squadra, filtri periodo/contesto,
// gruppi per evento/avversario, linee e connection.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { E, mkPoint, mkGame } from '../fixtures/builders.mjs';
import { REF } from './helpers/ref-game.mjs';

const ROSTER = ['a', 'b', 'c', 'd'].map((id, i) => ({ id, name: id.toUpperCase(), num: i + 1, role: null, line: null, gen: null }));
const goal2 = () => mkGame({ id: 'g2', name: 'Torino', ev: 'e1', points: [mkPoint('O', [E.goal('a', 'b', 'n')], { players: ['a', 'b'] }), mkPoint('O', [E.goal('a', 'b', 'n')], { players: ['a', 'b'] })], tend: 9 });
const world = (extra = {}) => ({
  roster: ROSTER, events: [{ id: 'e1', name: 'Torneo' }], teams: [], tmv: 1,
  games: [
    Object.assign(REF(), { id: 'g1', name: 'vs Torino', ev: 'e1' }),
    goal2(),
    mkGame({ id: 'g3', name: 'vs Roma', cat: 'M', points: [mkPoint('O', [E.goal('a', 'b', 'n')])], tend: 9 }),
    mkGame({ id: 'g4', name: 'vs. torino', points: [mkPoint('O', [E.goal('a', 'b', 'n')])], tend: 9 })
  ], ...extra
});

test('inc(): solo la categoria in vista (Open), e Mixed solo se esiste una partita Mixed', () => {
  const app = loadApp({ state: world() });
  assert.deepEqual(app.call('inc').map(g => g.id), ['g1', 'g2', 'g4']);
  app.ev("S.cat='M'");
  assert.deepEqual(app.call('inc').map(g => g.id), ['g3']);
  const noMixed = loadApp({ state: Object.assign(world(), { cat: 'M', games: world().games.filter(g => g.id !== 'g3') }) });
  assert.deepEqual(noMixed.call('inc').map(g => g.id), ['g1', 'g2', 'g4']);   // senza partite Mixed si resta su Open
});

test('inc(): esclusioni manuali e filtro per squadra', () => {
  const app = loadApp({ state: world() });
  app.ev("S.exc=['g4']"); assert.deepEqual(app.call('inc').map(g => g.id), ['g1', 'g2']);
  app.ev("S.exc=[]; S.games.find(g=>g.id==='g1').team='t1'; S.tf='t1'");
  assert.deepEqual(app.call('inc').map(g => g.id), ['g1']);
});

test('agg(): mete, timeout e rosa sommati sulle partite incluse', () => {
  const app = loadApp({ state: world() }), a = app.call('agg');
  assert.equal(a.points.length, 5 + 2 + 1);
  assert.equal(a.tmax, 6);
  assert.equal(a.gm.length, 3);
  assert.deepEqual(a.roster.map(r => r.id).sort(), ['a', 'b', 'c', 'd']);
  assert.equal(a.cat, 'O');
});

test('stats(agg()): mete totali, partite giocate e media mete/partita', () => {
  const app = loadApp({ state: world() });
  const by = Object.fromEntries(app.ev('stats(agg())').map(r => [r.id, r]));
  // a: 5 (g1) + 2 (g2) + 1 (g4) = 8 mete in 3 partite · d: 5 (g1) + 1 (g4) = 6 mete in 2 partite (nella g2 non c'era)
  assert.equal(by.a.pt, 8); assert.equal(by.a.gp, 3); assert.equal(by.a.mpg, 8 / 3);
  assert.equal(by.d.pt, 6); assert.equal(by.d.gp, 2); assert.equal(by.d.mpg, 3);
  // goal: a ha segnato in g1 (1) + g2 (2) + g4 (1) = 4
  assert.equal(by.a.g, 4);
});

test('teamNums sulle partite aggregate', () => {
  const app = loadApp({ state: world() });
  const n = app.ev('teamNums(agg())');
  assert.equal(n.no, 6); assert.equal(n.hold, 5); assert.equal(n.nd, 2); assert.equal(n.brk, 1); assert.equal(n.cl, 4);
});

// ---- filtri di vista (periodo / contesto) via fv()
const FV = () => mkGame({ half: 2, points: [
  mkPoint('O', [E.goal('a', 'b', 'n')]),                  // 0 attacco a uomo     · 1° tempo
  mkPoint('D', [E.pull('a'), E.them()], { z: true }),     // 1 difesa a zona      · 1° tempo
  mkPoint('O', [E.goal('a', 'b', 'n')], { z: true }),     // 2 attacco vs zona    · 2° tempo
  mkPoint('D', [E.pull('a'), E.goal('c', 'd', 'n')])      // 3 difesa a uomo      · 2° tempo
], tos: [{ team: 'us', pt: 0, h: 1 }, { team: 'them', pt: 3, h: 2 }] });

test('fv: periodo (1° / 2° half)', () => {
  const app = loadApp(), g = FV();
  const pts = () => app.call('fv', g).points.length;
  assert.equal(pts(), 4);
  app.ev("PER='h1'"); assert.equal(pts(), 2); assert.equal(app.call('fv', g).tos.length, 1);
  app.ev("PER='h2'"); assert.equal(pts(), 2); assert.deepEqual(app.call('fv', g).tos, [{ team: 'them', pt: 3, h: 2 }]);
});

test('fv: contesto (attacco/difesa × uomo/zona) e nc=true lo ignora', () => {
  const app = loadApp(), g = FV();
  const types = () => app.call('fv', g).points.map(p => p.type + (p.z ? 'z' : 'm')).join(',');
  app.ev("CTX='ao'"); assert.equal(types(), 'Om');
  app.ev("CTX='az'"); assert.equal(types(), 'Oz');
  app.ev("CTX='do'"); assert.equal(types(), 'Dm');
  app.ev("CTX='dz'"); assert.equal(types(), 'Dz');
  assert.equal(app.call('fv', g, true).points.length, 4);   // senza filtro di contesto (per i confronti uomo/zona)
});

test('fv: 2° half con half non ancora segnato → vuoto', () => {
  const app = loadApp(), g = Object.assign(FV(), { half: null });
  app.ev("PER='h2'"); assert.equal(app.call('fv', g).points.length, 0);
  app.ev("PER='h1'"); assert.equal(app.call('fv', g).points.length, 4);
});

// ---- gruppi per evento e per avversario
test('grpRows per avversario: "vs", "vs." e maiuscole si equivalgono; Open/Mixed non si mescolano', () => {
  const app = loadApp({ state: world() }), rows = app.call('grpRows', 'o');
  assert.equal(rows.length, 1);                      // Roma è Mixed: fuori
  const r = rows[0];
  assert.equal(r.name, 'Torino'); assert.equal(r.np, 3);
  assert.equal(r.w, 3); assert.equal(r.l, 0);
  assert.equal(r.gf, 3 + 2 + 1); assert.equal(r.ga, 2);
  assert.equal(r.sc, '3-2 · 2-0 · 1-0');   // nel PDF col trattino breve; a schermo col trattino lungo, come ogni altro punteggio
  assert.equal(r.hold, '83%'); assert.equal(r.brk, '50%'); assert.equal(r.cl, '67%');   // 5/6 · 1/2 · 4/6 (hold senza turnover: su tutte le mete in attacco)
});

test('grpRows per avversario: nomi generici ("Partita 3") e vuoti non formano un avversario', () => {
  const w = world(); w.games.push(mkGame({ id: 'g5', name: 'Partita 3', points: [mkPoint('O', [E.goal('a', 'b', 'n')])] }), mkGame({ id: 'g6', name: '', points: [mkPoint('O', [E.goal('a', 'b', 'n')])] }));
  assert.equal(loadApp({ state: w }).call('grpRows', 'o').length, 1);
});

test('grpRows per evento: con evento e "Senza evento", ordinati per numero di partite', () => {
  const rows = loadApp({ state: world() }).call('grpRows', 'e');
  assert.deepEqual(rows.map(r => [r.name, r.np]), [['Torneo', 2], ['Senza evento', 1]]);
});

// ---- linee e connection
const LN = () => mkGame({ points: [
  mkPoint('O', [E.goal('a', 'b', 'n')]), mkPoint('O', [E.to('a', 'l'), E.them()]), mkPoint('O', [E.goal('c', 'd', 'n')]),
  mkPoint('D', [E.pull('a'), E.goal('c', 'd', 'n')], { players: ['a', 'b', 'c'] }), mkPoint('D', [E.pull('a'), E.them()], { players: ['a', 'b', 'c'] }),
  mkPoint('D', [E.pull('d'), E.goal('c', 'a', 'n')], { players: ['d', 'b'] })
] });

test('lineData: formazione identica a inizio meta, minimo 2 mete, attacco e difesa separati', () => {
  const app = loadApp();
  assert.deepEqual(app.call('lineData', LN(), 'l', 'O'), [{ ids: ['a', 'b', 'c', 'd'], n: 3, gf: 2 }]);
  assert.deepEqual(app.call('lineData', LN(), 'l', 'D'), [{ ids: ['a', 'b', 'c'], n: 2, gf: 1 }]);   // la linea [b,d] ha giocato 1 sola meta: sotto soglia
});

test('lineData: terzetti (tutte le combinazioni di 3 giocatori, minimo 3 mete)', () => {
  const t = loadApp().call('lineData', LN(), 't', 'O');
  assert.deepEqual(t.map(o => o.ids.join('')).sort(), ['abc', 'abd', 'acd', 'bcd']);
  assert.ok(t.every(o => o.n === 3 && o.gf === 2));
});

test('conns: coppie assist⇄goal, senza Callahan, "non ricordo" e auto-assist', () => {
  const g = mkGame({ points: [
    mkPoint('O', [E.goal('a', 'b', 'n')]), mkPoint('O', [E.goal('a', 'b', 'n')]), mkPoint('O', [E.goal('a', 'b', 'n')]), mkPoint('O', [E.goal('b', 'a', 'n')]),
    mkPoint('O', [E.goal('c', 'd', 'n')]), mkPoint('O', [E.goal('c', 'd', 's')]),
    mkPoint('D', [E.pull('a'), E.callahan('c')]), mkPoint('O', [E.goal('a', 'unk')]), mkPoint('O', [E.goal('unk', 'a')])
  ] });
  const c = loadApp({ state: { roster: ROSTER, games: [g], events: [], teams: [], tmv: 1 } }).call('conns');
  assert.deepEqual(c.map(x => [x.a + x.b, x.n]), [['ab', 4], ['cd', 2]]);
  assert.equal(c[0].ab, 1);   // b→a (assist di a, goal di b) = 1
  assert.equal(c[0].ba, 3);   // a→b (assist di b, goal di a) = 3
});

// ---- filtri ed esclusioni coerenti (revisione, punto 5)
const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
test('evento/avversario toccato: restringe Generali e scheda giocatore senza cambiare «Partite incluse»', APP_ONLY, () => {
  const app = loadApp({ state: world() });
  app.ev("UI.GSEL={ids:['g2'],name:'Torino'}");
  assert.deepEqual(app.call('inc').map(g => g.id), ['g2']); assert.deepEqual(app.call('incAll').map(g => g.id), ['g1', 'g2', 'g4']);
  assert.deepEqual(app.call('incP').map(g => g.id), ['g2']); assert.deepEqual(app.S().exc, []);
  assert.equal(app.call('grpRows', 'o').length, 1, 'le righe da toccare restano tutte');
});
test('grpRows segue filtri ed esclusioni; vittorie e risultati restano della partita intera', APP_ONLY, () => {
  const w = world(); w.games = [mkGame({ id: 'x1', name: 'Roma', half: 1, points: [mkPoint('O', [E.goal('a', 'b', 'n')]), mkPoint('D', [E.pull('a'), E.them()]), mkPoint('O', [E.goal('a', 'b', 'n')])], tend: 9 }), mkGame({ id: 'x2', name: 'Roma', points: [mkPoint('O', [E.goal('a', 'b', 'n')]), mkPoint('D', [E.pull('a'), E.them()])], tend: 9 })];
  const app = loadApp({ state: w }), row = () => { const r = app.call('grpRows', 'o')[0]; return [r.w, r.l, r.d, r.gf, r.ga, r.sc]; };
  assert.deepEqual(row(), [1, 0, 1, 3, 2, '2-1 · 1-1']);
  app.ev("UI.PER='h2'"); assert.deepEqual(row(), [1, 0, 1, 1, 1, '2-1 · 1-1']); app.ev("UI.PER='all'");
  app.ev("S.exc=['x2']"); assert.deepEqual(row(), [1, 0, 0, 2, 1, '2-1']);
});
test('la scheda del giocatore dice quante partite restano escluse', APP_ONLY, () => {
  const app = loadApp({ state: world() }); app.ev("S.exc=['g2','g4'];S.tab='all';UI.PLY='a'");
  assert.match(app.ev('playerHtml()'), /Tutte le partite · 2 partite escluse in Generali/);
});
