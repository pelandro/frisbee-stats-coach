// S13 — Partita iniziata in modo SEMPLICE e passata ad avanzata a partita in corso (dal pannello «Dati partita»): le mete già registrate non cambiano,
// la meta in corso registra i passaggi dal prossimo possesso; il possesso già iniziato resta non tracciato. Poi si torna a semplice tra una meta e l'altra. Solo app.
import { makeRoster, makeState } from '../../fixtures/builders.mjs';
const roster = makeRoster(8, { gender: false });
export default {
  name: 's13-cambio-modalita',
  appOnly: true,
  seed: makeState({ roster }),
  async run(h) {
    const I = await h.ids(), line1 = I.slice(0, 7);
    const sel = async list => { for (const i of list) await h.act('tog', i); };
    const pick = v => h.act('pick', v);
    await h.act('newg'); await h.set('#nn', 'vs Cambio'); await h.act('nfm', 'grass'); await h.act('nff', 'O'); await h.act('nfc'); await h.tick(15000);
    // meta 1 (attacco, semplice): turnover e meta subita
    await sel(line1); await h.act('start'); await h.tick(5000);
    await h.act('to'); await pick(I[2]); await pick('l'); await pick('n'); await h.act('them'); await h.tick(15000); await h.snap('meta1-semplice');
    await h.act('tab', 'stats'); await h.act('lv', 'd'); await h.act('open', 'meta'); await h.snap('dati-partita-semplice'); await h.act('tab', 'game');
    // meta 2 (attacco): un cambio per infortunio, poi si passa ad avanzata: il possesso già iniziato non è tracciato, quello dopo la difesa sì
    await sel(line1); await h.act('start'); await h.act('inj'); await pick(I[6]); await pick(I[7]); await h.tick(5000); await h.snap('meta2-semplice-in-corso');
    await h.act('tab', 'stats'); await h.act('av_sw', 'a'); await h.snap('dati-partita-avanzata'); await h.act('tab', 'game'); await h.snap('meta2-possesso-non-tracciato');
    await h.act('to'); await h.snap('meta2-turnover-come-sempre'); await pick(I[2]); await pick('l'); await pick('n'); await h.act('def'); await pick(I[3]); await pick('n'); await h.tick(5000); await h.snap('meta2-possesso-tracciato');
    await h.act('av_p', I[3]); await h.act('av_p', I[4]); await h.act('av_p', I[5]); await h.tick(3000); await h.snap('meta2-passaggi');
    await h.act('goal'); await pick(I[0]); await pick('n'); await h.tick(15000); await h.snap('meta2-goal');
    // meta 3 (difesa): tutta in avanzata; poi si torna a semplice tra una meta e l'altra
    await sel(line1); await h.act('start'); await h.snap('meta3-iniziata');
    await h.act('pull'); await pick(I[0]); await pick('in'); await h.act('them'); await h.tick(15000);
    await h.act('tab', 'stats'); await h.act('av_sw', 's'); await h.act('tab', 'game'); await h.snap('meta4-pronta-semplice');
    await sel(line1); await h.act('start'); await h.snap('meta4-semplice');
    await h.act('goal'); await pick(I[0]); await pick(I[1]); await pick('n'); await h.tick(15000);
    await sel(line1); await h.act('start'); await h.act('pull'); await pick(I[0]); await pick('in'); await h.act('def'); await pick(I[1]); await pick('n'); await h.act('goal'); await pick(I[2]); await pick(I[1]); await pick('n'); await h.tick(15000); await h.snap('meta5-break-semplice');
    await h.act('endg'); await h.tick(320); await h.act('cfmgo'); await h.tick(15000); await h.snap('partita-finita');
    await h.act('tab', 'stats'); await h.snap('statistiche');
    await h.act('view', 't'); await h.snap('statistiche-avanzate');
  }
};
