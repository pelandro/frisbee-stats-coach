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
    await h.act('newg'); await h.regole(); await h.set('#nn', 'Indoor Roma'); await h.act('nfm', 'indoor'); await h.act('nff', 'O'); await h.snap('form-indoor');
    await h.act('nfc'); await h.tick(15000);
    let g = (await games())[0];
    assert.equal(g.mode, 'indoor'); assert.equal(g.maxp, 5); assert.equal(g.cap, 13); assert.equal(g.tmax, 1); assert.equal(g.fld, undefined);
    await h.snap('indoor-creata');
    await sel(5); await h.act('start'); await h.tick(5000); await h.act('goal'); await pick(I[0]); await pick(I[1]); await h.tick(5000); await h.snap('indoor-goal');
    await h.act('back'); await h.tick(300);

    // INDOOR con registrazione avanzata: il campo ha le misure indoor (36 × 18 m)
    await h.act('newg'); await h.regole(); await h.set('#nn', 'Indoor avanzata'); await h.act('nfm', 'indoor'); await h.act('nfr', 'a'); await h.act('nff', 'O'); await h.act('nfc'); await h.tick(15000);
    await sel(5); await h.act('start'); await h.tick(5000); await h.snap('indoor-avanzata-campo');
    const vb = await h.page.evaluate(() => document.querySelector('svg.fld').getAttribute('viewBox'));
    assert.equal(vb, '0 0 36 18');   // il campo si disegna in metri: 36 × 18
    await h.act('back'); await h.tick(300);

    // GRASS con il campo di un'altra misura (campi non standard): dal modulo si cambiano lunghezza, larghezza e mete; si salva solo se diverso dallo standard
    await h.act('newg'); await h.regole(); await h.set('#nn', 'Grass campo piccolo'); await h.act('nfm', 'grass'); await h.act('nff', 'O');
    const stepM = async (a2, v2, k) => { for (let i = 0; i < k; i++) await h.page.evaluate(([aa, vv]) => document.querySelector(`[data-a="${aa}"][data-v="${vv}"]`).click(), [a2, v2]); await h.tick(40); };
    await stepM('nfl', 'L-', 2); await stepM('nfl', 'W-', 3); await stepM('nfl', 'Z-', 2); await h.snap('form-grass-campo-cambiato');
    await h.act('nfc'); await h.tick(15000);
    g = (await games())[0];
    assert.equal(g.mode, 'grass'); assert.equal(g.maxp, 7); assert.deepEqual(g.fld, { L: 90, W: 34, Z: 16 });
    await h.snap('grass-campo-cambiato-creata');
    await h.act('back'); await h.tick(300);
    // grass con le misure standard: nessun campo salvato (anche dopo averlo toccato e riportato com'era)
    await h.act('newg'); await h.regole(); await h.set('#nn', 'Grass standard'); await h.act('nfm', 'grass'); await h.act('nff', 'O');
    await stepM('nfl', 'L+', 1); await stepM('nfl', 'L-', 1); await h.act('nfc'); await h.tick(15000);
    assert.equal((await games())[0].fld, undefined);
    await h.act('back'); await h.tick(300);

    // PERSONALIZZATA: 4 giocatori, a 11, campo 41 × 20 m con mete da 5 m (parte dai valori del formato usato prima: indoor 36 × 18, mete 4)
    await h.act('newg'); await h.regole(); await h.set('#nn', 'Personalizzata 4v4'); await h.act('nfm', 'custom'); await h.act('nff', 'O');
    const step = async (a, v, k) => { for (let i = 0; i < k; i++) await h.page.evaluate(([aa, vv]) => document.querySelector(`[data-a="${aa}"][data-v="${vv}"]`).click(), [a, v]); await h.tick(40); };
    await step('nfn', '-', 1); await step('nfk', '-', 2); await step('nfl', 'L+', 1); await step('nfl', 'W+', 2); await step('nfl', 'Z+', 1);
    await h.snap('form-personalizzata');
    await h.act('nfc'); await h.tick(15000);
    g = (await games())[0];
    assert.equal(g.mode, 'custom'); assert.equal(g.maxp, 4); assert.equal(g.cap, 11); assert.deepEqual(g.fld, { L: 41, W: 20, Z: 5 });
    await h.snap('personalizzata-creata');
    await sel(4); await h.act('start'); await h.tick(5000); await h.snap('personalizzata-in-campo-4');   // bastano 4 giocatori per iniziare
    await h.act('goal'); await pick(I[0]); await pick(I[1]); await h.tick(5000); await h.snap('personalizzata-goal');
    await h.act('back'); await h.tick(300);

    // cambio di formato dai dati della partita: personalizzata → beach (valori e campo del beach), poi di nuovo personalizzata (porta il campo di prima)
    await h.act('opg', g.id); await h.act('tab', 'stats'); await h.act('lv', 'm'); await h.act('open', 'meta'); await h.snap('dati-personalizzata');
    await h.act('gmode', 'beach'); g = (await games())[0];
    assert.equal(g.mode, 'beach'); assert.equal(g.maxp, 5); assert.equal(g.cap, 13); assert.equal(g.fld, undefined);
    await h.act('gmode', 'custom'); g = (await games())[0];
    assert.equal(g.mode, 'custom'); assert.deepEqual(g.fld, { L: 75, W: 25, Z: 15 }); assert.equal(g.maxp, 5);
    await step('gmaxp', '-', 1); await step('gcap', '+', 2); g = (await games())[0];
    assert.equal(g.maxp, 4); assert.equal(g.cap, 15);
    await h.snap('dati-personalizzata-cambiata');
    await h.act('back'); await h.tick(300);

    // misure del campo anche dai dati di una partita registrata in modo semplice (beach): si cambiano e si riportano allo standard
    await h.act('newg'); await h.regole(); await h.set('#nn', 'Beach semplice'); await h.act('nfm', 'beach'); await h.act('nff', 'O'); await h.act('nfc'); await h.tick(15000);
    const gb = (await games())[0];
    await sel(5); await h.act('start'); await h.tick(5000); await h.act('goal'); await pick(I[0]); await pick(I[1]); await h.tick(5000);
    await h.act('back'); await h.act('opg', gb.id); await h.act('tab', 'stats'); await h.act('lv', 'm'); if (!(await h.page.evaluate(() => !!document.querySelector('[data-a="av_fld"]')))) await h.act('open', 'meta'); await h.snap('dati-beach-semplice-campo');
    await stepM('av_fld', 'L-', 1); await stepM('av_fld', 'Z+', 1);
    assert.deepEqual((await games())[0].fld, { L: 70, W: 25, Z: 16 });
    await h.act('av_fld', 'R'); assert.equal((await games())[0].fld, undefined);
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
    await stepM('evl', 'L-', 1); await stepM('evl', 'W+', 2);
    const ev3 = (await h.state()).events[0]; assert.equal(ev3.mode, 'grass'); assert.deepEqual(ev3.fld, { L: 95, W: 39, Z: 18 });
    await h.snap('evento-grass-campo');
    await h.act('newg'); await h.set('#nn', 'Girone 2'); await h.act('nff', 'O'); await h.act('nfc'); await h.tick(15000);
    g = (await games())[0]; assert.equal(g.mode, 'grass'); assert.deepEqual(g.fld, { L: 95, W: 39, Z: 18 });   // le partite dell'evento partono con il suo campo
    await h.act('back'); await h.tick(300);
    await h.act('evl', 'R'); assert.equal((await h.state()).events[0].fld, undefined);
  }
};
