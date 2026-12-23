# Ultimate Stats Coach

App per registrare le partite di **Ultimate Frisbee** meta per meta e ottenere statistiche per giocatore, squadra, evento e avversario.
È una **PWA**: si installa sulla schermata Home (iPhone prima, Android poi), funziona **senza internet**, salva i dati **sul dispositivo** e, se vuoi, li **sincronizza online** fra più dispositivi.

- Indirizzo dell'app: **https://frisbee-stats-coach.ale-spiritigliozzi.workers.dev** (si apre con Safari e si aggiunge alla Home)
- Nessuna libreria esterna a runtime, nessuna compilazione del codice: sono file HTML, CSS e JavaScript (moduli ES) che il browser legge così come sono. Il sito pubblicato (`dist/`) è lo stesso codice **senza i commenti** (`tools/strip-comments.mjs`, circa 112 KB in meno); i sorgenti in `app/` restano commentati.

Chi riparte da zero (persona o assistente): **leggi prima [`docs/RIPARTENZA.md`](docs/RIPARTENZA.md)** — regole di lavoro, come si prova, cose già inciampate.

## Stato

| | |
|---|---|
| App completa e in uso | ✅ partite live, statistiche, Mixed, report e PDF, backup |
| Uso offline e installazione (iPhone/Android) | ✅ service worker con precache |
| Dati al sicuro | ✅ archivio protetto dalla corruzione, copie automatiche, backup con controllo di integrità, importazione sicura |
| Sincronizzazione online (Supabase) | ✅ email + password, più dispositivi, eliminazioni propagate |
| Test | ✅ unitari, scenari nel browser, screenshot, PWA, sicurezza, schema SQL, «test dei test» |
| Modalità avanzata (opzionale: passaggi, campo, statistiche, analisi, esportazioni, archivio compresso) | ✅ pubblicata (con la revisione UX/UI, senza Classifiche e Rotazioni, con «end zone avversaria = meta»: versione `2c41b6bc91b3`, dal commit `aa6ff79`), provata in browser simulato; ⏳ da provare su iPhone/Android veri: [`docs/RAPPORTO-FINALE-MODALITA-AVANZATA.md`](docs/RAPPORTO-FINALE-MODALITA-AVANZATA.md) |
| Moduli ES (Fase 7) | ✅ conversione meccanica, baseline identiche, pubblicata (da confermare su iPhone reale: sezione «Moduli ES» di [`docs/CHECKLIST-IPHONE.md`](docs/CHECKLIST-IPHONE.md)). Com'è fatta: [`docs/ARCHITETTURA.md`](docs/ARCHITETTURA.md#2-moduli-es-come-si-avvia-lapp-e-perché-lordine-non-dipende-più-dai-file) |

Cronologia completa e motivazioni: [`docs/REGISTRO-PASSI.md`](docs/REGISTRO-PASSI.md).

## Se usi l'app (non sviluppi)
- **Installarla e provarla su iPhone:** [`docs/CHECKLIST-IPHONE.md`](docs/CHECKLIST-IPHONE.md)
- **Portare i dati dall'Artifact all'app installata:** [`docs/MIGRAZIONE-DATI.md`](docs/MIGRAZIONE-DATI.md)
- **Attivare o capire la sincronizzazione online:** [`docs/SUPABASE-GUIDA.md`](docs/SUPABASE-GUIDA.md)
- **Regola d'oro:** ogni tanto, Impostazioni → Salvataggio → **Scarica backup**, e tienilo in iCloud Drive. Su iPhone l'archivio dell'app installata è separato da Safari: **togliere l'icona dalla Home cancella i dati** (restano online solo se hai attivato la sincronizzazione).

## Se sviluppi
Serve **Node ≥ 20** (`npm install`; se manca il browser per i test: `npx playwright install chromium`).

| Comando | Cosa fa |
|---|---|
| `npm run serve` | Serve `app/` in locale (http://localhost:…/app/index.html) |
| `npm test` | **Tutta la suite** (~2 minuti): controllo statico e struttura dei moduli, unitari, scenari nel browser, schema SQL, sicurezza, PWA, screenshot |
| `npm run test:barra` | Barra delle schede con gesti veri: tocco e «premi e trascina» |
| `npm run test:quick` | Come sopra senza screenshot |
| `npm run build` | Prepara `dist/` (copia di `app/` con versione e precache nel service worker) |
| `npm run publish:pages` | Pubblica `dist/` sul ramo `gh-pages` (da lì Cloudflare aggiorna il sito) |
| `npm run test:mutation-app` | «Test dei test»: inserisce difetti nel codice e controlla che i test li vedano |

Tutti i comandi e come si leggono i risultati: [`docs/TEST.md`](docs/TEST.md).

### Regole del progetto
1. **`original/` non si tocca mai.** È l'app originale congelata (con checksum): serve da riferimento per i test.
2. **Nessun cambiamento di aspetto o comportamento senza una richiesta esplicita.** I test lo fanno rispettare: uno scenario o uno screenshot che cambia fa fallire `npm test` finché la differenza non viene approvata con `--approve="motivo"` (resta scritta in `tests/golden/baseline/APPROVAZIONI.md`).
3. **Prima i test, poi la pubblicazione:** `npm test` verde, commit, `npm run publish:pages`.
4. **Mai dati veri nel repository** (solo dati sintetici nei test) **e mai la chiave `service_role`/`secret` di Supabase** (nel codice c'è solo la chiave pubblica «anon», fatta per stare lì; un test controlla che sia così).
5. **Nei moduli niente istruzioni eseguibili al primo livello**: ciò che deve partire all'avvio sta in una funzione `initNN()` chiamata da `js/main.js` (lo controlla `tools/lint-app.mjs`; spiegazione in [`docs/ARCHITETTURA.md`](docs/ARCHITETTURA.md#2-moduli-es-come-si-avvia-lapp-e-perché-lordine-non-dipende-più-dai-file)). Le variabili condivise e modificabili da più file stanno in `S`/`UI`/`SYS` (`js/00a-stato.js`).

## Cartelle

| Cartella | Contenuto |
|---|---|
| `app/` | **L'app**: `index.html`, `css/` (16 file), `js/` (63 moduli ES: `main.js` li carica e avvia), `sw.js`, `manifest.webmanifest`, `sync-config.js`, `icons/`, `_headers` |
| `original/` | Copia **congelata** dell'app originale (file unico, ex Artifact) con `SHA256SUMS.txt` |
| `docs/` | Documentazione (indice qui sotto), schema SQL in `docs/supabase/`, prototipi dell'analisi iniziale |
| `tests/` | Test: `unit/`, `golden/` (scenari nel browser), `visual/`, `pwa/`, `security/`, `sql/`, `fixtures/`, `helpers/` (servizio online finto) |
| `tools/` | Strumenti: costruzione e pubblicazione, controlli (`lint-app`), conversione a moduli (`modularize`, usata una volta), «test dei test», server locale |
| `dist/` | Versione pronta da pubblicare (generata, non è nel repository) |

## Indice dei documenti

| Documento | A cosa serve |
|---|---|
| [`docs/ARCHITETTURA.md`](docs/ARCHITETTURA.md) | Com'è fatta l'app: file, ordine di caricamento, disegno dell'interfaccia, strati di salvataggio, PWA, sicurezza, come aggiungere una funzione |
| [`docs/DATI.md`](docs/DATI.md) | Modello dei dati, chiavi di archivio, versioni dello schema e migrazioni, formato del backup, importazione, documenti della sincronizzazione |
| [`docs/RAPPORTO-FINALE-MODALITA-AVANZATA.md`](docs/RAPPORTO-FINALE-MODALITA-AVANZATA.md) | Modalità avanzata (passaggio per passaggio): cosa c'è, cosa si è riusato, dati toccati, file, test, limiti, cosa fare a mano, consigli |
| [`docs/MODALITA-AVANZATA-PIANO.md`](docs/MODALITA-AVANZATA-PIANO.md) | Analisi, decisioni e esito di ogni fase della modalità avanzata |
| [`docs/STATISTICHE-AVANZATE.md`](docs/STATISTICHE-AVANZATE.md) | Formula e denominatore di ogni statistica avanzata, analisi sul campo, rotazioni, formati di esportazione |
| [`docs/TEST.md`](docs/TEST.md) | Strategia di test, comandi, baseline e approvazioni, servizio online finto, errori tipici |
| [`docs/REGISTRO-PASSI.md`](docs/REGISTRO-PASSI.md) | Cosa è stato fatto in ogni fase, perché, cosa hanno trovato i test |
| [`docs/ANALISI-E-PIANO.md`](docs/ANALISI-E-PIANO.md) | Analisi iniziale e piano di lavoro (documento storico) |
| [`docs/CHECKLIST-IPHONE.md`](docs/CHECKLIST-IPHONE.md) | Prove da fare a mano su iPhone reale |
| [`docs/MIGRAZIONE-DATI.md`](docs/MIGRAZIONE-DATI.md) | Spostare i dati dall'Artifact all'app installata |
| [`docs/SUPABASE-GUIDA.md`](docs/SUPABASE-GUIDA.md) | Creare il progetto Supabase e attivare la sincronizzazione |
| [`docs/PUBBLICAZIONE.md`](docs/PUBBLICAZIONE.md) | Hosting su Cloudflare (Workers, risorse statiche) dal ramo `gh-pages` |
| [`tests/README.md`](tests/README.md) | Dettagli tecnici del harness dei test |
