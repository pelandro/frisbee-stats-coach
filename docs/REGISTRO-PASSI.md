# Registro dei passi

Ogni passo è un commit sul ramo `sviluppo`. I tag git si creano in locale ma l'ambiente di sviluppo non riesce a pubblicarli su GitHub: per questo gli hash dei checkpoint sono annotati qui.

| Passo | Commit | Stato |
|---|---|---|
| Originale congelato + piano | `44d8575` (tag locale `v0-originale`) | ✅ su GitHub (`main`) |
| Fase 0 — rete di sicurezza | vedi `git log` (commit "Fase 0") | ✅ completata: 71 test unitari, 7 scenari golden (126/126 azioni), 42 screenshot, 14 difetti introdotti rilevati |
| Fase 1 — divisione in file | vedi `git log` (commit "Fase 1") | ✅ `app/` = originale riga per riga (`node tools/verify-split.mjs`); suite completa identica sul target `app` |
| Fase 2 — stacco dagli Artifacts | vedi `git log` (commit "Fase 2") | ✅ `saveFile()` al posto di `window.claude.downloads`; rimossi `db`/`user` (`initDb`/`pushAll`); 5 file modificati + 1 nuovo, CSS invariato (`node tools/verify-split.mjs`); differenze approvate in `tests/golden/baseline/APPROVAZIONI.md` |
| Fase 4 — PWA installabile e offline | vedi `git log` (commit "Fase 4") | ✅ manifest, icone, meta iOS, service worker con precache, `dist/` + pubblicazione su `gh-pages`; 44 controlli PWA (offline vero, aggiornamento, installabilità). **Da provare su iPhone reale**: `docs/PUBBLICAZIONE.md` + `docs/CHECKLIST-IPHONE.md` |
| Fase 3 — persistenza affidabile | *in corso* (passi 3.1 e 3.2 fatti) | 3.1 ✅ archivio illeggibile mai sovrascritto + versione dello schema; 3.2 ✅ copie automatiche (IndexedDB) con elenco e ripristino; 3.3 backup v2 e import sicuro, 3.4 «Ultimo backup» e memoria persistente: da fare |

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

