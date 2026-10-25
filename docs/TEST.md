# Test

L'obiettivo è poter **sviluppare senza cambiare per sbaglio ciò che l'app fa o come appare**, e sapere che i test se ne accorgerebbero. Tutto parte dall'**originale congelato** (`original/`): il suo comportamento è il riferimento, e ogni differenza dell'app dall'originale deve essere voluta, dichiarata e approvata.

Dettagli tecnici del harness: [`tests/README.md`](../tests/README.md).

## 1. Cosa c'è (tutto parte con `npm test`, ~2 minuti)

| Livello | Cosa prova | Comando | Stato attuale |
|---|---|---|---|
| **Controllo statico e struttura dei moduli** | Per ogni modulo: nomi non definiti o ridefiniti, assegnazioni a nomi importati (ESLint); importazioni che puntano a nomi realmente esportati; **nessuna istruzione eseguibile al primo livello**; tutti i moduli raggiunti da `main.js`; ogni `initNN()` chiamata una volta e nell'ordine dei file | `node tools/lint-app.mjs` | nessun errore (63 moduli; controlla anche che i nomi di primo livello siano unici fra i moduli) |
| **Unitari** | Logica e numeri: statistiche per giocatore e squadra, regole di gioco, aggregati, formati, testi, archivio, copie, backup/importazione, sincronizzazione, **modello, flusso dal vivo e statistiche della registrazione avanzata** (numeri calcolati a mano, denominatori, somma fra partite, schede, mappe di calore, play-by-play, confronto, classifiche, rotazioni e gruppi di linea, **esportazioni CSV/JSON**, **affidabilità** (backup e ripristino, file ostile, riavvio a metà meta, conflitto fra due dispositivi, 100 partite avanzate con tempi e peso), campo, coordinate, huck, possessi, catena dei passaggi, posizioni di solo arrivo, portatore del disco, goal e turnover con portatore noto, cambio di modalità, annulla e modifica, misure del campo, tipo di lancio, nessuna collisione con gli eventi di prima, modalità semplice invariata, confronto fra livelli, spazio) | `npm run test:unit` | 304 test (301 per l'app; 3 valgono solo per l'originale e vengono saltati) |
| **Scenari nel browser («golden master»)** | Interazioni complete in Chromium: confronta l'HTML di ogni passo, i file generati e lo stato salvato con la baseline | `npm run test:golden` | 14 scenari (11 + 3 sulla registrazione avanzata, solo app), **tutte le 171 azioni dell'interfaccia** toccate |
| **Screenshot** | Aspetto: telefono chiaro/scuro e schermo largo, con tolleranza per la sfocatura | `npm run test:visual` | 99 immagini (75 + 24 sulla registrazione avanzata, solo app) |
| **PWA** | Il sito pubblicabile (`dist/`) sotto un sottopercorso: manifest, icone, installabilità, precache, **uso con la rete spenta**, aggiornamento senza perdere dati, versione visibile, configurazione di produzione | `npm run test:pwa` | 81 controlli (compresa una partita avanzata registrata e ritrovata **senza rete**) |
| **Sicurezza** | Backup malevoli importati (con partite avanzate, anche in corso, e gruppi di linea ostili) e tutte le schermate principali percorse, comprese le analisi e l'esportazione della modalità avanzata (nessun elemento iniettato); la Content-Security-Policy ferma gli script; la password non resta da nessuna parte | `npm run test:security` | 20 controlli |
| **Barra delle schede** | Gesti veri sulla barra in basso, con mouse e con tocco (anche con «Riduci movimento»): tocco semplice, **premi e trascina** (il vetro si solleva e segue il dito, la scheda sotto il dito si evidenzia, al rilascio si va lì), tremolio sotto soglia, interruzione, rilascio oltre il bordo | `npm run test:barra` | 37 controlli |
| **Vetro liquido** | Chromium: scelta del livello (`refract`/`css`/`solid`, `?vetro=`, «riduci trasparenza» anche a caldo); barra: filtro SVG (3 passate con aberrazione cromatica, mappa grande quanto la barra, ricalcolata quando cambia), **allineamento della lente** misurato sui pixel, ombra gemella, nessun `url()` nei fogli di stile; **pannelli, avviso, menu contestuale, intestazioni, controlli flottanti e pulsanti principali** aperti davvero nell'app: materiale presente, superfici piene con `solid`, «riduci trasparenza» e «aumenta contrasto», nessuna sfocatura inutile quando la superficie è piena, pulsanti disattivati invariati | `npm run test:vetro` | 47 controlli (difetti introdotti a mano: ombra esterna sulla barra, mappa spostata di 3 px, `url()` nello stile del pannello: rilevati; più due difetti trovati dalla prova stessa durante la scrittura) |
| **Schema SQL** | Lo schema Supabase su un Postgres vero in-process (PGlite): regole per utente, «vince la modifica più recente», lapidi, limiti; viste di lettura per il proprietario (`lettura-admin.sql`) e il fatto che gli utenti non possano usarle; funzione `ping` del controllo settimanale | `npm run test:sql` | 42 controlli |
| **«Test dei test» sul codice nuovo** | Inserisce un difetto alla volta in una copia di `app/` (blocco dei salvataggi, quarantena, copie, pulizia degli id, checksum, sincronizzazione, password…) e verifica che i test unitari lo vedano | `npm run test:mutation-app` | 244 difetti (46 + 198 sulla registrazione avanzata, di cui 56 sulle esportazioni e sui gruppi), tutti rilevati (243 nella corsa completa; l'ultimo, verificato a parte) |
| **«Test dei test» sull'originale** | Come sopra ma sull'originale, per scenari e screenshot (formule, regole, testi, CSS) | `npm run test:mutation` | 14 difetti (~15 minuti, non fa parte di `npm test`) |

**Fuori da `npm test`:** `node tools/prova-aggiornamento.mjs --from=<commit>` prova il percorso reale di un aggiornamento (PWA con la versione di quel commit → arriva la versione attuale → riapertura senza rete → dati identici, versione nuova mostrata); si usa prima di pubblicare cambiamenti grandi. Provato per la Fase 7 con `--from=b33a221` (ultima versione classica): riuscito.

`npm run test:quick` salta gli screenshot. Prima di ogni pubblicazione: **`npm test` tutto verde**.

## 2. Le due baseline e le approvazioni

- **`tests/golden/baseline-originale/`** e **`tests/visual/baseline-originale/`**: **congelate**, generate dall'originale. Non si rigenerano (solo `--target=original`, mai dall'app). Servono di riferimento fisso e al «test dei test» sull'originale.
- **`tests/golden/baseline/`** e **`tests/visual/baseline/`**: quelle **dell'app**. Partono uguali all'originale e cambiano solo con una **approvazione con motivo**:
  ```
  node tests/golden/run.mjs --target=app --summary                    # vedi tutte le righe cambiate, raggruppate
  node tests/golden/run.mjs --target=app --update --approve="motivo"  # accetta e registra
  node tests/visual/run.mjs --target=app --update --approve="motivo"
  ```
  Ogni approvazione finisce in `baseline/APPROVAZIONI.md` (data, motivo, quali istantanee). **Senza `--approve` l'aggiornamento è rifiutato.** Leggere quel file dice, in ordine, ogni differenza voluta rispetto all'originale.
- **Prima di approvare guarda sempre il riepilogo:** se le righe cambiate sono solo quelle che ti aspetti, approva; altrimenti hai trovato un errore.
- Il vecchio controllo «`app/` = originale diviso, tranne le modifiche dichiarate» (`verify-split`) è stato **ritirato con la Fase 7**: dopo la conversione in moduli i file non coincidono più testualmente con l'originale. Ora la prova che nulla è cambiato sono le baseline: gli scenari e gli screenshot dell'app devono restare **identici** a quelli dell'originale, a meno di approvazioni con motivo.

## 3. Come funzionano i livelli principali

**Unitari** (`tests/unit/`): `helpers/load-original.mjs` carica il JavaScript in un ambiente isolato di Node (`node:vm`) con un DOM finto, senza avviare l'interfaccia. Per l'app a moduli costruisce **un solo script**: toglie `import`/`export` e concatena i moduli nell'ordine in cui il browser li valuterebbe (visita in profondità da `main.js`), poi chiama le `initNN()` di `main.js` tranne il primo disegno (`init40`) e il service worker (`init41`); le chiavi di `UI` e `SYS` sono esposte anche come nomi globali, così le prove scrivono `ev('SHEET')` o `ev("PER='all'")` come prima. Il caricamento a moduli vero (importazioni, ordine) lo provano gli scenari nel browser. `APP_TARGET=app` (predefinito per `npm test`) prova l'app, `APP_TARGET=original` l'originale: **gli stessi test di calcolo girano sui due**, e dove l'app cambia di proposito il test è marcato «solo app» o «solo originale». Opzioni utili di `loadApp`: `state`, `raw` (archivio illeggibile), `legacy`, `preStore`, `storageThrows`, `globals` (es. `FSC_SYNC`), `target`. Dati di prova: `tests/fixtures/builders.mjs`.

**Scenari** (`tests/golden/`): `lib/harness.mjs` pilota l'app in Chromium in modo **deterministico**: orologio finto e sospeso (i timer avanzano solo con `h.tick()`), `Math.random` a seme fisso, movimento ridotto, cattura dei file salvati (PDF, backup), conteggio delle azioni toccate. `h.snap('nome')` fotografa HTML di schermata, barra, avvisi, menu e stato di scorrimento. Scorciatoia `h.settings()`: va alle impostazioni (nell'app la scheda «Impostazioni»; nell'originale congelato le card stavano in Squadra). Opzioni di uno scenario: `seed`/`seedRaw`/`seedLegacy` (archivio iniziale), `storageFails`, `shareMode`, `colorScheme`, `idb: true` (IndexedDB vero, di norma spento), `sync: true` (servizio online finto), `appOnly: true`.

**Strumentazione per le prove nel browser** (`tools/instrument.mjs`): con i moduli ES nessun nome è globale, ma gli scenari ispezionano e pilotano l'app (`S`, `render()`, `ARCH`, `SHEET = …`, `cloud`). Il server di prova (solo nei test, `startServer(…, { instrument })`) aggiunge in coda a `js/main.js` un blocco che, se `window.__FSC_DEBUG__` è vero (lo imposta il harness), espone su `window` tutti i nomi dei moduli (anche quelli non esportati: li rende esportabili al volo) e le chiavi di `UI` e `SYS` (lettura e scrittura); avvolge anche `impFiles`, `impApply`, `archLoadJson` e `archRestore` (operazioni avviate da un tocco che finiscono in tempo reale) per contare quelle in corso in `__pending`: dopo ogni azione il harness aspetta che finiscano. Il file su disco e il sito pubblicato **non cambiano**. La prova PWA, che serve il sito costruito (`dist/`) com'è, **non** usa la strumentazione (legge i dati da `localStorage`); scenari, screenshot e sicurezza passano dal harness e la usano.

**Servizio online finto** (`tests/helpers/fake-supabase.mjs`): stessi indirizzi e stesse regole di Supabase + `schema.sql` (accesso con password e con codice, rinnovo del token, `docs`, `put_docs`). Si possono simulare assenza di rete, errori 401/429/500, sessioni scadute o revocate, orologio, e fare qualcosa «mentre una richiesta è in corso» (`fake.hook`). Nei test unitari si collega a due «dispositivi» (due app caricate in Node); negli scenari le richieste vere del browser vengono intercettate con `page.route`. **I test non parlano mai col servizio vero**: il harness e il caricatore impostano `FSC_SYNC` vuoto (o finto).

**PWA** (`tests/pwa/run.mjs`): costruisce `dist/` e lo serve sotto un sottopercorso e con un profilo «stile Cloudflare» (`/index.html` reindirizza a `/`). La rete si spegne facendo **cadere le connessioni del server** (l'opzione «offline» di Playwright non ferma le richieste del service worker: con quella, il test passava a vuoto).

## 4. Lezioni (errori reali trovati dai test o dalla loro costruzione)

- **Un test che passa può essere vuoto.** Per questo esistono i «test dei test»: al primo giro ne sfuggivano diversi (una soglia, regole CSS sovrascritte, test troppo deboli) e sono stati rinforzati.
- **Orologio finto:** con `Date.now()` fisso due modifiche hanno la stessa data e la sincronizzazione non le distingue: gli scenari con più dispositivi avanzano il tempo (`setFixedTime`) prima di ogni modifica.
- **Asincrono in tempo reale vs orologio finto:** le operazioni asincrone dell'app (importazione, IndexedDB, rete) non rispettano l'orologio finto. Il harness aspetta in tempo reale (`h.quiet()`, `h.until(espressione)`) **prima** di far avanzare l'orologio; senza, un cronometro mostrato poteva cambiare di un secondo a seconda della velocità del computer (provato con 12 esecuzioni in parallelo).
- **Ricaricare la pagina perde file e azioni catturati:** chiamare `h.harvest()` prima di `page.reload()` (lo fa già `h.reset()`).
- **IndexedDB spento di norma** (`idb:false`) per non rendere gli scenari dipendenti dai tempi; gli scenari che lo provano lo accendono.
- **Gli screenshot hanno una piccola tolleranza** (la sfocatura «vetro» non è identica bit a bit): fino allo 0,05% di pixel con scarto visibile.
- **La CSP vale anche per i test:** un `fetch` verso `blob:` è vietato dalla `connect-src`; il harness ricorda i `Blob` quando creano l'indirizzo invece di rileggerli.
- **Un unico errore ha fatto fallire l'avvio** («APPVER is not defined» se l'app si apre sulla scheda Squadra): l'ordine di caricamento degli script è una fonte di errori che solo i test nel browser vedono.
- **Moduli: l'ordine di valutazione dipende dai dati.** Nella prima conversione l'app si apriva bene con l'archivio vuoto ma falliva con dati salvati («Cannot access 'sc' before initialization»: un'istruzione del primo livello partiva prima che un altro modulo avesse inizializzato le sue costanti). Per questo ora **nessun modulo ha istruzioni al primo livello** e l'avvio sta in `initNN()` (controllato da `lint-app`). Un test unitario ha poi trovato `preV` (versione dei dati) calcolata prima della lettura dei dati: lezione, provare sempre l'avvio anche con dati veri (sintetici).
- **Un test che passa 100 volte può fallire alla 101ª sotto carico.** Aggiungendo la scheda Impostazioni, lo scenario `s9` ha fallito una volta su una dozzina di esecuzioni: dopo «Ripristina» da una copia l'istantanea usciva a metà (rosa vuota, archivio «non pronto») perché il ripristino è asincrono in tempo reale e non era contato. Riprodotto lanciando lo scenario 36 volte con 6 processi in parallelo (era già presente sul commit precedente, 2 volte su 36); corretto contando `archRestore`/`archLoadJson` in `__pending` e facendo aspettare `ARCH.ready` negli scenari; dopo: 0 fallimenti su 60 esecuzioni sotto carico e 6 suite complete in parallelo tutte verdi. Per cercare questi difetti: `seq 1 36 | xargs -P 6 -I{} node tests/golden/run.mjs --target=app --scenario=<nome>`.
- **ESLint salta in silenzio i file fuori dalla sua cartella di lavoro:** provando `lint-app` su copie con difetti dava «nessun errore» perché non leggeva nulla; ora usa `cwd` = la cartella dell'app e il controllo è stato verificato con difetti introdotti apposta (nome non importato, importazione di un nome non esportato, istruzione al primo livello, `initNN` non chiamata, assegnazione a un nome importato).

## 5. Cosa i test NON provano

- **Safari/WebKit e iOS reali** (solo Chromium con profilo telefono; vale anche per il caricamento a moduli): per questo c'è [`CHECKLIST-IPHONE.md`](CHECKLIST-IPHONE.md), da eseguire a mano. IndexedDB, archiviazione persistente, foglio di condivisione e Content-Security-Policy su Safari sono verificati solo dall'uso.
- **Il servizio Supabase vero** (rete bloccata dall'ambiente di sviluppo): lo schema è provato su Postgres, il protocollo sul servizio finto; la prima prova vera è dell'utente.
- **Due schede aperte insieme** sullo stesso archivio (si sovrascrivono a vicenda: vale da sempre; da PWA installata la scheda è una).
- **Prestazioni** con archivi molto grandi.

## 6. Aggiungere un test

| Cosa hai aggiunto | Quale test scrivere |
|---|---|
| Un calcolo o una regola | Unitario con numeri calcolati **a mano**, non con la funzione stessa |
| Una schermata o un tocco | Passo in uno scenario golden (e uno screenshot se cambia l'aspetto) |
| Un nuovo modulo (file in `js/`) | Nessuno obbligo di scriverne uno per la struttura: `lint-app` controlla importazioni, istruzioni al primo livello e `initNN()` in `main.js` |
| Una nuova azione `data-a` | Nessuno obbligo di scrivere l'elenco: **il test di copertura la richiede** (fallisce finché nessuno scenario la tocca) |
| Dati in ingresso (file, rete) | Caso sano + casi malevoli nel test unitario e, se tocca l'HTML, nella prova di iniezione |
| Salvataggio, importazione, sincronizzazione | Test unitario con il servizio finto e un difetto simulato in `tools/mutation-check-app.mjs` |
| Una modifica dello schema SQL | Nuovo controllo in `tests/sql/run.mjs` |
