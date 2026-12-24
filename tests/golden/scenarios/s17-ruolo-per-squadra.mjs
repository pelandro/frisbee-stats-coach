// S17 — Ruolo e linea PER SQUADRA (Squadra → Modifica): il predefinito del giocatore vale per tutti; dentro una squadra si cambia solo per quella; le partite della squadra seguono.
import assert from 'node:assert/strict';
import { makeRoster, makeState, tid } from '../../fixtures/builders.mjs';
const roster = makeRoster(6, { gender: true });
const teams = [{ id: tid(1), name: 'Open A', cat: 'O', mode: 'grass', mem: roster.map(p => p.id), nums: {}, ov: {} }, { id: tid(2), name: 'Open B', cat: 'O', mode: 'grass', mem: roster.map(p => p.id), nums: {}, ov: {} }];
export default {
  name: 's17-ruolo-per-squadra',
  appOnly: true,
  seed: makeState({ roster, teams }),
  async run(h) {
    const I = await h.ids(), T1 = tid(1), T2 = tid(2), a = I[0];   // p1: predefinito Handler, attacco (makeRoster)
    const st = async () => h.state();
    const chip = async (act, r) => { await h.page.evaluate(([aa, id, rr]) => document.querySelector(`#app button[data-a="${aa}"][data-v="${id}"][data-r="${rr}"]`).click(), [act, a, r]); await h.tick(60); };
    const tm = async id => { await h.act('tmsel', id); await h.act('edm'); await h.tick(300); };
    const p1 = async () => (await st()).roster.find(x => x.id === a);
    const ov = async n => (await st()).teams[n].ov;

    // fuori da «Modifica» la riga di un giocatore apre la sua scheda; in «Modifica» no (lì si scrive e si scelgono i tasti)
    await h.act('tab', 'team'); await h.snap('tutti-elenco');
    await h.act('pl', a); assert.equal(await h.page.evaluate(() => UI.PLY), a); await h.snap('scheda-da-squadra');
    await h.act('plx'); assert.equal(await h.page.evaluate(() => UI.PLY), null);
    await h.act('edm'); await h.act('pl', a); assert.equal(await h.page.evaluate(() => UI.PLY), null); await h.snap('tutti-modifica');
    assert.deepEqual([(await p1()).role, (await p1()).line], ['H', 'O']);

    // dentro Open A: Anna passa a Cutter e Difesa solo per quella squadra
    await h.act('edm'); await tm(T1); await h.snap('squadra-a-modifica');
    await chip('prole', 'C'); await chip('pline', 'D'); await h.snap('squadra-a-eccezioni');
    assert.deepEqual(await ov(0), { [a]: { role: 'C', line: 'D' } }); assert.deepEqual(await ov(1), {});
    assert.deepEqual([(await p1()).role, (await p1()).line], ['H', 'O']);                 // il predefinito non cambia
    // ripremere il tasto uguale al predefinito toglie l'eccezione; ripremere quello della squadra la toglie per la squadra
    await chip('prole', 'H'); assert.deepEqual(await ov(0), { [a]: { line: 'D' } });
    await chip('pline', 'D'); assert.deepEqual(await ov(0), { [a]: { line: '' } });        // nessuna linea in Open A (il predefinito è Attacco)
    await chip('pline', 'O'); assert.deepEqual(await ov(0), {});                          // Attacco = predefinito: nessuna eccezione
    await chip('prole', 'C'); await chip('pline', 'D');

    // Open B non cambia; «Tutti» neppure
    await h.act('edm'); await tm(T2); await h.snap('squadra-b-predefiniti');
    assert.deepEqual(await ov(1), {});
    // nel «Tutti» il cambio vale per tutti (anche per Open B) ma Open A tiene la sua eccezione
    await h.act('edm'); await h.act('tmsel', ''); await h.act('edm'); await h.tick(300);
    await chip('prole', 'C'); assert.equal((await p1()).role, 'C');
    await h.snap('tutti-cambiato');
    await chip('prole', 'C'); assert.equal((await p1()).role, null);
    await chip('prole', 'H'); assert.equal((await p1()).role, 'H');

    // una partita nuova di Open A parte con Cutter e Difesa per Anna, una di Open B con i predefiniti
    await h.act('edm'); await h.act('tab', 'home'); await h.act('newg'); await h.regole(); await h.set('#nn', 'Partita Open A'); await h.act('nftm', T1); await h.act('nfm', 'grass'); await h.act('nff', 'O'); await h.act('nfc'); await h.tick(15000);
    let g = (await st()).games[0];
    assert.equal(g.team, T1); assert.deepEqual([g.roster.find(x => x.id === a).role, g.roster.find(x => x.id === a).line], ['C', 'D']);
    await h.act('back'); await h.tick(300);
    await h.act('newg'); await h.regole(); await h.set('#nn', 'Partita Open B'); await h.act('nftm', T2); await h.act('nfm', 'grass'); await h.act('nff', 'O'); await h.act('nfc'); await h.tick(15000);
    g = (await st()).games[0];
    assert.equal(g.team, T2); assert.deepEqual([g.roster.find(x => x.id === a).role, g.roster.find(x => x.id === a).line], ['H', 'O']);
    await h.act('back'); await h.tick(300);

    // cambiando l'eccezione di Open A le partite di Open A seguono, quelle di Open B no
    await h.act('tab', 'team'); await tm(T1);
    await chip('prole', 'H');                                                             // Anna in Open A torna Handler (= predefinito): l'eccezione sul ruolo sparisce
    const games = (await st()).games, ga = games.find(x => x.team === T1), gb = games.find(x => x.team === T2);
    assert.equal(ga.roster.find(x => x.id === a).role, 'H'); assert.equal(gb.roster.find(x => x.id === a).role, 'H');
    assert.deepEqual(await ov(0), { [a]: { line: 'D' } });
    // togliere Anna da Open A toglie l'eccezione; Annulla la ripristina
    await h.act('tmrm', a); assert.deepEqual(await ov(0), {});
    await h.act('tundo'); assert.deepEqual(await ov(0), { [a]: { line: 'D' } });
    await h.snap('fine');
  }
};
