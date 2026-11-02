// S21 — Vento facoltativo e mappa «Efficienza» (solo app). Si scrive a mano (anche senza rete); «dal meteo online» chiede conferma e manda UNA richiesta con la posizione arrotondata (servizio finto:
// nessuna rete vera); poi il confronto per fascia nelle statistiche generali e la mappa di efficienza dei lanci.
import assert from 'node:assert/strict';
import { makeRoster, makeState, genGame, gid, BASE_TS } from '../../fixtures/builders.mjs';
import { toAvanzata } from '../../fixtures/avanzata.mjs';
const roster = makeRoster(10, { gender: false });
const g = (k, o) => genGame(Object.assign({ id: gid(k), name: 'Partita ' + k, roster, date: '2' + k + '/10/2026', startTs: BASE_TS - k * 86400000, seed: 40 + k, nPoints: 10 }, o));
const adv = toAvanzata(g(3, {}), { seed: 3, full: true });
export default {
  name: 's21-vento',
  appOnly: true,
  seed: makeState({ roster, games: [g(1), g(2), adv] }),
  async run(h) {
    const ctx = h.page.context(), games = async () => (await h.state()).games;
    const w = async id => (await games()).find(x => x.id === id).wind;

    // a mano: + e − di 5 km/h, direzione, «Togli»; si parte da «non indicato»
    await h.act('opg', gid(1)); await h.act('tab', 'stats'); await h.act('lv', 'd'); await h.act('open', 'meta');
    assert.equal(await w(gid(1)), undefined); await h.snap('vento-non-indicato');
    await h.act('wd_s', '+'); await h.act('wd_s', '+'); await h.act('wd_s', '+'); await h.act('wd_d', '315');
    assert.deepEqual(await w(gid(1)), { s: 15, d: 315, src: 'm' }); await h.snap('vento-a-mano');
    await h.act('wd_s', '-'); assert.equal((await w(gid(1))).s, 10);
    await h.act('wd_x'); assert.equal(await w(gid(1)), undefined);

    // dal meteo online: prima il foglio che dice cosa si manda; «Annulla» non manda nulla; «Continua» manda una sola richiesta con la posizione arrotondata
    await h.act('wd_q'); await h.snap('vento-foglio'); await h.act('shx'); await h.tick(300);
    assert.equal(h.external.filter(u => u.includes('open-meteo')).length, 0); assert.equal(await w(gid(1)), undefined);
    const t0 = (await games()).find(x => x.id === gid(1)).t0, hour = new Date(t0).toISOString().slice(0, 13) + ':00';
    await ctx.grantPermissions(['geolocation']); await ctx.setGeolocation({ latitude: 45.46427, longitude: 9.18951 });
    await ctx.route('https://api.open-meteo.com/**', route => route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ hourly: { time: [hour], wind_speed_10m: [27.4], wind_direction_10m: [200] } }) }));
    await h.act('wd_q'); await h.act('wd_go'); await h.until('!UI.WINDBUSY', 8000); await h.tick(300);
    const calls = h.external.filter(u => u.startsWith('https://api.open-meteo.com/'));
    assert.equal(calls.length, 1); assert.match(calls[0], /latitude=45\.5&longitude=9\.2&/); assert.doesNotMatch(calls[0], /45\.46|9\.18/);   // la posizione esatta non esce
    h.external.splice(0, h.external.length, ...h.external.filter(u => !u.startsWith('https://api.open-meteo.com/')));                     // attesa e verificata: non è una richiesta «non prevista»
    const wo = await w(gid(1)); assert.equal(wo.s, 27); assert.equal(wo.d, 200); assert.equal(wo.src, 'o'); assert.ok(wo.t > 0);
    await h.snap('vento-dal-meteo');

    // errori chiari, senza toccare i dati: nessun valore per quell'ora
    await ctx.unroute('https://api.open-meteo.com/**');
    await ctx.route('https://api.open-meteo.com/**', route => route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ hourly: { time: ['2020-01-01T00:00'], wind_speed_10m: [3] } }) }));
    await h.act('wd_x'); await h.act('wd_q'); await h.act('wd_go'); await h.until('!UI.WINDBUSY', 8000); await h.tick(300);
    assert.equal(await w(gid(1)), undefined);
    h.external.splice(0, h.external.length, ...h.external.filter(u => !u.startsWith('https://api.open-meteo.com/')));

    // statistiche generali: due partite con vento di fasce diverse; la terza senza vento non entra
    await h.act('wd_s', '+'); await h.act('wd_s', '+');       // g1: 10 km/h → moderato
    await h.act('back'); await h.tick(300); await h.act('opg', gid(2)); await h.act('tab', 'stats'); await h.act('lv', 'd'); if (!(await h.page.evaluate(() => !!OPEN.meta))) await h.act('open', 'meta');   // la scheda «dati partita» resta aperta da una partita all'altra
    for (let i = 0; i < 6; i++) await h.act('wd_s', '+');     // g2: 30 km/h → forte
    assert.equal((await w(gid(2))).s, 30);
    await h.act('back'); await h.tick(300); await h.act('tab', 'all'); await h.act('lv', 'd'); await h.act('open', 'wnd'); await h.snap('generali-vento');
    assert.match(await h.page.evaluate(() => document.getElementById('wndh') ? document.getElementById('wndh').nextElementSibling.innerText : ''), /Moderato[\s\S]*Forte/);

    // mappa «Efficienza» dei lanci (partita avanzata): percentuali con campione sufficiente
    await h.act('tab', 'home'); await h.act('opg', adv.id); await h.act('tab', 'stats'); await h.act('lv', 'a'); await h.act('lvs', 'pa'); if (!(await h.page.evaluate(() => !!OPEN.anhm))) await h.act('open', 'anhm');   // la mappa si apre da sola nell'analisi dei passaggi
    await h.act('an_hk', 'eff'); await h.snap('mappa-efficienza');
    assert.ok(await h.page.evaluate(() => document.querySelectorAll('.hep').length > 0));

    // le altre mappe e il confronto fra giocatori (stato dell'interfaccia: i dati non cambiano)
    const prima = (await games()).map(x => x.id + ':' + x.points.length);
    await h.act('an_hk', 'lanci'); await h.act('an_hf', 'ko'); await h.act('an_hf', 'all');
    const P = await h.page.evaluate(() => { const R = trkStatAll([G()]); return Object.keys(R.P).filter(i => R.P[i].mp > 0); });
    await h.act('an_hw', P[0]); await h.act('an_hk', 'arr'); await h.act('an_hv', 'p'); await h.act('an_hv', 'z'); await h.act('an_hw', ''); await h.snap('mappa-prese');
    await h.act('lvs', 'gi'); if (!(await h.page.evaluate(() => !!OPEN.ancp))) await h.act('open', 'ancp');
    await h.act('an_cp', P[0]); await h.act('an_cp', P[1]); await h.act('an_cm', 'r'); await h.snap('confronto-radar'); await h.act('an_cm', 'b');
    assert.deepEqual((await games()).map(x => x.id + ':' + x.points.length), prima);
  }
};
