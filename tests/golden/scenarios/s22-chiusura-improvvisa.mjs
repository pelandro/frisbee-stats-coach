// S22 — Chiusura improvvisa durante la registrazione (solo app): l'app salva a ogni tocco, quindi se il telefono si spegne o Safari chiude la pagina subito dopo un tocco
// (nessuna chiusura «pulita», nessun salvataggio finale) si ritrova esattamente ciò che c'era dopo l'ultimo tocco. Un foglio aperto a metà (nome non ancora scelto) non lascia eventi a metà.
import assert from 'node:assert/strict';
import { makeRoster, makeState } from '../../fixtures/builders.mjs';
const roster = makeRoster(9, { gender: false });
export default {
  name: 's22-chiusura-improvvisa',
  appOnly: true,
  seed: makeState({ roster }),
  async run(h) {
    const I = await h.ids(), pick = v => h.act('pick', v);
    const open = async id => { if (await h.has('[data-a="opg"][data-v="' + id + '"]')) await h.act('opg', id); };   // dopo la ripartenza la partita può essere già aperta
    const dump = () => h.page.evaluate(() => localStorage.getItem('ult-stats2'));
    const G = async () => (await h.state()).games[0];
    // «crash»: si ricarica la pagina SENZA nessuna chiusura pulita; l'archivio deve essere identico a quello che c'era un attimo prima
    const crash = async label => {
      const prima = await dump(); await h.page.reload(); await h.tick(300);
      assert.equal(await dump(), prima, 'dopo la chiusura improvvisa (' + label + ') l\'archivio non è identico');
      return prima;
    };

    await h.act('newg'); await h.regole(); await h.set('#nn', 'vs Crash'); await h.act('nfm', 'grass'); await h.act('nff', 'D'); await h.act('nfc'); await h.tick(15000);
    await crash('partita appena creata'); assert.equal((await h.state()).games.length, 1);
    await open((await G()).id); for (const i of I.slice(0, 7)) await h.act('tog', i); await h.act('start'); await h.tick(3000);
    await crash('meta iniziata'); let g = await G(); assert.ok(g.cur && g.cur.players.length === 7 || g.cur, 'la meta in corso c\'è ancora');

    // dopo il tocco su «Pull» ma prima di scegliere il nome: il foglio è solo interfaccia, nessun evento a metà
    await open(g.id);
    await h.act('pull'); assert.ok(await h.page.evaluate(() => !!UI.P)); await crash('foglio del pull aperto'); g = await G(); assert.equal(g.cur.events.length, 0);

    // eventi registrati uno a uno, con una chiusura improvvisa dopo ciascuno; si prosegue e si annulla DOPO la ripartenza
    await open(g.id); await h.act('pull'); await pick(I[0]); await crash('dopo il pull'); g = await G(); assert.equal(g.cur.events.length, 1);
    await open(g.id); await h.act('def'); await pick(I[2]); await crash('dopo la difesa'); g = await G(); assert.equal(g.cur.events.length, 2);
    await open(g.id); await h.act('goal'); await pick(I[1]); await pick(I[2]); await crash('dopo il goal (meta chiusa)'); g = await G();
    assert.equal(g.points.length, 1); assert.equal(g.cur, null); assert.deepEqual(g.points[0].events.map(e => e.t), ['pull', 'def', 'goal']);
    await open(g.id); await h.act('undo'); await crash('dopo l\'annulla'); g = await G();
    assert.equal(g.points.length, 0); assert.ok(g.cur && g.cur.events.length === 2, 'l\'annulla ha riaperto la meta con i due eventi');
  }
};
