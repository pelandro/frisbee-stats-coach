// S6 — Migrazione dal formato più vecchio (localStorage['ult-stats']) verso 'ult-stats2'.
const pt = (players, events, type = 'O') => ({ players, events, type, t0: 1792483200000, t1: 1792483260000 });
export default {
  name: 's6-formato-vecchio',
  seedLegacy: {
    roster: [{ id: 'a', name: 'Anna', num: 1 }, { id: 'b', name: 'Bruno', num: 2 }, { id: 'c', name: 'Carla', num: 3 }],
    first: 'O', half: 1,
    points: [pt(['a', 'b', 'c'], [{ t: 'goal', s: 'a', a: 'b', k: 'n' }]), pt(['a', 'b', 'c'], [{ t: 'to', p: 'c', k: 'l' }, { t: 'them' }], 'D')],
    games: [{ id: 'g1700000000001', name: 'Amichevole', date: '01/10/2026', first: 'D', half: null,
      roster: [{ id: 'a', name: 'Anna', num: 1 }, { id: 'b', name: 'Bruno', num: 2 }],
      points: [{ players: ['a', 'b'], events: [{ t: 'goal', s: 'b', a: 'a', k: 'n' }], type: 'D' }] }]
  },
  async run(h) {
    await h.snap('home-migrata');
    await h.act('tab', 'team'); await h.snap('squadra-migrata');
    await h.act('tab', 'all'); await h.snap('generali-migrate');
    await h.act('tab', 'home'); await h.page.evaluate(() => { const g = S.games[0]; S.gid = g.id; S.tab = 'stats'; render(); }); await h.tick(100); await h.snap('statistiche-partita-migrata');
  }
};
