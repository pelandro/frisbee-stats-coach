// S24 — «Completa» (solo app): una partita finita con i turnover registrati in fretta. Dal Riepilogo si aggiungono tipo e posizione, si torna indietro a correggere,
// si salta, e la pagina si ricarica SENZA chiusura pulita: ciò che è stato toccato c'è ancora e nel resto della partita non è cambiato nulla.
import assert from 'node:assert/strict';
import { BASE_TS, E, makeRoster, makeState, mkGame, mkPoint } from '../../fixtures/builders.mjs';
const roster = makeRoster(7, { gender: false }), I = roster.map(p => p.id), pt = (type, ev) => mkPoint(type, ev, { players: I });
const game = mkGame({ id: 'g1', name: 'vs Torino', roster, tend: BASE_TS, points: [
  pt('O', [{ t: 'to', p: I[0] }, E.def(I[1]), E.goal(I[2], I[1], 'n')]), pt('O', [E.to(I[3], 'l', 'c'), E.them()]), pt('O', [{ t: 'to', p: 'unk' }, E.them()]), pt('D', [E.pull(I[0]), E.def(I[4]), E.to(I[5], 'p'), E.them()])
] });
export default {
  name: 's24-completa',
  appOnly: true,
  seed: makeState({ roster, games: [game] }),
  async run(h) {
    const G = async () => (await h.state()).games[0], tos = g => g.points.flatMap(p => p.events).filter(e => e.t === 'to').map(e => [e.k, e.loc]);
    const clean = g => { const c = JSON.parse(JSON.stringify(g)); delete c.u; c.points.forEach(p => p.events.forEach(e => { if (e.t === 'to') { delete e.k; delete e.loc; } })); return c; };
    await h.act('opg', 'g1'); const was = clean(await G()); await h.act('tab', 'stats'); await h.snap('riepilogo-da-completare');
    await h.act('fill'); await h.snap('primo-turnover');
    await h.act('flv', 'k:i'); await h.act('flv', 'loc:c'); await h.snap('non-ricordo-senza-tipo');       // completo: si passa da solo al secondo
    await h.act('fln', 'p'); await h.act('flv', 'k:l'); await h.snap('corretto-il-primo');                 // si corregge e si resta lì
    await h.page.reload(); await h.tick(300);
    assert.deepEqual(tos(await G()), [['l', 'c'], ['l', 'c'], [undefined, undefined], ['p', undefined]].map(x => JSON.parse(JSON.stringify(x)).map(v => v ?? undefined)));
    if (await h.has('[data-a="opg"][data-v="g1"]')) await h.act('opg', 'g1');
    if (!await h.has('[data-a="fill"]')) await h.act('tab', 'stats');
    await h.act('fill'); await h.act('fln', 'n'); await h.act('flv', 'loc:m'); await h.snap('ne-resta-uno');   // il primo saltato, il secondo completato
    const g = await G(); assert.deepEqual(tos(g), [['l', 'c'], ['l', 'c'], [undefined, undefined], ['p', 'm']]); assert.deepEqual(clean(g), was, 'nient\'altro è cambiato');
    await h.act('fill'); await h.act('flv', 'loc:c'); await h.snap('tutti-completi'); assert.equal(await h.has('[data-a="fill"]'), false);
  }
};
