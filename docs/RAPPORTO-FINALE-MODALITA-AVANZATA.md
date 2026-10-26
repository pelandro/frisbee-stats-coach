# Modalità avanzata — rapporto finale

**Stato:** **pubblicata** (versione `90aef83340a4`, dal commit `c5e9eba` di `sviluppo`, unito dal ramo `modalita-avanzata` con avanzamento semplice), costruita e provata in un browser simulato (Chromium: telefono chiaro/scuro e schermo largo). **Non è stata provata su iPhone/Safari né su Android reali**, e dall'ambiente di lavoro **non ho potuto controllare il sito online** (indirizzo non raggiungibile da lì): la lista delle prove da fare a mano è in [`CHECKLIST-IPHONE.md`](CHECKLIST-IPHONE.md) («Registrazione avanzata» e «Analisi e esportazioni»).

Documenti collegati: piano e decisioni → [`MODALITA-AVANZATA-PIANO.md`](MODALITA-AVANZATA-PIANO.md) · formule e formati → [`STATISTICHE-AVANZATE.md`](STATISTICHE-AVANZATE.md) · dati → [`DATI.md`](DATI.md) · test → [`TEST.md`](TEST.md).

## 1. Cosa c'è

| Area | Cosa fa |
|---|---|
| **Scelta della modalità** | Nel modulo *Nuova partita*: «Registrazione: ⚡ Semplice · 🎯 Avanzata». Si può cambiare **anche a partita iniziata** (*Statistiche → Modifica dati partita*), senza perdere nessun evento. Se si passa ad avanzata a metà meta, il possesso già iniziato **resta non tracciato** (nessun passaggio inventato). |
| **Campo interattivo** | Campo SVG disegnato in metri veri (grass 100 × 37 m, end zone 18 m; beach 75 × 25 m, end zone 15 m, scelti dall'utente, vedi §6). Attacco verso destra, sinistra, alto o basso (solo visualizzazione). Misure e soglia *huck* (30 m) modificabili per partita. **Disco ricevuto nell'end zone avversaria = meta:** toccare il campo là dentro e poi chi ha preso il disco avvia subito il goal (nella propria end zone si passa normalmente). |
| **Registrazione dei passaggi** | Due tocchi, uno facoltativo: *punto sul campo* → *giocatore*. Senza toccare il campo si registra lo stesso, **senza posizione** (mai coordinate finte). «Chi ha il disco?» corregge a mano; «Non ricordo» per un ricevitore dimenticato; tipo di lancio (backhand, forehand…) facoltativo. Goal, turnover, difesa, errore avversario, pull e Callahan sono le azioni di sempre, ma **saltano le domande già note** e salvano la posizione. Solo la **nostra** squadra è tracciata. |
| **Correzioni** | «Annulla» toglie l'ultimo passaggio; in *Modifica meta* i passaggi si vedono, si correggono e se ne aggiunge uno mancante. |
| **Possessi e statistiche** | Possessi derivati (origine, esito, passaggi, durata solo se nota). Individuali: tocchi, riprese, ricezioni, drop, lanci (completati, incompleti, per drop), % completamento, precisione, % presa, uso, lunghezza e avanzamento medi, huck. Di squadra: lanci, tocchi, passaggi per possesso, conversione per origine, durate. **Ogni numero ha il suo «su quanti»**; senza dati si scrive «–», mai 0 %. |
| **Analisi sul campo** | Mappa di calore (7 tipi), play-by-play con riproduzione, confronto fra 2–4 giocatori (barre e radar, **nessun punteggio complessivo**). *Classifiche, rotazioni e gruppi di linea erano state costruite e sono state rimosse su richiesta (vedi `REGISTRO-PASSI.md`).* |
| **Esportazioni** | Scheda «📤 Esporta dati»: **CSV** di statistiche, eventi, passaggi (con posizioni e metri), possessi, e **JSON** strutturato; Excel italiano (`;`) o internazionale (`,`); formule neutralizzate. |
| **Affidabilità** | Funziona **senza rete**; i dati avanzati viaggiano in backup, ripristino, sincronizzazione e conflitti come tutto il resto; una partita in corso si ritrova dopo la chiusura dell'app; i campi avanzati malformati o ostili vengono ripuliti alla lettura. |

**La modalità semplice non è cambiata.** Le sue schermate sono identiche (baseline golden e screenshot dell'originale invariate), tranne **due cambi voluti**: la scelta «Registrazione» in *Nuova partita* e nei dati partita. Statistiche, punteggio, esito, possesso e break chance di una partita semplice sono **identici** con o senza dati avanzati (provato registrando la stessa partita nei due modi).

## 2. Cosa si è riusato

- **Lo stesso archivio**: stesso oggetto `S`, stesso `save()`, stesse copie automatiche e quarantena; **stessi** squadre, giocatori, eventi (tornei), partite e meta. Una partita avanzata è una partita di sempre con campi facoltativi in più.
- **Gli stessi eventi di sempre** (`goal`, `to`, `def`, `opp`, `pull`, `them`, `inj`): ricevono solo campi facoltativi (posizione, id, tempo). Gli unici eventi nuovi sono i passaggi `ps`. Per questo goal, assist, turnover e difese delle statistiche di sempre **non si ricontano**: restano quelli di `07-statistiche.js` (controllo incrociato fra i due livelli nei test).
- **Backup v2, importazione sicura, sincronizzazione**: nessun formato nuovo. Una partita = un documento online, come prima; il backup ha lo stesso formato e lo stesso controllo di integrità; la pulizia dell'importazione (`impClean`) protegge anche i campi nuovi.
- **Interfaccia**: stesse schede ripiegabili (`hdb`), stessi tasti e colori del tema (anche scuro e vetro), stessa *Modifica meta*, stesso gestore dei tocchi (`data-a`), stesso `saveFile` dei backup per i CSV.
- **Infrastruttura di test**: harness golden, screenshot, «test dei test», lint (con un controllo in più sui nomi duplicati fra moduli).

## 3. Modifiche ai dati («database»)

- **Supabase: nessuna modifica** (`schema.sql` e le sue regole sono invariati). Il documento di una partita contiene semplicemente i campi in più.
- **Versione dello schema locale (`SCHEMA`): invariata (3).** Nessuna migrazione: tutto è facoltativo e assente nelle partite semplici.
- Campi facoltativi aggiunti (dettaglio in [`DATI.md`](DATI.md)):
  - **partita**: `rec:'a'` (avanzata), `rv` (versione del formato), `sq` (contatore degli id evento), `fld:{L,W,Z}` (campo in metri), `hk` (soglia huck), `ty:1` (tipo di lancio attivo);
  - **meta**: `ra` (si registra in avanzato da questo evento), `rz` (si è tornati al semplice da questo evento);
  - **evento**: `q` (id progressivo), `d` (secondi dall'inizio meta), `c` (posizioni 0–1000 in base 36: arrivo, oppure partenza e arrivo), `f` (lanciatore, solo se non si ricava), `r` (ricevitore), `y` (tipo di lancio), `ic` (intercetto, previsto, non ancora chiesto dall'interfaccia); nuovo tipo `ps` (passaggio);
  - **squadra**: `lg` (gruppi di linea: `{id, k, name, p[]}`).
- **Compatibilità all'indietro:** le statistiche di sempre calcolate dalla versione vecchia su una partita avanzata sono **identiche** a quelle della stessa partita semplice (provato sul calcolo). La schermata di modifica della versione vecchia non conosce i passaggi (non provata): **aggiornare tutti i dispositivi prima di registrare partite avanzate**.
- **Peso:** 100 partite avanzate da 28 mete (id reali, ~160 passaggi a partita) pesano **circa 2,65 milioni di caratteri** in chiaro (165 per passaggio, tutto compreso) contro circa 1,5 milioni di semplici; **nell'archivio principale, oltre 1 milione di caratteri, le partite si salvano compresse (7 volte più corte: 0,38 milioni)**. Formato e rischi: `DATI.md` («Formato dell'archivio principale») e piano §14.6.

## 4. File principali

Nuovi moduli (`app/js/`): `27a-avanzata-modello` (campo, coordinate, possessi, lanci, controlli) · `05a-avanzata-stato` (disco adesso, cambio modalità) · `33a-avanzata-campo` (campo SVG e scheda Passaggi) · `33b-avanzata-azioni` (azioni `av_*`) · `27b-avanzata-statistiche` (contatori e formule) · `27c-avanzata-vista-statistiche` · `27d-avanzata-analisi` + `27e-avanzata-vista-analisi` (mappa, play-by-play, confronto, classifiche) · `27f-avanzata-rotazioni` · `27g-avanzata-esporta` (CSV/JSON) · `33c-analisi-azioni` (azioni `an_*`, riproduzione, esportazione) · `02c-archivio-compresso` (compressore, funzioni pure) · `css/13-avanzata.css`.
Ritoccati: `00a-stato`, `02a-archivio-base` (formato in chiaro o compresso dell'archivio principale), `03-stato-dati` (pulizia alla lettura), `06-regole-partita`, `08-vista-home`, `10-vista-nuova-partita`, `11-vista-partita`, `15-conferme-selettori`, `27-statistiche-avanzate`, `33-gestore-click`, `36-regole-modifica`, `37-vista-modifica`, `38-azioni-modifica`, `main.js`, `index.html`.
Test e strumenti: `tests/unit/avanzata-*.test.mjs` (7 file) e `tests/unit/archivio-compresso.test.mjs`, `tests/fixtures/avanzata.mjs`, scenari `s12`–`s15`, `tests/pwa`, `tests/security`, `tools/mutation-check-app.mjs`, `tools/lint-app.mjs`.

## 5. Test (tutto verde)

Ultima esecuzione completa (`node tests/run-all.mjs`, 271 s, macchina scarica): **tutto verde**. (Lanciata insieme al test dei test, che carica molto la macchina, la stessa suite ha dato due falsi allarmi di sola velocità: un limite di tempo e uno screenshot con sfocatura; rieseguita da sola passa. I limiti di tempo sono larghi apposta.)

| Livello | Esito |
|---|---|
| Controllo statico (65 moduli) | nessun errore (7 avvisi di codice non usato, tutti in file di prima) |
| Unitari | **318 test**, 315 per l'app, 0 falliti (3 valgono solo per l'originale e si saltano); di cui **8 file** sulla modalità avanzata e sull'archivio: modello, flusso dal vivo, statistiche, analisi, rotazioni, esportazioni, affidabilità, archivio compresso |
| Scenari nel browser (golden master) | **15 scenari** (4 solo app), **171/171 azioni** dell'interfaccia toccate; la modalità semplice resta identica alla baseline dell'originale, tranne le differenze approvate con motivo (`baseline/APPROVAZIONI.md`) |
| Screenshot | 99 immagini (telefono chiaro/scuro e schermo largo), tutte uguali entro la tolleranza di sfocatura |
| PWA | 81 controlli, **compresa una partita avanzata registrata e ritrovata senza rete** |
| Sicurezza | 20 controlli: file ostili con campi avanzati (anche in una partita in corso) e gruppi di linea ostili; nessun elemento iniettato, la Content-Security-Policy tiene |
| Schema SQL, barra, vetro | invariati e verdi (nessuna modifica) |
| «Test dei test» | **274 difetti** introdotti uno alla volta nel codice (formule, denominatori, formati, copie dei dati, nome del file, compressore e formato dell'archivio…): **tutti rilevati** (273 nella corsa completa; l'ultimo aveva un testo da modificare ambiguo, corretto e riprovato da solo) |

Prove dell'archivio compresso: compressore (andata e ritorno su 1500 testi casuali, testi rovinati, flusso scritto a mano, tetto sull'uscita), formato in chiaro identico sotto soglia, riavvio con partita in corso, dati rovinati mai sovrascritti, **300 partite avanzate dentro un limite simulato di 2,6 milioni di caratteri** (in chiaro: 8 milioni), e uno scenario in Chromium (`s15`) con 48 partite che si salvano compresse, si rileggono dopo il ricaricamento, si modificano e restano con la meta in corso.

Prove di affidabilità specifiche: backup → ripristino identico (eventi, posizioni, gruppi, statistiche); file ritoccato rifiutato; file ostile ripulito senza perdere la partita; riavvio a metà meta; memoria piena senza perdere i dati in memoria; conflitto fra due dispositivi (vince la più recente, l'altra versione resta in una copia di sicurezza); **100 partite avanzate**: 16 034 passaggi, archivio 2,65 MB, lettura 0,1 s, statistiche 0,1 s, analisi 0,13 s, esportazione di tutti i passaggi 0,26 s (su questa macchina di prova, non su un telefono).

Cosa **non** è stato provato (e non si può dire provato): iPhone/Safari reali, Android reale, uso a bordo campo con il dito (velocità, una mano), carichi di anni di dati reali. Per correttezza: **nessun dato reale è stato letto**, solo dati sintetici.

## 6. Limiti e punti aperti

1. **Spazio — risolto con la compressione** (decisione presa insieme: restare nel `localStorage` e comprimere, §14.6 del piano). Il limite resta ~5 MB (forse ~2,5 milioni di caratteri su Safari), ma con la compressione 100 partite avanzate occupano 0,38 milioni di caratteri e ne stanno circa 700 sotto 2,6 milioni. **Da provare su un telefono vero**: tempo del primo salvataggio sopra soglia (una tantum, ~2 s su 100 partite nelle prove) e della riapertura. Resta l'avviso di memoria piena di sempre; un avviso dedicato non è stato aggiunto (non serve finché i numeri restano questi).
2. **Beach**: **75 × 25 m** (scelti dall'utente). L'**end zone di 15 m** è una mia scelta, coerente con un documento di USA Ultimate (campo 82 × 27 yard, end zone 16 yard ≈ 14,6 m; conversione mia): **non è verificata sul regolamento WFDF** (i PDF del regolamento non erano raggiungibili). L'end zone serve a colorare il campo, a classificare le zone e a riconoscere la **meta** (un disco ricevuto nell'end zone che attacchiamo è un goal, non un passaggio); non cambia distanze né huck, e si modifica per partita («Modifica dati partita»).
3. **Definizioni nostre**: *tocco*, *uso*, *precisione*, *% presa*, *huck ≥ 30 m* non hanno una definizione pubblica uguale per tutti: sono scritte in `STATISTICHE-AVANZATE.md` e si cambiano in un punto solo. **Da confermare.**
4. **Intercetti**: il campo `ic` esiste ma l'interfaccia non lo chiede (i blocchi e le difese sono quelli di sempre).
5. **Gruppi di linea**: nome automatico («Attacco 1»), non rinominabili; ruolo attacco/difesa/swing **derivato** dalle mete, non impostabile.
6. **PDF**: i PDF di sempre non includono i dati dei passaggi né il campo disegnato; per quelli ci sono CSV e JSON.
7. **Solo la nostra squadra** è tracciata (come richiesto): nessuna statistica sui passaggi avversari.
8. **Le mete già registrate in semplice** non hanno passaggi e non si possono «ricostruire»: le statistiche dei passaggi le escludono e lo dicono (copertura).
9. **Dispositivi con la versione vecchia** non mostrano né modificano i passaggi (vedi §3); inoltre, con l'archivio compresso (oltre 1 milione di caratteri) una versione precedente lo tratterebbe come «dati illeggibili» e proporrebbe la copia in IndexedDB (che è in chiaro): nessuna perdita, ma conviene aggiornare tutti i dispositivi insieme.
10. **Riproduzione del play-by-play**: un passo ogni 0,9 s, non un'animazione fluida (scelta di affidabilità).

## 7. Cosa devi fare tu (a mano)

1. **Provare su un telefono vero** la lista «Registrazione avanzata» e «Analisi e esportazioni» di [`CHECKLIST-IPHONE.md`](CHECKLIST-IPHONE.md), meglio in una partita di allenamento (campo, velocità con una mano, foglio di condivisione dei CSV, modalità aereo).
2. **Decidere**: le definizioni delle statistiche (§6.3). Le misure del beach sono decise (§6.2) e lo spazio è risolto con la compressione (§6.1): resta da provare su un telefono.
3. **Dirmi di unire e pubblicare**: non lo faccio da solo. La pubblicazione resta `npm run publish:pages` dopo il tuo ok esplicito; subito dopo aggiornare tutti i dispositivi (§3).
4. Dopo la pubblicazione, controllare dal telefono che la versione mostrata in *Impostazioni → Salvataggio* sia quella nuova.

## 8. Consigli di UI/UX

- **Prima prova sul campo, poi rifinitura**: la velocità del doppio tocco (punto → giocatore) è la cosa che conta di più e solo un uso vero la misura. Se risulta lenta: precompilare il giocatore più probabile, o rendere il campo più basso per lasciare più spazio ai pulsanti.
- **Cominciare dalle mete in attacco**: sono quelle in cui la registrazione passaggio per passaggio rende di più; il passaggio a semplice a metà meta è lì proprio per i momenti concitati.
- **Dire sempre «su quanti»**: la fiducia nelle statistiche dipende dal vedere quante mete e quanti lanci le sostengono; non togliere le scritte di copertura.
- **Un solo gesto per le analisi**: oggi le schede sono chiuse finché non si aprono (per non allungare la pagina). Se le usi spesso a fine partita, valuta di ricordare l'ultima scheda aperta.
- **Rinominare i gruppi di linea** e un avviso di spazio dedicato sono i due ritocchi più utili se l'uso reale li chiede.
