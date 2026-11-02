// S23 — Dati scritti da una versione PIÙ RECENTE dell'app (solo app): all'avvio si leggono ma non si riscrive niente (nemmeno migrando); il foglio spiega e offre
// «Aggiorna l'app», «Scarica i dati» (copia intatta, con lo schema originale) e «Continua senza salvare»; in sola consultazione resta un avviso e l'archivio non cambia.
import assert from 'node:assert/strict';
import { makeRoster, makeState, genGame, gid, BASE_TS } from '../../fixtures/builders.mjs';
const roster = makeRoster(8);
const g = genGame({ id: gid(1), name: 'vs Torino', roster, date: '20/10/2026', startTs: BASE_TS - 86400000, seed: 11, nPoints: 6 });
const state = Object.assign(makeState({ roster, games: [g] }), { schema: 99, campoDelFuturo: { x: 1 } });
const raw = JSON.stringify(state);
export default {
  name: 's23-versione-piu-recente',
  appOnly: true,
  seedRaw: raw,
  async run(h) {
    const stored = () => h.page.evaluate(() => localStorage.getItem('ult-stats2'));
    assert.equal(await h.page.evaluate(() => UI.SHEET && UI.SHEET.k), 'schnew'); await h.snap('foglio-dati-piu-recenti');
    assert.equal(await h.has('[data-a="rcvnew"]'), false);                                    // niente «Ricomincia da zero»
    await h.act('noop').catch(() => {}); assert.equal(await h.page.evaluate(() => UI.SHEET && UI.SHEET.k), 'schnew');   // toccare fuori non lo chiude
    // copia intatta: il file ha lo schema ORIGINALE, la partita e il campo sconosciuto non c'è (è un backup), ma le partite sì
    await h.act('bkdl'); await h.tick(300);
    const f = (await h.files()).find(x => /dati-piu-recenti/.test(x.filename)); assert.ok(f, 'file di copia scaricato');
    const out = JSON.parse(Buffer.from(f.b64, 'base64').toString('utf8')); assert.equal(out.schema, 99); assert.equal(out.games.length, 1); assert.equal(out.games[0].name, 'vs Torino'); assert.equal(out.roster.length, 8);
    await h.act('updchk'); await h.tick(300); await h.snap('controllo-aggiornamenti');                                   // senza service worker (prova): «non riesco a controllare»
    // solo consultazione: si chiude il foglio, resta l'avviso, non si salva niente
    await h.act('newro'); await h.tick(600); assert.equal(await h.has('.sheet'), false);
    await h.page.evaluate(() => { S.tab = 'home'; render(); }); await h.tick(100);
    assert.equal(await h.has('.svb.crit'), true); await h.snap('consultazione-con-avviso');
    await h.act('tab', 'team'); await h.set('#np', 'Nuovo'); await h.act('add'); await h.act('tab', 'set'); await h.act('savenow'); await h.tick(200);
    assert.equal(await stored(), raw);                                                       // l'archivio è ESATTAMENTE quello di prima
    await h.snap('impostazioni-con-avviso');
  }
};
