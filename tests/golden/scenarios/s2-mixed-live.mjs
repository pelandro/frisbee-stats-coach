// S2 — Partita Mixed registrata dal vivo: ABBA, pull, zona, infortunio, ⭐/💀, half, timeout, annulla,
// modifica/elimina meta, fine/riapri, statistiche filtrate, note, dati partita.
export default {
  name: 's2-mixed-live',
  async run(h) {
    // ---- rosa: 5 donne, 4 uomini, + "#10 Zed" (nome con numero) senza genere
    await h.act('tab', 'team');
    const R = [['Anna', 'F', 'H', 'O'], ['Bruno', 'M', 'C', 'D'], ['Carla', 'F', 'C', 'O'], ['Dario', 'M', 'H', 'D'], ['Elena', 'F', null, null], ['Fabio', 'M', 'C', 'O'], ['Giulia', 'F', 'H', 'D'], ['Hugo', 'M', null, 'O'], ['Irene', 'F', 'C', 'D']];
    for (let i = 0; i < R.length; i++) {
      const [n, g, r, l] = R[i];
      await h.set('#np', n); await h.set('#npn', String(i + 1)); await h.act('ngen', g); if (r) await h.act('nrole', r); if (l) await h.act('nline', l); await h.act('add');
    }
    await h.set('#np', '#10 Zed'); await h.act('add');
    const I = await h.ids(), P = n => I[n - 1]; // gli id dei giocatori derivano da Date.now()+random: si leggono dall'app await h.snap('squadra-con-nome-numero');
    await h.act('fixnums'); await h.snap('numeri-sistemati');
    await h.act('tsort', 'num'); await h.act('tsort', 'ins');
    await h.act('tmnew'); await h.act('tmadd', '*'); await h.act('tmsel', ''); await h.snap('squadra-creata');

    // ---- evento e nuova partita Mixed
    await h.act('tab', 'home'); await h.snap('home-con-giocatori');
    await h.act('open', 'evnew'); await h.set('#en', 'Torneo Mixed'); await h.act('evadd');
    // l'evento è senza squadra: la partita si crea dall'interno dell'evento (nel modulo gli eventi compaiono solo per la squadra scelta)
    const ev = (await h.state()).events[0].id;
    await h.act('newg'); await h.regole(); await h.set('#nn', 'Mixed vs Roma'); await h.act('nfcat', 'M'); await h.act('nfm', 'grass'); await h.act('nff', 'D'); await h.act('nft', '-'); await h.snap('nuova-mixed-con-zed');
    await h.act('nfs', P(10)); await h.snap('nuova-mixed-senza-zed'); await h.act('nfc'); await h.snap('partita-mixed-creata');
    await h.act('help'); await h.snap('aiuto'); await h.act('close');

    const sel = async l => { for (const i of l) await h.act('tog', i); };
    const pick = v => h.act('pick', v);
    // ---- meta 1: si inizia in difesa, maggioranza uomini
    await h.act('start'); await h.snap('inizia-meta-non-valido');           // tasto spento: motivo in toast
    await h.act('typ', 'O'); await h.act('typ', 'D'); await h.act('maj', 'M'); await h.act('maj', 'M'); await h.act('maj', 'M');
    await sel([P(2), P(4), P(6), P(8), P(1), P(3), P(5)]); await h.act('tog', P(7)); await h.snap('troppi-giocatori');
    await h.act('selclr'); await h.snap('svuota-linea'); await sel([P(1), P(3), P(5)]); await h.snap('donne-al-completo'); await h.act('tog', P(7)); await h.snap('donna-in-piu-bloccata'); await h.act('selclr'); await sel([P(2), P(4), P(6), P(8), P(1), P(3), P(5)]); await h.snap('linea-mixed-ok');
    await h.act('start'); await h.tick(20000); await h.snap('meta1-iniziata');
    await h.act('goal'); await h.snap('goal-bloccato-prima-del-pull');
    await h.act('pull'); await h.snap('pull-scelta-giocatore'); await h.act('popt', 'po:out'); await h.snap('pull-dove-fuori'); await pick(P(2)); await h.snap('pull-registrato');
    await h.act('zone', 'z'); await h.snap('zona');
    await h.act('def'); await h.act('popt', 'dk:t'); await pick(P(4)); await h.tick(10000);
    await h.act('inj'); await pick(P(3)); await h.snap('infortunio-chi-entra'); await pick(P(7)); await h.snap('infortunio-fatto');
    await h.act('mk', P(4), { i: 0 }); await h.act('mku', 'star'); await h.act('mku', 'star'); await h.act('mku', 'skull'); await h.act('mkd', 'skull'); await h.snap('stelle-teschi'); await h.act('close');
    await h.act('tmo', 'them'); await h.snap('timeout-loro-non-ammesso'); await h.act('tmo', 'us'); await h.snap('timeout-noi'); await h.act('tmundo'); await h.act('tmo', 'us');
    await h.act('to'); await h.act('popt', 'tk:l'); await h.act('popt', 'tw:m'); await pick(P(1)); await h.tick(10000);
    await h.act('def'); await pick(P(6));
    await h.act('goal'); await h.key('Escape'); await h.snap('picker-chiuso-con-esc');
    await h.act('goal'); await pick(P(4)); await h.act('popt', 'ak:s'); await pick(P(1)); await h.tick(20000); await h.snap('meta1-break');

    // ---- half e meta 2 (maggioranza donne, ABBA)
    await h.act('half'); await h.snap('half-segnato'); await h.act('half'); await h.snap('half-annullato'); await h.act('half');
    await h.click('[data-a="sellast"]:not([data-v])'); await h.snap('stessa-linea-non-valida'); await h.act('start'); await h.snap('rapporto-genere-errato');
    await h.act('tog', P(2)); await h.act('tog', P(9)); await h.snap('linea-3-uomini-4-donne');
    await h.act('start'); await h.tick(10000); await h.act('goal'); await pick(P(1)); await pick(P(9)); await h.tick(20000); await h.snap('meta2-hold');

    // ---- meta 3: difesa, pull, meta subita
    await h.click('[data-a="sellast"]:not([data-v])'); await h.act('start'); await h.act('pull'); await pick(P(9)); await h.act('them'); await h.tick(20000); await h.snap('meta3-subita');
    // ---- meta 4: errore, errore avversario, goal "non ricordo", annulla
    await sel([P(2), P(4), P(6), P(8), P(1), P(3), P(5)]); await h.act('start');
    await h.act('to'); await h.act('popt', 'tk:p'); await h.act('popt', 'tw:c'); await pick(P(4)); await h.act('to'); await h.act('goal'); await pick('unk'); await pick('unk'); await h.tick(20000); await h.snap('meta4-goal-non-ricordo');
    await h.act('undo'); await h.snap('annulla-goal'); await h.act('goal'); await pick(P(4)); await h.act('popt', 'ak:s'); await pick(P(2)); await h.snap('meta4-goal');

    // ---- modifica meta
    await h.act('ed', null, { i: 3 }); await h.snap('modifica-meta4');
    await h.act('etyp', 'D'); await h.act('etyp', 'O'); await h.act('ezone', 'z'); await h.act('epl', P(5)); await h.act('epl', P(5)); await h.snap('modifica-tipo-zona-linea');
    await h.act('eup', null, { i: 1 }); await h.snap('evento-su'); await h.act('edown', null, { i: 0 }); await h.snap('evento-giu');
    await h.act('eedit', null, { i: 0 }); await h.snap('modifica-evento'); await h.act('popt', 'tk:p'); await pick(P(2));   // il «dove» (centro campo) c'era già e resta await h.snap('evento-modificato');
    await h.act('eadd', 'def'); await h.act('popt', 'dk:s'); await pick(P(6)); await h.act('eadd', 'opp'); await h.act('eadd', 'to'); await pick('opp'); await h.act('eadd', 'inj'); await pick(P(1)); await pick(P(9)); await h.snap('eventi-aggiunti');
    await h.act('eres', 'them'); await h.snap('esito-meta-subita'); await h.act('eres', 'goal'); await pick(P(4)); await pick(P(1)); await h.snap('esito-goal');
    await h.act('etmo', 'them'); await h.snap('timeout-nella-meta'); await h.act('gtdel', null, { i: (await h.state()).games[0].tos.length - 1 }); await h.snap('timeout-rimosso');
    await h.act('edm'); await h.snap('modalita-modifica'); await h.act('swo', 'e:1'); await h.snap('riga-aperta'); await h.act('edel', null, { i: 1 }); await h.snap('evento-eliminato'); await h.act('tundo'); await h.snap('evento-ripristinato'); await h.act('edm');
    await h.act('epdel'); await h.snap('elimina-meta-conferma'); await h.tick(320); await h.act('cfmx'); await h.snap('elimina-meta-annullata');
    await h.act('edx'); await h.snap('modifica-chiusa');
    await h.act('mop', '1'); await h.act('ed', null, { i: 1 }); await h.snap('modifica-meta2'); await h.act('edx');
    await h.act('mop', '3'); await h.act('ed', null, { i: 3 }); await h.act('epdel'); await h.tick(320); await h.act('cfmgo'); await h.snap('meta4-eliminata');

    // ---- fine partita e statistiche
    await h.act('endg'); await h.tick(320); await h.act('cfmgo'); await h.tick(10000); await h.snap('partita-finita');
    await h.act('tab', 'stats'); await h.snap('stat-riepilogo'); await h.act('lv', 'a'); await h.act('lvs', 'zo'); await h.snap('stat-analisi-zona'); await h.act('lvs', 'to'); await h.snap('stat-analisi-turnover'); await h.act('lvs', 'mx'); await h.snap('stat-analisi-mixed'); await h.act('lv', 'g'); await h.snap('stat-giocatori');
    await h.act('open', 'filt');
    for (const c of ['ao', 'az', 'do', 'dz', 'all']) { await h.act('ctx', c); await h.snap('stat-ctx-' + c); }
    await h.act('gen', 'M'); await h.snap('stat-uomini'); await h.act('gen', 'F'); await h.snap('stat-donne'); await h.act('gen', 'all');
    await h.act('per', 'h1'); await h.snap('stat-h1'); await h.act('per', 'h2'); await h.snap('stat-h2'); await h.act('per', 'all');
    await h.act('pl', P(4)); await h.snap('scheda-giocatore'); await h.act('plx');
    await h.act('lvg', 'ln'); await h.snap('stat-linee'); await h.act('lnv', 't'); await h.snap('stat-linee-terzetti'); await h.act('lnv', 'l');
    await h.act('lv', 'm'); await h.snap('stat-mete'); await h.act('mop', '0');
    await h.act('mk', P(1), { i: 0 }); await h.act('mku', 'star'); await h.act('close'); await h.snap('stella-da-recap'); await h.act('lv', 'r');
    await h.set('#gnote', 'Buona difesa a zona.\nDa migliorare i pull.', { change: true }); await h.act('savenote'); await h.snap('note-salvate');
    await h.act('copy'); await h.tick(100); await h.snap('copia-testo'); await h.act('rep'); await h.act('copyrep'); await h.tick(300); await h.snap('report-copiato'); await h.act('repx');

    // ---- dati partita
    await h.act('lv', 'm'); await h.act('open', 'meta'); await h.snap('dati-partita');
    await h.set('#gn2', 'Mixed vs Roma (rev)'); await h.set('#gd2', '2026-10-19'); await h.set('#gt2', '09:30'); await h.act('gname'); await h.snap('dati-salvati');
    await h.act('gev', ev); await h.act('gday', '+'); await h.act('gday', '-'); await h.act('gtm', (await h.state()).teams[0].id); await h.act('gtmax', '+'); await h.act('gtmax', '-'); await h.snap('dati-evento-squadra');
    await h.act('gadd', P(10)); await h.act('ghalf', '+'); await h.act('ghalf', '-'); await h.snap('dati-aggiungi-half');
    await h.act('gfirst', 'O'); await h.snap('dati-inizio-attacco'); await h.act('gfirst', 'D');
    await h.act('gmode', 'beach'); await h.snap('dati-beach'); await h.act('gmode', 'grass');
    await h.act('gcat', 'O'); await h.snap('dati-open'); await h.act('gcat', 'M');
    await h.act('reopen'); await h.tick(320); await h.act('cfmgo'); await h.snap('partita-riaperta');
  }
};
