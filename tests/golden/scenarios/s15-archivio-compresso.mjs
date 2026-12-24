// S15 — Archivio compresso, nel browser vero: un archivio grande (oltre 1 milione di caratteri) letto in chiaro all'avvio, salvato compresso (partite senza meta in corso),
// ritrovato identico dopo il ricaricamento della pagina, con le schermate che lo usano. Scenario NUOVO (solo app).
import assert from 'node:assert/strict';
import { makeRoster, makeState, genGame, gid, BASE_TS } from '../../fixtures/builders.mjs';
import { toAvanzata } from '../../fixtures/avanzata.mjs';

const roster = makeRoster(14, { gender: false }).map((p, i) => Object.assign(p, { id: 'p' + (1729440000000 + i * 1137) + String(100 + i * 7) }));   // id lunghi come quelli veri
const games = Array.from({ length: 48 }, (_, i) => Object.assign(toAvanzata(genGame({ id: gid(i + 1), name: 'vs Squadra ' + (i + 1), roster, date: '20/10/2026', startTs: BASE_TS - (i + 1) * 86400000, seed: 300 + i, nPoints: 28 }), { seed: 300 + i, kmin: 2, kspan: 7 }), { u: 1000 + i }));

export default {
  name: 's15-archivio-compresso',
  appOnly: true,
  seed: makeState({ roster, games }),
  async run(h) {
    const raw = () => h.page.evaluate(() => localStorage.getItem('ult-stats2'));
    const names = async () => (await h.state()).games.map(g => g.name + '|' + g.points.length + '|' + g.points.reduce((n, p) => n + p.events.length, 0));
    const before = await names(); assert.equal(before.length, 48);
    const r0 = await raw(); assert.equal(r0.slice(0, 1), '{'); assert.ok(r0.length > 1e6, 'archivio di partenza in chiaro e grande: ' + r0.length);   // com'era prima di questa funzione
    await h.settings(); await h.act('savenow'); await h.tick(300); await h.snap('salvato-ora');
    const r1 = await raw(); assert.equal(r1.slice(0, 5), 'FSZ1:'); assert.ok(r1.length < r0.length / 4, `compresso ${r1.length} su ${r0.length}`);
    // dopo il ricaricamento la pagina rilegge l'archivio compresso e le partite sono le stesse, in ordine
    await h.harvest(); await h.page.reload(); await h.tick(300);
    assert.deepEqual(await names(), before);
    assert.equal((await raw()).slice(0, 5), 'FSZ1:');
    await h.act('tab', 'home'); await h.snap('partite-dopo-il-ricaricamento');
    // una modifica a una partita si salva (e solo quella si ricomprime); dopo un altro ricaricamento c'è
    await h.act('opg', gid(3)); await h.act('tab', 'stats'); await h.snap('statistiche-di-una-partita');
    await h.page.evaluate(() => { S.games.find(g => g.name === 'vs Squadra 3').name = 'Rinominata'; save(); });
    await h.harvest(); await h.page.reload(); await h.tick(300);
    const after = await names(); assert.equal(after.length, 48); assert.ok(after.some(n => n.startsWith('Rinominata|')) && !after.some(n => n.startsWith('vs Squadra 3|')));
    assert.equal((await raw()).slice(0, 5), 'FSZ1:');
    // una partita nuova in corso resta in chiaro dentro l'archivio compresso, e sopravvive al ricaricamento (la meta in corso si ritrova)
    await h.act('back'); await h.act('newg'); await h.regole(); await h.set('#nn', 'vs Nuova'); await h.act('nfm', 'grass'); await h.act('nff', 'O'); await h.act('nfr', 'a'); await h.act('nfc'); await h.tick(400);
    const I = (await h.ids()).slice(0, 7); for (const i of I) await h.act('tog', i); await h.act('start'); await h.tick(300);
    await h.act('av_p', I[0]); await h.act('av_p', I[1]); await h.tick(300); await h.snap('partita-nuova-con-meta-in-corso');
    const live = JSON.parse((await raw()).slice(5)).games.find(g => g.name === 'vs Nuova'); assert.ok(live && live.fsz === undefined && live.cur && live.cur.events.length >= 1, 'la partita con la meta in corso è in chiaro');
    await h.harvest(); await h.page.reload(); await h.tick(300);
    const st = await h.state(), nv = st.games.find(g => g.name === 'vs Nuova'); assert.ok(nv && nv.cur && nv.cur.events.some(e => e.t === 'ps'), 'la meta in corso si ritrova dopo il ricaricamento');
    assert.equal(st.games.length, 49);
    assert.deepEqual(h.errors.filter(e => !/404/.test(e)), [], 'nessun errore nella pagina');
  }
};
