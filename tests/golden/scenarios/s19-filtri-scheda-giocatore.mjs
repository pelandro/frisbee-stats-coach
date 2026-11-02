// S19 — Scheda del giocatore con filtri propri (categoria Open/Mixed e squadra): aperta da Squadra parte da tutte le partite (o da quelle della squadra scelta in Squadra);
// aperta dai Generali parte dai filtri dei Generali; i tasti cambiano la scheda senza uscire.
import assert from 'node:assert/strict';
import { makeRoster, makeState, genGame, gid, tid, BASE_TS } from '../../fixtures/builders.mjs';
const roster = makeRoster(10, { gender: true });
const g = (k, o) => genGame(Object.assign({ id: gid(k), name: 'Partita ' + k, roster, date: '20/10/2026', startTs: BASE_TS - k * 86400000, seed: 20 + k, nPoints: 8 }, o));
const teams = [{ id: tid(1), name: 'Open A', cat: 'O', mode: 'grass', mem: roster.map(p => p.id), nums: {}, ov: {} }, { id: tid(2), name: 'Mixed B', cat: 'M', mode: 'grass', mem: roster.map(p => p.id), nums: {}, ov: {} }];
const games = [g(1, { team: tid(1), cat: 'O' }), g(2, { team: tid(1), cat: 'O' }), g(3, { team: tid(2), cat: 'M' }), g(4, { cat: 'M' })];
export default {
  name: 's19-filtri-scheda-giocatore',
  appOnly: true,
  seed: makeState({ roster, games, teams }),
  async run(h) {
    const I = await h.ids(), a = I[0], T1 = tid(1), T2 = tid(2);
    const PF = () => h.page.evaluate(() => JSON.parse(JSON.stringify(UI.PF)));
    const mete = () => h.page.evaluate(id => (stats(aggP()).find(x => x.id === id) || { pt: 0 }).pt, a);
    const nGames = () => h.page.evaluate(() => incP().length);
    const chip = async (act, v) => { await h.act(act, v); await h.tick(60); };

    // da Squadra con «Tutti»: tutte le partite, Open e Mixed insieme, tutte le squadre
    await h.act('tab', 'team'); await h.act('pl', a);
    assert.deepEqual(await PF(), { cat: 'all', tf: 'all' }); assert.equal(await nGames(), 4); const tutte = await mete(); assert.ok(tutte > 0);
    await h.snap('da-squadra-tutte');
    // radar «rispetto ai compagni»: il confronto si può restringere ai compagni dello stesso ruolo (solo stato dell'interfaccia: i dati non cambiano)
    const before = await h.state();
    await chip('an_rr', '1'); assert.equal(await h.page.evaluate(() => UI.AN.rr), 1); assert.match(await h.page.evaluate(() => document.body.innerText), /dello stesso ruolo/); await h.snap('radar-solo-ruolo');
    await chip('an_rr', '0'); assert.equal(await h.page.evaluate(() => UI.AN.rr), 0); assert.deepEqual(await h.state(), before);
    // categoria e squadra si cambiano dalla scheda
    await chip('pfc', 'O'); assert.equal(await nGames(), 2); const open = await mete();
    await chip('pfc', 'M'); assert.equal(await nGames(), 2); const mixed = await mete();
    assert.equal(open + mixed, tutte);                                              // le due categorie sommano il totale
    await h.snap('mixed');
    await chip('pfc', 'all'); await chip('pft', T1); assert.equal(await nGames(), 2); assert.equal(await mete(), open);   // Open A = le partite Open
    await chip('pft', 'none'); assert.equal(await nGames(), 1);                    // solo la partita senza squadra
    await h.snap('senza-squadra');
    await chip('pft', 'all');
    await h.act('plx'); assert.equal(await h.page.evaluate(() => UI.PLY), null);

    // da una squadra scelta in Squadra: parte dalle partite di quella squadra
    await h.act('tmsel', T2); await h.act('pl', a);
    assert.deepEqual(await PF(), { cat: 'all', tf: T2 }); assert.equal(await nGames(), 1); assert.equal(await mete() > 0, true);
    await h.snap('da-squadra-mixed-b');
    await chip('pft', 'all'); assert.equal(await nGames(), 4);                      // e si può allargare
    await h.act('plx'); await h.act('tmsel', '');

    // dai Generali: parte dai filtri dei Generali (categoria in uso)
    await h.act('tab', 'all'); await h.act('lv', 'd'); await h.act('pl', a);
    const f = await PF(); assert.equal(f.tf, 'all'); assert.ok(f.cat === 'O' || f.cat === 'M');
    await h.snap('dai-generali');
  }
};
