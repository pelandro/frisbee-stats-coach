# Architettura

Questo documento spiega com'è fatta l'app e come lavorarci senza romperla. Per il modello dei dati vedi [`DATI.md`](DATI.md); per i test [`TEST.md`](TEST.md).

## 1. In breve

- **HTML, CSS e JavaScript classici, senza build e senza librerie a runtime.** Il browser carica `app/index.html`, che elenca 14 fogli di stile e 50 script (49 in `js/` più `sync-config.js`). Nulla viene compilato: quello che c'è in `app/` è quello che gira.
- **Stato in memoria + disegno a stringhe:** un oggetto globale `S` contiene tutti i dati; la funzione `render()` costruisce l'HTML come stringa e lo scrive in `#app`. Un solo gestore dei tocchi, per delega, decide cosa fare in base agli attributi `data-a`/`data-v` dell'elemento toccato.
- **Locale prima di tutto:** i dati stanno sul dispositivo; online c'è solo una copia (facoltativa) che serve a passarli fra dispositivi.
- **Offline:** un *service worker* scarica tutta l'app alla prima apertura e la serve senza rete.
- L'app deriva da un **unico file HTML** (un Artifact di Claude). È stata divisa in file senza cambiarne il comportamento (Fase 1) e poi estesa; `original/` conserva l'originale congelato e i test lo usano come riferimento.

## 2. Come si avvia e perché l'ordine dei file conta

Gli script sono **classici** (non moduli): condividono lo stesso ambito globale, come se fossero un unico file. Per questo:

- **L'ordine in `index.html` è parte del codice.** Una `const`/`let` è usabile solo dopo la riga che la dichiara *al momento in cui viene eseguita*. Funzioni dichiarate con `function` possono essere usate prima (vengono «sollevate») ma solo se la chiamata avviene dopo il caricamento dell'intero file che le contiene. Esempio reale: `APPVER` (versione dell'app) è dichiarata in `34-persistenza-cloud.js` anche se la imposta `41-pwa.js`, perché la card Salvataggio può disegnarsi prima che `41` sia caricato.
- `tools/lint-app.mjs` unisce tutti gli script e cerca variabili non definite o definite due volte (`npm test` lo esegue).
- L'avvio vero e proprio è in `40-avvio.js` (`render()` e avvio delle copie e della sincronizzazione); `41-pwa.js` registra il service worker.

## 3. Mappa dei file di `app/js/`

| Fascia | File | Contenuto |
|---|---|---|
| **Base** | `00-piattaforma-file` · `01-util` · `02-molle-ios` | Salvataggio di file con il foglio di condivisione (`saveFile`), utilità (`esc`…), curve d'animazione |
| **Archivio** | `02a-archivio-base` · `02b-archivio-copie` | Chiavi e schema, lettura protetta, quarantena; copie automatiche in IndexedDB |
| **Stato** | `03-stato-dati` · `04-tema` · `05-helper-partita` | Oggetto `S`, normalizzazione e migrazioni, tema e colori, `save()`/`G()`/`nm()` |
| **Regole e calcoli** | `06-regole-partita` · `07-statistiche` · `24-regole-mixed` · `29-regole-varie` · `36-regole-modifica` · `16-aggregati-linee` · `26-filtri` · `27-statistiche-avanzate` | Punteggio, possesso, undo, timeout, half; statistiche per giocatore e squadra; regole del Mixed; aggregati su più partite, linee, filtri |
| **Viste** | `08-vista-home` · `09-vista-squadra` · `10-vista-nuova-partita` · `11-vista-partita` · `12-vista-statistiche` · `18-vista-andamento` · `19-vista-generali` · `23-vista-partita-finita` · `25-vista-recap` · `28-vista-linea` · `35-vista-tabella-giocatori` · `37-vista-modifica` · `17-stati-vuoti` · `13-aiuto` | Ogni schermata è una funzione che restituisce HTML (`homeX`, `gameHtml`, `statsHtml`, `allHtml`, `teamHtml`…) |
| **Interazione** | `14-scorrimento-menu` · `15-conferme-selettori` · `21-avvisi` · `31-effetti` · `38-azioni-modifica` · `39-gestori-input` · `33-gestore-click` | Menu e righe a scorrimento, pannello di conferma e selettori, avvisi (`toast`), effetti e vibrazione, gestione di input/trascinamento, **gestore dei tocchi** |
| **Disegno** | `30-icone-navigazione` · `32-render` | Icone SVG, barra di navigazione, `render()`, scorrimento |
| **Esportazione** | `20-report` · `22-esporta-pdf` | Report e testo; generatore PDF proprio (`MiniPDF`, senza librerie) con il backup incorporato |
| **Salvataggio e dati** | `34-persistenza-cloud` · `34a-backup-importa` · `36a-archivio-pannelli` | Card Salvataggio, backup v2 e importazione sicura, fogli dell'archivio (dati illeggibili, copie, ripristino) |
| **Sincronizzazione** | `34b-sync-rete` · `34c-sync-motore` · `36b-sync-pannelli` | Accesso e richieste a Supabase, motore di sincronizzazione, fogli di accesso |
| **Avvio e PWA** | `40-avvio` · `41-pwa` | Primo disegno, avvio di copie e sincronizzazione; service worker |

Altri file: `sync-config.js` (indirizzo e chiave pubblica di Supabase), `sw.js` (service worker), `manifest.webmanifest`, `_headers` (intestazioni HTTP per Cloudflare), `icons/`. I fogli di stile sono in `css/` e **si sovrappongono in ordine** (i successivi correggono i precedenti: quello che conta è la regola finale).

## 4. Come funziona l'interfaccia

1. **Stato:** `S` (vedi `DATI.md`) più variabili di interfaccia globali (`P` selettore aperto, `CFM` conferma aperta, `SHEET` pannello dell'archivio, `MENU`, `TSORT`…).
2. **Disegno:** `render()` (`32-render.js`) sceglie la vista in base a `S.tab`/`S.gid`, la costruisce come stringa e fa `app.innerHTML = …`; poi applica gli ritocchi (icone, scorrimento, animazioni). Non c'è confronto fra versioni del DOM: si ridisegna tutto. `renderKeep()` rimanda il disegno se l'utente sta scrivendo in un campo (`typing()`).
3. **Tocchi:** un solo `document.addEventListener('click', …)` in `33-gestore-click.js`. Trova l'elemento con `data-a` (azione) e legge `data-v` (valore): una lunga catena `if/else if` sul nome dell'azione modifica `S`; in fondo il gestore chiama **`save()`** e **`render()`**. Per questo *ogni tocco salva*: `save()` aggiorna le date di modifica (`stamp()`), scrive sul dispositivo (`persistLocal()`), programma la copia (`archSched()`) e la sincronizzazione (`schedSync()`).
4. **Pannelli:** `P` (selettore), `CFM` (conferma `cfmHtml`), `SHEET` (fogli di archivio e sincronizzazione, stesso stile della conferma). Un pannello con `lock` obbliga a scegliere (non si chiude toccando fuori).
5. **Regola per chi aggiunge un'azione:** nuovo `data-a="nome"` nel template della vista → nuovo ramo `else if(a==='nome')` nel gestore → se serve, la funzione che fa il lavoro. Il test `golden` calcola da solo l'elenco delle azioni dell'interfaccia e **richiede che ognuna sia toccata da almeno uno scenario**.
6. **Tutto ciò che viene da dati esterni va in `esc()`** quando finisce nell'HTML (nomi, note). Gli identificativi no, perché non possono contenere caratteri speciali: li garantisce la pulizia in importazione e sincronizzazione (§8).

## 5. Salvataggio a strati

```
 tocco ─► S (memoria) ─► save()
                          ├─► localStorage  «ult-stats2»        archivio PRINCIPALE (sincrono, ad ogni tocco)
                          ├─► IndexedDB     «frisbee-stats»     seconda copia + copie automatiche (dopo 1,5 s e quando l'app va in secondo piano)
                          └─► Supabase      tabella «docs»      copia online + passaggio fra dispositivi (dopo 0,8 s, solo se c'è qualcosa in attesa)
 a mano:   Scarica backup (.json, formato 2) · PDF con backup incorporato · Importa (Unisci / Ripristina tutto)
```

Regole che tengono insieme gli strati (ognuna ha test e difetti simulati):
- **Un archivio illeggibile non si sovrascrive mai.** All'avvio `storedRead()` distingue `none/ok/corrupt/unavailable`; se è `corrupt` si mette da parte il contenuto (`ult-stats2.corrupt-<impronta>`), si blocca ogni scrittura (`SAVELOCK`) e si chiede all'utente cosa fare (foglio «Dati non leggibili», con la copia automatica se c'è).
- **Uno stato vuoto non sostituisce mai uno con dati** nella copia di IndexedDB.
- **Prima di sostituire dati con altri** (ripristino di una copia, importazione, sincronizzazione che sovrascrive modifiche non inviate, migrazione di schema) **si salva una copia**: copia automatica «di sicurezza», o chiave `ult-stats2.premig-v<n>` / `.presync` / `.preimport` se IndexedDB non c'è.
- **La seconda copia può «vincere» solo con il consenso dell'utente**: se il telefono è vuoto/illeggibile, o se l'ultima volta non riusciva a salvare (spazio pieno), l'app *propone* la copia; finché non si sceglie non si scrive nulla.
- **Se IndexedDB non esiste** (navigazione privata, browser vecchi) l'app funziona come prima; se la rete non c'è, la sincronizzazione aspetta.

## 6. Sincronizzazione (in sintesi)

Dettagli del formato in `DATI.md`. Funzionamento:
- **Documenti** come nell'originale: `roster` (rosa, eventi, squadre) e `g_<id>` (una partita); ognuno con data di modifica `u` (ms). **Per ogni documento vince la modifica più recente**; il server lo garantisce con `put_docs` (una versione più vecchia non sovrascrive mai una più nuova).
- **Eliminazioni** come «lapidi» (`deleted`): arrivano su tutti i dispositivi; una partita eliminata e poi modificata altrove ritorna.
- **Giro completo** (avvio, ritorno in primo piano, ritorno della rete, ogni 2 minuti da aperta, «Riprova online»): elenco leggero id/u/deleted → scarica ciò che è più nuovo online → invia ciò che è più nuovo qui. **Solo invio** dopo ogni salvataggio, e solo se c'è qualcosa in attesa.
- **Primo collegamento** con dati da entrambe le parti: scelta guidata («Unisci», con copia prima). Rosa/eventi/squadre si uniscono per id.
- **iOS non sincronizza in background**: le modifiche partono quando l'app è aperta.
- Tutto passa da una funzione di rete sostituibile (`SYNET`): nei test c'è un **servizio finto** (`tests/helpers/fake-supabase.mjs`) con le stesse regole del server.
- Accesso con **email e password** (account creato a mano nel pannello Supabase, registrazioni chiuse); il codice via email è un'opzione (`otp: true`) che richiede un server email proprio.

## 7. Debito tecnico noto e perché la Fase 7 non è stata fatta

**Cosa resta com'è:** ambito globale condiviso (circa 80 variabili globali: `S`, `P`, `T`…), catena `if/else` del gestore dei tocchi, righe molto lunghe (i file sono stati scritti a mano in forma compatta), statistiche che leggono lo stato globale (`G()`, `S.exc`, filtri `PER`/`CTX`).

**La Fase 7 prevedeva** di trasformare gli script in moduli ES a gradini («dalle foglie al centro»: utilità → regole di gioco → statistiche con contesto esplicito → esportazione → stato → viste con registro delle azioni). **L'utente ha scelto di non farla** (nessun beneficio visibile, rischio di regressioni su un'app che funziona): ci si ferma con l'app divisa per argomento e una rete di test molto fitta.

**Se un giorno servisse** (ad esempio per aggiungere funzioni grosse): i test attuali sono pensati per questo — gli scenari nel browser e gli screenshot dimostrano che l'interfaccia non cambia, i test unitari dimostrano che i calcoli non cambiano, e `lint-app.mjs` segnala variabili perse. L'ordine consigliato è quello del piano, con un punto di controllo prima dei passaggi che toccano stato globale e viste. Il codice più recente (archivio, copie, backup, sincronizzazione) è già scritto con funzioni dai confini chiari (`arch*`, `imp*`, `sy*`) per essere convertito per primo.

## 8. Sicurezza

- **Content-Security-Policy** (`<meta>` in `index.html` e intestazione in `_headers`): niente script inline né da altri indirizzi (`script-src 'self'`), niente oggetti, connessioni solo a se stessi e a `https://*.supabase.co`. Se si aggiunge un servizio esterno bisogna aggiungerlo a `connect-src` (e provare con `npm run test:security`).
- **Pulizia dei dati in ingresso** (`impClean`, usata dall'importazione di backup/PDF e dai dati scaricati dalla sincronizzazione): solo nomi e note restano testo libero (dai nomi si tolgono `<` e `>`); ogni altro testo (id, riferimenti, valori) può avere solo lettere, cifre e pochi segni; `__proto__` e simili, numeri non finiti, annidamenti e liste eccessive vengono scartati; gli elementi senza id valido non entrano.
- **Sincronizzazione:** regole per utente nel database (RLS, provate con un Postgres vero), ruolo `anon` senza permessi, nel codice solo la chiave pubblica; la password dell'account non viene mai salvata (solo la sessione) e non entra nelle bozze dei campi.
- **Prova di iniezione automatica** (`tests/security/run.mjs`): importa backup malevoli con testi pericolosi in ogni campo e percorre 18 schermate; la prima versione di questa prova ha trovato tre punti dell'originale non protetti (nome squadra nell'evento, ora, numero di maglia), ora corretti.

## 9. PWA e pubblicazione

- `sw.js` scarica **tutti** i file all'installazione (`addAll`, tutto-o-niente), li serve dalla copia in memoria e ignora le richieste ad altri indirizzi. La **versione** è l'impronta del contenuto (la inserisce `tools/build-dist.mjs`), quindi cambia solo se cambia un file. La versione nuova si scarica a un'apertura e **parte alla riapertura successiva** (da zero, su iPhone: serve chiudere l'app dal selettore). La card Salvataggio mostra «Versione dell'app: xxxxxxxx».
- Pubblicazione: `npm run publish:pages` costruisce `dist/` e fa un commit (senza forzare) sul ramo `gh-pages` con `wrangler.jsonc` + `site/`; **Cloudflare** (Workers, risorse statiche) lo pubblica da solo. Dettagli in [`PUBBLICAZIONE.md`](PUBBLICAZIONE.md). `index.html` non è nel precache (Cloudflare reindirizza `/index.html` a `/`).
- **Su iPhone** la PWA installata ha un archivio **separato** da Safari: i dati non si vedono fra i due, e togliere l'icona dalla Home li cancella.

## 10. Come aggiungere o cambiare una funzione

1. Scrivi prima (o insieme) il test: unitario se è un calcolo o una regola (`tests/unit/`), scenario nel browser se è un'interazione (`tests/golden/scenarios/`), fixture sintetiche in `tests/fixtures/builders.mjs`.
2. Modifica il file giusto della mappa (§3). Se aggiungi un file: inseriscilo in `index.html` nella posizione giusta e dichiaralo in `tools/modifiche-consentite.json`.
3. `npm run test:quick` finché è verde; se un'istantanea cambia **per scelta**, guarda `node tests/golden/run.mjs --target=app --summary`, poi approva con `--update --approve="motivo"` (golden) o `node tests/visual/run.mjs --target=app --update --approve="motivo"` (screenshot).
4. `npm test` completo, commit, `npm run publish:pages`.
5. Se tocchi salvataggio, importazione o sincronizzazione: aggiungi un difetto simulato in `tools/mutation-check-app.mjs` e controlla che i test lo vedano.
6. Se cambi la **forma dei dati salvati**: alza `SCHEMA` in `02a-archivio-base.js` e scrivi la migrazione in `03-stato-dati.js` (la copia di sicurezza `premig-v<n>` è già automatica); aggiorna `DATI.md`.

## 11. Decisioni principali

| Decisione | Perché |
|---|---|
| Niente framework né build | L'app esisteva come file unico; resta leggibile, si apre senza strumenti e il precache è semplice |
| Divisione in file senza moduli ES | Cambiamento a rischio quasi nullo (provato riga per riga con `verify-split`); i moduli sono rinviati (§7) |
| `localStorage` come archivio principale, IndexedDB come copia | `localStorage` è sincrono (nessuna perdita se la pagina si chiude a metà); IndexedDB dà spazio per le copie |
| Supabase con solo `fetch` | Nessuna libreria da precaricare; accesso e regole per utente già pronti; dati in UE; esportabili |
| Email + password, account creato a mano | Il codice via email richiede un server email proprio; per un solo utente la password è più semplice e non dipende da email |
| Vince la modifica più recente per documento (non fusione campo per campo) | È la regola dell'originale; con un solo utente il conflitto è raro; la copia di sicurezza evita perdite silenziose |
| Test dei difetti simulati (mutazioni) | Per sapere che i test *vedono* gli errori, non solo che passano |
