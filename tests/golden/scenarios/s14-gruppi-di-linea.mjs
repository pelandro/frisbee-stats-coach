// S14 — Gruppi di linea (rotazioni) in una partita registrata in avanzato con squadra: creazione dalla scheda, eliminazione con annulla, scelta a inizio meta e «salva questa linea». Solo app.
import { makeRoster, makeState } from '../../fixtures/builders.mjs';
const roster = makeRoster(9, { gender: false });
const team = { id: 'tA', name: 'Squadra A', cat: 'O', mode: null, mem: roster.map(p => p.id), nums: {} };
export default {
  name: 's14-gruppi-di-linea',
  appOnly: true,
  seed: makeState({ roster, teams: [team] }),
  async run(h) {
    const I = await h.ids(), line1 = I.slice(0, 7);
    const pick = v => h.act('pick', v);
    await h.act('newg'); await h.set('#nn', 'vs Gruppi'); await h.act('nftm', 'tA'); await h.act('nfm', 'grass'); await h.act('nff', 'O'); await h.act('nfr', 'a'); await h.act('nfc'); await h.tick(15000);
    for (const i of line1) await h.act('tog', i);
    await h.snap('inizio-senza-gruppi');                                                    // linea scelta: compare «salva questa linea come gruppo»
    await h.act('an_gs'); await h.snap('gruppo-salvato-da-inizio-meta');
    await h.act('start'); await h.tick(3000); await h.field(.1, .5); await h.act('av_p', I[0]); await h.act('av_p', I[1]); await h.act('goal'); await pick(I[2]); await pick('n'); await h.tick(15000);
    await h.act('tab', 'stats'); await h.act('view', 'a'); await h.act('open', 'anrt'); await h.snap('rotazioni-con-gruppo');
    for (const i of [I[7], I[8], I[0]]) await h.act('an_gr', i);
    await h.act('an_rk', 'S'); await h.snap('nuovo-gruppo-scelta'); await h.act('an_gn'); await h.snap('gruppo-swing-salvato');
    const L0 = (await h.state()).teams[0].lg;
    await h.act('an_gd', L0[1].id); await h.snap('gruppo-eliminato'); await h.act('tundo'); await h.snap('gruppo-ripristinato');
    await h.act('tab', 'game'); await h.snap('inizio-meta-con-gruppi');
    await h.act('an_ga', L0[1].id); await h.snap('gruppo-applicato');
  }
};
