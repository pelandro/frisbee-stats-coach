// S7 — Mini-partita a tetto 5 (2 giocatori): half automatico (a 3 mete), cambio di possesso dopo l'half,
// "Punteggio massimo raggiunto", fine partita.
import { makeRoster, makeState, emptyGame, gid } from '../../fixtures/builders.mjs';
const roster = makeRoster(2, { gender: false });
const g = emptyGame({ id: gid(1), name: 'Mini tetto 5', roster, cap: 5, maxp: 2, first: 'O' });
const g2 = emptyGame({ id: gid(2), name: 'Mini tetto 5 (half nostro)', roster, cap: 5, maxp: 2, first: 'D' });
export default {
  name: 's7-half-e-tetto',
  seed: makeState({ roster, games: [g, g2], extra: { gid: gid(1), tab: 'game' } }),
  async run(h) {
    const [A, B] = ['p1', 'p2'];
    const start = async () => { await h.act('tog', A); await h.act('tog', B); await h.act('start'); };
    const goal = async () => { await h.act('goal'); await h.act('pick', A); await h.act('pick', B); await h.act('pick', 'n'); await h.tick(20000); };
    const pull = async () => { await h.act('pull'); await h.act('pick', A); await h.act('pick', 'in'); };
    const breakGoal = async () => { await pull(); await h.act('def'); await h.act('pick', B); await h.act('pick', 'n'); await goal(); };
    const them = async () => { await pull(); await h.act('them'); await h.tick(20000); };
    await h.snap('inizio');
    await start(); await goal(); await h.snap('1-0');                       // meta 1 (attacco): goal
    await start(); await them(); await h.snap('1-1');                       // meta 2 (difesa): subita
    await start(); await h.act('to'); await h.act('pick', A); await h.act('pick', 'l'); await h.act('pick', 'n'); await h.act('def'); await h.act('pick', B); await h.act('pick', 'n'); await h.act('to'); await h.act('pick', A); await h.act('pick', 'p'); await h.act('pick', 'n'); await h.act('them'); await h.tick(20000); await h.snap('1-2'); // meta 3 (attacco): errori e subita
    await start(); await goal(); await h.snap('2-2');                       // meta 4 (attacco)
    await start(); await them(); await h.snap('2-3-half-automatico');      // meta 5: 3° gol avversario → half
    await h.act('half'); await h.snap('half-annullato'); await h.act('half'); await h.snap('half-ripristinato');
    await start(); await breakGoal(); await h.snap('3-3-dopo-half');        // meta 6 (difesa per l'half)
    await start(); await breakGoal(); await h.snap('4-3');                  // meta 7
    await start(); await breakGoal(); await h.snap('5-3-tetto-raggiunto');  // meta 8 → 5: tetto
    await h.act('start'); await h.snap('start-bloccato-dal-tetto');
    await h.act('undo'); await h.snap('annulla-oltre-il-tetto'); await h.act('goal'); await h.act('pick', A); await h.act('pick', B); await h.act('pick', 'n');
    await h.act('endg'); await h.tick(320); await h.act('cfmgo'); await h.snap('partita-finita');
    await h.act('tab', 'stats'); await h.act('lv', 'd'); await h.act('open', 'filt'); await h.act('per', 'h1'); await h.snap('stat-1-half'); await h.act('per', 'h2'); await h.snap('stat-2-half'); await h.act('per', 'all');

    // seconda partita: l'half scatta quando SIAMO NOI ad arrivare a 3 (partenza in difesa)
    await h.act('back'); await h.act('opg', gid(2));
    await start(); await breakGoal(); await h.snap('b-1-0');
    await start(); await them(); await h.snap('b-1-1');
    await start(); await goal(); await h.snap('b-2-1');
    await start(); await breakGoal(); await h.snap('b-3-1-half-nostro');
  }
};
