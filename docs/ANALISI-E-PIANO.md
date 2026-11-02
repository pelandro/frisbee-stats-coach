# Frisbee Stats Coach — Analisi e piano di lavoro

> **Documento storico.** È l'analisi e il piano scritti **all'inizio** del lavoro (poi aggiornati fino alla Fase 6). Lo stato reale, le decisioni prese lungo la strada e ciò che i test hanno trovato sono in [`REGISTRO-PASSI.md`](REGISTRO-PASSI.md); l'architettura attuale è in [`ARCHITETTURA.md`](ARCHITETTURA.md). Differenze principali rispetto al piano: l'accesso online è con **email e password** (non con codice, che richiede un server email proprio); la **Fase 7 (moduli ES) non è stata fatta** per scelta dell'utente; IndexedDB è la *seconda copia* (l'archivio principale resta `localStorage`).


Stato: **piano da approvare (aggiornato: sincronizzazione online richiesta, iPhone prioritario + Android). Nessun file dell'app è stato modificato.**
Riferimenti di riga: sono quelli di `original/frisbee-stats-coach-original.html` (il tuo documento, senza l'involucro dell'Artifact).

## 0. Cosa è stato fatto finora

| Cosa | Dove |
|---|---|
| Copia intatta del tuo documento, funzionante da sola (sola lettura, SHA-256 in `SHA256SUMS.txt`) | `original/frisbee-stats-coach-original.html` |
| Copia esatta di come lo serve Claude (con l'involucro dell'Artifact) | `original/artifact-as-served.html` |
| Lettura completa di CSS (700 righe) e JS (≈1.250 righe) | — |
| Analisi statica con ESLint | 0 variabili non definite, 0 errori fatali |
| Avvio in Chromium headless fuori dagli Artifact | si avvia, 0 errori, **0 richieste di rete** |
| 3 esperimenti sui rischi (sezione 3) | `docs/prototipi-analisi/risks.mjs` |
| Prototipo del test di non-regressione ("golden master") | `docs/prototipi-analisi/golden.mjs` |

---

## 1. Architettura attuale

**Un solo file da 267 KB**: HTML 6 righe · CSS 74 KB (700 righe) · JS 191 KB (≈1.250 righe, 14 righe oltre 800 caratteri, la più lunga 3.329).

| Aspetto | Com'è oggi |
|---|---|
| **CSS** | Una cinquantina di blocchi sovrapposti in strati: "stile iOS" → "colori" → "iOS 27 Liquid Glass" → "Progetto UX/UI fasi 2-6". L'**ordine conta** (la cascata si appoggia ai blocchi precedenti): va preservato. |
| **Rendering** | Ogni azione modifica lo stato, chiama `save()` e poi `render()`, che ricostruisce tutto l'HTML come stringa (`app.innerHTML`). |
| **Eventi** | Un solo `click` delegato su `document`. I pulsanti hanno `data-a` (azione) e `data-v` (valore): ≈110 azioni distinte, gestite da una lunga catena `if/else` (righe ~1634-1763) più `act2()` (riga 1887). |
| **Stato dati** | Oggetto `S` salvato **per intero** in `localStorage['ult-stats2']` a ogni tocco. Contiene anche navigazione (`tab`, `gid`, `nf` = bozza nuova partita). Campi: `roster games events teams evId gid tab nf cat tf tm exc dels glass pf ru tmv`. |
| **Stato UI** | 78 variabili globali `let` (picker `P`, modifica `ED`, filtri `PER/CTX/GEN`, `CFM`, `MENU`, …), non salvate. |
| **Statistiche** | Funzioni quasi pure (`stats`, `teamNums`, `lineData`, `conns`, `cmpData`, `majData`, `genData`, `locData`, `grpRows`) ma legate a globali: `nm()` usa `G()`/`S.gid`; `fv()` usa i filtri `PER/CTX`; `inc()`/`agg()` usano `S.exc/S.cat/S.tf`. |
| **Export** | Generatore PDF interno (`MiniPDF`, riga 1232, nessuna libreria) che incorpora un backup JSON nel campo Keywords (`FRISBEESTATS1:`+base64). Anteprima/copia, testo, backup `.json`. |
| **Import** | `readPdf()` (riga 1806): accetta `.json` o i PDF dell'app; **unisce** per `id`, salta i duplicati. |
| **Dipendenze esterne** | Nessuna: niente CDN, font, immagini o `fetch` (verificato: 0 richieste). Ottimo per l'offline. |

### Modello dati

```
Partita { id, name, date, time, team, roster[], cat(O|M), mode(grass|beach), maxp, cap,
          first(O|D), half, tmax, tos[{team,pt,h}], points[], cur, t0, tend, notes, ev, day, u }
Meta    { players[], field[], events[], type(O|D), z(zona), maj(M|F), marks{id:[star|skull]}, t0, t1 }
Evento  goal{s,a,k}  to{p,k,loc}  def{p,k}  pull{p,out}  inj{o,i,n}  opp  them
```

---

## 2. Dipendenze dagli Artifacts (tutte)

| # | Dove | Cosa usa | A cosa serve | Sostituzione |
|---|---|---|---|---|
| 1 | `pdfDownload()` r.1316 | `window.claude.use('downloads').save()` | Salvare il PDF | `platform/files.js → saveFile()`: **Share Sheet** (file) su iPhone, fallback `<a download>`. Messaggi invariati. |
| 2 | `backupDl()` r.1769 | idem | Salvare il backup `.json` | stessa funzione |
| 3 | `initDb()` r.1786-1804, `pushAll()` r.1773, `schedSync()` r.1772 | `window.claude.use('db')` + `use('user')`, collezione `data/users/<id>` | Salvataggio **online** con merge "ultimo vince" (`u`/`ru`) e tombstone `S.dels` | Livello di persistenza locale affidabile (Fase 3). **Niente sync fra dispositivi** (vedi nota). |
| 4 | `cloudShort()` r.1524, `cloudTxt()`, `saveCard()` r.1768 | stati `cloud/cloudErr/DBc/syncing`, pulsanti `savenow` / `retrydb` | Testi di stato e pulsanti "Salva ora" / "Riprova online" | Testi già previsti per il caso "offline" ("☁ Salvato sul telefono"); `retrydb` va riassegnato (decisione D2). |
| 5 | Involucro dell'Artifact (non è nel tuo codice) | reset `body{font:14px…}`, `:root{padding-top/bottom: env(safe-area-inset-*)}`, `<meta viewport>`, titolo, icona, CSP | Aspetto e impostazioni di pagina | `index.html` completo; verificare le safe-area su iPhone (rischio B1). |
| 6 | **I tuoi dati** | localStorage **dell'Artifact** + DB cloud dell'Artifact | — | Una PWA su un altro indirizzo **non li vede**: serve un percorso di migrazione (Fase 6). |

> **Sincronizzazione online (obiettivo confermato).** Oggi i dati sono "salvati online" nel DB del tuo account Claude, quindi li ritrovi su più dispositivi. Fuori dagli Artifacts serve un servizio proprio e un modo di accedere: progetto in sezione 6, realizzazione in Fase 6.

---

## 3. Problemi e rischi trovati

### Alta priorità (perdita dati / sicurezza)

| ID | Problema | Evidenza |
|---|---|---|
| A1 | **Dati corrotti → sovrascritti.** Se il JSON in `localStorage` non è leggibile, l'app parte vuota e **il primo tocco sostituisce** il valore con uno stato vuoto. Nessuna copia precedente, nessuno snapshot. | Esperimento: valore salvato 2.203 → 155 caratteri dopo la prima azione. |
| A2 | **Backup solo manuale**, senza controllo di integrità; il `.json` non include impostazioni (`glass`, `cat`, `tf`, `exc`). Se la memoria non è disponibile (`localOk=false`) c'è solo una scritta. | lettura codice r.1769, r.788 |
| A3 | **Import non sicuro**: gli `id` letti da file finiscono nell'HTML senza escape (`data-v="${g.id}"`). In una PWA che importa file ricevuti da altri è un vettore di iniezione. | Esperimento: un `id` costruito ad arte crea un elemento nella pagina. |
| A4 | **Storage iOS**: la PWA installata ha un archivio **separato** da Safari e dall'Artifact; non c'è `navigator.storage.persist()`. | comportamento noto di iOS |

### Media priorità

| ID | Problema | Nota |
|---|---|---|
| M1 | `save()` serializza tutto `S` due volte a ogni tocco (setItem + firma per partita). | 30 partite: 4 ms · 60: 13 ms · 120: 41 ms (desktop; su iPhone 3-6× di più). Non urgente, cresce con i dati. |
| M2 | `S.pf` (profilo: colore squadra/logo) è **azzerato a ogni avvio** (r.753) e non esiste una UI per cambiarlo. | Funzionalità dormiente: `PFC`, `pfCol()`, `applyPf()`. |
| M3 | **Codice mai usato**: `leadHtml` ("Protagonisti"), `flowHtml` ("Come si giocano le mete"), `richHtml` (ritorna `''`); azioni `showx`, `savenums`, `egd` senza pulsante; variabili inutilizzate (ESLint). | **Non li tocco**: li documento e decidi tu (D5). |
| M4 | `S.dels` (tombstone) cresce senza limite; serve solo al sync cloud che sparisce. | — |
| M5 | ID da `Date.now()` + `random(0..998)`: collisione teorica nello stesso ms. | Praticamente impossibile da UI; possibile da import. |
| M6 | 78 globali mutabili + ordine di inizializzazione implicito (187 usi "prima della definizione" per ESLint: oggi sicuri perché eseguiti dopo il caricamento). | Rende delicata la modularizzazione. |
| M7 | L'import deduplica solo per `id`: una partita modificata e reimportata **non** si aggiorna. | Comportamento attuale: lo conservo per "Unisci"; aggiungo "Ripristina" a parte. |

### Da verificare su iPhone reale (non verificabile da qui)

B1 safe-area (l'involucro dell'Artifact aggiunge padding su `:root`) · B2 vibrazione tattile (trucco `<input switch>`) in modalità standalone · B3 `100vh` nelle tabelle (r.~`.wrap.pw`) · B4 lo schermo si spegne durante la partita (nessun *wake lock*) · B5 `execCommand('copy')` (c'è il fallback Clipboard API).

---

## 4. Struttura modulare proposta

```
frisbee-stats-coach/
├─ original/                  ← congelato, mai modificato
├─ docs/                      ← questo file, ARCHITETTURA.md, DATI.md, MIGRAZIONE.md
├─ app/                       ← ciò che viene pubblicato
│  ├─ index.html              ← struttura + <link>/<script>, niente codice inline
│  ├─ manifest.webmanifest   sw.js   icons/
│  ├─ css/                    ← i blocchi attuali, stesso ordine di cascata
│  │   base · ios · colori · liquid-glass · ux-fase2…6 · layout-largo
│  └─ js/
│     ├─ main.js              ← avvio
│     ├─ util/                esc, dec, fpm, pct, fmt, ids, sanitize
│     ├─ domain/              regole di gioco: startType, endCheck, undo, retype, timeout, Mixed (ABBA), issues, pick
│     ├─ stats/               stats, teamNums, lineData, conns, cmp/maj/gen/loc, grpRows, filtri (fv/agg/inc)
│     ├─ data/                store, schema+migrazioni, indexeddb, snapshot, backup v1/v2, import, integrità, sync (coda+merge), auth (email+codice)
│     ├─ export/              minipdf, report, testo, copia
│     ├─ platform/            files (Share Sheet), haptics, clipboard, tema, wake-lock (opz.)
│     └─ ui/                  state, render, azioni (registro), viste (home, squadra, nuova partita, partita,
│                             statistiche, generali, giocatore, modifica meta), modali, toast, gesti, animazioni, icone
├─ tests/
│  ├─ unit/  (node:test, zero dipendenze)    ├─ golden/ (scenari + baseline)
│  ├─ data/  (import/export/corruzione)      ├─ pwa/ (offline, service worker)
│  └─ fixtures/
├─ tools/  (serve.mjs, verify-split.mjs, build-sw.mjs)
└─ package.json  (solo script; unica devDependency: Playwright)
```

Nessun bundler né build obbligatoria: file statici, moduli ES nativi.

---

## 5. Piano a fasi

Ogni passo = **un commit git con tag**, test verdi, e puoi fermarti lì con un'app funzionante.

### Fase 0 — Rete di sicurezza *(nessuna modifica all'app)* · sforzo S
1. ✅ Originali congelati e con checksum.
2. `git init`, tag `v0-originale`.
3. **Golden master** in `tests/golden/`: scenari automatici in Chromium con orologio e `Math.random` bloccati; a ogni passo salvano l'HTML (app, tab, barra titolo, anteprima report), più file generati (backup JSON, PDF byte-per-byte, testo copiabile) e lo stato salvato.
   - S1 (**già fatto**: 27 passi): squadra → partita → turnover/difesa/goal/assist di sparo/pull/meta subita/timeout/Callahan/errore avversario/"non ricordo"/annulla → fine partita → statistiche base/avanzate/1° half/ordinamento → anteprima report → Generali.
   - S2: Mixed (ABBA) + zona/uomo + half + infortunio + ⭐/💀 + modifica meta ed eventi.
   - S3: Beach + eventi/Day + squadre + Generali con filtri/esclusioni + per evento/avversario + schede giocatore.
   - S4: export/import (JSON, PDF, PDF vecchio) e stati vuoti/errore.
   - Obiettivo: ≥95% delle ≈110 azioni toccate (misurato).
4. **Test unitari di caratterizzazione** sulle statistiche: carico il JS originale in `vm` e fisso i numeri attuali su partite piccole con risultati calcolati a mano.

**Verifica:** ogni scenario eseguito due volte sull'originale dà risultati identici (S1 già dimostrato: istantanee, stato, backup e PDF coincidono byte per byte).

### Fase 1 — Divisione in file, comportamento identico · sforzo M
1. `index.html` + `css/*.css` (tagli sui commenti-blocco, **stesso ordine**) + `js/*.js` come script classici (stesso ambito globale, nessuna riga riscritta).
2. `tools/verify-split.mjs`: dimostra meccanicamente che concatenando i file si ottiene **esattamente** CSS e JS originali.
3. Golden S1–S4 identici + confronto pixel di ≈12 schermate (chiaro/scuro).

**Rollback:** tag `fase1`. **Punto di controllo con te.**

### Fase 2 — Stacco dagli Artifacts · sforzo M
1. `platform/files.js` → `saveFile()` (Share Sheet → download) al posto di `downloads` in PDF e backup; stessi messaggi (`PDF salvato ✓`, `Backup salvato ✓`, `Download annullato`).
2. Il cloud di Claude viene scollegato: `initDb/pushAll/schedSync` parlano con un "provider" di sincronizzazione vuoto (app solo locale, con i testi "Salvato sul telefono" già esistenti). Logica di merge e stati restano, così la Fase 6 cambia solo il trasporto.
3. `index.html` completo (lang, viewport, title) con reset equivalente a quello dell'involucro dove serve all'aspetto.

**Differenze ammesse nei golden (elencate prima):** canale di salvataggio file e assenza dello stato cloud. Tutto il resto deve restare identico.

### Fase 3 — Persistenza, esportazione, importazione, recupero · sforzo L
1. **Archivio principale IndexedDB** (documenti per partita → scritture incrementali), con **doppia scrittura** in `localStorage` (come oggi) finché non è dimostrata l'affidabilità; all'avvio si carica la copia valida più recente (con controllo di integrità).
2. **Schema versionato + migrazioni** (legacy `ult-stats` → `ult-stats2` → `schemaVersion`), al posto del flag `tmv`.
3. **Protezione dai dati corrotti (A1):** un valore illeggibile non viene mai sovrascritto: viene messo da parte (`…corrupt-<data>`) e l'app propone il ripristino.
4. **Snapshot automatici** (prima di import/migrazioni/ripristini + ultime N sessioni + giornalieri), con limite di spazio; elenco e ripristino.
5. **Backup v2** (`formato`, `versione`, `app`, data, impostazioni, checksum) **+ lettura di v1 e dei PDF vecchi**. Esportazione dalla Share Sheet (Files/iCloud Drive/AirDrop).
6. **Import sicuro (A3):** validazione, `id` sanificati, limiti numerici, riepilogo (nuove / già presenti / scartate), snapshot prima di applicare. Modalità **Unisci** (= comportamento attuale) e **Ripristina tutto**.
7. `navigator.storage.persist()` + stima dello spazio; data dell'ultimo backup.
8. Test: corruzione, quota piena, IndexedDB assente (navigazione privata), scrittura interrotta, due schede aperte.

**Punto di controllo con te:** qui si aggiungono piccoli elementi di UI (decisione D2/D3).

### Fase 4 — PWA installabile e offline (iPhone prima, Android poi) · sforzo M
- `manifest.webmanifest` (nome, `display: standalone`, `start_url`, `scope`, colori chiaro/scuro, icone 192/512/**maskable**) e **icona 180×180** per la schermata Home di iOS.
- Meta iOS (`apple-mobile-web-app-capable`, titolo, stile barra di stato) e `theme-color` chiaro/scuro.
- **Service worker**: precache di tutti i file (versione dall'hash dei file), cache-first, aggiornamento alla riapertura; nessun contenuto esterno.
- Installazione: iOS = Condividi → Aggiungi alla schermata Home (guida in app); Android = invito "Installa app" di Chrome. Avviso che **i dati di Safari non passano alla PWA** (si importa il backup dentro la PWA).
- Test automatici (Chromium, emulando anche un telefono Android): avvio con rete spenta, aggiornamento del service worker, manifest installabile.
- **Checklist su iPhone reale** (B1-B5) con te tramite un indirizzo di prova; su Android se hai un dispositivo.

### Fase 5 — Pubblicazione e migrazione dei dati · sforzo S/M — **Traguardo M1: app installabile e offline con dati sul dispositivo**
- Hosting statico HTTPS (obbligatorio per PWA su iOS) da GitHub, con test automatici prima di ogni pubblicazione.
- **Migrazione:** nell'app attuale → Squadra → "Scarica backup" → installa la PWA → "Importa backup" *dentro la PWA* → verifica (conteggio partite + statistiche Generali).
- **Prova automatica di migrazione:** lo stesso backup caricato nell'originale e nella nuova app deve dare statistiche Generali identiche.
- L'Artifact resta com'è finché non confermi che la PWA è a posto.

### Fase 6 — Sincronizzazione online · sforzo L — **Traguardo M2**
1. **Archivio online:** schema SQL (una tabella di documenti per utente) e regole di sicurezza, da incollare nel pannello del servizio scelto (sezione 6).
2. **Accesso:** email + codice a 6 cifre digitato dentro l'app; sessione conservata sul dispositivo. L'app resta usabile anche senza accesso (solo locale).
3. **`data/sync.js`:** coda delle modifiche in attesa salvata in IndexedDB (sopravvive a chiusura e riavvio); invio con ritardo e nuovi tentativi; lettura all'avvio, al ritorno in primo piano e quando torna la rete.
4. **Regola di merge uguale a oggi** (per documento vince la modifica più recente) con due correzioni: **le cancellazioni si propagano** e **prima di sovrascrivere una versione diversa si salva uno snapshot locale**.
5. **UI minima:** i testi di stato esistenti ("☁ Salvato online", "Salvataggio…", "non riuscito"), più "ultima sincronizzazione" e "N modifiche in attesa"; "Accedi/Esci" nella card Salvataggio; "Riprova online" torna utile.
6. **Primo collegamento:** se online e dispositivo hanno entrambi dati, scelta guidata (default "Unisci", con snapshot prima).
7. **Test con server finto** (senza toccare il tuo servizio): offline→online, due dispositivi, conflitto, cancellazione, sessione scaduta, rete instabile.

Il nuovo codice nasce già come modulo ES, collegato al vecchio con un piccolo ponte; il vecchio si converte nella Fase 7.

### Fase 7 — Modularizzazione a gradini · sforzo L — **Traguardo M3: codice modulare completo**
Ordine "dalle foglie al centro", ogni gradino con golden + unit verdi:
1. `util/` (formattazione, id, sanificazione).
2. `domain/` (regole di gioco, senza leggere `P`/`S` direttamente).
3. `stats/` con **contesto esplicito** al posto di `G()`/`PER`/`CTX`/`S.exc` letti in globale.
4. `export/` (MiniPDF, report, testo).
5. `ui/state` + `data/store`: le 78 globali diventano un oggetto di stato (rinomina guidata da analisi di scope, perché nomi come `P`, `T`, `S` compaiono anche come variabili locali).
6. `ui/` viste + registro delle azioni al posto della catena `if/else` (stesso ordine e stesse precondizioni).

**Gate decisionale prima dei gradini 5-6** (sono i più rischiosi): se i test mostrano differenze che non riesco a eliminare, ci fermiamo con un'app già modulare a metà e decidi tu.

### Fase 8 — Documentazione e test finali · sforzo S
`README`, `ARCHITETTURA.md`, `DATI.md`, `TEST.md`, `MIGRAZIONE.md`; `npm test` unico comando.

---

## 6. Sincronizzazione online (progetto)

**Principio local-first:** il dispositivo è la fonte primaria; online è una copia e il canale fra dispositivi. L'app non aspetta mai la rete: offline tutto funziona e le modifiche si accodano.

**Limite di iOS:** una PWA su iPhone **non può sincronizzare in background**. Le modifiche non ancora inviate partono alla prossima apertura con rete, o quando la rete torna con l'app aperta. Per questo mostriamo "ultima sincronizzazione" e "N modifiche in attesa", e i backup su file restano utili. Android (Chrome) ha più possibilità, ma non ci contiamo: stesso codice.

### Dove salvare i dati online

| Opzione | Pro | Contro |
|---|---|---|
| **A. Supabase** (consigliata) | Database + accesso utenti + regole di sicurezza per utente; si usa con semplici `fetch` (nessuna libreria: resta senza build e facile da precaricare offline); piano gratuito; server in UE; dati esportabili (SQL) | Devi creare un account e un progetto. Il progetto gratuito va in pausa dopo 7 giorni di inattività (riattivazione con un clic; evitabile con un ping settimanale da GitHub Actions) |
| B. Firebase (Firestore) | Cache offline integrata; nessuna pausa | Libreria pesante da includere per l'offline; seconda cache oltre alla nostra; più legame a Google; merge meno controllabile |
| C. Un repository GitHub come archivio | Hai già l'account | Non è un database: token nel telefono, limiti di frequenza, conflitti a mano. Sconsigliato per dati personali |
| D. File di backup su iCloud/Drive | Nessun servizio da gestire | Manuale: non è vera sincronizzazione |

### Accesso
Serve sapere "di chi sono i dati" (oggi lo fa il tuo account Claude). Proposta: **email + codice a 6 cifre** digitato nell'app, una volta per dispositivo, sessione di lunga durata. Perché non il link nell'email, Google o Apple: su iPhone i link si aprono in Safari, che ha un archivio **separato** dalla PWA installata, quindi l'accesso non arriva all'app. "Accedi con Apple" richiede inoltre un account sviluppatore Apple a pagamento.

### Modello dati e conflitti
- Documenti come oggi: uno per **rosa/squadre/eventi** e uno per **ogni partita**; ognuno con data di modifica e indicatore di cancellazione.
- Regola: per documento vince la modifica più recente (come adesso). Prima di sovrascrivere una versione diversa si salva uno snapshot locale: nessuna perdita silenziosa.
- Limite: due dispositivi che modificano **la stessa partita nello stesso momento** → vince l'ultimo che sincronizza. Caso raro (di norma registra una persona sola).
- **Difetto da come leggo il codice attuale:** una cancellazione fatta su un dispositivo non si propaga agli altri, perché l'altro dispositivo ricarica online la partita che ha ancora. Con la cancellazione "morbida" si risolve.

### Sicurezza e privacy
- Ogni riga appartiene a un utente e le regole del servizio permettono di leggere/scrivere solo le proprie righe. La chiave "anon" nel codice è fatta per essere pubblica; la chiave di servizio non entra mai nell'app.
- Ci sono nomi di giocatori (anche minorenni): server in UE, nessuna condivisione con terzi. Cifratura lato dispositivo possibile come passo successivo.

### Chi fa cosa
- **Tu:** account del servizio e progetto (circa 5 minuti), un repository GitHub, e il collegamento dell'app Claude al repository. Mi dai URL e chiave pubblica "anon".
- **Io:** tutto il codice, lo schema SQL e le regole da incollare, la pubblicazione, i test con server finto, le guide passo-passo.

---

## 7. Come verifico che nulla cambi

| Livello | Cosa controlla | Strumento |
|---|---|---|
| Golden master | Stesso HTML a ogni passo, stessi file generati (PDF compreso), stesso stato salvato | Playwright + Chromium |
| Divisione meccanica | I file concatenati = originale, riga per riga | `tools/verify-split.mjs` |
| Unitari statistiche | Numeri attesi calcolati a mano | `node --test` |
| Dati | Roundtrip JSON v1/v2 e PDF; compatibilità con PDF vecchi; corruzione; quota; import malevolo | `node --test` + Playwright |
| PWA | Avvio offline, aggiornamento, manifest installabile (anche emulando Android) | Playwright con rete spenta |
| Sincronizzazione | Offline→online, due dispositivi, conflitti, cancellazioni, sessione scaduta | Playwright + server finto |
| iPhone reale | Safe-area, haptic, installazione, offline vero | checklist con te |

**Unitari statistiche, copertura prevista:** punteggio/half/alternanza O-D · Hold, Break, Clean hold, Break chance (anche "per meta") · per giocatore (mete, goal, assist, Callahan = goal + assist, sparo, difese tuffo/stall, turnover lancio/presa/stall e centro/meta, pull dentro/fuori, ⭐/💀, formula +/−) · "Non ricordo" · sostituzioni per infortunio e ricostruzione linea · regole timeout · filtri 1°/2° half e uomo/zona · Generali (inclusioni/esclusioni, Open/Mixed separati, filtro squadra, mete per partita) · Mixed (ABBA, rapporto, per genere, "chi serve chi") · combinazioni di linea e soglie · connection · raggruppamento per evento/avversario · eliminazione/modifica meta (ricalcolo di half e tipo) · formattazione (`fmt`, `pct`, `dec`, `fpm`).

> I test fissano il comportamento **attuale**. Se trovo un risultato che mi sembra discutibile non lo correggo: lo segnalo e decidi tu.

---

## 8. Decisioni che mi servono

| # | Decisione | Mio default |
|---|---|---|
| D1 | ✅ Sincronizzazione online: **sì** (deciso) | — |
| D1b | **Servizio online** | Supabase (sezione 6) |
| D1c | **Accesso** | Email + codice a 6 cifre |
| D1d | **Utenti:** solo tu su più dispositivi, o dati condivisi con altri allenatori/staff? | Solo tu (condivisione = passo futuro) |
| D2 | Pulsante "Riprova online" | ✅ Resta: con la sincronizzazione torna ad avere senso |
| D3 | Piccole aggiunte di UI nella card "Salvataggio": Accedi/Esci, stato sync, ultimo backup, elenco snapshot, import Unisci/Ripristina | Sì, solo lì, con lo stile esistente |
| D4 | **GitHub**: serve un repository. Con il piano gratuito GitHub Pages funziona solo con repository **pubblici** (il codice sarebbe visibile, i dati no) | Repo pubblico + GitHub Pages; se lo vuoi privato: Cloudflare Pages o Netlify |
| D5 | Codice dormiente e mai usato | Resta com'è, documentato |
| D6 | Nome e icona sulla Home | "Frisbee Stats"; disco dell'app su verde `#0c7a55` |
| D7 | Fixture di test | Solo dati sintetici (non leggo i tuoi dati reali dal DB) |
| D8 | Extra (schermo sempre acceso in partita, avviso nuova versione) | Nessuno, salvo tuo ok |

---

## 9. Cosa NON faccio

- Nessuna riscrittura da zero, nessun cambio di design/UX, nessuna funzione tolta o semplificata.
- Differenze di comportamento ammesse, **tutte dichiarate**: (1) canale di salvataggio file; (2) niente più cloud Claude; (3) import con ID sanificati e controlli; (4) protezione dai dati corrotti; (5) il cloud di Claude sostituito dalla sincronizzazione scelta in D1b; (6) le aggiunte di UI che approvi in D3.
