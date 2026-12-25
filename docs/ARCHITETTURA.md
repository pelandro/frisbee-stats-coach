# Architettura

Questo documento spiega com'è fatta l'app e come lavorarci senza romperla. Per il modello dei dati vedi [`DATI.md`](DATI.md); per i test [`TEST.md`](TEST.md).

## 1. In breve

- **HTML, CSS e JavaScript nativi, senza build e senza librerie a runtime.** Il browser carica `app/index.html`, che elenca 14 fogli di stile e due script: `sync-config.js` (la configurazione, script classico) e `js/main.js` (un **modulo ES**) che importa gli altri 50 moduli di `js/`. Nulla viene compilato né impacchettato: quello che c'è in `app/` è quello che gira.
- **Stato in memoria + disegno a stringhe:** un oggetto `S` (esportato da `js/00a-stato.js`) contiene tutti i dati; la funzione `render()` costruisce l'HTML come stringa e lo scrive in `#app`. Un solo gestore dei tocchi, per delega, decide cosa fare in base agli attributi `data-a`/`data-v` dell'elemento toccato.
- **Locale prima di tutto:** i dati stanno sul dispositivo; online c'è solo una copia (facoltativa) che serve a passarli fra dispositivi.
- **Offline:** un *service worker* scarica tutta l'app alla prima apertura e la serve senza rete.
- L'app deriva da un **unico file HTML** (un Artifact di Claude). È stata divisa in file senza cambiarne il comportamento (Fase 1), estesa, e infine convertita in moduli ES (Fase 7); `original/` conserva l'originale congelato e i test lo usano come riferimento.

## 2. Moduli ES: come si avvia l'app e perché l'ordine non dipende più dai file

Ogni file di `js/` è un **modulo ES**: ha i suoi nomi, esporta (`export`) ciò che serve ad altri e importa (`import {x} from './y.js'`) ciò che usa. Non ci sono più nomi globali (restano `FSC_SYNC`, che mette `sync-config.js`, e quelli del browser). Con le importazioni il browser sa da solo quali file servono; `sw.js` li precarica tutti per l'uso senza rete.

**Stato condiviso (`js/00a-stato.js`).** Un modulo non può riassegnare ciò che importa (`P = null` su un nome importato dà errore). Le variabili che più file modificano stanno quindi in tre posti:

| Nome | Cosa contiene | Come si usa |
|---|---|---|
| `S` | i **dati** (rosa, partite, eventi…, vedi `DATI.md`) | si importa; i campi si modificano come sempre (`S.tab = 'home'`); per **sostituire** tutto l'oggetto si chiama `setS(nuovo)` |
| `UI` | stato dell'**interfaccia**: selettore aperto, conferma, pannello, menu, filtri, animazioni | `UI.P`, `UI.CFM`, `UI.SHEET`, `UI.MENU`, `UI.TSORT`… (si leggono e si scrivono direttamente) |
| `SYS` | stato di **sistema**: blocco dei salvataggi, archivio illeggibile, stato del salvataggio e del cloud, versione dell'app | `SYS.SAVELOCK`, `SYS.RECOVER`, `SYS.cloud`, `SYS.APPVER`… |

Una nuova variabile condivisa e modificabile da più file va aggiunta a `UI` o `SYS`; una variabile usata da un solo file resta nel file.

**Ordine di valutazione.** Lo decide il grafo delle importazioni (visita in profondità a partire da `main.js`), non l'ordine dei file. 40 dei 49 moduli formano **un unico ciclo** di importazioni (le viste si richiamano a vicenda: era così anche con le funzioni globali). Funziona perché:
- le `function` esistono da subito, anche nei cicli; le `const` esistono solo dopo che il loro modulo è stato valutato, ma **nessun modulo le usa mentre viene valutato**;
- per questo vale la **regola d'oro: nessuna istruzione eseguibile al primo livello di un modulo**, solo importazioni, esportazioni e dichiarazioni. Ciò che deve partire all'avvio (registrare ascoltatori, leggere l'archivio, fare il primo disegno) sta in `export function initNN()` del modulo (`NN` = numero del file: `init03`, `init39`…), e **`js/main.js` le chiama tutte, una volta, nell'ordine dei file, dopo che TUTTI i moduli sono stati valutati**. Così l'ordine di registrazione degli ascoltatori (conta: più file ascoltano lo stesso evento) e i dati letti all'avvio sono identici a quelli degli script classici;
- una dichiarazione che legge i dati all'avvio si scrive `let x;` in alto e `x = …` dentro `initNN()` (esempio: `preV` in `03-stato-dati.js`, la versione dei dati letti prima di qualunque migrazione).

`tools/lint-app.mjs` fa rispettare tutto questo (nessuna istruzione al primo livello, ogni `initNN` chiamata una sola volta e nell'ordine, importazioni che puntano a nomi esportati, nessuna modifica di nomi importati, tutti i moduli raggiunti da `main.js`) e gira in `npm test`.

**Avvio vero:** i moduli vengono valutati → `init02a()` … `init39()` (ascoltatori, lettura dell'archivio, ritocchi ai dati) → `init40()` (`render()`, avvio delle copie e della sincronizzazione) → `init41()` (registra il service worker). `main.js` è «differito» dal browser: parte dopo che la pagina è stata letta (come gli script in fondo alla pagina di prima).

## 3. Mappa dei file di `app/js/` (66 moduli)

| Fascia | File | Contenuto |
|---|---|---|
| **Ingresso e stato** | `main` · `00a-stato` | `main.js` importa tutto e chiama le `initNN()`; `00a-stato.js` esporta `S`, `setS`, `UI`, `SYS` |
| **Base** | `00-piattaforma-file` · `01-util` · `02-molle-ios` | Salvataggio di file con il foglio di condivisione (`saveFile`), utilità (`esc`, `stepRow` per i «−/+», `perDisegno`/`unaVolta` per i calcoli ripetuti nello stesso disegno), curve d'animazione |
| **Archivio** | `02a-archivio-base` · `02b-archivio-copie` · `02c-archivio-compresso` | Chiavi e schema, lettura protetta, quarantena, formato in chiaro o compresso dell'archivio principale; copie automatiche in IndexedDB; compressore LZW (funzioni pure) |
| **Stato** | `03-stato-dati` · `04-tema` · `05-helper-partita` · `05a-avanzata-stato` | Oggetto `S`, normalizzazione e migrazioni, tema e colori, `save()`/`G()`/`nm()`; **stato della registrazione avanzata dal vivo** (`05a`: punto e portatore in attesa `UI.T`, assist automatico, cambio di modalità, misure del campo) |
| **Regole e calcoli** | `06-regole-partita` · `07-statistiche` · `24-regole-mixed` · `29-regole-varie` · `36-regole-modifica` · `16-aggregati-linee` · `26-filtri` · `27-statistiche-avanzate` · `27a-avanzata-modello` · `27b-avanzata-statistiche` · `27d-avanzata-analisi` · `27h-statistiche-livelli` | Punteggio, possesso, undo, timeout, half; statistiche per giocatore e squadra; regole del Mixed; aggregati su più partite, linee, filtri; **modello della registrazione avanzata** (`27a`: passaggi, coordinate, possessi derivati; vedi `docs/MODALITA-AVANZATA-PIANO.md`); **statistiche dei passaggi** (`27b`: contatori additivi per giocatore e squadra, formule in `docs/STATISTICHE-AVANZATE.md`); **analisi** (`27d`: mappa di calore, play-by-play, confronto) e esportazioni (`27g`); **statistiche su quattro livelli** (`27h`, vedi §4b) |
| **Viste** | `12a-componenti-dati` · `36c-completa` · `08-vista-home` · `09-vista-squadra` · `10-vista-nuova-partita` · `11-vista-partita` · `12-vista-statistiche` · `18-vista-andamento` · `19-vista-generali` · `19a-confronto` · `27c-avanzata-vista-statistiche` · `27e-avanzata-vista-analisi` · `23-vista-partita-finita` · `25-vista-recap` · `28-vista-linea` · `28a-linee-salvate` · `28b-conto-timeout` · `35-vista-tabella-giocatori` · `37-vista-modifica` · `17-stati-vuoti` · `13-aiuto` | I pezzi con cui si mostrano i dati (`12a`: tessera, barra divisa, barre ordinate, conto del +/−) e il foglio «Completa» (`36c`: tipo e posizione dei turnover). Ogni schermata è una funzione che restituisce HTML (`homeX`, `gameHtml`, `statsHtml`, `allHtml`, `teamHtml`…) |
| **Interazione** | `14-scorrimento-menu` · `15-conferme-selettori` · `21-avvisi` · `31-effetti` · `31a-barra-schede` · `31b-vetro` · `38-azioni-modifica` · `39-gestori-input` · `33-gestore-click` · `33b-avanzata-azioni` · `33c-analisi-azioni` | Menu e righe a scorrimento, pannello di conferma e selettori, avvisi (`toast`), effetti e vibrazione, trascinamento sulla barra delle schede, **vetro liquido** (livello e rifrazione della barra, §4a), gestione di input/trascinamento, **gestore dei tocchi** |
| **Disegno** | `30-icone-navigazione` · `32-render` · `33a-avanzata-campo` | Icone SVG, barra di navigazione, `render()`, scorrimento; **campo SVG interattivo** e scheda «Passaggi» della registrazione avanzata (`33a`) |
| **Esportazione** | `20-report` · `20a-immagine` · `22-esporta-pdf` · `27g-avanzata-esporta` | Report e testo; **immagine per la chat** (`20a`: `cardData` prepara i dati, sul web la disegna un canvas, su iOS `StaffCardView`); generatore PDF proprio (`MiniPDF`, senza librerie) con il backup incorporato; **CSV e JSON** dei dati della modalità avanzata (funzioni pure; il salvataggio del file passa da `saveFile`, come il backup) |
| **Salvataggio e dati** | `34-persistenza-cloud` · `34a-backup-importa` · `36a-archivio-pannelli` | Card Aspetto e Salvataggio (mostrate nella scheda **Impostazioni**, non in Squadra), backup v2 e importazione sicura, fogli dell'archivio (dati illeggibili, copie, ripristino) |
| **Sincronizzazione** | `34b-sync-rete` · `34c-sync-motore` · `34e-altre-schede` · `36b-sync-pannelli` | Accesso e richieste a Supabase, motore di sincronizzazione, fogli di accesso; **più schede aperte sullo stesso sito** (`34e`: chi trova un archivio scritto da un'altra scheda lo adotta o lo unisce, non lo copre) |
| **Avvio e PWA** | `40-avvio` · `41-pwa` | Primo disegno, avvio di copie e sincronizzazione; service worker |

Altri file: `sync-config.js` (indirizzo e chiave pubblica di Supabase), `sw.js` (service worker), `manifest.webmanifest`, `_headers` (intestazioni HTTP per Cloudflare), `icons/`. I fogli di stile sono in `css/` e **si sovrappongono in ordine** (i successivi correggono i precedenti: quello che conta è la regola finale). **`css/00-token.css`** (il primo) contiene i valori comuni: testo a 7 livelli + «th» (`--fs-*`), angoli (`--r-*`), spazi (`--sp-*`), durate (`--mv-*`, le stesse di `MV` in `js/02-molle-ios.js`), colori con significato (`--ok/--err/--warn/--info`) e serie dei grafici (`--dv-*`): gli altri fogli usano `var(--…)`, non numeri scritti a mano (il report PDF, che non carica i fogli, ha i suoi valori). `tools/lint-css.mjs` (in `npm test`) segnala una classe riusata con due significati in fogli diversi. `css/14a-stile-sportivo.css` è lo strato grafico («player analytics»: carattere, card, tabellone, azioni di gioco, barra scura; solo CSS, il carattere sta in `fonts/`); L'ultimo, `css/15-modalita-campo.css`, decide cosa vince in modalità campo; `css/14-rifinitura.css` è lo strato finale del design system (revisione UX/UI): colori delle azioni di gioco in chiaro e scuro, molla al rilascio dei pulsanti, pulsante fisso disattivato, filtri su una riga, righe etichetta·valore delle Impostazioni.

## 4. Come funziona l'interfaccia

1. **Stato:** `S` (vedi `DATI.md`) più lo stato dell'interfaccia in `UI` (`UI.P` selettore aperto, `UI.CFM` conferma aperta, `UI.SHEET` pannello dell'archivio, `UI.MENU`, `UI.TSORT`…) e lo stato di sistema in `SYS` (§2).
2. **Disegno:** `render()` (`32-render.js`) sceglie la vista in base a `S.tab`/`S.gid` (schede: `home` Partite, `all` Generali, `team` Squadra, `set` Impostazioni; `game` e `stats` solo dentro una partita), la costruisce come stringa e fa `app.innerHTML = …`; poi applica gli ritocchi (icone, scorrimento, animazioni). Non c'è confronto fra versioni del DOM: si ridisegna tutto. `renderKeep()` rimanda il disegno se l'utente sta scrivendo in un campo (`typing()`).
3. **Tocchi:** un solo `document.addEventListener('click', …)` in `33-gestore-click.js`. Trova l'elemento con `data-a` (azione) e legge `data-v` (valore): una lunga catena `if/else if` sul nome dell'azione modifica `S`; in fondo il gestore chiama **`save()`** e **`render()`**. Per questo *ogni tocco salva*: `save()` aggiorna le date di modifica (`stamp()`), scrive sul dispositivo (`persistLocal()`), programma la copia (`archSched()`) e la sincronizzazione (`schedSync()`).
4. **Pannelli:** `UI.P` (selettore), `UI.CFM` (conferma `cfmHtml`), `UI.SHEET` (fogli di archivio e sincronizzazione, stesso stile della conferma). Un pannello con `lock` obbliga a scegliere (non si chiude toccando fuori).
5. **Regola per chi aggiunge un'azione:** nuovo `data-a="nome"` nel template della vista → nuovo ramo `else if(a==='nome')` nel gestore → se serve, la funzione che fa il lavoro. Il test `golden` calcola da solo l'elenco delle azioni dell'interfaccia e **richiede che ognuna sia toccata da almeno uno scenario**.
6. **Tutto ciò che viene da dati esterni va in `esc()`** quando finisce nell'HTML (nomi, note). Gli identificativi no, perché non possono contenere caratteri speciali: li garantisce la pulizia in importazione e sincronizzazione (§8).

## 4a. Vetro liquido (Liquid Glass di iOS 26) sulla barra delle schede

Foglio `css/12-vetro-liquido.css` (materiale e variabili) + modulo `js/31b-vetro.js` (sceglie il livello e, dove serve, aggiunge la rifrazione). Si carica dopo gli altri fogli e ne **rifà il materiale** (colori, luci, bordi, sfocature) senza toccare misure, struttura HTML, logica o flussi.

**Tre livelli, scelti all'avvio e scritti su `<html data-lg="…">`** (si cambiano a caldo se cambia «riduci trasparenza» o «aumenta contrasto»):

| Livello | Dove | Cosa fa |
|---|---|---|
| `refract` | Chromium (Chrome, Android, Edge) | CSS + **filtro SVG sul fondo**: ai bordi della barra il fondo viene spostato come da una lente convessa (legge di Snell), con una piccola **aberrazione cromatica** (3 passate sfalsate sui canali R, G, B) |
| `css` | Safari/WebKit (iPhone), Firefox, il resto | Solo CSS: sfocatura, saturazione, luminosità, tinta, riflesso speculare sul bordo alto, bagliore interno, frange colorate sui lati, filo luminoso, ombra di profondità. **WebKit non applica i filtri SVG al fondo (`backdrop-filter`)**: lì non si prova nemmeno, per non perdere la sfocatura |
| `solid` | «Riduci trasparenza» attivo, nessun `backdrop-filter`, `?vetro=solid` | Superficie opaca e leggibile, nessun lavoro per la GPU |

I dispositivi molto lenti (≤ 2 GB di memoria o ≤ 2 core) o col risparmio dati scendono da `refract` a `css`. Per provare a mano un livello: aggiungere all'indirizzo `?vetro=refract`, `?vetro=css` o `?vetro=solid` (con «riduci trasparenza» attivo vince sempre `solid`).

**Dove si applica e come** (tutto il resto — schede, tabelle, statistiche, grafici, righe, campi di testo — resta com'era, per leggibilità):

| Componente | Trattamento | Rifrazione |
|---|---|---|
| Barra delle schede (`.tabs`) | vetro completo: sfocatura, saturazione, luminosità, tinta, riflesso, bagliore, frange di colore, ombra | **sì** (livello `refract`) |
| Pannelli dal basso (`.sheet`), avviso (`#toast`), menu contestuale (`.ctxm`) | stesso materiale in solo CSS (`--lg-glow`, `--lg-sheen`, `--lg-edge-lit`, filo luminoso `--lg-rim`) | no |
| Barre in alto e intestazioni (`#nb`, `.hdr`) | restano barre piene con sfumatura verso il basso (come lo «scroll edge» di iOS 26); sfocatura e saturazione ora seguono le variabili | no |
| Controllo segmentato fisso (`.vbar .segc`), «mostra altro» (`.moreb.on`), pulsante fisso disattivato (`button.stick:disabled`) | vetro con sfocatura + luci e bordi | no |
| Pulsanti tondi indietro/strumenti (`button.back`, `#nb .nbb`, `.ltr>button`) | vetro «dipinto» (luci e bordi; dentro le barre non possono sfocare la pagina, perché le barre sono già un fondo sfocato) | no |
| Pulsanti principali (`button.pri`, Goal, Pull; non i disattivati) | riflesso in alto a sinistra + filo luminoso (`::after`); colori e ombre come prima | no |

**Perché la rifrazione solo sulla barra:** la mappa si calcola e il filtro lavora per pixel, quindi il costo cresce con la superficie; pannelli, avviso e menu sono grandi e si muovono mentre appaiono (scatti e batteria). I controlli piccoli e quelli dentro le barre (che sono un fondo sfocato, quindi non vedono la pagina) o vengono ridisegnati a ogni schermata o non potrebbero sfocare: darebbero un guadagno minimo a un costo e a un rischio alti (le regole sotto valgono per ognuno). Se in futuro servisse, andrebbe fatta con un filtro per misura (`lg-LxA`) su uno pseudo-elemento senza ombre.

**Variabili di regolazione** (in `:root`, sovrascrivibili): `--lg-blur-k` (quanta sfocatura dell'impostazione «Effetto vetro» si usa), `--lg-sat`, `--lg-bri`, `--lg-tint-k` (tinta), `--lg-spec` (riflessi), `--lg-refr` (spostamento massimo ai bordi, px), `--lg-bezel` (spessore della fascia che rifrange, px), `--lg-ca` (aberrazione cromatica, 0 = spenta), `--lg-dir` (verso della rifrazione), `--lg-chroma-cool/warm` (frange). I fattori `--lg-lens-blur` e `--lg-lens-tint` (.32 e .72 nel livello `refract`, 1 altrove) riducono sfocatura e tinta **solo della barra con la lente**: pannelli e menu usano sempre la sfocatura piena. Lo slider «Effetto vetro» in Impostazioni continua a comandare sfocatura e tinta.

**Come funziona il livello `refract`:** `31b-vetro.js` disegna in un canvas la *mappa di spostamento* (R = spostamento in x, G = in y, 128 = nessuno; profilo di bordo «squircle»; adattata da LiquidLens, MIT: `docs/LICENZE-TERZE-PARTI.md`), la mette in un `<filter id="lg-bar">` dentro un `<svg>` nascosto (`feImage` + `feDisplacementMap`) e aggiunge, con un `<style id="lg-style">` creato da JavaScript, la regola `backdrop-filter: blur() saturate() brightness() url(#lg-bar)` sulla barra. Il calcolo costa pochi millisecondi (6,6 ms per 360×64 px) e si rifà solo quando la barra cambia misura (si rimpicciolisce scorrendo, scheda in più, rotazione): durante la transizione la mappa si stira, a transizione finita si ricalcola.

**Regole imparate misurando Chromium (non toccare senza rifare le prove di `tests/vetro`):**
1. Il `url()` **non sta mai nei fogli di stile**, solo nella regola creata da JavaScript su Chromium: WebKit, davanti a un `url()` in `backdrop-filter`, scarterebbe tutta la proprietà e perderebbe anche la sfocatura.
2. Il vetro sta **sulla barra stessa, non su `::before`**: `#tabs` ha un `view-transition-name`, che per Chromium è una «radice del fondo» e un figlio non vedrebbe più la pagina dietro (si vedrebbe il contenuto nitido, non sfocato).
3. Nel livello `refract` la barra ha **solo ombre interne**: Chromium dispone la mappa del filtro a partire dal bordo dell'*ombra esterna*, e con un'ombra sullo stesso elemento la mappa scivola, la lente non coincide con i bordi e restano fasce non rifratte. L'ombra di profondità la porta `#lg-sombra`, un div gemello dietro la barra, creato e riallineato da `31b-vetro.js` (a ogni misura e a ogni fotogramma delle transizioni).
4. La bitmap della mappa deve essere **grande quanto la barra** (Chromium disegna le bitmap di `feImage` alla dimensione naturale, ignorando `width`/`height`); se va rimpicciolita (elementi grandi, tetto di 640 px) la si avvolge in un SVG della misura giusta.
5. Il livello `css` approssima quello che farà WebKit, ma **non è stato provato su Safari vero**: va visto su iPhone (checklist).

**Accessibilità:** `prefers-reduced-transparency` → livello `solid` (tutti i componenti diventano superfici piene, senza sfocatura); `prefers-contrast: more` → superfici piene con bordo marcato, niente riflessi, niente filo luminoso sui pulsanti; i movimenti sono quelli già esistenti della barra (`prefers-reduced-motion` già rispettato da `31a-barra-schede.js` e dal CSS). **Tacche:** la larghezza della barra sottrae i margini di sicurezza laterali (`env(safe-area-inset-left/right)`).

**Offline e aggiornamenti:** nessuna risorsa esterna. `css/12-vetro-liquido.css` e `js/31b-vetro.js` sono file normali di `app/`: finiscono da soli nell'elenco del service worker (la versione è l'impronta del contenuto), quindi la prima apertura dopo la pubblicazione li scarica e la barra funziona senza rete.

### 4a-bis. Movimento e modalità campo
- **Durate pensate per la registrazione rapida:** le molle (`02-molle-ios.js`) durano 270–350 ms (la pastiglia dei selettori 600), e i token `--mv-press` 90 ms, `--mv-fast` 150 ms, `--mv-base` 220 ms, `--mv-fx` 300 ms (stesso `<style id="sprs">`) sono usati dai fogli. Tasti: pressione in 90 ms, nessuna molla. Fogli e selettori: apertura 220 ms, chiusura 150 ms, il contenuto sale in 220 ms insieme al foglio (niente cascata). Cambio pagina 220 ms.
- **Goal, turnover e altri eventi:** niente onda a tutto schermo. Un anello di 280 ms sul tasto toccato, la targhetta «Disco nostro / avversario» che pulsa per 240 ms (così il cambio di possesso si vede subito), la nuova riga del recap che entra in 180 ms, il punteggio che scorre in 200 ms.
- **Modalità campo** (Impostazioni → Aspetto, solo su questo dispositivo, `S.fxr` e `S.hic`): «Trasparenze e animazioni: ridotte» porta il vetro a `solid` (superfici piene, niente sfocature), azzera animazioni e transizioni CSS e fa valere `RM()` per quelle scritte in JavaScript; «Contrasto: alto» usa nero su bianco (o bianco su nero), bordi di 2 px, pulsanti da 58–64 px e testo da 17 px. Le regole stanno tutte in `css/15-modalita-campo.css`, l'ultimo foglio, e sono attivate dagli attributi `data-fx` e `data-hc` su `<html>` (`applyField` in `31b-vetro.js`).
- **Fogli CSS:** l'ordine conta (il più basso vince a parità di forza). Per le durate si è modificato il punto dove la regola vince davvero (`02`, `05`) invece di aggiungere altri override; le due modalità del campo sono nell'unico foglio finale.

### 4b. Statistiche su quattro livelli (partita singola e generali)
Una barra fissa **Riepilogo · Analisi · Giocatori · Mete** (in Generali l'ultima si chiama **Storico**): `UI.LV` = `r`, `a`, `g`, `m`, di base Riepilogo. Il codice è in `27h-statistiche-livelli.js`, usato da `statsHtml` (12) e da `allHtml` (19). Subito sotto c'è **una riga «Filtri»** (`filtBar` in 26) che dice che cosa è attivo e vale per tutti i livelli. Domande, regole e motivi: [`PRESENTAZIONE-DATI.md`](PRESENTAZIONE-DATI.md).

| Livello | Contenuto | Stato dell'interfaccia |
|---|---|---|
| **Riepilogo** | mete in attacco e in difesa divise per esito (`scoreParts` in 07) con la media delle altre partite (`refNums`) · andamento · turnover · i migliori · 1° e 2° half (in Generali: ultima partita e quelle prima) · note ed esportazioni | |
| **Analisi** | una sezione alla volta: Attacco, Difesa, Turnover, Zona, Mixed (solo Mixed), Passaggi (solo con passaggi registrati) | `UI.LVS` = `at di to zo mx pa` |
| **Giocatori** | Tabella con le colonne a gruppi (Principali, Impiego, Altro, e con i passaggi anche Passaggi, Ricezioni, Metri; «Tutte» le mette in fila) · Confronto · Linee · Coppie (solo Generali) | `UI.LVG` = `ta cp ln co`, `UI.TB` = gruppo |
| **Mete** (partita) | una riga per meta che si apre (`recapCard` in 25), filtro tutte / break fatti / break subiti, tempi, dati della partita | `UI.MF` = `all f s`, `UI.MO` = meta aperta |
| **Storico** (Generali) | Partite, Eventi, Avversari, Vento, Confronto fra due partite | `UI.LVM` = `pa ev av ve cf` |

- **Un formato per ogni tipo di numero** (`12a-componenti-dati.js`): quota = percentuale grande e «7 su 12» piccolo (`kpi`); frequenza di squadra = «0,88» e «21 in 24 mete» (`per`); frequenza di un giocatore = ogni 10 mete (`per10`).
- **Pochi casi:** sotto `LOW` = 5 niente verde e un avviso (`lowNote`, `quo`). La media di confronto compare solo con almeno due altre partite finite della stessa squadra e categoria, non escluse.
- **Colori** `--sg-g` segnata, `--sg-h` segnata dopo un turnover, `--sg-l` break subito, `--sg-w` occasione non sfruttata, `--sg-d` e `--sg-n` neutri: stessi valori in `Palette.bar` su iOS. Il numero è sempre scritto accanto.
- **iOS:** il motore riconosce questi pezzi e li consegna come blocchi (`split`, `bars`, `equation`, mete apribili) in `ios/engine/src/views/document.js`; li disegna `BlocksView.swift`.
- **Test:** `tests/unit/livelli.test.mjs` (partita di 7 mete calcolata a mano), `completa.test.mjs`, scenario `s24-completa` (con ricaricamento della pagina), `colonne-giocatori.test.mjs`, golden, `tests/visual`, difetti simulati `livelli:` e `completa:`.

## 5. Salvataggio a strati

```
 tocco ─► S (memoria) ─► save()
                          ├─► localStorage  «ult-stats2»        archivio PRINCIPALE (sincrono, ad ogni tocco; JSON in chiaro, oltre 1 M di caratteri con le partite compresse: `02c`)
                          ├─► IndexedDB     «frisbee-stats»     seconda copia + copie automatiche (dopo 1,5 s e quando l'app va in secondo piano)
                          └─► Supabase      tabella «docs»      copia online + passaggio fra dispositivi (dopo 0,8 s, solo se c'è qualcosa in attesa)
 a mano:   Scarica backup (.json, formato 2) · PDF con backup incorporato · Importa (Unisci / Ripristina tutto)
```

Regole che tengono insieme gli strati (ognuna ha test e difetti simulati):
- **Il limite del `localStorage` (~5 MB) non limita le partite.** Sopra 1 milione di caratteri le partite senza meta in corso si salvano **compresse** nell'archivio principale (`statePack`/`stateUnpack` in `02a`, codec in `02c`, ~7 volte più corte, ogni blocco riverificato e con impronta); sotto, JSON in chiaro come sempre. Dettagli e rischi: `docs/DATI.md`.
- **Un archivio illeggibile non si sovrascrive mai.** All'avvio `storedRead()` distingue `none/ok/corrupt/unavailable`; se è `corrupt` si mette da parte il contenuto (`ult-stats2.corrupt-<impronta>`), si blocca ogni scrittura (`SYS.SAVELOCK`) e si chiede all'utente cosa fare (foglio «Dati non leggibili», con la copia automatica se c'è).
- **Uno stato vuoto non sostituisce mai uno con dati** nella copia di IndexedDB.
- **Prima di sostituire dati con altri** (ripristino di una copia, importazione, sincronizzazione che sovrascrive modifiche non inviate, migrazione di schema) **si salva una copia**: copia automatica «di sicurezza», o chiave `ult-stats2.premig-v<n>` / `.presync` / `.preimport` se IndexedDB non c'è.
- **La seconda copia può «vincere» solo con il consenso dell'utente**: se il telefono è vuoto/illeggibile, o se l'ultima volta non riusciva a salvare (spazio pieno), l'app *propone* la copia; finché non si sceglie non si scrive nulla.
- **Se IndexedDB non esiste** (navigazione privata, browser vecchi) l'app funziona come prima; se la rete non c'è, la sincronizzazione aspetta.

## 6. Sincronizzazione (in sintesi)

Dettagli del formato in `DATI.md`. Funzionamento:
- **Documenti** come nell'originale: `roster` (rosa, eventi, squadre) e `g_<id>` (una partita); ognuno con una **versione** `u`. La versione è **monotona**: a ogni modifica `u = max(ora, u precedente + 1, versione online nota + 1)` (`syNextU`), quindi sale sempre, anche con l'orologio del telefono indietro. `SY.known[id]` è la versione con cui si è allineati online.
- **Chi ha cambiato cosa** (`syPlan`): locale cambiato se `u > known`, online cambiato se `u ≠ known`. Cambiato da una parte sola → si invia o si scarica. **Da entrambe e con contenuti diversi → conflitto** (`SY.conf`): niente si sovrascrive, l'utente sceglie dal foglio «syconf» (Tieni entrambe / Tieni questa / Usa online; rosa: Unisci; eliminata-vs-modificata: ripristina o elimina). Contenuti uguali (confronto canonico, il servizio non conserva l'ordine delle chiavi) → si allinea da solo. Senza versione nota (primo collegamento) vale ancora «la più recente», perché lo ha scelto l'utente con «Unisci».
- **Il servizio non sovrascrive ciò che non conosci:** `put_docs` accetta un campo `base` (la versione online che il dispositivo conosceva) e scrive solo se online c'è ancora quella. L'app controlla anche prima, con una richiesta leggera, quindi funziona pure con la funzione vecchia.
- **Eliminazioni** come «lapidi» (`deleted`): arrivano su tutti i dispositivi; una partita eliminata e poi modificata altrove ritorna.
- **Giro completo** (avvio, ritorno in primo piano, ritorno della rete, ogni 2 minuti da aperta, «Sincronizza ora»): elenco leggero id/u/deleted → scarica ciò che è più nuovo online → invia ciò che è più nuovo qui. **Solo invio** dopo ogni salvataggio, e solo se c'è qualcosa in attesa.
- **Primo collegamento** (e cambio di account): se sul telefono ci sono dati e l'archivio non appartiene a questo account (`ult-owner`, scritto al collegamento; chi era già collegato lo ottiene da solo) oppure online c'è già qualcosa, **non parte niente prima della scelta** (foglio `sylink`): **Collega / Unisci** (rosa, eventi e squadre si uniscono per id; copia prima), **Archivio separato / Usa solo i dati online** (i dati del telefono vanno in una copia di sicurezza `prima-account`; se la copia non riesce non cambia niente), **Non collegare**. Lo stesso account che torna sul suo telefono non viene interrogato.
- **Più account sullo stesso telefono** (`34d-account-multipli.js`): se l'archivio ha un proprietario (`ult-owner`) diverso dall'account che entra, **non si chiede niente**: l'archivio attuale va nel suo cassetto (`ult-acct.<uid>`, scritto e riletto; se non riesce l'accesso non avviene) e diventa attivo l'archivio dell'account che entra (il suo cassetto, o vuoto). Ganci `syHooks.before/after` in `34b-sync-rete.js`. «Passa a» (`acctSwitch`) fa lo stesso senza password se il cassetto ha la sessione. Il foglio «Collegare i dati?» resta solo per un archivio senza proprietario.
- **Risposta persa per strada:** prima di inviare si annota l'impronta di ciò che parte (`SY.sent`); se online si ritrova proprio quel contenuto è il proprio invio, non un conflitto.
- **Ripristino scelto dall'utente** (`archRestore`, `impRestore`): i documenti ripristinati ricevono un orario nuovo (`restamp`), così arrivano anche agli altri dispositivi; le cancellazioni già fatte restano. **Recupero dopo dati illeggibili** (`syForget`): vince la versione online se è più recente.
- **iOS non sincronizza in background**: le modifiche partono quando l'app è aperta.
- Tutto passa da una funzione di rete sostituibile (`SYNET`): nei test c'è un **servizio finto** (`tests/helpers/fake-supabase.mjs`) con le stesse regole del server.
- **Progetto sempre attivo:** il piano gratuito va in pausa dopo ~7 giorni senza richieste; un flusso di GitHub (`.github/workflows/supabase-attivo.yml`, ramo `main`) chiama due volte a settimana la funzione `ping()` con `tools/keepalive-supabase.mjs` (vedi `SUPABASE-GUIDA.md`).
- Accesso con **email e password** (account creato a mano nel pannello Supabase, registrazioni chiuse)

## 7. Moduli ES (Fase 7): com'è stata fatta e cosa resta

**Com'è stata fatta.** La Fase 7 era stata messa da parte («nessun beneficio visibile, rischio di regressioni») e poi **richiesta esplicitamente**. È una conversione *meccanica*: nessuna logica riscritta, nessun cambiamento di aspetto. `tools/modularize.mjs` analizza i nomi di tutti i file (con `eslint-scope`) e per ogni file aggiunge `import`/`export` e riscrive i riferimenti alle variabili spostate in `UI`/`SYS` (e le riassegnazioni di `S` in `setS`), con modifiche per intervalli di testo: il resto del codice non viene toccato. Sposta anche le istruzioni del primo livello in `initNN()` (§2). Il convertitore resta nel repository come documentazione; `node tools/modularize.mjs --from-tag=<commit classico> --out=<cartella>` rifà la conversione da un commit classico (l'ultimo commit classico è `b33a221`).

**Come si è verificato** (`npm test`, senza alcuna approvazione di baseline): gli 11 scenari nel browser e i 69 screenshot sono **identici** a quelli dell'originale/della baseline; i 154 test unitari, la prova PWA (uso senza rete, aggiornamento), la sicurezza (Content-Security-Policy compresa) e i 46 difetti simulati passano come prima. Due errori reali trovati lungo la strada dai test: un `const` usato (`sc`) prima della sua inizializzazione quando l'app si apre con dati salvati, e `preV` calcolata prima che i dati fossero letti; da qui la regola d'oro del §2.

**Cosa resta com'è:**
- **Il ciclo di importazioni** (40 moduli): non è un errore, ma un modulo non si può provare da solo con le sue dipendenze. Per romperlo bisognerebbe passare le dipendenze in modo esplicito (cambiando la logica): non fatto.
- La catena `if/else` del gestore dei tocchi, le righe molto lunghe (i file sono stati scritti a mano in forma compatta), le statistiche che leggono lo stato condiviso (`G()`, `S.exc`, filtri `UI.PER`/`UI.CTX`).
- **Browser minimi (decisione dell'utente):** iOS/Safari **16.2** o successivo (usa `color-mix()`, `:has()` e, dove c'è, le transizioni di vista); Chrome e Android recenti. Su versioni più vecchie intestazione e barre possono risultare trasparenti.
- **Safari/iOS reali** non sono provabili da qui: i moduli ES sono supportati da iOS 11, ma il caricamento a moduli con il service worker e la modalità «schermata Home» va controllato a mano ([`CHECKLIST-IPHONE.md`](CHECKLIST-IPHONE.md), sezione Fase 7).
- Le funzioni interne di un modulo non esportate (usate solo da lui) restano private. Le prove nel browser le vedono comunque perché il server di prova le esporta (vedi «Strumentazione» in [`TEST.md`](TEST.md)); il sito pubblicato no.

## 8. Sicurezza

- **Content-Security-Policy** (`<meta>` in `index.html` e intestazione in `_headers`): niente script inline né da altri indirizzi (`script-src 'self'`), niente oggetti, connessioni solo a se stessi, a `https://*.supabase.co` (sincronizzazione, solo se l'utente accede) e a `https://api.open-meteo.com` (vento, solo quando l'utente tocca «Prendi dal meteo online» e conferma: manda la posizione arrotondata a un decimo di grado, non la salva). Se si aggiunge un servizio esterno bisogna aggiungerlo a `connect-src` (e provare con `npm run test:security`).
- **Pulizia dei dati in ingresso** (`impClean`, usata dall'importazione di backup/PDF e dai dati scaricati dalla sincronizzazione): solo nomi e note restano testo libero (dai nomi si tolgono `<` e `>`); ogni altro testo (id, riferimenti, valori) può avere solo lettere, cifre e pochi segni; `__proto__` e simili, numeri non finiti, annidamenti e liste eccessive vengono scartati; gli elementi senza id valido non entrano.
- **Sincronizzazione:** regole per utente nel database (RLS, provate con un Postgres vero), ruolo `anon` senza permessi, nel codice solo la chiave pubblica; la password dell'account non viene mai salvata (solo la sessione) e non entra nelle bozze dei campi.
- **Prova di iniezione automatica** (`tests/security/run.mjs`): importa backup malevoli con testi pericolosi in ogni campo e percorre 19 schermate; la prima versione di questa prova ha trovato tre punti dell'originale non protetti (nome squadra nell'evento, ora, numero di maglia), ora corretti.

## 9. PWA e pubblicazione

- `sw.js` scarica **tutti** i file all'installazione (`addAll`, tutto-o-niente), li serve dalla copia in memoria e ignora le richieste ad altri indirizzi. La **versione** è l'impronta del contenuto (la inserisce `tools/build-dist.mjs`), quindi cambia solo se cambia un file. La versione nuova si scarica a un'apertura e **parte alla riapertura successiva** (da zero, su iPhone: serve chiudere l'app dal selettore). La card Salvataggio mostra «Versione dell'app: xxxxxxxx».
- Pubblicazione: `npm run publish:pages` costruisce `dist/` e fa un commit (senza forzare) sul ramo `gh-pages` con `wrangler.jsonc` + `site/`; **Cloudflare** (Workers, risorse statiche) lo pubblica da solo. Dettagli in [`PUBBLICAZIONE.md`](PUBBLICAZIONE.md). `index.html` non è nel precache (Cloudflare reindirizza `/index.html` a `/`).
- **Su iPhone** la PWA installata ha un archivio **separato** da Safari: i dati non si vedono fra i due, e togliere l'icona dalla Home li cancella.

## 10. Come aggiungere o cambiare una funzione

1. Scrivi prima (o insieme) il test: unitario se è un calcolo o una regola (`tests/unit/`), scenario nel browser se è un'interazione (`tests/golden/scenarios/`), fixture sintetiche in `tests/fixtures/builders.mjs`.
2. Modifica il file giusto della mappa (§3). Se aggiungi un file: crealo in `js/` come modulo (`import` di ciò che usa, `export` di ciò che serve ad altri; niente istruzioni al primo livello), importalo in `js/main.js` e, se ha istruzioni di avvio, mettile in `export function initNN()` e chiamala da `main.js` nell'ordine giusto; `tools/lint-app.mjs` controlla tutto questo.
3. `npm run test:quick` finché è verde; se un'istantanea cambia **per scelta**, guarda `node tests/golden/run.mjs --target=app --summary`, poi approva con `--update --approve="motivo"` (golden) o `node tests/visual/run.mjs --target=app --update --approve="motivo"` (screenshot).
4. `npm test` completo, commit, `npm run publish:pages`.
5. Se tocchi salvataggio, importazione o sincronizzazione: aggiungi un difetto simulato in `tools/mutation-check-app.mjs` e controlla che i test lo vedano.
6. Se cambi la **forma dei dati salvati**: alza `SCHEMA` in `02a-archivio-base.js` e scrivi la migrazione in `03-stato-dati.js` (la copia di sicurezza `premig-v<n>` è già automatica); aggiorna `DATI.md`.

## 11. Decisioni principali

| Decisione | Perché |
|---|---|
| Niente framework né build | L'app esisteva come file unico; resta leggibile, si apre senza strumenti e il precache è semplice |
| Moduli ES nativi, senza bundler, con conversione meccanica | Nomi privati per file e importazioni esplicite, senza passaggio di compilazione né librerie; la conversione automatica (non a mano) e i test identici alla baseline hanno ridotto il rischio di regressioni (§7) |
| Avvio in `initNN()` chiamate da `main.js` | Con i moduli l'ordine di valutazione dipende dal grafo degli import; le funzioni di avvio garantiscono lo stesso ordine di prima per ascoltatori e lettura dei dati |
| Stato condiviso in `S`, `UI`, `SYS` | Un modulo non può riassegnare ciò che importa: le variabili modificate da più file stanno in oggetti esportati |
| `localStorage` come archivio principale, IndexedDB come copia | `localStorage` è sincrono (nessuna perdita se la pagina si chiude a metà); IndexedDB dà spazio per le copie |
| Supabase con solo `fetch` | Nessuna libreria da precaricare; accesso e regole per utente già pronti; dati in UE; esportabili |
| Email + password, account creato a mano | Il codice via email richiede un server email proprio; per un solo utente la password è più semplice e non dipende da email |
| Vince la modifica più recente per documento (non fusione campo per campo) | È la regola dell'originale; con un solo utente il conflitto è raro; la copia di sicurezza evita perdite silenziose |
| Test dei difetti simulati (mutazioni) | Per sapere che i test *vedono* gli errori, non solo che passano |
