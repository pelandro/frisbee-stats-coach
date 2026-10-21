// S5 — Casi limite che nell'ORIGINALE hanno problemi noti (vedi docs: A1, A3): archivio corrotto, archivio non scrivibile,
// import con id malevolo.
// Nell'app (Fase 3) questi comportamenti cambiano di proposito: l'archivio illeggibile NON viene sovrascritto
// (foglio "Dati non leggibili", copia in quarantena). L'originale resta la prova del difetto, quindi i due rami sono separati.
export default {
  name: 's5-casi-limite',
  seedRaw: '{"roster":[{"id":"p1","name":"Anna","num":1}],"games":[{"id":"g1","name":"vs Torino","roster":[{"id":"p1","name":"Anna"}],"points":[',  // JSON troncato
  async run(h) {
    await h.snap('avvio-con-archivio-corrotto');
    const before = await h.page.evaluate(() => localStorage.getItem('ult-stats2'));
    const app = h.target === 'app';

    if (app) {
      // un tocco fuori dal foglio non lo chiude (la scelta è obbligata) e non cancella nulla
      await h.act('rcvno'); await h.snap('tocco-fuori-non-chiude');
      // copia dei dati illeggibili: il file contiene esattamente i byte originali
      await h.act('rcvraw'); await h.snap('dopo-copia-dati-illeggibili');
      await h.act('rcvnew'); await h.snap('dopo-ricomincia-da-zero');
    }

    await h.act('tab', 'team'); await h.set('#np', 'Nuova'); await h.act('add'); await h.snap('dopo-primo-salvataggio');
    const after = await h.page.evaluate(() => localStorage.getItem('ult-stats2'));
    if (app) {
      // A1 risolto: l'archivio nuovo è valido E i dati illeggibili sono ancora lì, in una chiave a parte
      const kept = await h.page.evaluate(raw => Object.keys(localStorage).some(k => k.startsWith('ult-stats2.corrupt-') && localStorage.getItem(k) === raw), before);
      let valid = true; try { JSON.parse(after); } catch (e) { valid = false; }
      await h.snap('esito-a1-' + (kept ? 'conservato-in-quarantena' : 'perso') + '-archivio-' + (valid ? 'valido' : 'illeggibile'));
    } else {
      // fissa il difetto A1 dell'originale: il valore illeggibile è stato sovrascritto senza copia
      await h.snap('esito-a1-' + (before !== after ? 'sovrascritto' : 'conservato'));
    }

    // import con id malevolo (A3)
    const evil = { v: 1, roster: [], games: [{ id: 'g9"><i id="pwn"></i><b x="', name: 'Partita X', roster: [{ id: 'p1', name: 'Anna' }], points: [{ players: ['p1'], field: ['p1'], events: [{ t: 'goal', s: 'p1', a: 'unk' }], type: 'O', t0: 1, t1: 2 }], tmax: 2, tos: [] }] };
    await h.importFile('esterno.json', Buffer.from(JSON.stringify(evil)), 'application/json');
    await h.act('tab', 'home'); await h.snap('import-id-malevolo');
    const injected = await h.has('#pwn'); await h.snap('esito-a3-' + (injected ? 'elemento-iniettato' : 'sicuro'));
  }
};
