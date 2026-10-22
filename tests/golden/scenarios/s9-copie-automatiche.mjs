// S9 — Copie automatiche nel browser (IndexedDB vero, in Chromium): copie di routine, elenco, ripristino con copia di sicurezza,
// archivio illeggibile con copia disponibile, telefono vuoto con copia disponibile. Solo app: l'originale non ha queste funzioni.
import { makeRoster, makeState, genGame, gid, BASE_TS } from '../../fixtures/builders.mjs';

const roster = makeRoster(8);
const G = (k, o) => genGame(Object.assign({ id: gid(k), roster, date: '20/10/2026', startTs: BASE_TS - k * 86400000 }, o));
const seed = makeState({ roster, games: [G(1, { name: 'vs Torino', seed: 11, nPoints: 8 }), G(2, { name: 'vs Milano', seed: 12, nPoints: 8 })] });

// aspetta che l'avvio asincrono delle copie finisca e che le scritture in corso siano concluse (tempo reale)
// aspetta (tempo reale) che l'avvio delle copie e tutte le operazioni in corso siano finite. Dopo «Ripristina»/«Ricomincia da zero» l'archivio riparte
// con una sequenza nuova che ARCH.boot non copre: si aspetta anche ARCH.ready (senza, con il computer sotto sforzo l'istantanea poteva uscire a metà)
const idle = async h => {
  await h.page.evaluate(async () => { await ARCH.boot; await archIdle(); });
  for (let i = 0; i < 400 && !(await h.page.evaluate(() => ARCH.ready)); i++) await new Promise(r => setTimeout(r, 10));
  await h.page.evaluate(async () => { await archIdle(); });
};
const info = h => h.page.evaluate(() => ({ ok: ARCH.ok, ready: ARCH.ready, cur: ARCH.cur ? ARCH.cur.roster + 'g' + ARCH.cur.games : '-', kinds: ARCH.snaps.map(s => s.kind).sort().join('+') }));
const lab = i => `ok${+i.ok}-ready${+i.ready}-cur-${i.cur}-copie-${i.kinds || 'nessuna'}`;
const flush = h => h.page.evaluate(async () => { await archFlush(); await archIdle(); });
const reload = async h => { await flush(h); await h.harvest(); await h.page.reload(); await h.tick(200); await idle(h); await h.tick(100); };

export default {
  name: 's9-copie-automatiche',
  appOnly: true,
  idb: true,
  seed,
  async run(h) {
    // 1) avvio normale: ultimo salvataggio + copia di inizio sessione + copia del giorno
    await idle(h); await h.snap('avvio-' + lab(await info(h)));

    // 2) card Salvataggio e elenco delle copie
    await h.act('tab', 'set'); await h.snap('card-salvataggio');
    await h.act('snaplist'); await h.snap('elenco-copie');
    await h.act('shx'); await h.snap('elenco-chiuso');

    // 3) una modifica: l'ultimo salvataggio la segue
    await h.act('tab', 'team'); await h.set('#np', 'Nuova'); await h.act('add'); await h.act('tab', 'set'); await flush(h);
    await h.snap('dopo-modifica-' + lab(await info(h)));

    // 4) ripristino della copia di inizio sessione: prima di sostituire i dati se ne salva una copia
    const avvio = await h.page.evaluate(() => archList().find(m => m.kind !== 'current').id);   // la copia più recente fra quelle con dati diversi da quelli di adesso
    await h.act('snaplist'); await h.act('snapq', avvio); await h.snap('conferma-ripristino');
    await h.act('snaplist'); await h.snap('annulla-torna-all-elenco');
    await h.act('snapq', avvio); await h.act('snapgo', avvio); await idle(h); await h.tick(100);
    const rosterN = await h.page.evaluate(() => S.roster.length);
    await h.snap('dopo-ripristino-giocatori-' + rosterN + '-' + lab(await info(h)));

    // 5) archivio sul telefono illeggibile, ma la copia automatica c'è
    await h.page.evaluate(() => { localStorage.setItem('ult-stats2', '{"roster":[{"id":"p1"'); });
    await reload(h); await h.snap('archivio-illeggibile-con-copia');
    await h.act('rcvno'); await h.snap('tocco-fuori-non-chiude');
    await h.act('rcvidb'); await idle(h); await h.tick(100);
    const quar = await h.page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('ult-stats2.corrupt-')).length);
    await h.snap('ripristinato-da-copia-quarantena-' + quar + '-' + lab(await info(h)));

    // 6) telefono vuoto, copia presente: si può ripartire da zero, la copia resta (e poi si può richiamare dall'elenco)
    await h.page.evaluate(() => { localStorage.removeItem('ult-stats2'); });
    await reload(h); await h.snap('telefono-vuoto-con-copia');
    await h.act('rcvskip'); await idle(h); await h.tick(100); await h.snap('ripartito-da-zero-' + lab(await info(h)));
    const sicura = 'current';   // i dati di prima sono ancora nell'ultimo salvataggio (e nella copia di sicurezza, che ha gli stessi dati e quindi nell'elenco non compare due volte)
    await h.act('tab', 'set'); await h.act('snaplist'); await h.act('snapq', sicura); await h.act('snapgo', sicura); await idle(h); await h.tick(100);
    await h.snap('richiamata-la-copia-giocatori-' + await h.page.evaluate(() => S.roster.length));

    // 7) copia non integra: il ripristino non cambia nulla
    await h.page.evaluate(() => { window.__bad = archList().find(m => m.kind !== 'current').id; });
    await h.page.evaluate(async () => new Promise((res, rej) => { const t = ARCHDB.db.transaction('snapdata', 'readwrite'); t.objectStore('snapdata').put('{alterato', window.__bad); t.oncomplete = res; t.onerror = rej; }));
    await h.act('tab', 'set'); await h.act('snaplist'); await h.act('snapq', await h.page.evaluate(() => window.__bad)); await h.act('snapgo', await h.page.evaluate(() => window.__bad));
    await idle(h); await h.tick(100); await h.snap('copia-alterata-non-ripristinata');
  }
};
