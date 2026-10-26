// S12 — Registrazione AVANZATA (solo app): scelta della modalità alla creazione, campo SVG, passaggi con e senza posizione, portatore del disco scelto a mano,
// «non ricordo», orientamento del campo, goal con assist automatico, pull/difesa/errore avversario con posizione, turnover (lancio e presa), passaggio a semplice
// a metà meta, modifica meta con i passaggi, fine partita e statistiche (invariate rispetto alla registrazione semplice).
import assert from 'node:assert/strict';
import { makeRoster, makeState } from '../../fixtures/builders.mjs';
const roster = makeRoster(8, { gender: false });
export default {
  name: 's12-avanzata',
  appOnly: true,
  seed: makeState({ roster }),
  async run(h) {
    const I = await h.ids(), line1 = I.slice(0, 7), line2 = [I[7], ...I.slice(0, 6)];
    const sel = async list => { for (const i of list) await h.act('tog', i); };
    const pick = v => h.act('pick', v);
    await h.act('newg'); await h.set('#nn', 'vs Avanzata'); await h.act('nfm', 'grass'); await h.act('nff', 'O'); await h.snap('nuova-partita-semplice');
    await h.act('nfr', 'a'); await h.snap('nuova-partita-avanzata'); await h.act('nfsl', 'l'); await h.snap('nuova-partita-lato-sinistra'); await h.act('nfsl', 'r');
    await h.act('nfr', 's'); await h.snap('nuova-partita-di-nuovo-semplice');
    await h.act('nfr', 'a'); await h.act('nfc'); await h.tick(15000); await h.snap('partita-creata');

    // meta 1 (attacco): portatore, passaggi con e senza posizione, «non ricordo», portatore a mano, orientamento, goal con assist automatico
    await sel(line1); await h.act('start'); await h.tick(5000); await h.snap('meta1-iniziata');
    await h.field(.12, .5); await h.snap('meta1-punto-scelto');
    await h.act('av_p', I[0]); await h.snap('meta1-portatore');
    await h.field(.30, .35); await h.act('av_p', I[1]); await h.tick(4000); await h.snap('meta1-passaggio-1');
    await h.act('av_p', I[2]); await h.tick(3000); await h.snap('meta1-passaggio-senza-posizione');
    await h.field(.55, .62); await h.act('av_p', I[3]); await h.tick(3000); await h.snap('meta1-passaggio-solo-arrivo');
    await h.field(.20, .20); await h.act('av_cx'); await h.snap('meta1-punto-tolto');
    await h.act('av_p', 'unk'); await h.snap('meta1-non-ricordo');
    await h.act('av_p', I[4]); await h.snap('meta1-chi-ha-il-disco');
    await h.field(.70, .45); await h.act('av_p', I[5]); await h.tick(3000); await h.snap('meta1-lanciatore-a-mano');
    await h.act('av_fl'); await h.snap('campo-lato-opposto'); await h.act('av_vh'); await h.snap('campo-verticale'); await h.field(.5, .5); await h.snap('campo-verticale-punto'); await h.act('av_fl'); await h.act('av_vh'); await h.snap('campo-orizzontale');
    await h.act('av_ch'); await h.snap('meta1-cambia-portatore-attivo'); await h.act('av_ch'); await h.snap('meta1-cambia-portatore-spento');
    await h.act('av_p', I[6]); await h.tick(3000);
    await h.field(.80, .50); await h.act('goal'); await h.snap('meta1-goal-scelta-marcatore'); await pick(I[0]); await h.snap('meta1-goal-tipo-assist'); await pick('s'); await h.tick(15000); await h.snap('meta1-goal');

    // meta 2 (difesa): pull con punto, difesa con punto, passaggi, turnover di presa, errore avversario con punto, goal
    await sel(line2); await h.act('start'); await h.snap('meta2-iniziata');
    await h.field(.80, .30); await h.act('pull'); await pick(I[7]); await pick('in'); await h.snap('meta2-pull');
    await h.field(.40, .70); await h.act('def'); await pick(I[4]); await pick('n'); await h.snap('meta2-difesa');
    await h.act('av_p', I[4]); await h.field(.50, .50); await h.act('av_p', I[5]); await h.tick(3000); await h.snap('meta2-passaggio');
    await h.field(.60, .40); await h.act('to'); await h.snap('meta2-turnover-tipo'); await pick('p'); await h.snap('meta2-turnover-chi-ha-sbagliato'); await pick(I[0]); await h.snap('meta2-turnover-presa');
    await h.field(.30, .30); await h.act('to'); await h.snap('meta2-errore-avversario');
    await h.act('av_p', I[0]); await h.act('av_p', I[1]); await h.tick(3000);
    await h.act('goal'); await pick(I[2]); await pick('n'); await h.tick(15000); await h.snap('meta2-goal');

    // meta 3 (difesa): pull e meta subita, tutto in avanzata
    await sel(line2); await h.act('start'); await h.act('pull'); await pick(I[7]); await pick('in'); await h.act('them'); await h.tick(15000); await h.snap('meta3-subita');
    // meta 4 (attacco): si passa a semplice a metà meta (il possesso già registrato resta), poi tutto come sempre
    await sel(line1); await h.act('start'); await h.act('av_p', I[0]); await h.act('av_p', I[1]); await h.tick(3000);
    await h.act('to'); await pick('l'); await pick('n'); await h.snap('meta4-turnover-avanzato');
    await h.act('tab', 'stats'); await h.act('lv', 'd'); await h.act('open', 'meta'); await h.act('av_sw', 's'); await h.act('tab', 'game'); await h.snap('meta4-passato-a-semplice');
    await h.act('def'); await pick(I[3]); await pick('n'); await h.act('goal'); await pick(I[4]); await pick(I[3]); await pick('n'); await h.tick(15000); await h.snap('meta4-goal-semplice');

    // modifica meta: passaggi nell'elenco, modifica di un passaggio, passaggio aggiunto a mano
    await h.act('ed', null, { i: 3 }); await h.snap('modifica-meta4');
    await h.act('eedit', null, { i: 0 }); await h.snap('modifica-passaggio-ricevitore'); await pick(I[6]); await h.snap('modifica-passaggio-lanciatore'); await pick(I[0]); await h.snap('modifica-passaggio-fatto');
    await h.act('eadd', 'ps'); await pick(I[2]); await pick('auto'); await h.snap('modifica-passaggio-aggiunto');
    await h.act('edx');

    // dal pannello «Dati partita» si torna ad avanzata (la partita era passata a semplice); poi fine partita e statistiche (le stesse di una partita registrata in modo semplice)
    await h.act('tab', 'stats'); await h.snap('dati-partita-semplice');
    await h.act('av_sw', 'a'); await h.snap('dati-partita-avanzata');
    await h.act('av_fld', 'L+'); await h.act('av_fld', 'Z+'); await h.act('av_fld', 'W-'); await h.act('av_fld', 'H+'); await h.snap('dati-partita-campo-modificato');
    await h.act('av_fld', 'L-'); await h.act('av_fld', 'Z-'); await h.act('av_fld', 'W+'); await h.act('av_fld', 'H-'); await h.act('av_fld', 'R'); await h.snap('dati-partita-campo-standard'); await h.act('av_sl', 'l'); await h.snap('dati-partita-lato-sinistra'); await h.act('av_sl', 'r');
    await h.act('av_ty', '1'); await h.snap('dati-partita-tipo-lancio');
    await h.act('tab', 'game');
    await sel(line2); await h.act('start'); await h.act('pull'); await pick(I[7]); await pick('in'); await h.act('def'); await pick(I[4]); await pick('n'); await h.snap('meta5-tipo-lancio-riga');
    await h.act('av_p', I[4]); await h.act('av_y', 'fh'); await h.snap('meta5-tipo-scelto'); await h.act('av_p', I[5]); await h.act('av_y', 'ha'); await h.act('av_y', 'ha'); await h.act('av_y', 'bl'); await h.field(.9, .5); await h.snap('meta5-punto-in-end-zone-avversaria'); await h.act('av_p', I[0]); await h.snap('meta5-meta-con-un-tocco'); await pick('s'); await h.tick(15000); await h.snap('meta5-goal-con-tipo');   // disco ricevuto nella end zone avversaria: il tocco sul giocatore avvia la meta (stesso goal di prima: marcatore I[0], assist chi aveva il disco, sparo)
    await h.act('endg'); await h.tick(320); await h.act('cfmgo'); await h.tick(15000); await h.snap('partita-finita');
    await h.act('tab', 'stats'); await h.act('lv', 'r'); await h.snap('riepilogo'); await h.act('lv', 'a'); await h.act('lvs', 'pa'); await h.snap('analisi-passaggi'); await h.act('lv', 'd'); await h.snap('statistiche');
    await h.act('view', 't'); await h.snap('statistiche-avanzate'); await h.act('open', 'legp'); await h.snap('statistiche-avanzate-legenda');
    // analisi sul campo: mappa di calore, play-by-play (passi e riproduzione), confronto (barre e radar), classifiche
    await h.act('lv', 'a'); await h.act('lvs', 'pa'); await h.snap('analisi-mappa');   // nella sezione Passaggi la heat map è già aperta await h.act('an_hk', 'dep'); await h.act('an_hw', I[0]); await h.snap('analisi-mappa-partenze-di-un-giocatore'); await h.act('an_hw', I[0]); await h.act('an_hk', 'goal'); await h.snap('analisi-mappa-mete'); await h.act('an_hk', 'ass'); await h.snap('analisi-mappa-assist'); await h.act('an_hk', 'blk'); await h.snap('analisi-mappa-difese');
    await h.act('open', 'anpb'); await h.act('an_pp', '0'); await h.act('an_ps', 'n'); await h.act('an_ps', 'n'); await h.snap('analisi-play-passo-2'); await h.act('an_ps', 'e'); await h.snap('analisi-play-fine'); await h.act('an_pj', '1'); await h.snap('analisi-play-passo-da-elenco'); await h.act('an_ps', 'b'); await h.act('an_ps', 'r');
    await h.act('an_pl'); await h.tick(2000); await h.snap('analisi-play-riproduzione'); await h.act('an_pl'); await h.act('an_pp', '1'); await h.snap('analisi-play-meta-2');
    const wr0 = await h.page.evaluate(() => [...document.querySelectorAll('.avy.avw')].map(e => ({ fw: getComputedStyle(e).flexWrap, over: e.scrollWidth > e.clientWidth + 1 })));
    assert.ok(wr0.length >= 1, 'righe che vanno a capo (mappa): ' + wr0.length); for (const r of wr0) { assert.equal(r.fw, 'wrap'); assert.equal(r.over, false); }
    await h.act('lvs', 'gi'); await h.snap('analisi-confronto-vuoto');   // nella sezione Giocatori il confronto è già aperto await h.act('an_cp', I[0]); await h.act('an_cp', I[1]); await h.act('an_cp', I[2]); await h.snap('analisi-confronto-barre'); await h.act('an_cm', 'r'); await h.snap('analisi-confronto-radar'); await h.act('an_cm', 'b');
    // le righe che scorrono di lato (mete, giocatori, tipi, filtri) scorrono SOLO in orizzontale: il dito non può spostarle in verticale (prima i nomi «rimbalzavano»)
    const rows = await h.page.evaluate(() => [...document.querySelectorAll('.avy:not(.avw),.lbm+.chips,.secx')].map(e => ({ c: e.className, ox: getComputedStyle(e).overflowX, oy: getComputedStyle(e).overflowY })));
    assert.ok(rows.length >= 1, 'righe trovate: ' + rows.length);
    for (const r of rows) { assert.equal(r.oy, 'hidden', r.c); assert.equal(r.ox, 'auto', r.c); }
    // le scelte della heat map e dei giocatori da confrontare vanno a capo: nessuna voce resta tagliata fuori dallo schermo
    const wr = await h.page.evaluate(() => [...document.querySelectorAll('.avy.avw')].map(e => ({ fw: getComputedStyle(e).flexWrap, over: e.scrollWidth > e.clientWidth + 1 })));
    assert.ok(wr.length >= 1, 'righe che vanno a capo: ' + wr.length);
    for (const r of wr) { assert.equal(r.fw, 'wrap'); assert.equal(r.over, false); }
    // esportazione dei dati delle analisi: un file per tocco, separatore scelto (Excel italiano o internazionale)
    await h.act('lv', 'd'); await h.snap('analisi-esporta');
    await h.act('an_sp', ','); await h.snap('analisi-esporta-internazionale'); await h.act('an_sp', ';');
    for (const k of ['sta', 'eve', 'pas', 'pos', 'jso']) { await h.act('an_ex', k); await h.tick(300); }
    await h.snap('analisi-esporta-fatto');
    await h.act('sort', 'p:rc'); await h.snap('statistiche-passaggi-ordinate-per-ricezioni');
    // i file scaricati sono quelli giusti: CSV con BOM e righe CRLF (separatore ';', virgola decimale), JSON leggibile e coerente con i CSV
    const F = (await h.files()).filter(f => /^frisbee-vs-avanzata-/.test(f.filename)), tx = f => Buffer.from(f.b64, 'base64').toString('utf8'), by = k => F.find(f => f.filename.includes('-' + k + '-'));
    assert.equal(F.length, 5);
    const csv = k => { const t = tx(by(k)); assert.equal(t.charCodeAt(0), 0xFEFF); return t.slice(1).split('\r\n').filter(Boolean).map(r => r.split(';')); };
    const sta = csv('statistiche'), pas = csv('passaggi'), pos = csv('possessi'), eve = csv('eventi'), js = JSON.parse(tx(by('dati')));
    assert.ok(sta[0].length > 10 && sta.every(r => r.length === sta[0].length) && pas.every(r => r.length === pas[0].length) && pos.every(r => r.length === pos[0].length) && eve.every(r => r.length === eve[0].length));
    assert.equal(js.formato, 'frisbee-stats-analisi'); assert.equal(js.partite.length, 1);
    assert.equal(pas.length - 1, js.partite[0].mete.reduce((a, m) => a + m.lanci.length, 0));
    assert.equal(pos.length - 1, js.partite[0].mete.reduce((a, m) => a + m.possessi.length, 0));
    assert.equal(eve.length - 1, js.partite[0].mete.reduce((a, m) => a + m.eventi.length, 0));
    assert.ok(pas.length > 5 && pos.length > 5);
  }
};
