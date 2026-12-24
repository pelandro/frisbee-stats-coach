// S10 — La memoria del telefono smette di salvare (spazio pieno) mentre le copie automatiche (IndexedDB vero) continuano:
// avviso, backup ancora possibile, e alla riapertura la proposta di usare i dati più recenti. Solo app.
import assert from 'node:assert/strict';
import { makeRoster, makeState, genGame, gid, BASE_TS } from '../../fixtures/builders.mjs';

const roster = makeRoster(8);
const G = (k, o) => genGame(Object.assign({ id: gid(k), roster, date: '20/10/2026', startTs: BASE_TS - k * 86400000 }, o));
const seed = makeState({ roster, games: [G(1, { name: 'vs Torino', seed: 11, nPoints: 8 })] });

// aspetta (tempo reale) che l'avvio delle copie e tutte le operazioni in corso siano finite. Dopo «Ripristina»/«Ricomincia da zero» l'archivio riparte
// con una sequenza nuova che ARCH.boot non copre: si aspetta anche ARCH.ready (senza, con il computer sotto sforzo l'istantanea poteva uscire a metà)
const idle = async h => {
  await h.page.evaluate(async () => { await ARCH.boot; await archIdle(); });
  for (let i = 0; i < 400 && !(await h.page.evaluate(() => ARCH.ready)); i++) await new Promise(r => setTimeout(r, 10));
  await h.page.evaluate(async () => { await archIdle(); });
};
const flush = h => h.page.evaluate(async () => { await archFlush(); await archIdle(); });
const info = h => h.page.evaluate(() => `cur-${ARCH.cur ? ARCH.cur.roster + 'g' + ARCH.cur.games + (ARCH.cur.lok ? '-lok' : '-NOlok') : '-'}-copie-${ARCH.snaps.map(s => s.kind).sort().join('+') || 'nessuna'}`);
// ridisegno finale: il cronometro della partita in corso (arrotondato al secondo) altrimenti resta quello del primo disegno dopo il ricaricamento, che cade a pochi
// millisecondi reali da un confine (…,5 s) e usciva una volta 24:00:23 e una volta 24:00:24; così vale l'ora finta dell'istantanea, che è sempre la stessa
const reload = async h => { await flush(h); await h.harvest(); await h.page.reload(); await h.tick(200); await idle(h); await h.tick(100); await h.page.evaluate(() => render()); };
const fillUp = h => h.page.evaluate(() => { Storage.prototype.setItem = function () { throw new DOMException('QuotaExceededError', 'QuotaExceededError'); }; });
const addPlayer = async (h, n) => { await h.act('tab', 'team'); await h.set('#np', n); await h.act('add'); };

export default {
  name: 's10-memoria-piena',
  appOnly: true,
  idb: true,
  seed,
  async run(h) {
    await idle(h); await h.snap('avvio-' + await info(h));

    // la memoria del telefono si riempie: l'app avvisa, ma i dati restano nella copia
    await fillUp(h); await addPlayer(h, 'Nuova'); await h.snap('avviso-nessun-salvataggio');
    // errore temporaneo: durante la registrazione niente allarmi; dopo i nuovi tentativi (≈10 s) l'avviso resta, e dice che le copie ci sono
    assert.equal(await h.page.evaluate(() => svLevel()), 'retry'); assert.equal(await h.has('.svb'), false);
    await h.tick(12000); await flush(h);
    assert.equal(await h.page.evaluate(() => svLevel()), 'copies'); assert.equal(await h.has('.svb.warn'), true); await h.snap('avviso-persistente-con-copie');
    await h.act('svd'); assert.match(await h.page.evaluate(() => document.querySelector('.sheet').innerText), /Memoria del dispositivo[\s\S]*non salva \(ci sono le copie automatiche\)[\s\S]*Copie automatiche/); await h.snap('dettagli-salvataggio');
    await h.act('svretry'); assert.equal(await h.page.evaluate(() => svLevel()), 'copies'); await h.act('shx');   // riprova: la memoria è ancora piena, l'avviso resta
    await h.act('tab', 'set'); await h.act('savenow'); await h.snap('salva-ora-non-riesce');
    await h.act('bkdl'); await h.tick(300); await h.snap('backup-ancora-possibile');
    await flush(h); await h.snap('copia-aggiornata-' + await info(h));

    // riapertura: sul telefono ci sono i dati vecchi, nella copia quelli nuovi
    await reload(h); await h.snap('dati-piu-recenti-trovati');
    await h.act('rcvno'); await h.snap('tocco-fuori-non-chiude');
    await h.act('rcvidb'); await idle(h); await h.tick(100);
    await h.snap('usati-i-dati-piu-recenti-giocatori-' + await h.page.evaluate(() => S.roster.length) + '-' + await info(h));

    // stessa situazione, ma si preferiscono i dati del telefono: gli altri restano come copia di sicurezza
    await fillUp(h); await addPlayer(h, 'Altra'); await flush(h);
    await reload(h); await h.snap('di-nuovo-dati-piu-recenti');
    await h.act('rcvskip'); await idle(h); await h.tick(100);
    await h.snap('tenuti-i-dati-del-telefono-giocatori-' + await h.page.evaluate(() => S.roster.length) + '-' + await info(h));
  }
};
