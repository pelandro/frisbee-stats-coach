// S20 — Continuous play (solo app, partita personalizzata): il pull c'è solo alla primissima meta; dopo una meta il disco resta a terra e lo raccoglie chi l'ha subita,
// quindi le mete in difesa successive partono senza pull. Creazione dal modulo, evento con la stessa regola, cambio dai dati della partita (i possessi della registrazione avanzata sono nel test unitario).
import assert from 'node:assert/strict';
import { makeRoster, makeState } from '../../fixtures/builders.mjs';
const roster = makeRoster(8, { gender: false });
export default {
  name: 's20-continuous-play',
  appOnly: true,
  seed: makeState({ roster }),
  async run(h) {
    const I = await h.ids();
    const games = async () => (await h.state()).games;
    const pick = v => h.act('pick', v);
    const line = async n => { for (const i of I.slice(0, n)) await h.act('tog', i); };
    const lock = () => h.page.evaluate(() => locked(G().cur));
    const step = async (a, v, k) => { for (let i = 0; i < k; i++) await h.page.evaluate(([aa, vv]) => document.querySelector(`[data-a="${aa}"][data-v="${vv}"]`).click(), [a, v]); await h.tick(40); };

    // la personalizzata ha la scelta «Pull ogni meta» / «Continuous play»; gli altri formati no
    await h.act('newg'); await h.regole(); await h.set('#nn', 'Continuous 3v3'); await h.act('nfm', 'grass');
    assert.equal(await h.page.evaluate(() => !!document.querySelector('[data-a="nfcp"]')), false);
    await h.act('nfm', 'custom'); await step('nfn', '-', 4); await h.act('nff', 'D');   // da grass (7) a 3 giocatori
    assert.equal(await h.page.evaluate(() => S.nf.cont), undefined);        // di partenza: pull ogni meta
    await h.act('nfcp', '1'); await h.snap('form-continuous');
    await h.act('nfc'); await h.tick(15000);
    let g = (await games())[0];
    assert.equal(g.mode, 'custom'); assert.equal(g.maxp, 3); assert.equal(g.cont, 1);

    // meta 1: si parte in difesa col pull
    await line(3); await h.act('start'); await h.tick(5000);
    assert.equal(await lock(), true); await h.snap('meta1-pull-da-fare');
    await h.act('pull'); await pick(I[0]); assert.equal(await lock(), false);
    await h.act('def'); await pick(I[2]); await h.act('goal'); await pick(I[1]); await pick(I[2]); await h.tick(5000);
    g = (await games())[0]; assert.equal(g.points.length, 1);

    // meta 2: abbiamo segnato → si parte in difesa MA senza pull: il disco è a terra e lo raccoglie l'avversario
    await h.snap('meta2-prossima-continuous');
    await line(3); await h.act('start'); await h.tick(5000);
    g = (await games())[0];
    assert.equal(g.cur.type, 'D'); assert.equal(g.cur.np, 1); assert.equal(await lock(), false);
    assert.equal(await h.page.evaluate(() => poss(G().cur)), false);          // il disco è dell'avversario
    assert.equal(await h.page.evaluate(() => !document.querySelector('[data-a="pull"]')), true);   // niente tasto «Registra pull»
    await h.snap('meta2-difesa-senza-pull');
    // Modalità campo dalla partita (☀): il foglio ha gli stessi comandi di Impostazioni → Aspetto; resta aperto mentre si cambia e non tocca i dati
    { const prima = (await h.state()).games; await h.act('fldm'); await h.snap('modalita-campo-foglio'); await h.act('fld', 'tz:1');
      assert.equal(await h.page.evaluate(() => S.tz), 1); assert.ok(await h.page.evaluate(() => !!document.querySelector('.sheet')));   // il foglio non si chiude da solo
      // schermo sempre acceso in partita: di norma acceso (S.nwk assente), si spegne e si riaccende dal foglio, senza chiuderlo
      assert.equal(await h.page.evaluate(() => !!S.nwk), false); await h.act('fld', 'wk:0'); assert.equal(await h.page.evaluate(() => S.nwk), true);
      assert.ok(await h.page.evaluate(() => !!document.querySelector('.sheet'))); await h.snap('modalita-campo-schermo-spento'); await h.act('fld', 'wk:1'); assert.equal(await h.page.evaluate(() => !!S.nwk), false);
      await h.act('fld', 'tz:0'); await h.act('shx'); await h.tick(600); assert.ok(await h.page.evaluate(() => !document.querySelector('.sheet')));
      assert.deepEqual((await h.state()).games, prima); }
    // correzione immediata (✏): una difesa registrata col giocatore sbagliato si corregge senza uscire dalla partita; nessun evento in più
    await h.act('def'); await pick(I[2]); g = (await games())[0]; assert.equal(g.cur.events.length, 1);
    await h.act('lve', undefined, { i: 0 }); await pick(I[1]); g = (await games())[0];
    assert.equal(g.cur.events.length, 1); assert.equal(g.cur.events[0].p, I[1]); assert.equal(g.cur.events[0].t, 'def');
    await h.act('undo'); g = (await games())[0]; assert.equal(g.cur.events.length, 0);   // e si toglie: la meta torna com'era
    await h.act('them'); await h.tick(300);                                   // meta subita senza pull: consentita
    g = (await games())[0]; assert.equal(g.points.length, 2); assert.equal(g.points[1].events.length, 1);

    // meta 3: hanno segnato → si parte in attacco (come sempre); goal nostro
    await line(3); await h.act('start'); await h.tick(5000);
    g = (await games())[0]; assert.equal(g.cur.type, 'O');
    await h.act('goal'); await pick(I[0]); await pick(I[1]); await h.tick(5000);
    assert.equal((await games())[0].points.length, 3);
    await h.act('back'); await h.tick(300);

    // dai dati della partita: si torna a «Pull ogni meta» (le mete in difesa tornano a chiedere il pull) e di nuovo continuous; fuori dalla personalizzata il flag sparisce
    await h.act('opg', g.id); await h.act('tab', 'stats'); await h.act('lv', 'm'); await h.act('open', 'meta'); await h.snap('dati-continuous');
    await h.act('gcp', '0'); g = (await games())[0];
    assert.equal(g.cont, undefined); assert.equal(g.points.some(p => p.np), false);
    await h.act('gcp', '1'); g = (await games())[0];
    assert.equal(g.cont, 1); assert.deepEqual(g.points.map(p => !!p.np), [false, true, true]);   // dalla seconda meta in poi
    await h.act('gmode', 'beach'); g = (await games())[0];
    assert.equal(g.cont, undefined); assert.equal(g.points.some(p => p.np), false);
    await h.act('gmode', 'custom'); assert.equal((await games())[0].cont, undefined);   // tornando alla personalizzata riparte da «Pull ogni meta»
    await h.act('back'); await h.tick(300);

    // EVENTO con continuous play: le partite nuove dell'evento partono già così; un'altra partita nuova ricorda l'ultima scelta
    await h.act('tab', 'home'); await h.act('open', 'evnew'); await h.set('#en', 'Torneo continuous');
    await h.act('evmode', 'custom'); await h.act('evcp', '1'); await h.snap('evento-continuous-form');
    await h.act('evadd'); await h.tick(300);
    const ev = (await h.state()).events[0]; assert.equal(ev.mode, 'custom'); assert.equal(ev.cont, 1);
    await h.act('newg'); await h.set('#nn', 'Girone 1'); await h.act('nff', 'O'); await h.act('nfc'); await h.tick(15000);
    g = (await games())[0]; assert.equal(g.ev, ev.id); assert.equal(g.cont, 1);
    await h.act('back'); await h.tick(300);
    await h.act('open', 'evset'); await h.act('evmode', 'grass');             // evento passa a grass: il flag sparisce
    assert.equal((await h.state()).events[0].cont, undefined);
    await h.act('tab', 'home');

    // REGISTRAZIONE AVANZATA: con il continuous play la nostra squadra attacca sempre la stessa end zone, quindi il lato NON cambia a ogni meta (cambia solo all'half);
    // senza continuous play cambia a ogni meta, come sempre
    const lato = () => h.page.evaluate(() => UI.T.o || 'r');
    const giro = async (cont, n) => {
      await h.act('newg'); await h.regole(); await h.set('#nn', cont ? 'Avanzata continuous' : 'Avanzata normale'); await h.act('nfm', 'custom'); await step('nfn', '-', 4);
      if (cont) await h.act('nfcp', '1'); await h.act('nfr', 'a'); await h.act('nff', 'D'); await h.act('nfc'); await h.tick(15000);
      const out = [];
      for (let k = 0; k < n; k++) {
        await line(3); await h.act('start'); await h.tick(300); out.push(await lato());
        if (k < n - 1) { await h.act('pull'); await pick(I[0]); await h.act('them'); await h.tick(300); }   // hanno segnato: la meta dopo si parte in attacco
      }
      await h.act('back'); await h.tick(300);
      return out;
    };
    const c = await giro(true, 2), n = await giro(false, 2);
    assert.equal(new Set(c).size, 1, 'continuous play: stesso lato in ogni meta (' + c + ')');
    assert.notEqual(n[0], n[1], 'senza continuous play il lato cambia a ogni meta (' + n + ')');
  }
};
