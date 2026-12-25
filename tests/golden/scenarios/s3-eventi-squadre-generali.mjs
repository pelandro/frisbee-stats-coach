import assert from 'node:assert/strict';
// S3 — Dati precaricati (9 partite sintetiche): eventi, squadre, menu, nuova partita, Generali con filtri, report, PDF.
import { makeRoster, makeState, genGame, gid, eid, tid, BASE_TS } from '../../fixtures/builders.mjs';

const roster = makeRoster(10);
const open8 = roster.slice(0, 8).map(p => p.id), beach6 = roster.slice(0, 6).map(p => p.id);
const teams = [
  { id: tid(1), name: 'Open A', cat: 'O', mode: 'grass', mem: open8, nums: { p1: 11 } },
  { id: tid(2), name: 'Mixed B', cat: 'M', mode: null, mem: roster.map(p => p.id), nums: {} }
];
const events = [
  { id: eid(1), name: 'Torneo Roma', cat: 'O', mode: 'grass', tmax: 2, team: tid(1) },
  { id: eid(2), name: 'Beach Cup', mode: 'beach', tmax: 1 }
];
const day = k => new Date(BASE_TS - k * 86400000).toLocaleDateString('it-IT', { timeZone: 'Europe/Rome' });
const G = (k, o) => genGame(Object.assign({ id: gid(k), roster, date: day(k), startTs: BASE_TS - k * 86400000 }, o));
const games = [
  G(0, { name: 'vs Verona', ids: open8, seed: 19, nPoints: 5, live: true, team: tid(1), startTs: BASE_TS - 3600000 }),
  G(1, { name: 'vs Torino', ids: open8, seed: 11, nPoints: 14, ev: eid(1), day: 1, team: tid(1) }),
  G(2, { name: 'vs Milano', ids: open8, seed: 12, nPoints: 16, ev: eid(1), day: 1, team: tid(1), first: 'D' }),
  G(3, { name: 'vs Roma', ids: open8, seed: 13, nPoints: 16, ev: eid(1), day: 2, team: tid(1) }),
  G(4, { name: 'vs Napoli', ids: open8, seed: 14, nPoints: 15, ev: eid(1), day: 2, team: tid(1) }),
  G(5, { name: 'vs Torino', ids: open8, seed: 15, nPoints: 15, team: tid(1), first: 'D' }),
  G(6, { name: 'vs Genova', ids: beach6, seed: 16, nPoints: 14, mode: 'beach', maxp: 5, cap: 13, tmax: 1, ev: eid(2), day: 1 }),
  G(7, { name: 'vs Bologna', ids: roster.map(p => p.id), seed: 17, nPoints: 16, cat: 'M', team: tid(2) }),
  G(8, { name: 'vs Padova', ids: roster.map(p => p.id), seed: 18, nPoints: 16, cat: 'M', team: tid(2), first: 'D' })
];

const cfm = async (h, yes) => { await h.tick(320); await h.act(yes ? 'cfmgo' : 'cfmx'); };

export default {
  name: 's3-eventi-squadre-generali',
  seed: makeState({ roster, games, events, teams }),
  async run(h) {
    await h.snap('home');
    // ---- eventi
    await h.act('evo', eid(1)); await h.snap('evento');
    await h.act('open', 'evset'); await h.snap('evento-impostazioni');
    await h.set('#er', 'Torneo di Roma'); await h.act('evren');
    await h.act('evcat', 'M'); await h.act('evcat', 'M'); await h.act('evmode', 'beach'); await h.act('evtmo', '-'); await h.act('evtm', ''); await h.act('evtm', tid(1)); await h.snap('evento-modificato');
    await h.act('open', 'evset');
    await h.act('egadd', gid(5)); await h.snap('evento-con-partita-aggiunta');
    await h.act('menu', gid(5)); await h.snap('menu-partita'); await h.act('egx', gid(5)); await h.snap('partita-tolta-dall-evento'); await h.act('tundo'); await h.snap('annulla-toast');
    await h.contextmenu('#app .gc'); await h.snap('menu-pressione-lunga'); await h.act('mclose');
    await h.act('evx');
    await h.act('open', 'evnew'); await h.set('#en', 'Coppa Test'); await h.act('evcat', 'O'); await h.act('evmode', 'grass'); await h.act('evtmo', '+'); await h.act('evtm', tid(2)); await h.snap('nuovo-evento-form');
    await h.act('evadd'); await h.snap('evento-creato');
    await h.act('open', 'evset'); await h.act('evdel', (await h.state()).events[0].id); await cfm(h, false); await h.snap('elimina-evento-annullato');
    await h.act('evdel', (await h.state()).events[0].id); await cfm(h, true); await h.snap('evento-eliminato');
    // ---- partite: menu, elimina, apri
    await h.act('menu', gid(8)); await h.act('delg', gid(8)); await cfm(h, false); await h.snap('elimina-partita-annullato');
    await h.act('delg', gid(8), { root: '#app' }); await cfm(h, true); await h.snap('partita-eliminata');
    // ---- nuova partita con evento/squadra/giorno
    // (app) la sezione Evento compare solo dopo la scelta della squadra e mostra solo i suoi eventi; cambiando squadra l'evento dell'altra non resta
    await h.act('newg'); await h.snap('nuova-partita-senza-squadra'); await h.regole();
    if (h.target === 'app') {
      assert.equal(await h.has('[data-a="nfe"]'), false);
      await h.act('nftm', tid(1)); await h.snap('nuova-partita-eventi-della-squadra');
      assert.deepEqual(await h.page.evaluate(() => [...document.querySelectorAll('[data-a="nfe"]')].map(b => b.dataset.v)), ['', eid(1)]);   // «Nessuno» e Torneo Roma (di Open A); non Beach Cup (senza squadra)
      assert.equal(await h.has('.nfev.enter'), true);                                                                                    // entra con l'animazione la prima volta
      await h.act('nfe', eid(1)); await h.act('nfd', '+'); await h.act('nftm', tid(2));
      assert.equal(await h.page.evaluate(() => S.nf.ev), null); assert.equal(await h.has('[data-a="nfe"]'), false);                       // Mixed B non ha eventi: Torneo Roma non resta scelto
      await h.act('nftm', tid(1)); await h.act('nfe', eid(1)); await h.act('nfd', '+'); await h.act('nfcat', 'M'); await h.snap('nuova-partita-evento');
    } else { await h.act('nfe', eid(1)); await h.act('nfd', '+'); await h.act('nftm', tid(2)); await h.act('nfcat', 'M'); await h.snap('nuova-partita-evento'); }
    await h.act('nfm', 'beach'); await h.act('nft', '-'); await h.act('nfs', 'p1'); await h.act('nff', 'D'); await h.set('#nn', 'vs Ancona'); await h.snap('nuova-partita-beach');
    await h.act('nfc'); await h.snap('partita-creata'); await h.act('back');
    await h.act('newg'); await h.regole(); await h.act('nfx'); await h.snap('nuova-partita-annullata');
    // partita conclusa
    await h.act('opg', gid(7)); await h.snap('partita-conclusa');
    await h.act('back');
    // partita in corso fissata in home
    await h.act('opg', gid(0)); await h.snap('partita-in-corso'); await h.act('back');

    // ---- squadra
    await h.act('tab', 'team'); await h.snap('squadra');
    await h.act('tmsel', tid(1)); await h.snap('squadra-open-a');
    await h.act('tmnew'); await h.set('#tmn', 'Under 20', { change: true }); await h.act('tmcat', 'M'); await h.act('tmmode', 'beach'); await h.act('tmmode', 'beach'); await h.act('tmmode', 'grass'); await h.snap('squadra-nuova');
    await h.act('tmadd', '*'); await h.snap('squadra-con-tutti');
    await h.act('tmrm', 'p3'); await h.snap('squadra-giocatore-tolto'); await h.act('tundo'); await h.snap('squadra-annulla-togli');
    await h.set('#rn_p3', '7', { change: true }); await h.set('#rn_p4', '7', { change: true }); await h.snap('numeri-ripetuti');
    await h.set('#rnm_p4', 'Dario R.', { change: true });
    await h.act('tsort', 'num'); await h.snap('ordina-numero'); await h.act('tsort', 'name'); await h.act('tsort', 'ins');
    await h.act('prole', 'p5', { r: 'H' }); await h.act('pline', 'p5', { r: 'D' }); await h.act('pgen', 'p5', { r: 'M' }); await h.snap('giocatore-ruolo-linea-genere');
    await h.act('edm'); await h.snap('squadra-modifica'); await h.act('edm');
    await h.act('tmdel'); await cfm(h, false); await h.act('tmdel'); await cfm(h, true); await h.snap('squadra-eliminata');
    await h.act('del', 'p9'); await cfm(h, false); await h.act('del', 'p9'); await cfm(h, true); await h.snap('giocatore-eliminato');
    await h.act('tmsel', ''); await h.snap('squadra-tutti');
    await h.settings(true); await h.act('savenow'); await h.tick(500); await h.snap('salva-ora'); assert.equal(await h.has('[data-a="retrydb"]'), false);   // senza sincronizzazione non c'è niente da sincronizzare: il tasto non compare (s11 lo prova con l'accesso)
    await h.set('#glassr', '85'); await h.tick(400); await h.snap('effetto-vetro');
    await h.act('fld', 'fx:1'); await h.snap('campo-ridotto'); await h.act('fld', 'hc:1'); await h.snap('campo-alto-contrasto'); await h.act('fld', 'fx:0'); await h.act('fld', 'hc:0'); await h.snap('campo-normale');

    // ---- generali
    await h.act('tab', 'all'); await h.snap('generali-riepilogo'); await h.act('lv', 'a'); await h.snap('generali-analisi'); await h.act('lv', 'm'); await h.snap('generali-storico');
    for (const k of ['ev', 'av', 'cf']) { await h.act('lvm', k); await h.snap('generali-storico-' + k); }
    await h.act('lv', 'g'); await h.snap('generali-giocatori'); await h.act('lvg', 'ln'); await h.act('lnv', 't'); await h.act('lnall'); await h.snap('linee-terzetti-tutte'); await h.act('lnall'); await h.act('lnv', 'l');
    await h.act('lvg', 'co'); await h.act('conall'); await h.snap('connection-tutte'); await h.act('conall'); await h.act('lvg', 'ta');
    await h.act('open', 'filt'); await h.act('per', 'h1'); await h.snap('generali-1-half'); await h.act('per', 'h2'); await h.snap('generali-2-half'); await h.act('per', 'all');
    for (const c of ['ao', 'az', 'do', 'dz']) { await h.act('ctx', c); await h.snap('generali-ctx-' + c); } await h.act('ctx', 'all');
    await h.act('tbc', 'r'); await h.act('sort', 'ga'); await h.act('sort', 'ga'); await h.act('sort', 'name'); await h.snap('generali-ordinate');
    await h.act('selopen'); await h.act('exct', gid(1)); await h.snap('seleziona-partite'); await h.act('selnone'); await h.snap('nessuna-partita'); await h.act('selall');
    await h.act('exev', eid(2)); await h.snap('solo-evento'); await h.act('selall'); await h.act('selopen');
    await h.act('lv', 'm'); await h.act('lvm', 'ev'); await h.act('grp', 1); await h.snap('filtro-per-gruppo'); await h.act('selopen'); await h.act('selall'); await h.act('selopen');
    await h.act('tf', tid(1)); await h.snap('filtro-squadra'); await h.act('tf', '');
    await h.act('lv', 'g'); await h.act('pl', 'p2'); await h.snap('scheda-giocatore'); await h.act('plx');
    await h.act('cat', 'M'); await h.snap('generali-mixed'); await h.act('gen', 'F'); await h.snap('generali-mixed-donne'); await h.act('gen', 'M'); await h.act('gen', 'all'); await h.act('cat', 'O');
    await h.act('lv', 'r'); await h.act('rep', 'all'); await h.snap('report-generali'); await h.act('copyrep'); await h.tick(300); await h.snap('report-copia'); await h.act('repx');
    await h.act('pdf', 'all'); await h.tick(400); await h.snap('pdf-generali');
  }
};
