// S5 — Casi limite che OGGI hanno problemi noti (vedi docs: A1, A3): archivio corrotto, migrazione dal formato vecchio,
// archivio non scrivibile, import con id malevolo.
// ATTENZIONE: in Fase 3 questi comportamenti cambiano di proposito (protezione dati corrotti, sanificazione id).
// Quando succede, questa baseline va rigenerata e rivista a mano; gli altri scenari non devono cambiare.
export default {
  name: 's5-casi-limite',
  seedRaw: '{"roster":[{"id":"p1","name":"Anna","num":1}],"games":[{"id":"g1","name":"vs Torino","roster":[{"id":"p1","name":"Anna"}],"points":[',  // JSON troncato
  async run(h) {
    await h.snap('avvio-con-archivio-corrotto');
    const before = await h.page.evaluate(() => localStorage.getItem('ult-stats2'));
    await h.act('tab', 'team'); await h.set('#np', 'Nuova'); await h.act('add'); await h.snap('dopo-primo-salvataggio');
    const after = await h.page.evaluate(() => localStorage.getItem('ult-stats2'));
    // fissa il difetto A1: il valore originale (illeggibile) è stato sovrascritto senza copia
    await h.page.evaluate(([b, a]) => { window.__a1 = { overwritten: b !== a, valoreOriginaleConservato: false }; }, [before, after]);
    await h.snap('esito-a1-' + (before !== after ? 'sovrascritto' : 'conservato'));

    // import con id malevolo (A3)
    const evil = { v: 1, roster: [], games: [{ id: 'g9"><i id="pwn"></i><b x="', name: 'Partita X', roster: [{ id: 'p1', name: 'Anna' }], points: [{ players: ['p1'], field: ['p1'], events: [{ t: 'goal', s: 'p1', a: 'unk' }], type: 'O', t0: 1, t1: 2 }], tmax: 2, tos: [] }] };
    await h.importFile('esterno.json', Buffer.from(JSON.stringify(evil)), 'application/json');
    await h.act('tab', 'home'); await h.snap('import-id-malevolo');
    const injected = await h.has('#pwn'); await h.snap('esito-a3-' + (injected ? 'elemento-iniettato' : 'sicuro'));
  }
};
