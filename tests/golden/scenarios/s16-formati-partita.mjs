// S16 — Formati di partita (solo app): Grass, Beach, INDOOR 5v5 (regole del beach, campo 36 × 18 m con mete da 4 m) e PERSONALIZZATA (giocatori, punti e campo scelti alla creazione),
// creazione dal modulo, partita in corso con 4 giocatori, registrazione avanzata sul campo indoor, cambio di formato dai dati della partita.
import assert from 'node:assert/strict';
import { makeRoster, makeState } from '../../fixtures/builders.mjs';
const roster = makeRoster(8, { gender: false });
export default {
  name: 's16-formati-partita',
  appOnly: true,
  seed: makeState({ roster }),
  async run(h) {
    const I = await h.ids();
    const games = async () => (await h.state()).games;
    const pick = v => h.act('pick', v);
    const sel = async n => { for (const i of I.slice(0, n)) await h.act('tog', i); };

    // INDOOR: valori di partenza del formato; nessun campo personalizzato salvato (vale quello del formato)
    await h.act('newg'); await h.set('#nn', 'Indoor Roma'); await h.act('nfm', 'indoor'); await h.act('nff', 'O'); await h.snap('form-indoor');
    await h.act('nfc'); await h.tick(15000);
    let g = (await games())[0];
    assert.equal(g.mode, 'indoor'); assert.equal(g.maxp, 5); assert.equal(g.cap, 13); assert.equal(g.tmax, 1); assert.equal(g.fld, undefined);
    await h.snap('indoor-creata');
    await sel(5); await h.act('start'); await h.tick(5000); await h.act('goal'); await pick(I[0]); await pick(I[1]); await pick('n'); await h.tick(5000); await h.snap('indoor-goal');
    await h.act('back'); await h.tick(300);

    // INDOOR con registrazione avanzata: il campo ha le misure indoor (36 × 18 m)
    await h.act('newg'); await h.set('#nn', 'Indoor avanzata'); await h.act('nfm', 'indoor'); await h.act('nfr', 'a'); await h.act('nff', 'O'); await h.act('nfc'); await h.tick(15000);
    await sel(5); await h.act('start'); await h.tick(5000); await h.snap('indoor-avanzata-campo');
    const vb = await h.page.evaluate(() => document.querySelector('svg.fld').getAttribute('viewBox'));
    assert.equal(vb, '0 0 36 18');   // il campo si disegna in metri: 36 × 18
    await h.act('back'); await h.tick(300);

    // PERSONALIZZATA: 4 giocatori, a 11, campo 41 × 20 m con mete da 5 m (parte dai valori del formato usato prima: indoor 36 × 18, mete 4)
    await h.act('newg'); await h.set('#nn', 'Personalizzata 4v4'); await h.act('nfm', 'custom'); await h.act('nff', 'O');
    const step = async (a, v, k) => { for (let i = 0; i < k; i++) await h.page.evaluate(([aa, vv]) => document.querySelector(`[data-a="${aa}"][data-v="${vv}"]`).click(), [a, v]); await h.tick(40); };
    await step('nfn', '-', 1); await step('nfk', '-', 2); await step('nfl', 'L+', 1); await step('nfl', 'W+', 2); await step('nfl', 'Z+', 1);
    await h.snap('form-personalizzata');
    await h.act('nfc'); await h.tick(15000);
    g = (await games())[0];
    assert.equal(g.mode, 'custom'); assert.equal(g.maxp, 4); assert.equal(g.cap, 11); assert.deepEqual(g.fld, { L: 41, W: 20, Z: 5 });
    await h.snap('personalizzata-creata');
    await sel(4); await h.act('start'); await h.tick(5000); await h.snap('personalizzata-in-campo-4');   // bastano 4 giocatori per iniziare
    await h.act('goal'); await pick(I[0]); await pick(I[1]); await pick('n'); await h.tick(5000); await h.snap('personalizzata-goal');
    await h.act('back'); await h.tick(300);

    // cambio di formato dai dati della partita: personalizzata → beach (valori e campo del beach), poi di nuovo personalizzata (porta il campo di prima)
    await h.act('opg', g.id); await h.act('tab', 'stats'); await h.act('lv', 'd'); await h.act('open', 'meta'); await h.snap('dati-personalizzata');
    await h.act('gmode', 'beach'); g = (await games())[0];
    assert.equal(g.mode, 'beach'); assert.equal(g.maxp, 5); assert.equal(g.cap, 13); assert.equal(g.fld, undefined);
    await h.act('gmode', 'custom'); g = (await games())[0];
    assert.equal(g.mode, 'custom'); assert.deepEqual(g.fld, { L: 75, W: 25, Z: 15 }); assert.equal(g.maxp, 5);
    await step('gmaxp', '-', 1); await step('gcap', '+', 2); g = (await games())[0];
    assert.equal(g.maxp, 4); assert.equal(g.cap, 15);
    await h.snap('dati-personalizzata-cambiata');
    await h.act('back'); await h.tick(300);

    // EVENTO con regole personalizzate (un torneo for fun): le partite nuove dell'evento partono con quelle regole, senza ripeterle ogni volta
    await h.act('tab', 'home'); await h.act('open', 'evnew'); await h.set('#en', 'Torneo for fun');
    await h.act('evmode', 'custom'); await step('evn', '-', 1); await step('evk', '-', 2); await step('evl', 'L+', 1); await step('evl', 'Z+', 1);
    await h.act('evtmo', '-'); await h.snap('evento-regole-personalizzate-form');
    await h.act('evadd'); await h.tick(300); await h.snap('evento-creato');
    const ev = (await h.state()).events[0];
    assert.equal(ev.mode, 'custom'); assert.equal(ev.n, 4); assert.equal(ev.cap, 11); assert.deepEqual(ev.fld, { L: 41, W: 18, Z: 5 }); assert.equal(ev.tmax, 0);
    await h.act('newg'); await h.snap('evento-nuova-partita'); await h.set('#nn', 'Girone 1'); await h.act('nff', 'O'); await h.act('nfc'); await h.tick(15000);
    g = (await games())[0];
    assert.equal(g.ev, ev.id); assert.equal(g.mode, 'custom'); assert.equal(g.maxp, 4); assert.equal(g.cap, 11); assert.deepEqual(g.fld, { L: 41, W: 18, Z: 5 }); assert.equal(g.tmax, 0);
    await h.snap('evento-partita-creata');
    // cambiando formato all'evento (grass) i valori personalizzati spariscono; le partite già create non cambiano
    await h.act('back'); await h.tick(300);
    await h.act('open', 'evset'); await h.act('evmode', 'grass');
    const ev2 = (await h.state()).events[0];
    assert.equal(ev2.mode, 'grass'); assert.equal(ev2.n, undefined); assert.equal(ev2.fld, undefined); assert.equal((await games())[0].maxp, 4);
    await h.snap('evento-grass');
  }
};
