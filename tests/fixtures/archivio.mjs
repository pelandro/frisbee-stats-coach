// Un archivio «pieno» di dati inventati: 16 giocatori, 2 squadre, 2 eventi, 5 partite finite (una con registrazione avanzata) e una in corso.
// Lo usano le prove che premono tutti i pulsanti, sul sito (tests/pulsanti) e nel motore dell'app iOS (ios/engine/test/giro.test.mjs).
import { makeRoster, makeState, genGame, gid, eid, tid } from './builders.mjs';
import { toAvanzata } from './avanzata.mjs';

export function pieno() {
  const roster = makeRoster(16); roster.forEach((p, i) => { p.role = i % 5 === 4 ? null : i % 2 ? 'C' : 'H'; p.line = i % 6 === 5 ? null : i < 8 ? 'O' : 'D'; });
  const teams = [{ id: tid(1), name: 'Open A', cat: 'O', mode: 'grass', mem: roster.slice(0, 9).map(p => p.id), nums: {} }, { id: tid(2), name: 'Mixed', cat: 'M', mode: 'beach', mem: roster.map(p => p.id), nums: {} }];
  const events = [{ id: eid(1), name: 'Torneo di primavera', cat: 'O', mode: 'grass', team: tid(1) }, { id: eid(2), name: 'Coppa d’autunno', cat: 'M', mode: 'beach' }];
  const games = ['vs Torino', 'vs Genova', 'vs Milano', 'vs Napoli', 'vs Roma'].map((name, i) => { const g = genGame({ id: gid(i + 3), name, roster, seed: 11 + i * 7, nPoints: 14 + i, date: (18 - i) + '/10/2026' }); if (i === 1 || i === 2) { g.ev = eid(1); g.day = i; } if (i < 3) g.team = tid(1); return i === 0 ? toAvanzata(g, { seed: 3, full: true }) : g; });
  const L = genGame({ id: gid(1), name: 'vs Verona', roster, seed: 5, nPoints: 9, date: '20/10/2026' }); delete L.tend; L.wn = null; games.unshift(L);
  return makeState({ roster, games, events, teams });
}
