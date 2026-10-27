# Registro dei passi

Ogni passo è un commit sul ramo `sviluppo`. I tag git si creano in locale ma l'ambiente di sviluppo non riesce a pubblicarli su GitHub: per questo gli hash dei checkpoint sono annotati qui.

| Passo | Commit | Stato |
|---|---|---|
| Originale congelato + piano | `44d8575` (tag locale `v0-originale`) | ✅ su GitHub (`main`) |
| Fase 0 — rete di sicurezza | vedi `git log` (commit "Fase 0") | ✅ completata: 71 test unitari, 7 scenari golden (126/126 azioni), 42 screenshot, 14 difetti introdotti rilevati |
| Fase 1 — divisione in file | vedi `git log` (commit "Fase 1") | ✅ `app/` = originale riga per riga (`node tools/verify-split.mjs`); suite completa identica sul target `app` |
| Fase 2 — stacco dagli Artifacts | vedi `git log` (commit "Fase 2") | ✅ `saveFile()` al posto di `window.claude.downloads`; rimossi `db`/`user` (`initDb`/`pushAll`); 5 file modificati + 1 nuovo, CSS invariato (`node tools/verify-split.mjs`); differenze approvate in `tests/golden/baseline/APPROVAZIONI.md` |
| Fase 4 — PWA installabile e offline | vedi `git log` (commit "Fase 4") | ✅ manifest, icone, meta iOS, service worker con precache, `dist/` + pubblicazione su `gh-pages`; 44 controlli PWA (offline vero, aggiornamento, installabilità). **Da provare su iPhone reale**: `docs/PUBBLICAZIONE.md` + `docs/CHECKLIST-IPHONE.md` |
| Fase 3 — persistenza affidabile | vedi `git log` (commit "Fase 3") | ✅ 3.1 archivio illeggibile mai sovrascritto + schema versionato; 3.2 copie automatiche (IndexedDB) con elenco e ripristino; 3.3 backup v2 e importazione sicura (Unisci / Ripristina tutto); 3.4 memoria piena, archiviazione protetta, ultimo backup. 127 unitari, 10 scenari golden (138/138 azioni), 57 screenshot, 28 difetti introdotti nel codice nuovo rilevati. **Da provare su iPhone** (`docs/CHECKLIST-IPHONE.md`) |
| Fase 6 — sincronizzazione online | vedi `git log` (commit "Fase 6") | ✅ **provata dall'utente con il progetto Supabase vero: «mi va la sincronizzazione»**. Collegato a `https://wwuatqlifrjzhpdtuqaj.supabase.co`, accesso con email e password |
| Fase 5 — migrazione dei dati veri | `docs/MIGRAZIONE-DATI.md` | ✅ **fatta dall'utente** (backup dall'Artifact importato nell'app installata). Il confronto numero per numero dei dati Generali lo ha fatto l'utente; non ho mai letto i dati veri |
| Fase 7 — moduli ES | vedi `git log` (commit "Fase 7") | ✅ fatta **su richiesta esplicita dell'utente** (prima era stata rinviata); conversione meccanica, `npm test` verde con baseline identiche. **Pubblicata** (versione `a43ae570c17a`, commit `94f3988` su `gh-pages`) su richiesta dell'utente; **da provare su iPhone reale** (`docs/CHECKLIST-IPHONE.md`, sezione «Moduli ES») |
| Fase 8 — documentazione finale | vedi `git log` (commit "Fase 8") | ✅ `README.md`, `docs/ARCHITETTURA.md`, `docs/DATI.md`, `docs/TEST.md`; `npm test` è il comando unico (~2 minuti) |

## Fase 2 in dettaglio

**Cosa è cambiato per l'utente** (tutto il resto è identico, verificato dai test):
- *PDF e backup* si salvano con il foglio di condivisione di sistema (su iPhone: Salva su File → iCloud Drive, AirDrop, …); dove non c'è, download normale. Messaggi: «PDF pronto ✓» / «Backup pronto ✓» (prima «…salvato ✓», che non si può più garantire) e «Download annullato».
- *Tab Squadra → Salvataggio*: il testo di stato è «Dati salvati sul telefono» (prima, fuori dagli Artifacts, aggiungeva «· online non attivo (…)»). **Salva ora** salva sul telefono e lo conferma; **Riprova online** avvisa che la sincronizzazione non è ancora disponibile (torna utile nella Fase 6).
- Niente più chiamate a `window.claude`: l'app non dipende dagli Artifacts.

**Da verificare su iPhone reale (Fase 4)** — non provabile da qui:
1. `canShare()` per file JSON: se Safari lo rifiuta si riprova come testo semplice (nome `.json` invariato); se rifiuta anche quello, si scarica.
2. Il foglio di condivisione deve partire dentro il tocco: `saveFile()` è chiamata in modo sincrono, ma una generazione PDF molto lunga potrebbe far scadere il gesto (in quel caso c'è il ripiego sul download).
3. In modalità «schermata Home» un download via `<a download>` potrebbe comportarsi diversamente da Safari.
4. «Salva su File» mostra iCloud Drive e conserva il nome `.json`/`.pdf`.

**Involucro dell'Artifact (non replicato di proposito).** Fuori dagli Artifacts la pagina non aggiunge più il reset dell'involucro (`font:14px`, `body{background:#fff}`, `img{max-width:100%}`, regola `[hidden]`): il CSS dell'app definisce già tutto questo o non lo usa (verificato: nessun uso di `hidden`/`<img>`). Unica eccezione da verificare su iPhone: l'involucro aggiungeva `padding-top/bottom: env(safe-area-inset-*)` su `:root`, mentre l'app gestisce già le aree sicure nel proprio `body`: replicarlo rischierebbe un doppio margine. Controllo B1 nella checklist iPhone (Fase 4); `<title>` e icona si sistemano nella Fase 4.

## Fase 4 in dettaglio

- **Nome/icona:** «Frisbee Stats», disco dell'app su verde `#0c7a55` (180 per iOS, 192/512, maskable per Android).
- **Barra di stato iOS:** stile `default` (testo sempre leggibile, content sotto la barra). L'alternativa `black-translucent` dà un look a tutto schermo ma il testo della barra può risultare invisibile su sfondo chiaro: da decidere dopo la prova (voce in checklist).
- **Aggiornamenti:** il service worker precarica tutti i file con versione = hash dei contenuti; la nuova versione arriva alla riapertura successiva a quella in cui viene scaricata; le vecchie cache vengono eliminate. Nessuna interfaccia nuova (D8).
- **Registrazione solo su https o localhost**; in sviluppo (`app/` servita direttamente) il service worker non memorizza nulla.
- **Lezione dai test:** la simulazione «offline» di Playwright non ferma le richieste del service worker; il test ora spegne la rete facendo cadere le connessioni del server, ed è stato verificato introducendo 3 difetti (cache ignorata, file non precaricato, vecchia cache non eliminata).
- **Non verificabile qui:** WebKit/Safari reali (solo Chromium con profilo iPhone/Pixel).

**Pubblicazione:** Cloudflare Workers (Static Assets) dal ramo `gh-pages` del repository privato → https://frisbee-stats-coach.ale-spiritigliozzi.workers.dev (build riuscito). Intestazioni e comportamento sul server reale non verificati da questa sessione (la rete li blocca).

## Fase 4 — esito della prova su iPhone

Prova fatta dall'utente sull'app pubblicata su Cloudflare (installata dalla schermata Home): «funziona, non ci sono problemi». I singoli punti di `docs/CHECKLIST-IPHONE.md` non sono stati annotati uno per uno.

## Fase 3 in dettaglio

### 3.1 — Archivio illeggibile e versione dello schema (fatto)

**Problema risolto (A1):** se `ult-stats2` conteneva un JSON non valido (scrittura interrotta, memoria piena…), l'originale lo ignorava e al primo salvataggio lo **sovrascriveva** con un archivio vuoto: dati persi senza avvisi.

**Cosa fa ora l'app:**
- All'avvio legge l'archivio con `storedRead()` (stati: `none`, `ok`, `corrupt`, `unavailable`). Un valore non leggibile — o leggibile ma non un oggetto (`5`, `null`, lista, testo) — è `corrupt`.
- Se è `corrupt`: copia in una chiave a parte `ult-stats2.corrupt-<impronta>` (idempotente: riaprire l'app non crea doppioni), **blocca ogni salvataggio** (`SAVELOCK`) e mostra il foglio «Dati non leggibili» (stesso stile dei fogli di conferma): *Ricomincia da zero* oppure *Salva copia dei dati illeggibili* (file con i byte originali). Il foglio non si chiude toccando fuori: la scelta è obbligata.
- «Ricomincia da zero» riabilita il salvataggio e scrive subito un archivio valido; la copia messa da parte resta.
- **Versione dello schema** (`schema: 3`): prima di aggiornare dati di versione precedente (senza `schema`) si conserva la copia grezza in `ult-stats2.premig-v<n>` (n = 1 senza `tmv`, 2 con `tmv`). Si fa una sola volta e solo se ci sono dati.
- Salva ora, con il blocco attivo, spiega perché non salva.

**File:** nuovi `app/js/02a-archivio-base.js` (lettura protetta, quarantena, `persistLocal`) e `app/js/36a-archivio-pannelli.js` (foglio e azioni); modificati 03, 05, 32, 33, 35, 39 (dichiarati in `tools/modifiche-consentite.json`).

**Test:** 20 nuovi test unitari (`tests/unit/archivio.test.mjs`); S5 riscritto per l'app (l'originale resta la prova del difetto); `schema:3` approvato nello stato finale di tutti gli scenari; 3 nuovi screenshot («dati non leggibili», chiaro/scuro/largo). Suite completa verde.

**Errore trovato dai test lungo la strada:** l'etichetta della copia di sicurezza veniva calcolata dopo la migrazione `tmv` e risultava sempre «v2»; ora la versione si legge prima di qualunque migrazione.

### 3.2 — Copie automatiche nel browser (IndexedDB) (fatto)

**A cosa serve:** l'archivio principale resta `localStorage`; accanto c'è una seconda copia indipendente. Protegge da: archivio rovinato o sparito (la copia si propone da sola), errori dell'utente (ripristino di una copia precedente), importazioni sbagliate (prima di ogni ripristino si salva lo stato attuale).

**Cosa fa:**
- **Ultimo salvataggio** (`kv/current`): riscritto 1,5 s dopo un salvataggio (raggruppa i tocchi) e subito quando la pagina passa in secondo piano; si scrive solo se il contenuto è cambiato; **uno stato vuoto non sostituisce mai uno con dati**.
- **Copie automatiche:** «Inizio sessione» (a ogni apertura, se i dati sono cambiati: ultime 5), «Copia del giorno» (una al giorno: ultime 14), copie «di sicurezza» prima di ripristinare / ripartire da zero (ultime 10, non scadono con la routine). Tetto di spazio 40 MB: superato, si tolgono le automatiche più vecchie (mai la nuova, mai quelle di sicurezza); se il browser dice «spazio pieno» se ne libera una e si riprova.
- **Integrità:** ogni copia porta un'impronta (cyrb53); una copia alterata viene scartata e si passa alla successiva integra.
- **Recupero all'avvio:** se l'archivio del telefono è illeggibile **o vuoto** ma c'è una copia, il foglio la propone («Ripristina la copia automatica» / «Ho trovato una copia dei tuoi dati»). Finché non si sceglie non si scrive nulla, né sul telefono né nella copia. «Parti da zero» tiene comunque la copia fra quelle di sicurezza.
- **UI (approvata, D3):** un solo bottone nuovo, «Copie automatiche», nella card *Salvataggio* della tab Squadra (icona cronologia, a tutta larghezza sotto i quattro esistenti). Apre un elenco (data/ora, tipo, n. partite e giocatori); toccando una voce si chiede conferma; «Ripristina» sostituisce i dati (restano il nome/logo del PDF e la schermata Partite) dopo aver salvato lo stato attuale come copia di sicurezza. Stile dei fogli di conferma esistenti, nessun CSS nuovo se non `.grid.g1`.
- **Senza IndexedDB** (navigazione privata, browser vecchi): l'app funziona come prima; l'elenco dice che le copie non sono disponibili.

**File:** nuovo `app/js/02b-archivio-copie.js` (contenitore `ARCHDB`, fila delle operazioni, copie, recupero); `36a-archivio-pannelli.js` esteso (fogli `rcvi`, `snaps`, `snapq`, ripristino `archRestore`/`adoptState`); `34` ha `lsRebuild()` e il bottone; `05` chiama `archSched()` a ogni salvataggio; `40` avvia `archBoot()` dopo il primo disegno; icona `hist` in `30`. Nuovo `css/14-archivio.css`.

**Test:** 15 unitari con un contenitore in memoria (`tests/unit/copie.test.mjs`: conservazione, integrità, recupero, spazio pieno, tetto, ripristino con copia di sicurezza…); nuovo scenario golden `s9-copie-automatiche` con **IndexedDB vero** in Chromium (copie di routine, elenco, ripristino, archivio illeggibile con copia, telefono vuoto con copia, copia alterata); 4 nuovi screenshot (elenco e conferma, chiaro/scuro/largo); copertura azioni 135/135 (ora comprende anche le azioni solo dell'app). Il harness spegne IndexedDB di norma (`idb:false`) per non rendere gli altri scenari dipendenti dai tempi.

**Errore trovato dai test lungo la strada:** `archSnapshot` accodava un'operazione dentro un'operazione già in coda e aspettava se stessa (stallo, l'avvio non finiva mai). Ora dentro la fila si usa `archSnapNow`.

**Limiti noti:** due schede aperte insieme sullo stesso archivio si sovrascrivono a vicenda (vale già oggi per `localStorage`; da PWA installata la scheda è una sola). Il quota del browser per IndexedDB non è garantito su iOS: per questo il passo 3.4 chiederà l'archiviazione persistente.

### 3.3 — Backup formato 2 e importazione sicura (fatto)

**Backup (formato 2).** Il file `.json` è il formato 1 con in più un'intestazione: `v:2`, `format:"frisbee-stats-backup"`, `version`, `app`, `schema`, `exportedAt`, `counts` (partite, giocatori, eventi, squadre), `checksum` (impronta cyrb53 di rosa, eventi, squadre, pf, partite e impostazioni) e `settings` (effetto vetro, categoria e filtro squadra di Generali, partite escluse). **Le chiavi di prima (`roster`, `events`, `teams`, `pf`, `games`) sono rimaste dove erano**: un test fa leggere un backup v2 all'*originale* (`readPdf`) e funziona. I file del formato 1 e i PDF vecchi si leggono come prima.

**Importazione sicura (A3 risolto).** Nell'HTML gli id finiscono dentro attributi senza escape. Ora ogni dato letto da un file passa da `impClean`: restano com'erano solo i **testi liberi veri** — `name` (500 caratteri al massimo; da qui si tolgono `<` e `>`) e `notes` (fino a 100 000 caratteri, vanno in un campo di testo); **ogni altro testo** (id, riferimenti, `date`, `time`, `num`, valori come `goal`/`O`) può contenere solo lettere, cifre e `_ . , : + # / @ -` e spazi, altrimenti viene tolto; anche i nomi dei campi sono controllati; `__proto__`/`constructor`/`prototype`, numeri non finiti, profondità oltre 14 e liste oltre i tetti (5000 partite, 2000 giocatori/eventi, 1000 squadre) sono scartati. Una partita, un giocatore, un evento o una squadra senza id valido si scarta e viene contata. Un test con partite vere generate (testi con apostrofi, virgolette, `<b>`, emoji, note a capo) verifica che **i dati legittimi non cambiano di una virgola**.

**Integrità.** Un backup v2 il cui `checksum` non torna (modificato o danneggiato) è rifiutato: «Backup danneggiato: il controllo di integrità non è superato.».

**Unisci / Ripristina tutto.**
- *Unisci* = ciò che l'importazione ha sempre fatto (aggiunge solo ciò che manca; stesso ordine, stesse regole, stessi messaggi).
- *Ripristina tutto* sostituisce i dati con quelli del file; le partite che c'erano e nel file non ci sono finiscono in `S.dels` (serviranno alla sincronizzazione); le impostazioni del file si applicano se valide (la squadra del filtro deve esistere).
- **Quando compare la scelta:** quando si importa **un solo backup completo** (.json) e sul telefono ci sono già dati. Con l'archivio vuoto (es. telefono nuovo) o con più file/PDF si unisce direttamente, senza chiedere.
- **Prima di cambiare i dati** se ne salva una copia: nelle copie automatiche («Prima di un'importazione») oppure, se IndexedDB non c'è, in `ult-stats2.preimport`.
- Messaggi: aggiunto « · N scartate» (partite non valide), « · N valori non validi rimossi», «Nessuna partita importata» (se tutte scartate).

**File:** nuovo `app/js/34a-backup-importa.js` (spostati qui `backupDl`, `readPdf`→`impRead`, il gestore del file); `36a` ha il foglio «Importare il backup?»; `33` ha `impmerge`/`impall`/`impno`.

**Test:** 14 unitari nuovi (`tests/unit/backup.test.mjs`); i test sull'importazione ora passano da un adattatore (`readPdf` nell'originale, `impRead`+`impPrepare` nell'app) così girano su entrambi; S4 esteso (scelta, annulla, ripristina tutto, unisci), S5: A3 «sicuro» (nessun elemento iniettato), S8/S1: file di backup v2 approvati; 1 screenshot nuovo (3 formati).

### 3.4 — Memoria piena, archiviazione protetta, ultimo backup (fatto)

- **Memoria del telefono che non salva** (spazio pieno): l'app già lo segnalava («⚠ Nessun salvataggio attivo»); ora le copie automatiche continuano e **annotano** che il telefono non salvava (`lok:false`). Alla riapertura, se i dati del telefono differiscono da quella copia, il foglio **«Dati più recenti trovati»** propone *Usa i dati più recenti* oppure *Tieni quelli del telefono* (la copia non usata resta fra quelle «di sicurezza»: «Dati più recenti non usati»). Finché non si sceglie non si scrive nulla. Nessuna offerta se la memoria funzionava o se i dati sono uguali.
- **Archiviazione persistente:** `navigator.storage.persist()` si chiede quando ci sono dati (dopo l'avvio) e ad ogni *Salva ora* / backup riuscito; la card mostra «attiva · protetta» se concessa. Se il browser rifiuta o non supporta, nessun avviso e nessun errore. `estimate()` dà lo «spazio usato».
- **Ultimo backup:** chiave `ult-meta` (`{lb}`), aggiornata solo quando il backup è stato davvero salvato (non se si annulla il foglio di condivisione); dopo un backup riuscito la card si ridisegna.
- **Card Salvataggio** ora: stato · «Memoria del telefono: attiva · protetta» · «Copie automatiche: N · spazio usato X» (o «non disponibili») · «Ultimo backup: …» · quattro bottoni · **Copie automatiche** · nota sul backup.
- **Test:** 8 unitari nuovi in `copie.test.mjs`; scenario `s10-memoria-piena` (IndexedDB vero + `setItem` che lancia `QuotaExceededError` a metà sessione); **nuovo strumento** `tools/mutation-check-app.mjs` (`npm run test:mutation-app`): introduce 28 difetti nel codice nuovo (blocco dei salvataggi, quarantena, ritenzione, integrità, pulizia degli id, checksum, Unisci/Ripristina, ultimo backup…) e verifica che i test li rilevino. Al primo giro ne sfuggivano 3: due test erano troppo deboli (id uguali per un orologio fisso; `save()` riportava `localOk` a vero) e uno non provava gli id con spazi o troppo lunghi; rinforzati, ora 28/28.

### Riepilogo della Fase 3

| Richiesta del piano | Stato |
|---|---|
| Archivio con doppia scrittura (localStorage + IndexedDB) | ✅ 3.2 (localStorage resta il principale; IndexedDB è la seconda copia indipendente) |
| Schema versionato + migrazioni | ✅ 3.1 (`schema: 3`, copia grezza prima di migrare) |
| Protezione dai dati corrotti (A1) | ✅ 3.1 |
| Snapshot automatici con limite di spazio, elenco e ripristino | ✅ 3.2 |
| Backup v2 + lettura di v1 e dei PDF vecchi | ✅ 3.3 |
| Importazione sicura (A3), Unisci / Ripristina tutto, snapshot prima di applicare | ✅ 3.3 |
| `navigator.storage.persist()`, stima dello spazio, ultimo backup | ✅ 3.4 |
| Test: corruzione, quota piena, IndexedDB assente, scrittura interrotta | ✅ (S5, S10, unitari; «scrittura interrotta» = valore troncato = corruzione) |
| Test: **due schede aperte** | ⚠ non coperto: limite noto (come già oggi), da PWA installata la scheda è una sola |

**Cosa ha trovato la prova di iniezione (importante).** Il primo schema («i testi liberi li mostra sempre `esc()`, quindi restano com'erano») era **sbagliato**: una prova automatica che mette un testo pericoloso in ogni campo e percorre le schermate ha trovato tre punti dell'app (già presenti nell'originale) dove il testo non veniva protetto: il **nome della squadra** nella riga dell'evento (`evTag`), l'**ora** della partita (schede partita e report) e il **numero di maglia** nel campo della Squadra. Risposta a più livelli: (1) `evTag` ora usa `esc()` (una riga; per i nomi normali l'aspetto è identico); (2) in importazione `date`, `time` e `num` accettano solo valori semplici e dai nomi si tolgono `<`/`>`; (3) la pagina ha una **Content-Security-Policy** (`<meta>` e `_headers`: niente script inline, niente oggetti, `connect-src 'self'`) che impedisce a uno script inserito nell'HTML di girare comunque. **Nota per la Fase 6:** la sincronizzazione online dovrà aggiungere l'indirizzo di Supabase a `connect-src`.
- Nuova prova `tests/security/run.mjs` (`npm run test:security`, dentro `npm test`): importa due backup malevoli (uno con testi/valori pericolosi in ogni campo e id buoni, uno con id pericolosi), percorre 18 schermate e controlla che non compaia nessun elemento iniettato; poi verifica che la CSP fermi lo script anche quando un testo pericoloso (non filtrato) arriva nella pagina.
- Il harness dei test non legge più i download con `fetch(blob:)` (vietato dalla CSP) ma ricorda il `Blob` alla creazione dell'indirizzo.

### Pubblicazione della Fase 3
Versione `5f5b34735e88` (dal commit `06efe45`) pubblicata su `gh-pages` → Cloudflare. Il service worker la scarica alla prima riapertura e la attiva alla seconda. Guida per spostare i dati veri: `docs/MIGRAZIONE-DATI.md`; prove a mano: `docs/CHECKLIST-IPHONE.md` (sezione «Salvataggio affidabile»).

### 3.5 — Correzione dopo la prima prova su iPhone: «PDF non valido» importando un file
Segnalazione dell'utente: importando un file compariva «PDF non valido: servono i PDF scaricati da questa app (dopo questo aggiornamento)». Quel messaggio (ereditato dall'originale) compariva per **qualunque** file non importato, anche per un backup `.json`, e quindi non diceva cosa non andava.
- **Il tipo di file si riconosce dal contenuto** (un PDF comincia con `%PDF`), non dal nome o dal tipo dichiarato: un backup salvato da iPhone come `.json.txt`, senza estensione o con un tipo strano ora si legge. Il selettore accetta anche `.txt`.
- **Un messaggio per ogni motivo:** «Il file non è un backup valido: non si riesce a leggerlo», «Il backup non contiene partite: aggiunti N giocatori…» (o «non c'è nulla da aggiungere»), «Backup danneggiato…», «File troppo grande», e il messaggio sul PDF solo per i veri PDF senza i dati dell'app. «N PDF non validi» → «N file non validi».
- 3 test unitari nuovi (nomi/tipi strani, errori per motivo, messaggi); un test aveva un difetto (buffer letto da posizioni diverse) e l'ho corretto.

### 3.6 — Elenco delle copie più corto (richiesta dell'utente)
L'elenco risultava troppo lungo (fino a 30 voci, molte con gli stessi dati). Ora: **limiti ridotti** (3 di inizio sessione, 7 del giorno, 5 di sicurezza; le copie in più già presenti spariscono al primo avvio) e **voci con gli stessi dati (rosa, partite, eventi, squadre) mostrate una volta sola**, la più recente: cambiare solo la schermata aperta non crea voci nuove. Di solito l'elenco ha 1–6 voci. «Copie automatiche: N» nella card conta le voci distinte. Un test nuovo per la pulizia all'avvio e uno per le voci uniche; 32 difetti simulati, tutti rilevati.

## Fase 6 in dettaglio — sincronizzazione online

**Stato:** costruita e provata con un servizio finto; spenta finché `app/sync-config.js` ha `url` e `key` vuoti (nessuna richiesta di rete, nessuna riga nuova nella card, nessuna differenza per l'utente). Per attivarla: `docs/SUPABASE-GUIDA.md` (progetto, schema, account con email e password, due valori da darmi).

### 6.1 Archivio online: schema SQL (`docs/supabase/schema.sql`)
- Tabella `docs` per utente: `id` (`roster` oppure `g_<id>`, validato), `data` (jsonb, < 4 MB), `u` (data di modifica in ms), `deleted` (lapide), chiave primaria `(user_id, id)`.
- **Sicurezza per utente** (RLS attiva e forzata): select/insert/update/delete solo se `user_id = auth.uid()`; ruolo `anon` senza alcun permesso.
- **`put_docs(jsonb)`**: scrive fino a 200 documenti per chiamata; una versione con `u` più basso o uguale **non** sovrascrive quella online (vince la modifica più recente, senza corse fra dispositivi); rifiuta `u` più di 2 giorni nel futuro (orologio sbagliato); restituisce per ognuno `{id, u, ok}`.
- Provato con **Postgres vero in-process (PGlite)**: `npm run test:sql`, 24 controlli (rilanciabile due volte, scrittura più vecchia/uguale/più recente, lapidi e resurrezione, isolamento fra utenti incluso il tentativo di scrivere a nome di un altro, ruolo anon, id strani, documento troppo grande, 201 documenti, orologio, input non valido).

### 6.2–6.4 Il motore (`34b-sync-rete.js`, `34c-sync-motore.js`)
- **Nessuna libreria:** solo `fetch` verso `/auth/v1` e `/rest/v1`; `Authorization` solo con il token dell'utente (le chiavi «publishable» di Supabase non sono JWT e vanno solo in `apikey`). CSP: `connect-src 'self' https://*.supabase.co`.
- **Accesso: email e password** (`POST /auth/v1/token?grant_type=password`) con account creato a mano nel pannello (Authentication → Users, «Auto Confirm User»; registrazioni disattivate). **Cambio di rotta dopo la prima versione:** il piano era «email + codice a 6 cifre», ma nella versione attuale di Supabase i modelli email si modificano solo con un SMTP proprio; con l'email inclusa arriva solo un link, non il codice. Il codice resta nell'app (`otp: true` in `sync-config.js` aggiunge il pulsante «codice via email»; `POST /auth/v1/otp` → `POST /auth/v1/verify`) ma è spento di norma. La password non si salva (solo la sessione) e i campi password non entrano nelle bozze dell'app. Sessione in `localStorage['ult-auth']`; rinnovo automatico del token (anche se scade durante l'uso o viene rifiutato: un solo nuovo tentativo); se il rinnovo è rifiutato si chiede di accedere di nuovo e **i dati restano**. Messaggi in italiano per codice errato/scaduto, troppi tentativi, email non valida, senza rete, servizio che non risponde, orologio sbagliato.
- **Documenti come nell'originale:** `roster` (rosa, eventi, squadre) e `g_<id>` (una partita). `SY.known[id]` = versione con cui il dispositivo è allineato (in `ult-sync`); «in attesa» = `u` locale > `known`.
- **Un giro completo** (all'avvio, quando l'app torna in primo piano o torna la rete, ogni 2 minuti da aperta, «Riprova online»): elenco leggero id/u/deleted → `syPlan` decide scarica/invia/allineato → scarica ciò che è più nuovo online (a gruppi di 15) → invia ciò che è più nuovo qui (a gruppi di 20) → un solo rifiuto («online c'è di meglio») ripete il giro. Dopo un salvataggio parte, dopo 0,8 s, **solo l'invio e solo se c'è qualcosa in attesa**: cambiare schermata non genera traffico.
- **Regola di merge uguale a oggi + 2 correzioni:** (1) **le eliminazioni si propagano** (lapidi; una partita eliminata e poi modificata altrove ritorna; una partita eliminata qui e mai inviata non resta «in attesa»); (2) **prima di sostituire qualcosa che ha modifiche non inviate si salva una copia** («Prima di sincronizzare» nelle copie automatiche, o `ult-stats2.presync`). Bug trovato dai test: una modifica rifiutata perché online c'era di meglio veniva segnata come inviata e quindi non si salvava la copia.
- **Primo collegamento:** solo se **entrambe le parti hanno dati** compare **«Collegare i dati online?»** (foglio che non si chiude toccando fuori): *Unisci* (copia di sicurezza; rosa/eventi/squadre uniti per id, di ogni partita vince la versione più recente) o *Non collegare* (si esce, nulla parte). Con una parte vuota si procede senza chiedere (telefono nuovo = scarica tutto; online vuoto = invia tutto).
- **Nuovi tentativi:** 5 s, 15 s, 45 s, 135 s, poi ogni 5 minuti; con `navigator.onLine === false` si aspetta l'evento `online`.
- **Dati che arrivano dal servizio** passano dalla stessa pulizia dei file importati (`impClean`): id incoerenti, dati non-partita, testi pericolosi non entrano.
- **iOS:** nessuna sincronizzazione in background, per progetto: le modifiche partono quando l'app è aperta.
- Limite noto: se due dispositivi cambiano **la stessa partita** nello stesso periodo vince la modifica più recente (dalla data del dispositivo: orologi automatici); l'altra versione resta nelle copie.

### 6.5 Interfaccia (solo card Salvataggio + fogli)
Con la sincronizzazione attiva: riga «Account: … · ultima sincronizzazione … · N modifiche in attesa» (o «Online: non hai ancora fatto l'accesso»); bottone a tutta larghezza **«☁ Accedi per sincronizzare»** / **«Esci dall'account»**; **«Riprova online»** ora sincronizza (o apre l'accesso). Testi di stato già esistenti: «☁ Salvato online», «Salvataggio…», «non riuscito (senza rete)». Fogli (stile dei fogli di conferma): email e password (`autocomplete=username/current-password`, così l'iPhone può proporre la password salvata) → eventuale primo collegamento; con `otp: true` anche email → codice (`one-time-code`).

### Test
- **22 unitari** (`tests/unit/sync.test.mjs`) con il servizio finto: configurazione e https, accesso e errori, codice scaduto, piano (11 casi con lapidi), primo dispositivo e secondo dispositivo, modifica, eliminazione, resurrezione, conflitto con copia, primo collegamento (sceglie / unisce / non collega), assenza di rete, tentativi, rinnovo del token, sessione revocata, dati ostili, molte partite e oltre 1000 righe online, uscita e altro utente, richieste sovrapposte, nessun traffico inutile, stato nella card.
- **Scenario `s11-sincronizzazione`** (richieste vere dal browser intercettate; 4 «dispositivi»: accesso con codice sbagliato e giusto, invio, secondo dispositivo, riprova, senza rete, primo collegamento, «Non collegare», uscita) e **4 screenshot nuovi** × 3 formati. Copertura azioni 143/143.
- **`tests/sql/run.mjs`** (schema), **`tools/mutation-check-app.mjs`**: ora **46 difetti** simulati (14 nuovi sulla sincronizzazione), tutti rilevati.
- Il harness: servizio finto con `sync: true`; le richieste verso `fake.supabase.co` e le risposte d'errore volute non contano come errori; `h.until()`; scenario con orologio che avanza (con orologio fisso due modifiche avrebbero la stessa data).

### Correzione in corsa: accesso con password invece del codice
Mentre l'utente seguiva la guida si è visto che nel pannello Supabase i modelli email non sono modificabili senza un SMTP proprio («Set up custom SMTP to edit templates»): con l'email inclusa il codice a 6 cifre non arriva. Soluzione adottata (più semplice per un utente solo): **email + password**, account creato a mano nel pannello (registrazioni disattivate), nessuna email da spedire. Il codice resta come opzione (`otp: true`). Aggiunti: `syLoginPw`, messaggi per password errata / account non confermato / troppi tentativi, `fake.addUser`, 2 test unitari, scenario s11 e screenshot rifatti con la password, **tre controlli di sicurezza** (`tests/security/run.mjs`, parte C: la password non entra nelle bozze, il campo si svuota dopo un errore, la password non compare in `localStorage`/`sessionStorage`/IndexedDB/memoria dopo l'accesso; provato togliendo l'esclusione: il test fallisce), e `js/39` esclude i campi `type=password` dalle bozze.

### Collegamento al progetto Supabase dell'utente
`app/sync-config.js` ora contiene l'indirizzo del progetto (`https://wwuatqlifrjzhpdtuqaj.supabase.co`) e la **chiave pubblica** (JWT con `role: anon`, riferimento coerente con l'indirizzo, scade nel 2036). L'utente aveva incollato l'indirizzo dell'endpoint REST (`…/rest/v1/`): la base del progetto è la parte prima di `/rest/v1/`. Un test unitario controlla che la configurazione sia sempre valida: indirizzo https della sola base, chiave `anon` o `sb_publishable_…` (mai `service_role` o `sb_secret_`), riferimento coerente, non in scadenza. I test non parlano mai col servizio vero: il harness e il caricatore unitario impostano `FSC_SYNC` vuoto (o il servizio finto). **Non verificato dal vivo:** dal contenitore dove lavoro la rete verso `supabase.co` è bloccata, quindi la prima prova con il servizio vero è quella dell'utente (`docs/CHECKLIST-IPHONE.md`, sezione «Sincronizzazione online»).

### Versione visibile e controllo degli aggiornamenti (dopo la segnalazione «non vedo Accedi per sincronizzare»)
Con la configurazione di produzione il bottone c'è (provato nel browser, sia dai sorgenti sia nella versione pubblicata su `gh-pages`): la causa più probabile era un'app installata ancora ferma alla versione precedente (il service worker scarica la versione nuova a un'apertura e la attiva alla successiva, ma solo se l'app viene **riavviata da zero**: su iPhone, riprendere l'app dal selettore non basta). Per renderlo verificabile e più rapido:
- la card Salvataggio mostra **«Versione dell'app: xxxxxxxx»** (primi 8 caratteri della versione, solo quando c'è il service worker); `APPVER` è dichiarata in `34-persistenza-cloud.js` perché la card può disegnarsi prima del caricamento di `41-pwa.js` (errore trovato dal test PWA: «APPVER is not defined» se l'app si apre sulla scheda Squadra);
- ogni volta che l'app torna in primo piano chiede al service worker di controllare se c'è una versione nuova (`reg.update()`): così di solito è già scaricata alla riapertura successiva;
- il test PWA ora controlla la riga della versione e che la card offra «Accedi per sincronizzare» **con la configurazione di produzione** senza fare richieste al servizio prima dell'accesso (72 controlli).
**Attenzione:** togliere e rimettere l'icona dalla schermata Home cancella i dati dell'app su iPhone (archivio separato): non è un modo per aggiornare. Prima fare sempre «Scarica backup».

## Fase 7 in dettaglio (moduli ES)

**Cosa è cambiato per l'utente:** nulla (stesso aspetto, stessi comportamenti, stessi dati). Cambia com'è fatto il codice: 51 moduli ES al posto di 49 script classici + `sync-config.js`; `index.html` carica solo `sync-config.js` e `js/main.js`.

**Come è stata fatta** (dettagli in `docs/ARCHITETTURA.md` §2 e §7):
- `tools/modularize.mjs`: conversione meccanica con analisi dei nomi; nessuna logica riscritta. Le 63 variabili che più file riassegnavano passano in due oggetti di stato (`UI`, `SYS`) in `js/00a-stato.js`; `S` resta una variabile esportata, con `setS()` per sostituirla (3 punti).
- Prima versione: l'app si apriva bene a vuoto ma **falliva con dati salvati** (`Cannot access 'sc' before initialization`): con i moduli l'ordine di valutazione dipende dal grafo degli import e 40 moduli su 49 sono in un ciclo. Soluzione: nessuna istruzione al primo livello; ascoltatori, lettura dell'archivio e primo disegno stanno in funzioni `initNN()` chiamate da `js/main.js` **nell'ordine storico, dopo che tutti i moduli sono stati valutati**. Un test unitario ha poi mostrato `preV` calcolata prima della lettura dei dati (ora `let` + assegnazione dentro `init03`).
- Test adattati senza toccare le baseline: strumentazione del server di prova (`tools/instrument.mjs`), caricatore unitario che costruisce un bundle in ordine di valutazione, `tools/lint-app.mjs` riscritto (moduli, importazioni, regola «niente al primo livello», `initNN`), pattern dei difetti simulati aggiornati (`SAVELOCK` → `SYS.SAVELOCK`…; 5 non trovavano più il testo e sono stati corretti), prova PWA che legge i dati da `localStorage`. Ritirati `tools/verify-split.mjs` e `tools/modifiche-consentite.json`.

**Risultato:** `npm test` tutto verde **senza alcuna approvazione di baseline**: 154 test unitari (+3 saltati), 11 scenari identici (144/144 azioni), 69 screenshot identici, PWA 75 controlli (anche offline), sicurezza 17, schema SQL 24, 46/46 difetti simulati rilevati.

**Percorso di aggiornamento provato:** `node tools/prova-aggiornamento.mjs --from=b33a221` simula la PWA installata con l'ultima versione classica che riceve la versione a moduli: la nuova si installa, quella vecchia viene eliminata, senza rete l'app si apre, l'archivio è identico byte per byte e la card mostra la versione nuova.

**Pubblicazione:** unita in `sviluppo` (avanzamento rapido, `ddf7261`) e pubblicata con `npm run publish:pages` (versione `a43ae570c17a`, commit `94f3988` su `gh-pages`). Il sito vero non è raggiungibile dall'ambiente di sviluppo: l'aggiornamento sul telefono lo conferma la riga «Versione dell'app: a43ae570» nella card Salvataggio. Per tornare indietro (ripubblica la versione classica, senza toccare la storia): `git checkout -b ripristino b33a221 && npm run publish:pages && git checkout sviluppo`.

**Da fare a mano (non provabile da qui):** caricamento a moduli e service worker su Safari/iPhone reale (sezione «Moduli ES» di `docs/CHECKLIST-IPHONE.md`). Ripristino se serve: l'ultima versione classica è il commit `b33a221`.

## Dopo la Fase 7: strumenti per chi gestisce il progetto (solo documentazione, SQL e script; l'app non è cambiata)
- **Viste di lettura** (`docs/supabase/lettura-admin.sql`): schema `admin` con `utenti`, `partite`, `giocatori` per leggere i dati di tutti dal pannello Supabase; invisibili all'API e agli utenti (test SQL).
- **Tenere attivo il progetto** (`docs/supabase/attivita-settimanale.sql`, `tools/keepalive-supabase.mjs`, `.github/workflows/supabase-attivo.yml` sul ramo `main`): lunedì e giovedì GitHub chiama `ping()` per evitare la pausa del piano gratuito; senza segreti; se fallisce arriva un'email. **Da fare una volta dall'utente:** eseguire lo script SQL e lanciare il flusso a mano per verificarlo (`docs/SUPABASE-GUIDA.md`).

## Scheda «Impostazioni» (su richiesta dell'utente)
- **Cosa cambia per l'utente:** la barra in basso ha una **quarta scheda, «Impostazioni»** (icona a ingranaggio): lì ci sono le card **Aspetto** (effetto vetro) e **Salvataggio** (memoria, copie automatiche, backup, importa, sincronizzazione, versione dell'app), spostate **identiche** da Squadra. Squadra tiene solo Squadre e Rosa. Durante una partita la barra resta Partita/Statistiche. L'app si riapre sulla scheda in cui eri (anche Impostazioni).
- **Cosa è stato toccato:** `32-render.js` (4ª scheda, vista, titolo), `30-icone-navigazione.js` (icona), `03-stato-dati.js` (scheda valida), `34c-sync-motore.js` (la sincronizzazione ridisegna anche Impostazioni). Nessun CSS nuovo: la barra regge quattro schede.
- **Test:** scenari e screenshot adattati (nuova scorciatoia `h.settings()`; l'originale congelato mantiene i suoi passi e le sue baseline, ancora identiche). Differenze approvate in `baseline/APPROVAZIONI.md`: di 145 istantanee cambiate, 79 solo per la barra a quattro schede, 22 Squadra senza le due card e 43 Impostazioni con le stesse card (controllato in modo automatico: Squadra = vecchia vista meno le card, Impostazioni = titolo + le card di prima), 1 timer spostato di 1 s da un tocco in più nello scenario. Screenshot: 72 (nuova schermata «impostazioni»), PWA e sicurezza (19 schermate) aggiornati, nuovo test unitario sulla scheda valida.

**Pubblicazione della scheda Impostazioni:** versione `452bfe0b128d` (commit `1c7c357` su `gh-pages`, dal commit `4eeb602`). Si riconosce dalla riga «Versione dell'app: 452bfe0b» in Impostazioni → Salvataggio. Per tornare alla versione precedente (`a43ae570`, commit `ddf7261`): `git checkout -b ripristino ddf7261 && npm run publish:pages && git checkout sviluppo`.

## Barra delle schede: «premi e trascina» (su richiesta dell'utente)
- **Cosa cambia per l'utente:** tenendo il dito su una scheda della barra in basso e facendolo scorrere, il vetro si **ingrandisce come una lente** (più chiaro, con ombra e bordo luminoso) e **segue il dito**, allungandosi un poco con la velocità; l'icona sotto il dito si evidenzia e c'è un tic tattile quando si cambia scheda (dove il telefono lo permette). Al rilascio l'app va sulla scheda sotto il dito e il vetro si assesta con il rimbalzo di sempre; se si torna sulla scheda di partenza o il gesto viene interrotto, non cambia nulla. Il tocco semplice è identico a prima. Con «Riduci movimento» niente allungamento né rimbalzo.
- **Come:** nuovo modulo `js/31a-barra-schede.js` (eventi del puntatore, `init31a` chiamata da `main.js`), poche righe di CSS in `css/05-liquid-glass.css` (stesse variabili del vetro già in uso, `--pill-up` nuova), nessuna modifica alla logica delle schede.
- **Test:** nuovo `tests/barra/run.mjs` (37 controlli, mouse e tocco, chiaro/scuro e «Riduci movimento»; 10 difetti introdotti a mano nel modulo, tutti rilevati dopo aver rinforzato 2 controlli); nuova schermata 25 «barra-trascinamento» (3 formati); tutte le altre schermate e gli scenari restano **identici**, senza approvazioni di baseline oltre alla schermata nuova.

**Pubblicazione di «premi e trascina»:** versione `cb779efe6542` (commit `d432dcf` su `gh-pages`, dal commit `4fbd94a`). Si riconosce dalla riga «Versione dell'app: cb779efe» in Impostazioni → Salvataggio. Per tornare alla versione precedente (`452bfe0b`, commit `4eeb602`): `git checkout -b ripristino 4eeb602 && npm run publish:pages && git checkout sviluppo`.

## Vetro liquido (Liquid Glass di iOS 26) su barra, pannelli, menu, intestazioni, controlli e pulsanti principali (su richiesta dell'utente) — pubblicato
- **Analisi di LiquidLens** (licenza **MIT**, CSS/JS senza dipendenze nel pacchetto `core`; rifrazione = filtro SVG `feImage` + `feDisplacementMap` dentro `backdrop-filter`, **solo Chromium**; costo: la mappa è O(larghezza × altezza) e il filtro lavora per pixel, quindi va tenuto su elementi piccoli e con poca sfocatura). Presi solo il calcolo della mappa di spostamento e la struttura del filtro, riscritti nel modulo; niente React, niente pacchetti, niente CDN. Avviso di licenza in `docs/LICENZE-TERZE-PARTI.md`.
- **Cosa cambia per l'utente:** solo l'aspetto (materiale: luci, bordi, sfocature) della barra delle schede (con la rifrazione dei bordi su Chromium), dei pannelli dal basso, dell'avviso, del menu contestuale, delle intestazioni, dei controlli flottanti e dei pulsanti principali; tre livelli automatici (Chromium/Android: rifrazione dei bordi + aberrazione cromatica; Safari/iPhone: vetro in solo CSS; «riduci trasparenza»: superficie piena). Logica, dati, statistiche, sincronizzazione e gesti non cambiano. Dettagli e regole imparate: `docs/ARCHITETTURA.md` §4a.
- **File:** `css/15-vetro-liquido.css` (nuovo, variabili `--lg-*`), `js/31b-vetro.js` (nuovo, `init31b` in `main.js`), un `<link>` in `index.html`. Test: `tests/vetro/run.mjs` (24 controlli, in `npm test`), scenari invariati, screenshot approvati con motivo solo dove compare la barra.
- **Punto di ritorno:** tag locale `checkpoint-prima-liquid-glass` (commit `af6c6b0`). Il lavoro è stato fatto sul ramo `liquid-glass` e poi unito a `sviluppo` (avanzamento semplice, nessun conflitto).
- **Estensione ai componenti** (dopo il via dell'utente, a passi verificati): pannelli/avviso/menu → intestazioni e controlli flottanti → pulsanti principali. Rifrazione solo sulla barra (motivi in `docs/ARCHITETTURA.md` §4a); tabelle, statistiche, grafici, righe e campi di testo non toccati. La prova trovò due difetti veri scrivendola (filo luminoso non spento con «aumenta contrasto», sfocatura rimasta accesa su superfici piene), corretti.
- **Da fare:** prove su iPhone e Android veri (`docs/CHECKLIST-IPHONE.md`): Safari e telefoni veri non erano stati provati prima della pubblicazione.

**Pubblicazione del vetro liquido:** versione `f1c5b91d2514` (commit `54784a7` su `gh-pages`, dal commit `5a19363`). Si riconosce dalla riga «Versione dell'app: f1c5b91d» in Impostazioni → Salvataggio. Per tornare alla versione precedente (`cb779efe6542`, commit `d432dcf`): `git checkout -b ripristino d432dcf && npm run publish:pages && git checkout sviluppo`.

## Registrazione avanzata (tracking passaggio per passaggio, stile Statto) — pubblicata (versione `90aef83340a4`)

**Pubblicazione della modalità avanzata** (su richiesta esplicita dell'utente, con le misure del beach 75 × 25 m): versione `90aef83340a4` (commit `1127211` su `gh-pages`, dal commit `c5e9eba` di `sviluppo`, unito con avanzamento semplice dal ramo `modalita-avanzata`). Prima: corsa completa dei test verde (318 unitari, 171/171 azioni, 99 screenshot, PWA 81, sicurezza 20) e `tools/prova-aggiornamento.mjs --from=5a19363` riuscita (dalla versione `f1c5b91d2514` dati identici anche senza rete). Si riconosce dalla riga «Versione dell'app: 90aef833» in Impostazioni → Salvataggio. **Non verificata dal vivo dall'ambiente di lavoro** (l'indirizzo pubblico non è raggiungibile da lì): la verifica è sul telefono. Per tornare alla versione precedente (`f1c5b91d2514`, commit `54784a7` su `gh-pages`, dal commit `5a19363`): `git checkout -b ripristino 5a19363 && npm run publish:pages && git checkout sviluppo` (le partite avanzate già registrate resterebbero nell'archivio ma la versione vecchia non le mostrerebbe; con l'archivio compresso la versione vecchia lo tratterebbe come «dati illeggibili» e proporrebbe la copia in IndexedDB: fare prima «Scarica backup»).
- **Richiesta dell'utente:** una seconda modalità di registrazione («avanzata») con passaggi, posizioni sul campo, possessi, statistiche individuali e di squadra avanzate, heatmap, play-by-play, confronto giocatori, esportazioni CSV; la modalità semplice deve restare identica; offline e sincronizzazione invariate.
- **Fase 1 — analisi e piano:** `docs/MODALITA-AVANZATA-PIANO.md` (audit del repository, matrice delle funzionalità, architettura, rischi, piano). I siti di Statto, dell'App Store e del regolamento WFDF **non sono raggiungibili dall'ambiente di lavoro**: le fonti esterne sono solo riepiloghi del motore di ricerca, quindi formule e dimensioni del campo vanno confermate sul regolamento (beach in particolare).
- **Fase 2 — fondamenta (fatta):** modello dei dati `js/27a-avanzata-modello.js` (funzioni pure), generatore sintetico di partite avanzate, 36 test nuovi (+1 di sincronizzazione), 20 difetti nuovi nel «test dei test» (66 su 66 rilevati). **La modalità semplice non cambia**: statistiche identiche con o senza i dati avanzati; golden master (144/144 azioni) e 75 screenshot invariati. `SCHEMA` resta 3.
- **Fase 3 — registrazione dal vivo (fatta):** scelta della modalità (nuova partita e dati partita, anche a partita iniziata), campo SVG interattivo (4 orientamenti), passaggi con punto sul campo facoltativo, portatore del disco, goal con assist automatico, turnover/difesa/errore avversario/pull con posizione, annulla, modifica dei passaggi, misure del campo e soglia huck, tipo di lancio facoltativo. Nuovi moduli `05a-avanzata-stato`, `33a-avanzata-campo`, `33b-avanzata-azioni`, `css/16-avanzata.css`; scenari nel browser `s12`/`s13`; 116 difetti simulati rilevati; 18 screenshot nuovi. Una correzione di formato in corsa (`c` può portare il solo arrivo: piano §11.2). **Provata solo in Chromium simulato, non su telefono reale** (checklist in `docs/CHECKLIST-IPHONE.md`).
- **Fase 4 — statistiche (fatta):** `js/27b-avanzata-statistiche.js` (contatori additivi, solo possessi tracciati), `js/27c-avanzata-vista-statistiche.js` (3 schede di squadra e tabella per giocatore nella vista «Avanzate»), `docs/STATISTICHE-AVANZATE.md` (formule e denominatori); 17 test con numeri calcolati a mano e 30 difetti nuovi (146 su 146 rilevati). Le partite semplici non cambiano.
- **Fase 5 — analisi (fatta):** nella vista «Avanzate» (con possessi tracciati) cinque schede chiuse: mappa di calore, play-by-play con riproduzione, confronto fra giocatori (barre e radar), classifiche, rotazioni (partecipazione, serie, ruolo derivato, cronologia delle formazioni, gruppi di linea salvati nella squadra). Moduli `27d`–`27f`, `33c`; `docs/STATISTICHE-AVANZATE.md` §7–§8; 188 difetti simulati rilevati; scenari `s12`–`s14`. Le partite semplici non cambiano.
- **Fase 6 — esportazioni e affidabilità (fatta):** scheda «📤 Esporta dati» (CSV di statistiche, eventi, passaggi con posizioni e metri, possessi; JSON strutturato; Excel italiano o internazionale; formule neutralizzate), prove di backup/ripristino, file ostili, riavvio a metà meta, conflitto fra dispositivi, 100 partite (2,65 MB), offline (PWA) e sicurezza con dati avanzati; Rapporto finale: `docs/RAPPORTO-FINALE-MODALITA-AVANZATA.md`. **Non pubblicata**: servono le prove su telefono vero e le tue decisioni (beach, definizioni).
- **Spazio — archivio compresso (fatto, su richiesta dell'utente):** il limite di ~5 MB del `localStorage` si aggira **comprimendo** l'archivio principale invece di spostarlo in IndexedDB: sopra 1 milione di caratteri le partite senza meta in corso si salvano compresse (LZW scritto a mano, `02c-archivio-compresso.js`; `statePack`/`stateUnpack` in `02a`), sotto resta il JSON in chiaro di sempre. Ogni blocco è riverificato e ha un'impronta; un blocco rovinato rende l'archivio «illeggibile» (messo da parte, mai sovrascritto). 100 partite avanzate 2,65 M → 0,38 M caratteri (7×); 300 partite entrano in un limite simulato di 2,6 M. 14 test, scenario `s15` in Chromium, 30 difetti simulati (274 in totale, tutti rilevati). Dettagli: `docs/DATI.md` e piano §14.6.
- **Incidente corretto:** il golden master ha trovato che il nuovo campo `i` (progressivo) collideva con `i` dell'evento `inj` (giocatore che entra): la pulizia lo avrebbe cancellato. Ora è `q`, con un test contro future collisioni.
- **Spazio:** una partita avanzata da 28 mete pesa ~28 KB (semplice: 14,8 KB), 78 byte per passaggio; ~3,5–4 MB per 100 partite reali. Decisione sullo spazio da prendere con l'utente **prima di pubblicare** (piano §10.3).

## Revisione UX/UI (ramo `revisione-ux`, checkpoint `checkpoint-prima-revisione-ux`)

**Correzione pubblicata** (segnalata dall'utente su iPhone): nelle analisi avanzate le righe che scorrono di lato (mete del play-by-play, giocatori e tipi della mappa di calore, confronto, rotazioni, filtri) «rimbalzavano» su e giù; ora scorrono solo in orizzontale (`overflow-y:hidden`), impaginazione identica, controllo permanente nello scenario s12. Versione `77964562ca59` (commit `a59c1de` su `gh-pages`, dal commit `675d957`); aggiornamento provato da `31ebe701bb79`. Per tornare alla versione precedente: `git checkout -b ripristino 9ce9c91 && npm run publish:pages && git checkout sviluppo`.

**Pubblicazione della revisione UX/UI** (su richiesta esplicita dell'utente): versione `31ebe701bb79` (commit `9ba10a6` su `gh-pages`, dal commit `9ce9c91` di `sviluppo`, unito da `revisione-ux` con avanzamento semplice). Prima: corsa completa verde e `tools/prova-aggiornamento.mjs --from=c5e9eba` riuscita (dalla versione `90aef83340a4` dati identici anche senza rete). Si riconosce dalla riga «Versione dell'app: 31ebe701» in Impostazioni → Salvataggio. Non verificata dal vivo dall'ambiente di lavoro (indirizzo pubblico non raggiungibile da lì). Per tornare alla versione precedente (`90aef83340a4`, dal commit `c5e9eba`): `git checkout -b ripristino c5e9eba && npm run publish:pages && git checkout sviluppo`.
- **Richiesta:** rendere l'app più curata, coerente e veloce da usare (soprattutto a bordo campo), senza cambiare funzioni, dati, statistiche e sincronizzazione.
- **Fatto:** strato finale del design system (`css/17-rifinitura.css`); partita in corso con le quattro azioni principali in una griglia 2×2 e colori leggibili in chiaro e scuro (bordo sottile per il sole), Annulla e Infortunio in una riga secondaria; Impostazioni → Salvataggio a righe etichetta·valore; Nuova partita con selezione in stile iOS e pulsante disattivato visibile; filtri delle statistiche su una riga scorrevole; scheda giocatore più pulita; testi lunghi o ripetuti accorciati. Baseline golden e screenshot approvate con motivo. **Nuova partita** (richiesta dell'utente): la sezione Evento compare solo dopo la scelta della squadra e mostra solo gli eventi di quella squadra; cambiando squadra un evento dell'altra si toglie; aprendo il modulo dall'interno di un evento senza squadra quell'evento resta visibile e scelto (così il flusso di prima funziona ancora); la sezione entra con un'animazione breve solo quando compare.
- **Scelte:** nessuna riscrittura dei fogli di stile esistenti (molti strati, già provati da test del vetro e della barra): un ultimo strato che corregge; nessuna libreria; la base iOS (numeri a larghezza fissa, focus da tastiera, molle, transizioni, «riduci movimento») c'era già e resta.
- **Verifica:** corsa completa verde (318 unitari, 171/171 azioni, 99 screenshot, PWA 81, sicurezza 20, barra 37, vetro 47). Non provata su telefoni veri: checklist «Revisione UX/UI» in `docs/CHECKLIST-IPHONE.md`. Pubblicata (versione `31ebe701bb79`).
- **Da fare (idee non ancora realizzate, in ordine di utilità):** scheda Passaggi della modalità avanzata più compatta (comandi del campo in una sola riga di icone, così Goal e Turnover restano sopra la piega); righe di stato a etichetta·valore anche in altre card; «⏱» che va a capo separato dal tempo nelle schede partita della home; rinomina dei gruppi di linea.

## Analisi sul campo: tolte Classifiche e Rotazioni (richiesta dell'utente)
- Le schede **Classifiche** (ridondanti con la tabella ordinabile) e **Rotazioni** (partecipazione, serie, ruolo derivato, cronologia delle formazioni, **gruppi di linea**) sono state rimosse dalla vista «Avanzate»: restano mappa di calore, play-by-play, confronto fra giocatori ed esportazione.
- Insieme alle schede sono andati via: il modulo `27f-avanzata-rotazioni`, la funzione delle classifiche, le azioni `an_rs/an_rk/an_gr/an_gn/an_gd/an_ga/an_gs` e la riga dei **gruppi di linea a inizio meta** (si poteva gestire solo da lì: senza la scheda non si sarebbero più potuti eliminare). Il campo `lg` nelle squadre, se c'è, resta nei dati ma è ignorato.
- Test: tolti quelli delle classifiche e delle rotazioni, lo scenario `s14` e i 19 difetti simulati relativi; baseline approvate con motivo. Ripristino: tag locale `checkpoint-prima-rimozione-classifiche-rotazioni`.

## Registrazione avanzata: disco ricevuto nell'end zone avversaria = meta (richiesta dell'utente)
- **Regola:** nel campo della registrazione avanzata, se il punto toccato sta **nell'end zone che attacchiamo** (grass: x ≥ 820 su 1000; beach 75 × 25 m: x ≥ 800; si calcola con le misure della partita, `trkZona`) e poi si tocca chi ha ricevuto il disco, **non si registra un passaggio: parte la meta**: il giocatore toccato è **chi ha segnato**, l'assist è chi aveva il disco (se non si sa chi lo aveva, chiede «assist di chi?»; poi chiede solo il tipo di assist) e il punto toccato è la posizione d'arrivo del goal. Nella **propria** end zone e in centro campo i passaggi restano liberi.
- **Cosa non cambia:** il pulsante Goal di sempre; la correzione «Chi ha il disco?» (il tocco serve a dire chi ha il disco, non è un lancio); i tocchi senza punto sul campo; la modalità semplice; i dati già salvati (nessuna migrazione).
- **Interfaccia:** il punto in attesa diventa **verde** quando è nell'end zone avversaria e il testo di aiuto dice «🎯 End zone avversaria: tocca chi ha segnato».
- **Test:** 5 test nuovi (meta con un tocco, confine e misure del beach, end zone propria e turnover non toccati, casi senza portatore/correzione/modalità semplice, testo e punto verde); scenario golden `s12` con 2 istantanee nuove (68 totali) e baseline approvata con motivo.

**Pubblicazione** (su richiesta dell'utente: tolte Classifiche e Rotazioni + regola dell'end zone, insieme): versione `2c41b6bc91b3` (commit `063ca65` su `gh-pages`, dal commit `aa6ff79` di `sviluppo`, unito dai rami `rimozione-classifiche-rotazioni` e `meta-in-end-zone` con avanzamento semplice). Prima: corsa completa verde (311 unitari, 164/164 azioni, 99 screenshot, PWA 81, barra 37, vetro 47, sicurezza); i 260 difetti simulati sono tutti rilevati; aggiornamento provato da `77964562ca59` (stessi dati, anche senza rete). Nella prima corsa il test visivo ha segnalato la solita sfocatura instabile del vetro (`wide/14_generali`, solo dentro la barra delle schede): due corse successive sono passate. Il sito pubblico **non** è stato aperto dal sandbox (rete bloccata): da controllare sul telefono (Impostazioni → Salvataggio → «Versione dell'app: 2c41b6bc»). Per tornare alla versione precedente: `git checkout -b ripristino 675d957 && npm run publish:pages && git checkout sviluppo`.

## Pulizia e registrazione avanzata più automatica (richiesta dell'utente; ramo `pulizia-sparo-auto`, non ancora pubblicata)
- **Tolti**: colore e logo del PDF (`S.pf`; il PDF e il tema usano sempre l'accento verde, i vecchi backup con `pf` si leggono e il campo viene ignorato) e l'accesso con codice via email (`otp`); codice mai usato (`leadHtml`, `flowHtml`, `richHtml`, azioni `lead`/`showx`/`savenums`/`egd`).
- **Sparo automatico**: soglia huck/sparo **35 m** (era 30); un goal il cui assist avanza almeno la soglia (portatore con posizione nota e punto d'arrivo) riceve `k:'s'` senza chiedere il tipo; sotto soglia o senza posizioni si chiede come prima.
- **«Dove» del turnover automatico** (solo avanzata, con il punto toccato): zona centrale = centro campo, qualunque end zone = in meta. **Intercetto avversario** come causa di turnover (`k:'i'`, contato a parte).
- **Statistiche**: «Avanzate · passaggi per giocatore» subito sotto «Avanzate · giocatori»; tolte le colonne TO centro/TO meta (restano la scheda «Turnover per zona di campo» e la mappa di calore); «Mete» dei passaggi diventa «Mete reg.».
- **Verifica**: unitari completi, golden (baseline approvate con motivo), screenshot, sicurezza e PWA; nessun «test dei test».

## Usabilità da computer, campo più compatto, PDF con mappe di calore (richiesta dell'utente; ramo `usabilita-pc-pdf`, non ancora pubblicata)
- **Scheda «Passaggi» compatta**: i comandi del campo (chi ha il disco, togli punto, cambia lato, verticale/orizzontale) sono una sola riga di icone (con `title`/`aria-label`), così Goal e Turnover restano sopra la piega.
- **Cambio campo automatico** (solo avanzata): a ogni meta si cambia l'end zone in cui si segna; dopo la pausa (half) si riparte nell'end zone opposta a quella di inizio partita (cioè si gira solo se l'half cade dopo un numero dispari di mete). Vale solo per il campo dal vivo: heatmap, play-by-play e statistiche restano sempre con l'attacco verso destra/alto. «Cambia lato» resta come correzione manuale; dopo un ricaricamento l'orientamento riparte da «r».
- **Da computer**: trascinamento delle righe con il mouse e tasto destro (mostra «Elimina»); scorciatoie in partita G goal · T turnover · D difesa · M meta subita · P pull · U annulla (descritte in Aiuto → «Da computer»).
- **⏱** unito al tempo nelle schede partita della home (`white-space:nowrap`).
- **Avviso di spazio**: oltre il 70 % del tetto stimato (2,5 MB) compare una card nella Home e in Salvataggio che invita a esportare il backup e archiviare le stagioni vecchie.
- **PDF di fine partita (singola partita)**: aggiunte le mappe di calore dei turnover e delle difese (disegnate con i primitivi del MiniPDF; assenti nel PDF «generali» e nelle partite senza posizioni).
- **Verifica**: test unitari mirati (cambio campo, avviso di spazio, PDF), golden e screenshot con baseline approvate, prova in Chromium di tastiera/mouse e generazione reale del PDF.

## Tracciamento passaggi: campo, heat map, statistiche (richiesta dell'utente; ramo `heatmap-passaggi`)
- **Campo dal vivo**: scritte «SEGNIAMO» / «DIFENDIAMO» nelle end zone (girano con il campo) e nome della end zone che attacchiamo nella descrizione; il lato di ogni meta si ricava dal numero di mete giocate (regge a ricaricamento e annulla) e una correzione a mano con «Cambia lato» si porta avanti meta dopo meta. Il disco dopo una difesa è mostrato con un anello nel punto della difesa e il primo lancio parte da lì (se si tocca prima il campo, il punto scelto lo sostituisce); chi ha il disco non può passarlo a se stesso.
- **Heat map** (nuovo nome): nuovi tipi *Mete* (dove si segna) e *Assist* (da dove parte il lancio); «Prese» al posto di «Arrivi dei lanci»; per un giocatore «Lanci» con frecce partenza → arrivo al posto di partenze; le scelte vanno a capo (prima «Huck» era tagliata); nel PDF «heat map».
- **Statistiche**: tabella «passaggi per giocatore» ordinabile (tocco sul titolo della colonna); tolta la «precisione» (anche dai CSV); fasce dei goal per passaggi adattive (quartili dei possessi registrati); nuova scheda «Tipo di lancio» (solo Backhand, Forehand e «Altri»); **tolta la lunghezza dei lanci** (restano l'avanzamento verso la meta e, nel confronto, l'avanzamento medio al suo posto); nel play-by-play il tipo di lancio è scritto per esteso.
- **Verifica**: test mirati, controllo con sequenze casuali di azioni (40 partite sintetiche: coordinate, statistiche, heat map, play-by-play e report coerenti), golden e screenshot con baseline approvate.

## Grafica di campo, heat map e play-by-play (richiesta dell'utente; ramo `grafica-campo`)
- **Campo** (dal vivo e nelle analisi): erba a fasce, bordo bianco, end zone più marcate, linea di metà campo tratteggiata e frecce lievi nel verso dell'attacco; disco disegnato come disco (con ombra e anello pulsante, fermo se si riducono le animazioni), mirino sul punto toccato, frecce con bordo scuro per leggerle su ogni sfondo.
- **Heat map**: celle sfumate con il colore del tipo di evento (arancio prese/lanci, giallo mete, viola assist, rosso turnover, azzurro difese…), numeri solo dove ci sono almeno 2 eventi, legenda a scala, barra delle zone (difendiamo / centro / attacchiamo) e scritte SEGNIAMO / DIFENDIAMO; ogni scelta ha il pallino del suo colore.
- **Play-by-play**: passi numerati sul campo (i vecchi più chiari, il corrente evidenziato con i cartellini del nome di chi lancia e chi riceve), mete con pallino di esito (verde goal, rosso subita), barra di avanzamento, comandi grandi, elenco raggruppato per possesso con tempo e **passi toccabili** (nuova azione `an_pj`: si va a quel passo).
- **Verifica**: test mirati, golden e screenshot (chiaro e scuro) con baseline approvate.

## Lato di partenza, radar del giocatore, esporta e colori (richiesta dell'utente; ramo `scelta-lato-radar-giocatore`)
- **Lato di partenza**: nel form «Nuova partita» (registrazione avanzata) e in «Modifica dati partita» si sceglie in quale end zone si segna nella prima meta (sinistra o destra sul campo dello schermo, `g.sl`); da lì il lato si alterna a ogni meta e dopo l'half come prima.
- **Play-by-play**: la voce c'è solo nelle statistiche della singola partita (tolta dalle generali).
- **Radar nella scheda del giocatore** («Rispetto ai compagni»): categorie goal, assist, difese, tocchi, lanci completati, presa, avanzamento (quelle con dati, almeno 3), calcolate sulla partita singola oppure sulle partite incluse; ogni asse va da 0 al valore più alto fra i compagni, tratteggio = media degli altri, tabella con valore, media e posto in classifica.
- **Esporta dati**: i file CSV/JSON dei passaggi stanno nella sezione «Esporta» (con PDF e testo), non più sotto le analisi.
- **Colori coerenti con l'app**: turnover arancione, difesa blu, goal (e assist) verde, pull indaco; frecce dei lanci non riusciti arancioni; campo smorzato nella heat map per far risaltare i colori.

## Heat map: frecce per huck e lanci, sfumatura, barra fissa (richiesta dell'utente; ramo `heat-frecce-huck`)
- **Huck** (squadra e giocatore): una freccia dalla partenza all'arrivo di ogni lancio che avanza almeno la soglia, completato o no. **Lanci e huck**: freccia arancione solo per errore di lancio o difesa avversaria; un lancio giusto non preso per un errore di ricezione (drop) resta bianco, con un pallino arancione dove è caduto. Vale anche per il play-by-play. Legenda dei colori sotto la mappa.
- **Sfumatura**: densità liscia (ogni evento è una macchia gaussiana di ~3,5 m, griglia fine 48 × 24, più scura dove si sommano; scala relativa al picco), con i numeri esatti dei riquadri da 2 eventi in su.
- **Barra Base/Avanzate** fissata in alto: lascia passare i tocchi fuori dal suo pulsante, così i comandi che si vedono sotto (es. «Cosa mostrare») si possono toccare.

## Revisione generale: codice non usato e prestazioni (richiesta dell'utente; ramo `revisione-generale`)
- **Tolto il non usato**: `trkDupIds`, `TRK_ORI`, `trkSideFlip` (e i loro test), regole CSS di funzioni già tolte (classifica a barre, riquadro MVP, interruttori, selettore colori, marcatori vecchi del campo). Nessuna azione dell'interfaccia senza un pulsante che la emetta; nessun `@keyframes` inutilizzato.
- **Più veloce** (misurato con CPU 4 volte più lenta, come un telefono): le schede dei riepiloghi per meta e quelle delle analisi avanzate fuori schermo non si disegnano finché non servono (`content-visibility:auto`): statistiche di una partita da ~480 a ~220 ms, play-by-play da ~350 a ~140 ms. La heat map usa un tracciato per livello di intensità (10) invece di centinaia di riquadri (meno elementi, stessa resa). La variabile `--stk` si riscrive solo se cambia (evita di ricalcolare gli stili di tutta la pagina a ogni disegno).
- **Test**: negli screenshot di pagina intera le schede si mostrano sempre (`tests/visual/run.mjs`); la prova PWA cerca «Dati per analisi» nella sezione Esporta.

## Heat map più leggibile, meno schede ripetute (richiesta dell'utente; ramo `heat-leggibile`)
- **Tolte** le schede «Possessi chiusi a goal», «per come iniziano» e la riga omonima nella scheda di squadra: ripetevano hold, break e break chance. Restano le fasce dei goal per passaggi (e i contatori `po` sono stati tolti dalle statistiche).
- **Heat map**: 5 livelli netti (il più alto è il colore pieno, opacità 34–100 %), macchie meno sfumate e più larghe solo quando gli eventi sono tanti (così la squadra non diventa un mosaico), numeri più piccoli, legenda a 5 gradini; «Prese» e «Lanci (partenze)» in rosa, per non confonderli con gli altri colori dell'app.
- **Pull**: un pallino nel punto preciso dove è finito il disco (nessuna zona colorata).

## Regola della end zone che attacchiamo (richiesta dell'utente; ramo `regola-end-zone`)
- Dentro la end zone che attacchiamo non si passa. Un disco recuperato (difesa/errore avversario) o un portatore scelto a mano dentro quella meta riparte dalla linea di meta; la scheda Passaggi lo dice. I passaggi che arrivano o partono da dentro la meta sono segnalati in «Modifica meta». I dati già registrati non cambiano (la partenza «dalla linea» è derivata, non salvata).
- Controllata la partita Mixed di prova: 2 passaggi partivano da dentro la meta, ora partono dalla linea.

## Legenda, cambio di account, conflitti, statistiche su tre livelli (richiesta dell'utente; ramo `sync-statistiche-livelli`)
- **Legenda delle avanzate**: ora subito dopo la tabella «Avanzate · passaggi per giocatore» (spiega proprio le sue colonne), non più in fondo dopo le altre schede.
- **Cambio di account sullo stesso telefono**: i dati locali non passano più da soli a un altro account. L'archivio ha un proprietario (`ult-owner`); se si accede con un account diverso, o i dati non sono mai stati collegati, o online c'è già qualcosa, il primo giro non invia né scarica e mostra la scelta: collega/unisci, archivio separato (o solo dati online), non collegare. Prima di cambiare archivio si salva una copia (`prima-account`); se non riesce, non cambia niente. Lo stesso account che torna non viene interrogato; chi era già collegato non si accorge di nulla.
- **Versioni monotone e conflitti**: la versione di un documento sale a ogni modifica (mai sotto la precedente o quella online nota, anche con l'orologio sbagliato). Cambiato da entrambe le parti con contenuti diversi = conflitto: niente si sovrascrive, foglio con i numeri delle due versioni e le scelte (tieni entrambe / questa / online; rosa: unisci; eliminata contro modificata). `put_docs` accetta `base` (controllo al momento della scrittura): **serve rieseguire `docs/supabase/schema.sql`** su Supabase; l'app funziona anche senza, perché controlla prima di scrivere.
- **Statistiche su tre livelli**: Riepilogo (sei numeri, andamento, «contro zona o contro uomo?», «da guardare»), Analisi (una sezione alla volta), Dettagli (la pagina completa di prima, con filtri, tabelle, cronologia ed esportazioni). Ogni numero con il suo denominatore, nessuna interpretazione (l'etichetta «pochi dati» è stata poi tolta su richiesta). Dettaglio in `ARCHITETTURA.md` §4b.
- Controlli: test di sincronizzazione 41 (erano 28), schema SQL 49 controlli, test dei livelli 12, tutte le mutazioni `sync:` rilevate; scenari golden s1 s2 s3 s4 s6 s7 s8 s11 s12 s13 s15 e screenshot aggiornati (campo `u` +1 per modifica con l'orologio fermo).

## Movimento, modalità campo, cosa è cambiato (richiesta dell'utente; ramo `animazioni-modalita-campo`)
- **Tolta** l'etichetta «pochi dati» (testo, stile, test, prove con difetti simulati, documenti). Restano i denominatori («x su N», «in N mete») e, nel confronto uomo/zona, l'avviso «Meno di 5 mete in una delle due colonne».
- **Movimento**: molle da 270–350 ms (prima fino a 870), tasti in 90 ms senza molla, fogli 220 ms in apertura e 150 in chiusura, contenuto dei fogli senza cascata, cambio pagina 220 ms. Goal e turnover senza onda a tutto schermo: anello sul tasto, targhetta del possesso che pulsa, riga del recap in 180 ms, punteggio in 200 ms. Token `--mv-press/fast/base/fx`.
- **Modalità campo** (Impostazioni → Aspetto): trasparenze e animazioni ridotte; contrasto alto con pulsanti più grandi. Foglio `18-modalita-campo.css`.
- **Riepilogo**: «Cosa è cambiato» (1° e 2° half; nelle generali, ultima partita contro le precedenti): hold, break, turnover per meta con valori, denominatori e differenza, in ordine di variazione.
- **Ridisegno mirato** (`paint` in `32-render.js`): a schermata invariata si sostituiscono solo i blocchi cambiati (il resto di `#app` resta com'era: focus, scorrimenti, animazioni in corso). Gli scenari golden restano identici tranne la posizione di scorrimento (ora quella vera). CSS: tolti i duplicati delle transizioni di pagina e accorciate le ultime animazioni lunghe; il consolidamento generale dei fogli (oltre 100 KB in 17 file) non è stato fatto, per non rischiare l'aspetto.

## Statistiche riorganizzate (richiesta dell'utente; ramo `statistiche-riorganizzate`)
- **Ogni numero ha una casa**: tolti i doppioni fra Riepilogo, Analisi e Dettagli. Dettagli non ripete più le righe hold/break (ora tessere in Riepilogo e Analisi), il confronto uomo/zona, i turnover per zona di campo, le schede dei passaggi di squadra, le mappe e il confronto giocatori (ora in Analisi: Zona, Turnover, Passaggi, Giocatori); l'andamento delle partite è solo nel Riepilogo. Il confronto fra giocatori ora si vede con ogni partita, non solo con i passaggi registrati.
- **Grafica**: tessere (valore grande, «x su N») al posto delle righe con barra; i numeri di squadra dei passaggi pure; un solo confronto uomo/zona per il Riepilogo con un solo avviso; «Cosa è cambiato» con i due valori affiancati; filtri in una riga che dice cosa è attivo; barra delle sezioni di Analisi che scorre di lato; heat map e confronto già aperti alla prima visita; definizioni in una legenda per gruppo.
- **Nessun calcolo cambiato**; aggiunta nel confronto uomo/zona la riga «Turnover avversari causati per meta». Tolti `anHtml`, la scheda «Da guardare» e la nota del filtro.

## Traguardi raggiunti
- **M1** (app installabile e offline con dati sul dispositivo): ✅ Fasi 2, 4, 3 e 5, con i dati veri migrati dall'utente.
- **M2** (sincronizzazione online): ✅ Fase 6, provata dall'utente con il servizio vero.
- **Fase 8** (documentazione) ✅. **Fase 7** (moduli ES) ✅ su richiesta dell'utente, pubblicata; da confermare su iPhone reale.

## Statistiche: interruttore avanzate e legende (ritocco)
- «Statistiche avanzate» in Dettagli è ora un interruttore (`role="switch"`, `data-a="view" data-v="t"` alterna; `a`/`b` restano per accendere/spegnere), al posto della scelta Base | Avanzate. Stile in `10-ux-fase6-statistiche.css` (`.swr`, `.swi`), versione ad alto contrasto in `18-modalita-campo.css`.
- «ⓘ Come si leggono» non ha più il margine superiore negativo (`.lgr` in `01-base.css`): non si appiccica alla riga sopra (es. «Difese 12 (tuffo …)»).
- Test: nuovo test unitario in `livelli.test.mjs`; scenari golden, PWA e visual usano `view t`; baseline golden/visual rigenerate.

## Mixed: quote in campo e ABBA fissa
- Scegliendo la linea, quando un genere ha raggiunto la sua quota (es. 4 uomini su 4) i nomi non ancora scelti di quel genere vanno in ombra (`.ptile.dim`) e il tocco è rifiutato con un avviso («Hai già 4 uomini…»); chi è già scelto resta com'è e si può togliere. Le quote vengono da `genFull` (`24-regole-mixed.js`) e valgono solo con la maggioranza nota e senza giocatori senza genere.
- ABBA: la maggioranza si sceglie liberamente fino alla fine della prima meta (`g.A` si aggiorna a ogni avvio finché non c'è una meta conclusa). Dopo, `majLocked` nasconde i pulsanti e il pulsante `maj` non fa nulla: la maggioranza segue la sequenza A‑B‑B‑A. Se `g.A` non era mai stata fissata, la scelta resta possibile.
- Test: `game-rules.test.mjs` (genFull, majLocked), golden s2 (`donne-al-completo`, `donna-in-piu-bloccata`).

## Analisi: voci solo con la registrazione avanzata
- Le voci **Giocatori** (confronto giocatori) e **Passaggi** dell'Analisi compaiono solo se nelle partite scelte c'è almeno un possesso registrato in modo avanzato (`anSecs` in `27h-statistiche-livelli.js`). Nelle partite semplici non ci sono; una sezione non disponibile torna ad Attacco.
- Eccezione: in una partita **Mixed** semplice «Giocatori» resta, perché contiene il confronto uomini/donne (`genCard`); il confronto giocatori però non c'è.
- La nota sotto la barra dei livelli è generica («Una sezione alla volta: scorri le voci per vederle tutte»).

## Ridisegno UI · A e B (basi grafiche)
- **A.** Corretta la sovrapposizione in «Cosa è cambiato» (la classe `.chv` serviva anche alla freccina: ora `.cdv`). Nuovo `tools/lint-css.mjs` (in `npm test`): segnala una classe definita in due fogli con proprietà quasi del tutto diverse; le eccezioni volute stanno in `tools/lint-css-eccezioni.json`.
- **B. Token** in `app/css/00-token.css`: testo a 7 livelli + «th» (34/28/22/17/15/13/12 e 11), angoli 8/12/16/22/pillola (+34 per i pannelli dal basso), spazi, durate `--mv-*` (stesse di `MV` in `js/02-molle-ios.js`), colori con significato (`--ok/--err/--warn/--info` e tinte) e serie dei grafici (`--dv-1..4`). I numeri scritti a mano in CSS e negli stili dentro i template sono stati portati ai token (il PDF/report resta autonomo, con i suoi valori).
- **Fogli rinominati per ruolo** e uniti i tre più piccoli (stesso ordine di cascata): `06-aiuto-motivi`, `07-conferma`, `08-menu-scorrimento`, `09-allineamento`, `10-statistiche`, `11-partita-in-corso`, `12-vetro-liquido`, `13-avanzata`, `14-rifinitura`, `15-modalita-campo`.
- **Non fatto di proposito:** i 29 `!important` rimasti servono a modalità campo, «riduci movimento», trascinamento e vetro; non ho sostituito in blocco i colori esadecimali delle palette di dominio (campo, mappa di calore): sono definiti una volta e vanno toccati solo con la schermata sotto gli occhi.

## Ridisegno UI · C–H
- **C. Componenti:** una sola tessera numerica (`.kts/.kt`, anche fine partita, scheda giocatore, turnover per zona); interruttori (`swRow` in `26-filtri.js`) per «Statistiche avanzate» e Modalità campo; Nuova partita a blocchi con tipo preimpostato e timeout in «Altre impostazioni»; comandi del campo con etichetta; tessere dei passaggi senza dato raccolte in una riga.
- **D. Partita in corso:** barra di stato compatta, azioni rare in riga piccola (`.lvX`), timeout leggibili, tinte scure più vive, Goal/Turnover fissi (`.lvQ`) in registrazione avanzata su telefono.
- **E. Home/Evento/Squadra/Impostazioni:** Crea partita grande in alto, «Nuovo evento» piccolo, evento con riga riassuntiva, Squadra a righe compatte (`body.edm` apre i selettori), Salvataggio a elenco, sfumature delle card più tenui.
- **F. Statistiche:** `cvDen` (valore e denominatore in piccolo), fine partita con 4 numeri, sezioni linee/connection richiudibili (`fold` in `16-aggregati-linee.js`), «Vai a» fisso, sfumatura sulle tabelle larghe, mappa di calore con tinta gialla e contorno.
- **G/H.** Scorrimento direzionale tra le sezioni dell'Analisi, pressione uniforme su righe e card, Home a due colonne da 900 px.
- **Non fatto di proposito:** cancellazione di una riga con chiusura in altezza (richiede di tenere la riga nel DOM durante il ridisegno a pezzi: rischio sui gesti di scorrimento); il contatore del punteggio che scorre c'era già (`numFx`); le card erano già piatte, non c'era vetro da togliere; «Crea» in alto a destra in Nuova partita (il pulsante fisso in basso già c'è).
- **Test:** la suite di sicurezza non era più allineata alle statistiche a tre livelli, al ridisegno a pezzi e al primo collegamento online (falliva già dalle versioni pubblicate): corretta, ora passa.

## Rifiniture grafiche dopo il ridisegno
- Squadra in «Modifica»: i selettori ruolo/linea/genere restano dentro la card (padding ridotto e spazio tra i gruppi).
- Impostazioni → Salvataggio: le icone dentro il quadrato sono centrate (`.ico svg` senza il margine delle icone nel testo).
- Caselle richiudibili (Filtri, Heat map, Play-by-play, Confronto…): angolo interno = angolo della card − margine; la freccia ha il suo respiro a destra.
- Mappa di calore: palette e tratti come prima del ridisegno (rosa «prese», giallo «huck», nessun contorno).
- Andamento della partita: resta la versione aggiornata del ridisegno (richiesta dell'utente).
- Grafici: nel play-by-play e nella legenda del confronto giocatori solo il numero di maglia (`short` in `27e-avanzata-vista-analisi.js`); senza numero, il primo nome.

## Correzione: testi negli SVG e Modifica/Fine di Squadra
- Nel ridisegno la sostituzione dei corpi di testo aveva portato a 11 px anche i testi dentro gli SVG, che usano le unità del disegno: numeri della heat map, numero del disco nel play-by-play e etichette del radar diventavano giganti. Ripristinati 1,7 / 2,4 / 3,6 e aggiunto `tests/unit/svg-testi.test.mjs`.
- Squadra: «Modifica» / «Fine» compare anche nella barra in alto quando il titolo grande scorre via (`.nbr` in `10-statistiche.css`, costruito in `32-render.js`).

## Registrazione avanzata: il disco dopo una difesa; Termina partita
- Dopo una difesa il disco resta nel punto della difesa e il primo passaggio parte da lì (già era così nei dati). Prima, però, appena si toccava un punto sul campo il disco spariva e restava solo il mirino: sembrava che il disco si fosse spostato. Ora il disco resta dov'è e, con un portatore noto, si vede il passaggio in arrivo (linea tratteggiata `.fpv` dal disco al mirino).
- Un tocco sul campo, quando non si sa chi ha il disco ma si sa dove è caduto, non lo sposta più (avviso). Per spostarlo c'è il comando «Sposta disco» (`av_mv`, `T.mv` in `UI.T`): senza portatore sposta il punto di presa, con il portatore scelto a mano sposta il punto di partenza del passaggio.
- «Termina partita»: l'attributo `class` era scritto due volte (il secondo veniva ignorato), quindi mancava il margine e il pulsante stava incollato ai recap. Ora le classi passano da `offA`; il pulsante è rosso pieno (`.endb`), staccato di 32 px. Tolto anche `content-visibility:auto` dai recap (altezze provvisorie sbagliate che facevano comparire riquadri vuoti).
- Test: `avanzata-tracking.test.mjs` (nuovo caso sul «Sposta disco»).

## Rifiniture: Come si leggono, Vai a, card partita
- «Come si leggono»: padding orizzontale, così ⓘ e freccia non toccano il bordo.
- «Vai a» (Dettagli/Generali) e sezioni dell'Analisi: niente blocco unico con sfondo; tasti singoli pieni con ombra (si leggono sopra il contenuto), centrati quando ci stanno, scorrevoli altrimenti.
- Card partita: tolta la freccia a destra (la card si tocca tutta).

## Testi piccoli e Modifica di Squadra
- **Tolti:** la nota sotto la barra dei livelli (Riepilogo/Analisi/Dettagli), la frase «In linea · tocca un giocatore per ⭐/💀» ripetuta in ogni recap, la riga «Mete: attacco vs uomo…» della sezione Zona (i numeri sono già nelle tabelle; resta solo l'avviso sul campione), la riga «Ruolo, linea e genere non impostati» sotto ogni giocatore senza dati, il secondo «Scegli almeno 2 giocatori», il suffisso «Solo su questo dispositivo» ripetuto sull'effetto vetro.
- **Riscritti:** timeout in Nuova partita (era contraddittorio: «Massimo 2 a partita…» con 2 a squadra), lato di partenza, descrizione dell'interruttore delle statistiche avanzate (una sola, non due varianti), spiegazioni di combinazioni di linea, fasce di passaggi, tipo di lancio, heat map, play-by-play, confronto e radar, esportazione, impostazioni dell'evento, squadre e filtri.
- **Modifica/Fine in Squadra:** il pulsante nella barra in alto ha lo stesso aspetto (vetro) e la stessa posizione orizzontale di quello della pagina, anche a 700–1600 px; prima era verde e attaccato al bordo dello schermo.

## Vai a / sezioni Analisi scorrevoli; «−» di Modifica a destra
- Le barre di tasti («Vai a» in Dettagli/Generali, sezioni dell'Analisi) scorrono in orizzontale sugli schermi stretti, con i bordi sfumati che indicano che c'è altro; non ignorano più i tocchi (`pointer-events:none` tolto). Sugli schermi larghi, dove i tasti ci stanno tutti, restano centrate (margini automatici su primo e ultimo tasto).
- Squadra, Modifica: il tasto rosso «−» per togliere un giocatore sta a destra della riga, dove compare «Elimina» quando si scorre la riga (prima era a sinistra, dal lato opposto). La riga lascia lo spazio a destra (`margin-right:34px` in `08-menu-scorrimento.css`).
- Test: `secx-scorrimento.test.mjs` (nuovo). Non verificato su iPhone reale.

## Assist secondari e registrazione avanzata su iPad e schermi grandi
- **Assist secondari** (il passaggio prima dell'assist): contatore `sa` in `27b-avanzata-statistiche.js` (formula e casi esclusi in `docs/STATISTICHE-AVANZATE.md`). Dato dei soli possessi tracciati, quindi **non** nella tabella di sempre (che conta tutte le mete, anche quelle in modalità semplice) ma dove c'è la copertura: colonna «Ass.2» della tabella dei passaggi per giocatore, tessera nella scheda del giocatore (con «solo in N mete con passaggi registrati»), tessera «Assist secondari» nelle statistiche di squadra (su N goal con assist registrati), confronto fra giocatori («per meta») e colonna `assist_secondari` del CSV.
- **Registrazione avanzata su tablet e schermi grandi** (`13-avanzata.css`): in orizzontale da 900 px il campo sta a sinistra, grande (colonna 1,9 : 1), con meta, Goal/Turnover/Difesa, timeout e giocatori in campo a destra; da 1100 px la pagina si allarga fino a 1480 px (solo in questa vista). In verticale (iPad in piedi, 700–899 px o finestre alte) una colonna, il campo usa tutta la larghezza e Goal/Turnover restano sotto il campo come sul telefono. Giocatori e comandi del campo più grandi dal tablet in su (56 px). Il telefono (< 700 px) non cambia.
- Test: `avanzata-statistiche.test.mjs` (assist secondari), `avanzata-schermi-larghi.test.mjs` (nuovo). Non verificato su iPad reale: schermate headless a 1024×768, 820×1180, 1366×1024, 1600×900.

## Scheda giocatore: conteggio del plus/minus, radar accanto, foto
- **Conteggio del plus/minus** (`playerHtml` in `37-vista-modifica.js`): ogni voce col suo peso come nelle app di statistiche: +1 goal, +1 assist, +1 difese, −1 turnover per errore di lancio, −1 per errore di presa (e «altri turnover»: grande difesa avversaria, intercetto, stall o tipo non registrato), uguale plus/minus. La formula del plus/minus **non cambia** (`g + a + df − to`). Sopra, mete giocate (attacco/difesa), partite e tocchi. Gli **assist secondari non contano nel plus/minus**: stanno sotto, in una riga a parte con «solo in N mete con passaggi registrati». I turnover si dividono con `toKinds` (`07-statistiche.js`).
- **Radar accanto**: dal tablet in su (≥ 760 px) conteggio a sinistra e radar «Rispetto ai compagni» a destra; sul telefono uno sotto l'altro. Tolta la tessera «Plus/minus» (ora è il totale del conteggio); le altre tessere stanno sotto «Per meta».
- **Foto del giocatore**: si tocca il tondo in cima alla scheda (fotocamera o libreria dell'iPhone); l'immagine si ritaglia al centro in un quadrato e si riduce a 128 px JPEG (qualche KB), salvata come `img` del giocatore in rosa (non nelle partite, quindi una sola copia). «Rimuovi foto» la toglie. Senza foto resta il numero nel tondo; con la foto il numero sta in un cartellino. Il campo `img` accetta **solo** un JPEG in data URL (`IMG_OK` in `03-stato-dati.js`): alla lettura dei dati, nell'importazione dei backup e nella sincronizzazione ogni altro valore viene tolto. Viaggia con backup, copie e sincronizzazione. Non c'è ancora nella lista della Squadra.
- Test: `foto-giocatore.test.mjs` (nuovo).

## Squadra: foto nella rosa e due colonne dall'iPad in verticale
- Ogni riga della rosa ha un tondo con la foto del giocatore o, senza foto, l'iniziale; toccandolo si sceglie o si cambia la foto (azione `pimgt`, `UI.PIMG` dice di chi è; stesso campo `img` e stesse regole di sicurezza della scheda giocatore). La riga con ruolo/linea sotto il nome si sposta di conseguenza (`08-menu-scorrimento.css`).
- La rosa passa su due colonne da 740 px (prima 860): iPad in verticale da 744 px (mini) a 834 px, anche in modalità Modifica. Test: `rosa-due-colonne.test.mjs` e un caso in `foto-giocatore.test.mjs`.
## Heat map più precisa
- **Zone più nette** (`anHeatHtml` in `27e-avanzata-vista-analisi.js`): griglia di calcolo più fine (96 × 48, circa 1 m per cella invece di 2) e sfumatura più stretta: 1,2 + 0,3·ln(N) metri, al massimo 2,6 (con 10 eventi 1,9 m; prima 2 + 0,55·ln(N), fino a 6 m). Le macchie seguono dove succedono davvero le cose, non si fondono in una nuvola unica. I numeri esatti sui riquadri e i 5 livelli restano.
- **Punti esatti**: nuova scelta «Come mostrarli» (`an_hv`, `UI.AN.hv`): «Zone» (come prima, ora più precisa) oppure «Punti esatti», un pallino semitrasparente per ogni evento con posizione, nel suo punto (dove si sovrappongono il colore è più intenso). Non c'è per frecce (lanci, huck) e pull, che si vedono già punto per punto. `trkHeat` restituisce anche `pts` (le posizioni).
- Il PDF di una partita non cambia (riquadri 16 × 8). Test: `avanzata-analisi.test.mjs` (nuovo caso).
## Rispetto ai compagni: turnover; confronto giocatori anche in semplice
- **Radar «Rispetto ai compagni»** (scheda giocatore): l'asse «Presa» è sostituito da **«Turnover»** (turnover per meta fatti dal giocatore, da `stats()`: c'è in tutte le partite, anche in semplice). Sul turnover **meno è meglio**: il posto in classifica conta chi ne fa meno e la riga della tabella lo dice («meno è meglio»); una nota lo ricorda sotto il radar. La presa resta nel confronto fra giocatori (barre).
- **Analisi → Giocatori** c'è sempre (prima solo con i passaggi registrati o per il Mixed): il **confronto giocatori** funziona anche per le partite in semplice con goal, assist, difese e turnover per meta; le righe senza dati (tocchi, lanci, presa, avanzamento) non si mostrano. Se ci sono giocatori con passaggi registrati l'elenco resta quello di prima. Anche il radar del confronto ha il turnover al posto della presa.
- Test: `avanzata-analisi.test.mjs` (nuovo caso) e `livelli.test.mjs` (aggiornato).

## Numero progressivo della versione
- Le pubblicazioni hanno, oltre al codice (hash), un numero progressivo che parte da `buildBase` = 86 (`tools/hosting.json`; è l'ultima versione dell'artefatto originale secondo l'utente, non verificabile nel repository). La 36ª pubblicazione dal repository (e9fe2b88e502) vale 122, la successiva 123.
- `tools/publish-pages.mjs` legge `build.json` dal sito già pubblicato (la prima volta conta i commit «Pubblica versione …» di gh-pages), calcola il numero (`tools/build-number.mjs`: +1 se il contenuto è nuovo, invariato se è lo stesso) e lo scrive in `build.json` accanto al sito. `build.json` è precaricato dal service worker (c'è anche offline) e **non** entra nell'hash della versione. Nei build locali vale `n = 0` e l'app non mostra nulla.
- L'app lo legge in `41-pwa.js` (`SYS.BUILD`) e la card Salvataggio scrive «Versione dell’app: 123 · e9fe2b88». Il messaggio del commit di gh-pages riporta «n. 123».
- Test: `numero-versione.test.mjs` (nuovo); `tests/pwa/run.mjs` ora prova il sito con il numero e controlla la card.
- In `app/` c'è un `build.json` segnaposto (`{"n":0}`): serve perché anche l'app servita direttamente (sviluppo, test) trovi il file senza errori 404; la pubblicazione lo sostituisce con il numero vero.

## Formati di partita: Indoor 5v5 e Personalizzata
- Nuovo modulo dati `app/js/01a-formati.js` (`FORMATI`): per ogni formato giocatori per squadra, punti per vincere, timeout, campo in metri e soglia huck di partenza. **Grass** 7v7 a 15 (campo 100 × 37, mete 18), **Beach** 5v5 a 13 (75 × 25, mete 15), **Indoor** 5v5 a 13 con le regole del beach e 1 timeout (campo 36 × 18 m, mete 4 m: nel mezzo di 30–40 × 15–20 m e mete da 3–5 m), **Personalizzata**.
- **Personalizzata**: nel modulo «Nuova partita» si scelgono giocatori per squadra (3–9), punti per vincere (3–25) e campo (lunghezza 20–200 a passi di 5 m, larghezza 10–100, mete da 0 a un terzo della lunghezza); i valori di partenza sono quelli del formato scelto un attimo prima (o, la prima volta, dell'indoor). Si salvano nella partita (`maxp`, `cap`, `fld`; i timeout restano in «Altre impostazioni»). Una nuova personalizzata riparte dai valori dell'ultima.
- **Dati partita**: i quattro formati si cambiano anche dopo (grass/beach/indoor riportano i loro valori e tolgono il campo scelto; la personalizzata si porta dietro il campo di prima e ha i suoi comandi per giocatori e punti). Il campo e la soglia huck della registrazione avanzata seguono il formato: huck di partenza 35 m (grass e beach, come prima, nessun dato esistente cambia), **12 m indoor**, circa il 35 % della lunghezza nelle personalizzate; sempre modificabili.
- Etichette (intestazione, eventi, PDF), scelta del formato per squadre ed eventi (Grass, Beach, Indoor) e `applyTm`/eventi usano `FORMATI`. Icone nuove: sliders (personalizzata) e campo (indoor) al posto delle emoji.
- Test: `formati-partita.test.mjs` (nuovo) e lo scenario golden `s16-formati-partita` (creazione di indoor e personalizzata, 4 giocatori in campo, registrazione avanzata sul campo 36 × 18, cambio di formato).

## Eventi con regole personalizzate
- Il formato **Personalizzata** si sceglie anche per un **evento** (creazione e «Modifica» dell'evento): giocatori per squadra, punti per vincere, campo (lunghezza, larghezza, mete) e timeout si impostano una volta sola e salvano sull'evento (`mode:'custom'`, `n`, `cap`, `fld`, `tmax`). Ogni **partita nuova dell'evento** parte con quelle regole (`applyEv`, anche scegliendo l'evento dal modulo «Nuova partita»); si possono ancora cambiare partita per partita. Esempio: il torneo for fun del weekend con le sue regole, senza ripeterle a ogni partita.
- Cambiando il formato dell'evento (o scegliendo una squadra con un formato) i valori personalizzati dell'evento spariscono; le partite già create non cambiano. Nell'elenco degli eventi compare «Personalizzata 4v4».
- Codice: `fmtSwitch` e `fmtTweak` in `01a-formati.js` sono condivisi da partita, modulo e evento. Test: `formati-partita.test.mjs` (nuovo caso) e lo scenario golden `s16-formati-partita` (evento con regole, partita creata dall'evento, cambio a grass).

## Nuova partita: timeout sempre visibili
- Tolto il menù a scomparsa «Altre impostazioni», che conteneva una sola scelta: il numero di timeout per squadra sta ora nella card «Gioco», sotto «Si inizia in» (con la nota «Con 2 a squadra, al massimo 1 per tempo»). Gli scenari golden `s2` e `s3` non aprono più `nfmore`.

## Misure del campo cambiabili in ogni formato
- Grass, Beach e Indoor partono con le loro misure standard, ma ora si possono cambiare (lunghezza, larghezza, profondità delle mete) **in tre punti**: nel modulo «Nuova partita» (sotto il tipo di partita, con «Misure standard» per tornare indietro), nei **dati della partita** (anche per le partite registrate in modo semplice: prima il pannello c'era solo con la registrazione avanzata; la soglia huck e le altre scelte avanzate restano solo per quelle) e nelle **regole dell'evento** (le partite nuove dell'evento partono con quel campo).
- Nella partita si salva `fld` solo se le misure sono diverse dallo standard del formato (`fmtFldStd`); cambiando formato le misure tornano a quelle del nuovo formato. `fmtSpec` usa `fld` per ogni formato; `fmtTweak` cambia il campo in ogni formato, giocatori e punti solo nella personalizzata, `'R'` toglie le misure scelte. La soglia huck di partenza resta quella del formato (modificabile).
- Test: `formati-partita.test.mjs` (nuovo caso), `avanzata-tracking.test.mjs` (il pannello delle misure c'è sempre) e lo scenario golden `s16-formati-partita` (grass con campo cambiato, beach in semplice, evento grass con campo).

## Correzione: i tasti di ruolo, linea e genere in Squadra non rispondevano
- **Causa.** Quando si tocca un tasto l'app gli dà per un attimo la classe `prs` (effetto «vetro premuto», `39-gestori-input.js`). La riga di riepilogo sotto il nome del giocatore («Handler · Attacco») usava **la stessa classe** `prs` e in modalità Modifica la regola `body.edm .pr .prs{display:none}` la nascondeva: il tasto premuto spariva sotto il dito (larghezza 0) e il tocco non arrivava. Con un tocco simulato istantaneo non si vedeva (per questo i test non l'avevano trovato), ma con un dito vero sì.
- **Correzione.** Il riepilogo ora è `prsum`; `prs` resta solo l'effetto del tasto premuto. Test `squadra-tasti.test.mjs`: nessun selettore CSS usa `.prs` se non su un `button`, nessun markup scrive `class="prs"`.
- Da ricordare: una classe aggiunta al volo dal codice (`classList.add`) non deve coincidere con una classe di markup che ha regole di layout.

## Ruolo e linea per squadra
- In **Squadra → Modifica** dentro una squadra, ruolo (Handler/Cutter) e linea (Attacco/Difesa) di un giocatore si cambiano **solo per quella squadra** (come il numero di maglia); nel «Tutti» restano quelli predefiniti, che valgono per tutte le squadre senza eccezioni. Il genere resta uguale per tutti (serve alle regole del Mixed).
- Dati: `t.ov = {idGiocatore: {role?, line?}}` su ogni squadra (sempre presente dopo `normS`); chiave assente = come il predefinito, `''` = nessun ruolo/linea in quella squadra. Se si imposta il valore uguale al predefinito l'eccezione sparisce (ripremere un tasto equivale a tornare al predefinito). `tattr(t, giocatore, 'role'|'line')`, `tv` e `gattr(partita, giocatore, campo)` in `03-stato-dati.js` danno il valore della squadra.
- Le **partite** di una squadra hanno il ruolo e la linea della squadra (creazione, «aggiungi giocatore alla partita») e seguono quando l'eccezione cambia; cambiando il predefinito dal «Tutti» le partite delle altre squadre seguono, quelle della squadra con l'eccezione la tengono. Togliere un giocatore da una squadra (o eliminarlo) toglie la sua eccezione, e «Annulla» la ripristina.
- Interfaccia: i tasti diversi dal predefinito hanno il contorno verde; una nota in Modifica lo spiega.
- Test: `ruolo-per-squadra.test.mjs` (funzioni pure) e lo scenario golden `s17-ruolo-per-squadra` (tocchi su tasti, partite, Annulla).

## La foto del giocatore si sincronizza
- Verificato (scenario golden `s18-foto-sincronizzazione`, servizio finto): la foto (`img` del giocatore) fa parte del documento «roster» che la sincronizzazione invia e scarica, passa dalla stessa pulizia dei dati importati (solo un piccolo JPEG valido; ogni altro valore viene scartato) e compare sul secondo dispositivo, anche nella rosa. Cambiare una foto aggiorna la versione della rosa come ogni altra modifica.
- Misure: una foto pesa circa 4–10 KB; il documento della rosa è inviato intero a ogni modifica della rosa (30 giocatori con foto ≈ 0,3 MB), con limite del servizio di 4 MB per documento e invii a pezzi da 1,5 MB.

## Foto protette dalle versioni vecchie dell'app
- **Problema.** Un dispositivo con una versione dell'app che non conosce le foto scarta `img` quando scarica la rosa e, alla modifica successiva, rimanda online una rosa **senza foto**: gli altri dispositivi la scaricavano e le foto sparivano.
- **Correzione** (`syKeepPhotos` in `34c-sync-motore.js`): quando la rosa scaricata non ha il campo `img` di un giocatore e qui c'è una foto valida, la foto **resta**, e la rosa torna in invio così online le foto si ripristinano. La foto si toglie solo se arriva `img: null`, che è ciò che scrive «Rimuovi foto» (prima cancellava il campo): la rimozione quindi arriva anche agli altri dispositivi.
- Limite: finché un dispositivo con la versione vecchia continua a mandare rose senza foto, le foto online possono sparire e tornare a ogni passaggio; il dispositivo aggiornato le rimette. Conviene aggiornare tutti i dispositivi.
- Test: scenario golden `s18-foto-sincronizzazione` (rosa online senza `img` → la foto resta e torna online; «Rimuovi foto» arriva su un secondo dispositivo).

## Squadra: la riga di un giocatore apre la sua scheda
- In **Squadra**, fuori da «Modifica», un tocco su un giocatore (nome, numero, foto, riepilogo o freccina) apre la sua **scheda statistiche** (`pl`, come dalla tabella dei Generali); «‹ Indietro» riporta alla lista nello stesso punto. Nome, numero e foto non si scrivono più con un tocco: si cambiano in «Modifica», dove la riga non apre niente e i campi e i tasti funzionano come prima (la foto si cambia anche dalla scheda). Una freccina a destra segnala che la riga si tocca.
- Tecnica: la riga ha `data-a="pl"` e `data-ne="1"` («non in Modifica»): il gestore dei click la ignora quando `UI.EDM` è attivo; in CSS i campi e il tondo hanno `pointer-events:none` solo fuori da `body.edm`.
- La scheda mostra le statistiche totali con i filtri dei Generali (periodo, contesto, partite incluse), non quelle della sola squadra scelta in Squadra.
- Test: scenario golden `s17-ruolo-per-squadra` (apre la scheda fuori da Modifica, non in Modifica).

## Scheda giocatore: filtri per categoria e squadra
- Nella scheda statistiche di un giocatore compare un riquadro con due righe di tasti: **Categoria** (Tutte / Open / Mixed) e **Squadra** (Tutte / ogni squadra / Senza squadra), ciascuno col numero di partite. Le righe compaiono solo se c'è una scelta vera (almeno due categorie, almeno due opzioni di squadra, o un filtro già attivo). Open e Mixed insieme danno il totale.
- **Valori di partenza.** Aperta da **Squadra**: con una squadra scelta parte sulle statistiche del giocatore **in quella squadra**; con «Tutti» parte su tutte le partite. Aperta dai **Generali**: parte con i filtri categoria e squadra dei Generali. In ogni caso si cambiano con i tasti, senza toccare i filtri degli altri schermi.
- Il sottotitolo sotto il nome descrive il filtro attivo (prima era sempre «Statistiche totali…»). Se nessuna partita corrisponde: «Nessun dato… nelle partite scelte». Dentro una singola partita (scheda dal riepilogo) il riquadro non c'è.
- Tecnica: `UI.PF = {cat, tf}` (impostato su `pl`; cambiato da `pfc` / `pft` in `38-azioni-modifica.js`), `incP()` e `aggP()` in `16-aggregati-linee.js` (partite incluse + categoria + squadra, rispettando le partite escluse), `pfBar` e `pfLabel` in `37-vista-modifica.js`.
- Test: scenario golden `s19-filtri-scheda-giocatore` (valori di partenza da Squadra «Tutti» / squadra / Generali, filtri, Open + Mixed = totale); baseline `s17` e `s3` aggiornate per il nuovo riquadro e sottotitolo.

## Continuous play nelle partite personalizzate
- Nella **personalizzata** (nuova partita, regole di un evento, «Dati partita») c'è la scelta **«Pull ogni meta» / «Continuous play»**; di partenza «Pull ogni meta». Gli altri formati non la hanno (cambiando formato il valore sparisce; nell'evento e nella partita nuova riparte da dove era l'ultima personalizzata o dall'evento).
- Con il continuous play il **pull c'è solo alla primissima meta**. Dopo ogni meta chi ha segnato lascia il disco a terra e lo raccoglie l'altra squadra, quindi la meta successiva parte come prima (chi ha segnato in difesa, chi ha subìto in attacco) ma **la meta in difesa non chiede il pull**: i tasti Goal / Turnover / Difesa / Meta subita sono subito attivi e il disco è dell'avversario. Il testo «Prossima meta» lo spiega.
- Dati: `g.cont = 1` sulla partita (e `cont` su evento e modulo, come `n` e `cap`), e `np = 1` su ogni meta dalla seconda in poi (`npSet` in `05-helper-partita.js`, richiamata da inizio meta, `retype`, cambio formato e interruttore). `locked(meta)` è falsa se la meta ha `np` o un pull; `issues` non pretende il pull se c'è `np`. Un pull registrato comunque vale come sempre.
- Registrazione avanzata: una meta in difesa con `np` e senza pull apre un possesso avversario con origine **`cont`** (esportazioni: «inizio senza pull (continuous play)»), così la catena dei possessi resta coerente.
- Limite noto: dopo l'**half** il pull non si chiede (la regola vale per tutte le mete dopo la prima). Se serve il pull alla ripresa, si può registrare lo stesso con «Registra pull» solo nella modifica della meta.
- Test: scenario golden `s20-continuous-play` (creazione, meta 1 con pull, meta 2 senza pull, meta 3 in attacco, interruttore dai dati, passaggio a beach, evento), unitari in `formati-partita.test.mjs` e `avanzata-modello.test.mjs`; baseline visive dell'aiuto aggiornate.
