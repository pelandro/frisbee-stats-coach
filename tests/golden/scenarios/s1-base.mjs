// S1 — Partita Grass completa, 5 mete: squadra → partita → eventi → fine → statistiche → report → Generali.
export default {
  name: 's1-base',
  async run(h) {
    await h.snap('home-vuota');
    await h.act('tab', 'team'); await h.snap('squadra-vuota');
    const names = ['Anna', 'Bruno', 'Carla', 'Dario', 'Elena', 'Fabio', 'Giulia', 'Hugo'];
    for (let i = 0; i < names.length; i++) { await h.set('#np', names[i]); await h.set('#npn', String(i + 1)); await h.act('add'); }
    await h.snap('squadra-8-giocatori');

    await h.act('tab', 'home'); await h.act('newg'); await h.regole(); await h.set('#nn', 'vs Torino');
    await h.act('nfm', 'grass'); await h.act('nff', 'O'); await h.snap('nuova-partita');
    await h.act('nfc'); await h.tick(15000); await h.snap('partita-creata');

    const I = await h.ids();
    const line1 = I.slice(0, 7), line2 = [I[7], ...I.slice(0, 6)];
    const sel = async list => { for (const i of list) await h.act('tog', i); };
    const pick = v => h.act('pick', v);

    // meta 1 (attacco): turnover di presa al centro (Carla), difesa in tuffo (Dario), goal Anna ← assist Bruno di sparo
    await sel(line1); await h.snap('linea-scelta'); await h.act('start'); await h.tick(15000); await h.snap('meta1-iniziata');
    await h.act('to'); await h.act('popt', 'tk:p'); await h.act('popt', 'tw:c'); await pick(I[2]); await h.tick(15000); await h.snap('meta1-turnover');
    await h.act('def'); await h.act('popt', 'dk:t'); await pick(I[3]); await h.tick(15000); await h.snap('meta1-difesa');
    await h.act('goal'); await pick(I[0]); await h.act('popt', 'ak:s'); await pick(I[1]); await h.tick(15000); await h.snap('meta1-goal-assist-sparo');

    // meta 2 (difesa): pull dentro, difesa normale, goal = break
    await sel(line2); await h.act('start'); await h.tick(15000); await h.act('pull'); await pick(I[7]); await h.snap('meta2-pull');
    await h.act('def'); await pick(I[4]); await h.tick(15000);
    await h.act('goal'); await pick(I[5]); await pick(I[4]); await h.tick(15000); await h.snap('meta2-break');

    // meta 3 (difesa): pull fuori, meta subita
    await sel(line1); await h.act('start'); await h.act('pull'); await h.act('popt', 'po:out'); await pick(I[0]); await h.act('them'); await h.tick(15000); await h.snap('meta3-subita');

    // meta 4 (attacco): timeout, turnover di lancio in meta, Callahan
    await h.act('tmo', 'us'); await sel(line2); await h.act('start');
    await h.act('to'); await h.act('popt', 'tk:l'); await h.act('popt', 'tw:m'); await pick(I[2]); await h.act('goal'); await pick(I[3]); await pick('ok'); await h.tick(15000); await h.snap('meta4-callahan');

    // meta 5 (difesa): pull, difesa, turnover, errore avversario, goal con "non ricordo"
    await sel(line1); await h.act('start'); await h.act('pull'); await pick(I[0]); await h.act('def'); await pick(I[3]);
    await h.act('to'); await h.act('popt', 'tk:p'); await pick(I[1]); await h.act('to'); await h.snap('meta5-errore-avversario');
    await h.act('goal'); await pick('unk'); await pick('unk'); await h.tick(15000); await h.snap('meta5-goal-non-ricordo');
    await h.act('undo'); await h.snap('annulla');
    await h.act('goal'); await pick(I[6]); await pick(I[0]); await h.snap('meta5-goal-di-nuovo');

    // fine partita (la conferma ha una guardia anti doppio-tocco di 250 ms)
    await h.act('endg'); await h.tick(320); await h.snap('conferma-fine'); await h.act('cfmgo'); await h.tick(15000); await h.snap('partita-finita');
    // statistiche su quattro livelli: Riepilogo, Analisi, Giocatori, Mete
    await h.act('tab', 'stats'); await h.snap('statistiche-riepilogo');
    await h.act('lv', 'a'); await h.act('lvs', 'at'); await h.snap('analisi-attacco'); await h.act('lvs', 'di'); await h.snap('analisi-difesa'); await h.act('lvs', 'zo'); await h.snap('analisi-zona'); await h.act('lvs', 'to'); await h.snap('analisi-turnover');
    await h.act('lv', 'g'); await h.snap('giocatori'); await h.act('tbc', 'x'); await h.snap('giocatori-tutte-le-colonne'); await h.act('tbc', 'p');
    await h.act('lvg', 'ln'); await h.snap('giocatori-linee'); await h.act('lvg', 'ta');
    await h.act('lv', 'm'); await h.snap('mete'); await h.act('mf', 'f'); await h.snap('mete-break-fatti'); await h.act('mf', 'all'); await h.act('mop', '0'); await h.snap('mete-aperta'); await h.act('mop', '0');
    await h.act('open', 'filt'); await h.snap('filtri-aperti'); await h.act('per', 'h1'); await h.snap('mete-1-half');
    await h.act('lv', 'r'); await h.snap('riepilogo-1-half'); await h.act('fclr'); await h.snap('riepilogo-filtro-tolto'); await h.act('lv', 'g');
    await h.act('sort', 'g'); await h.snap('giocatori-ordinati'); await h.act('lv', 'r');
    await h.act('rep'); await h.snap('anteprima-report'); await h.act('repx');
    await h.act('copy'); await h.tick(100); await h.snap('copia-testo');
    await h.act('pdf'); await h.tick(300); await h.snap('pdf-partita');
    await h.act('back'); await h.act('tab', 'all'); await h.snap('generali-riepilogo'); await h.act('lv', 'a'); await h.snap('generali-analisi'); await h.act('lv', 'g'); await h.snap('generali-giocatori'); await h.act('lv', 'm'); await h.snap('generali-storico');
    await h.settings(); await h.act('bkdl'); await h.tick(300); await h.snap('backup');
  }
};
