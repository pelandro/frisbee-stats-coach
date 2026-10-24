# Modalità avanzata — analisi e piano (Fase 1)

Obiettivo: aggiungere a Frisbee Stats Coach una **registrazione avanzata** (passaggio per passaggio, con posizioni sul campo) accanto alla **registrazione semplice**, che resta com'è. Le due modalità condividono squadre, giocatori, eventi, partite, database e statistiche.

Stato: **solo analisi e piano, nessun codice dell'app è stato toccato.** Ramo di lavoro `modalita-avanzata` (da `sviluppo`, commit `ffcb49e`); punto di ritorno: tag locale `checkpoint-prima-modalita-avanzata`. Nulla viene pubblicato senza l'ok esplicito dell'utente.

---

## 1. Sintesi

1. **L'app ha già quasi tutto il necessario per un modello a eventi**: ogni meta ha una lista ordinata di eventi (`goal`, `to`, `def`, `pull`, `inj`, `opp`, `them`) e tutte le statistiche si calcolano da lì. Il possesso, il punteggio, hold/break non sono salvati ma derivati.
2. **Proposta**: tenere **gli eventi di oggi invariati** e aggiungere, solo per le mete registrate in modo avanzato, un nuovo evento `ps` (passaggio completato) e campi facoltativi (posizioni, lanciatore, ricevitore previsto) sugli eventi esistenti. In questo modo **la modalità semplice, i backup, la sincronizzazione, il PDF e tutte le statistiche attuali continuano a funzionare identici**, e le statistiche nuove si calcolano **soltanto dove i dati esistono**.
3. **Rischio principale**: lo spazio. Oggi una partita pesa circa **8 KB** (misurato su 28 mete, 81 eventi); una avanzata stimo **33–44 KB**. Lo stato è tutto in un'unica chiave `localStorage` (limite tipico ~5 MB sui telefoni): con una stagione di 60–100 partite avanzate ci si avvicina al tetto. Mitigazione già prevista: formato compatto, misura reale nella Fase 2, avviso preventivo, e — se i numeri lo richiedono — spostare i dettagli dei passaggi in IndexedDB (decisione dopo la misura, non prima).
4. **Fonti esterne**: i siti di Statto, dell'App Store e del regolamento WFDF **non sono raggiungibili dal mio ambiente** (errore DNS); ho potuto usare solo i riepiloghi del motore di ricerca. Le formule e le dimensioni vanno quindi **confermate sul regolamento ufficiale** (vedi §4 e §9).

---

## 2. Audit del repository

### 2.1 Architettura
- PWA in HTML/CSS/JavaScript **a moduli ES, senza framework** (`app/js`, 53 moduli; `main.js` importa tutto e chiama le `initNN()` nell'ordine dei file). 15 fogli CSS che si sovrappongono in ordine.
- **Rendering a stringhe**: `render()` ricostruisce l'HTML della schermata a ogni cambiamento (`app.innerHTML = …`); **un solo gestore dei tocchi** (`33-gestore-click.js`, catena `if/else if` su `data-a`). Dopo ogni tocco: `save()` → `render()`.
- Stato globale `S` (+ `UI`, `SYS`) in `00a-stato.js`. Pannelli di scelta guidati da `UI.P` (es. `to1→to2→to3`, `g1→g2→g3`), interpretati da `pick()` in `06-regole-partita.js`.
- Nessuna libreria esterna; tutto offline; service worker con precache generato da `tools/build-dist.mjs` (i file nuovi in `app/` entrano da soli).

### 2.2 Dati
- Tutto lo stato è **un unico JSON** in `localStorage['ult-stats2']`, con copie automatiche in IndexedDB (ultimo salvataggio, copie di inizio sessione e giornaliere, di sicurezza). Versione dello schema: `SCHEMA = 3` (`02a-archivio-base.js`); migrazione con copia di sicurezza (`03-stato-dati.js`).
- **Partita**: `points[]` (mete concluse) + `cur` (meta in corso). **Meta**: `{players, field, events[], type:'O'|'D', t0, t1, z?, maj?, marks?}`. Dettaglio in `docs/DATI.md`.
- **Eventi di oggi**: `goal{s,a,k}`, `to{p,k,loc?}` (`k`: `l` errore di lancio, `p` errore di presa, `d` grande difesa avversaria, `s` stall), `def{p,k}` (`n`, `t` tuffo, `s` stall), `pull{p,out}`, `inj{o,i,n}`, `opp`, `them`. **Nessun evento ha un identificatore né un timestamp** (solo la meta ha `t0`/`t1`).
- **Derivati, non salvati**: possesso (`poss()` in `05-helper-partita.js`), punteggio, hold/break, break chance (`bcOf`), esito della meta.

### 2.3 Statistiche già disponibili (formule in `07-statistiche.js`, `27-statistiche-avanzate.js`, `16-aggregati-linee.js`)
- Giocatore (`stats()`): meta giocate, O/D, goal, assist (con «sparo»), Callahan (conta come goal **e** assist), turnover (anche per zona: centro/meta), difese (anche tuffo, stall), pull (anche pull in campo), ⭐/💀, partite giocate, mete per partita, G+A per meta, plus/minus (definizione dell'app: goal + assist + difese − turnover).
- Squadra (`teamNums()`): hold, clean hold, break, break chance, turnover per tipo, errori avversari, durata media delle mete, valori «non ricordo».
- Filtri: periodo (1°/2° half), contesto (uomo/zona, attacco/difesa), Open/Mixed (non si mescolano mai), squadra, partite escluse. Mixed: statistiche per genere e per maggioranza, «chi serve chi».
- Altro: combinazioni di linea (`lineData`), migliori connection (coppie assist→goal), andamento/recap/stagione, tabella giocatori ordinabile, report testuale, PDF (con backup incorporato), backup JSON (formato 2, con controllo di integrità) e importazione.
- **Non esiste**: esportazione CSV, passaggi, tocchi, distanze, huck, coordinate, heatmap, play-by-play grafico, confronto fra giocatori.

### 2.4 Sincronizzazione e salvataggio
- Supabase: tabella `docs` (un documento per partita, `id` = `g_<id>`, più il documento `roster`). Confronto per data di modifica `u`: vince la più recente, con copia di sicurezza della perdente; limite per documento **4 MB** (`schema.sql`), 200 documenti per richiesta. **Una partita è un solo documento: due dispositivi che registrano la stessa partita in parallelo non si fondono** (limite noto e già documentato).
- **Nessuna modifica a Supabase serve per i passaggi**: i dati stanno dentro il documento della partita (jsonb). Le regole di sicurezza (RLS) non cambiano.
- Pulizia dei dati in ingresso (`impClean`, backup/importazione/sincronizzazione): i testi tecnici ammettono solo `[A-Za-z0-9_ .,:+#/@-]`, i **nomi dei campi pure**, array fino a 2000 elementi, profondità 14. **I campi nuovi devono rispettare queste regole**: chiavi brevi ASCII, valori numerici o codici corti. Verificato leggendo il codice; si proverà con un test di andata e ritorno.

### 2.5 Test esistenti
- Unitari (164), golden master nel browser (11 scenari; **ogni azione `data-a` dell'interfaccia deve essere toccata da almeno uno scenario**), screenshot (75), PWA (75), sicurezza, SQL (42), barra (37), vetro liquido (47), «test dei test» (mutazioni) sul codice di calcolo.
- Conseguenze per questo lavoro: ogni nuova azione dell'interfaccia richiede uno scenario; ogni schermata nuova richiede screenshot; i **nomi di primo livello devono essere unici fra tutti i moduli** (il caricatore dei test li concatena); il lint vieta istruzioni al primo livello.

### 2.6 Componenti riutilizzabili
`chips()` (giocatori in campo), selettori `UI.P`, `cfm` (conferme), `toast` con annulla, tabella giocatori (`ptable`, ordinabile), schede/filtri (`filtBar`, `viewBar`), `richHtml`/`recapSection`, esportazione di file (`saveFile`, già usata dal backup), pannelli (`UI.SHEET`), barra schede con vetro liquido (non toccare).

---

## 3. Dove stanno i vincoli

| Vincolo | Dove | Effetto sul progetto |
|---|---|---|
| Un solo `localStorage` per tutto lo stato | `persistLocal()` | dimensione dei dati dei passaggi (§1, rischio 1) |
| `render()` ricostruisce tutto a ogni tocco | `32-render.js` | il campo interattivo deve essere un SVG leggero (poche decine di elementi) e restare reattivo; i gesti vanno gestiti con eventi delegati |
| Un tocco = `save()` = scrittura intera dello stato | `05-helper-partita.js` | a 1 passaggio per tocco la scrittura va tenuta veloce (stringa di pochi MB); da misurare |
| Eventi senza id/timestamp | modello attuale | gli id e i tempi si aggiungono **solo ai nuovi eventi** (contatore `g.sq` per partita); i vecchi restano senza |
| Una partita = un documento di sincronizzazione | `34c-sync-motore.js` | nessun cambiamento; i dati avanzati viaggiano con la partita |
| Unicità dei nomi di primo livello fra moduli | caricatore dei test | prefisso `adv`/`Av` per tutto il codice nuovo |
| WebKit (Safari) non provabile da qui | ambiente | le prove su iPhone/iPad restano a mano (checklist) |

---

## 4. Fonti esterne

### 4.1 Statto (Ultiworld) — solo riepiloghi del motore di ricerca
Pagine non aperte direttamente (`statto.app`, App Store, Ultiworld non raggiungibili). Quanto segue è **indiretto**.

**Documentato** (descrizioni dell'App Store e del sito, come riportate dalla ricerca):
- registrazione dei passaggi **toccando il campo** (assist, turnover, block); distinzione fra **errori del lanciatore e errori del ricevitore**;
- **heatmap** sul campo (tentati assist, block difensivi, lanci incompleti; per giocatore: assist, block, turnover) e **percentuale di completamento dei passaggi**; percentuali di efficienza nel segnare;
- **Play By Play**: ogni possesso disegnato sul campo, rivedibile a fine partita; vista delle statistiche consultabile durante un timeout;
- **filtro dei giocatori per punti giocati**; scheda giocatore con punti giocati, **tocchi**, goal, assist, block, turnover;
- percentuale di completamento calcolata dai tocchi (tolti quelli che non portano a un passaggio: goal, o tocchi seguiti da turnover/stall);
- varianti di campo (AUDL, PUL); richiede iOS 15; ora incluso nell'abbonamento Ultiworld.

**Solo annunciato** (non verificabile): «Statto 2.0», una riprogettazione con interfaccia di inserimento più rapida, prevista a fine anno.

**Non trovato documentato**: statistiche sugli **huck**, distanze/«yard», utilization offensiva. Per l'utente questo non è un ostacolo («equivalente o superiore»), ma significa che **queste sono estensioni nostre, con formule definite da noi** (vedi `docs/STATISTICHE-AVANZATE.md`, da scrivere nella Fase 4).

### 4.2 Regolamento WFDF 2025–2028 — solo riepiloghi del motore di ricerca
PDF non apribili da qui. Cosa risulta:
- Esiste il regolamento **Ultimate 2025–2028** (formato tascabile e completo) e un regolamento separato **Beach 4s (draft, versione ufficiale dal 2025-06-01)**, oltre al regolamento **Beach 5v5** 2025–2028 (mattoncini a 15 m dalla linea di meta). **Attenzione**: l'app tratta «Beach» come 5v5 (come richiesto), ma esiste anche il Beach a 4: il numero di giocatori in campo resta quindi **un parametro della partita**, non una costante.
- Campo grass: conoscenza generale (non verificata qui): **100 m × 37 m con end zone di 18 m** (zona centrale 64 m); stall count a 10. Campi ridotti ammessi con minimo 35 × 90 m e end zone di almeno 16 m (da una pagina WFDF sulle deroghe). Le misure del beach **non sono state ottenute**.
- Conseguenza: **le dimensioni del campo sono un dato configurabile per partita** (`fld`), con valori di partenza per grass e per beach **da confermare sul regolamento**; nessun calcolo (huck, distanze) usa una misura fissa nel codice.

---

## 5. Matrice delle funzionalità

Legenda: ✅ presente e funzionante · 🟡 presente, da migliorare · ⬜ assente, da implementare. «Rischio dati»: effetto sulle partite già salvate.

### 5.1 Modalità e tracking (richieste §3–§5)
| Funzionalità | Stato | Base / dipendenze | Rischio dati |
|---|---|---|---|
| Scelta semplice/avanzata alla creazione | ⬜ | form `10-vista-nuova-partita.js`, `S.nf`, creazione in `33-gestore-click.js` (`nfc`) | nullo: campo nuovo `rec` (assente = semplice) |
| Cambio di modalità a partita in corso | ⬜ | marcatura per meta (`p.rec`) e per possesso «tracciato»; denominatori | nessuna perdita: gli eventi esistenti restano |
| Registrazione passaggio per passaggio | ⬜ | nuovo evento `ps`; flusso su `UI.P`; ricevitore → lanciatore automatico | nullo (eventi nuovi, ignorati dalla logica attuale) |
| Lanciatore / ricevitore previsto / effettivo | ⬜ | campi `f`, `r` su `ps` e su `to` | — |
| Posizione di partenza e arrivo | ⬜ | coordinate normalizzate `c:[x0,y0,x1,y1]` | — |
| Esito: completato/incompleto, turnover, assist, goal | 🟡 | `goal`, `to`, `def` già esistono: **si riusano** (stesso evento, con campi in più) | basso: nessun doppio conteggio perché non si creano eventi paralleli |
| Timestamp e sequenza | ⬜ | `d` = ms dall'inizio meta, `i` = progressivo `g.sq` | — |
| Categorie di lancio facoltative | ⬜ | campo `y` (bh, fh, ha, sc, bl, ot) opzionale | — |
| Correzione rapida lanciatore/ricevitore | 🟡 | modifica meta esiste (`37-vista-modifica`, `putEv`, `issues`) — da estendere | basso |
| Huck (soglia configurabile, calcolo da coordinate) | ⬜ | distanza in metri da `fld` + soglia in `S`/partita | — |
| Campo interattivo SVG (grass 7v7, beach, misure, orientamento, direzione di attacco, end zone) | ⬜ | `33a-avanzata-campo.js` (nuovo), coordinate 0–1000 indipendenti dallo schermo | — |
| Posizioni «sconosciute» ≠ coordinate fittizie | ⬜ | `c` assente = nessun dato; validatore che rifiuta coordinate parziali | — |

### 5.2 Statistiche (§6–§7)
| Funzionalità | Stato | Note |
|---|---|---|
| Mete giocate, O/D, plus/minus, partite giocate, mete per partita | ✅ | esistono (`stats()`); il plus/minus resta la definizione attuale |
| Punti vinti/persi del giocatore, punti consecutivi, tempo in campo | ⬜ | punti vinti/persi e consecutivi **derivabili** dalle mete; il tempo solo dove `t0`/`t1` ci sono e **mai stimato** (i punti ≠ minuti) |
| Tocchi, tocchi per meta, offensive utilization | ⬜ | definizione da fissare nella Fase 4 (tocchi = ricezioni + riprese del disco) |
| Lanci tentati/completati/incompleti, % completamento, distanza media/totale, avanzamento netto, yard | ⬜ | richiede `ps` + coordinate; denominatore = lanci registrati |
| Ricezioni tentate/completate, drop, % presa, distanza media | ⬜ | drop = `to` con `k:'p'` e ricevitore noto |
| Huck tentati/completati/% / huck assist / incompleti | ⬜ | soglia configurabile |
| Goal, assist, Callahan, turnover per tipo | ✅ | **Callahan: definizione attuale invariata** (goal senza assist: conta goal e assist) |
| Goal/assist/contributi per meta, turnover per possesso personale | 🟡 | per meta già c'è (G+A per meta); per possesso solo dove tracciato |
| Efficienza offensiva nei punti giocati, dopo un recupero | ⬜ | da possessi derivati |
| Block, intercetti, tuffi, recuperi, block per punto difensivo, break rate, efficienza difensiva | 🟡 | block/tuffo/stall già ci sono; **intercetto** non esiste (campo `ic` opzionale su `def`); il resto da calcolare |
| Hold, clean hold, break, break chance (squadra) | ✅ | esistono |
| Conversione primo possesso, goal/turnover per possesso, passaggi medi per possesso, distanza media, yard, huck, durata possessi, uomo/zona | 🟡/⬜ | uomo/zona ✅ (campo `z`); possessi e passaggi ⬜ |
| Recuperi totali, per meta difensiva, conversione dei recuperi, clean hold avversari, durata possessi avversari | 🟡 | recuperi (`def`+`opp`) ✅; conversione ⬜ (derivabile anche in semplice); **durata possessi avversari** solo dove ci sono i tempi |
| Possessi: complessivi, a goal, a turnover, iniziali, dopo recupero, probabilità empiriche, possessi per meta/sistema | ⬜ | **possessi derivati** dagli eventi (funzione `advPoss`), validi **anche per le partite semplici** per la parte che si può ricostruire; altrimenti segnati «non tracciati» |
| Filtri Open/Mixed, uomo/zona, periodo | ✅ | si estendono, non si duplicano |

### 5.3 Analisi (§8–§12)
| Funzionalità | Stato | Dipendenze |
|---|---|---|
| Heatmap squadra e giocatore (partenze, arrivi, assist, tentati, turnover, block, huck, completati/incompleti) | ⬜ | coordinate; aggregazione in griglia (es. 20×10), conteggio degli eventi **considerati** mostrato |
| Filtri heatmap (partita, torneo, stagione, giocatore, O/D-line, uomo/zona, tipo evento) | 🟡 | filtri periodo/contesto/categoria ✅; torneo = `ev` ✅; stagione ⬜ (da definire: per intervallo di date); O/D-line ✅ (`type`) |
| Play-by-play (timeline mete/possessi/passaggi, punteggio progressivo, ricostruzione sul campo, avanti/indietro, animazione) | 🟡/⬜ | oggi esiste solo l'elenco testuale degli eventi (`evText`, `recapSection`); la ricostruzione grafica è nuova; l'animazione muove **solo il disco** sulle traiettorie registrate |
| Confronto giocatori (2+ giocatori, barre, radar, normalizzati per meta, campione sempre visibile) | ⬜ | statistiche della Fase 4; **nessun indice arbitrario** |
| Dashboard partita/giocatori/squadra/torneo/stagione, classifiche, andamento, confronti temporali | 🟡 | `richHtml`, `seasonHtml`, `trendHtml`, `recapSection`, `ptable` esistono: **si estendono** |
| Distinzione «disponibile in entrambe / solo avanzata / non rilevata / parziale» | ⬜ | etichetta per ogni statistica, con la copertura (es. «su 12 di 30 mete») |
| Rotazioni: O-line/D-line/swing, gruppi personalizzati, scelta rapida, ordine per mete giocate/consecutive, cronologia formazioni, confronto fra formazioni | 🟡 | `lineup`, `startLine`, `lineData` (prestazioni per formazione ✅), giocatori con ruolo `line` O/D ✅; gruppi e cronologia ⬜ |

### 5.4 Esportazione e dati (§13–§15)
| Funzionalità | Stato | Note |
|---|---|---|
| CSV statistiche / eventi / passaggi con coordinate | ⬜ | `saveFile` esiste; separatore, virgolette, BOM UTF-8 e apostrofi da gestire e da testare |
| JSON strutturato, backup e ripristino, importazione dei propri file | ✅ | il formato 2 va esteso senza rompere il controllo di integrità; il backup già comprende `games` interi |
| PDF dei report | ✅ | oggi senza campo; l'aggiunta di immagini del campo è **facoltativa**, non nella prima versione |
| Condivisione statistiche | ✅ | copia testo/PDF |
| Versionamento, migrazioni, compatibilità | ✅ | `SCHEMA` → 4 solo per marcare i dati avanzati; migrazione senza trasformazioni (campi tutti opzionali) con copia di sicurezza |
| Offline, coda di sincronizzazione, anti-duplicati, conflitti, ripristino dopo crash | ✅ | già esistenti e provati; **vanno riprovati con partite avanzate** (dimensione, frequenza dei salvataggi) |

---

## 6. Architettura proposta

### 6.1 Principio
**Un solo registro di eventi per meta, compatibile all'indietro.** Gli eventi di oggi non cambiano forma. Per le mete registrate in modo avanzato:
- il **passaggio completato** è un nuovo evento `ps`;
- **goal / turnover / difesa / pull** restano gli stessi eventi, con campi **facoltativi** in più (lanciatore, ricevitore previsto, posizioni);
- **nessun conteggio parallelo**: un turnover per lancio sbagliato è **un** evento `to` (non «un `to` e un passaggio fallito»); un assist è nel `goal` (campo `a`), non in un evento a parte. Così assist, Callahan, block e turnover non possono essere contati due volte.

### 6.2 Forma dei dati (provvisoria, da fissare nei test della Fase 2)
```
partita:  rec:'s'|'a' (assente = 's'), fld:{L,W,Z} (metri; assente = valori di modalità), sq:n (contatore eventi), hk:n (soglia huck, metri)
meta:     rec:'a' se tracciata in avanzata fin dall'inizio della meta (assente = non completa)
ps:       {t:'ps', i, d, f:lanciatore, r:ricevitore, c:[x0,y0,x1,y1], y?:tipo di lancio}
goal:     {t:'goal', s, a, k, c?:[x0,y0,x1,y1], i?, d?}
to:       {t:'to', p, k, loc?, f?, r?, c?:[x0,y0,x1,y1], y?, i?, d?}
def:      {t:'def', p, k, ic?, c?:[x,y], i?, d?}
pull:     {t:'pull', p, out, c?:[x,y], i?, d?}
opp:      {t:'opp', c?:[x,y], i?, d?}
```
- **Coordinate**: interi 0–1000 in un riferimento **relativo all'attacco della nostra squadra** (x: 0 = fondo dell'end zone che difendiamo, 1000 = fondo di quella che attacchiamo; y: da sinistra a destra guardando verso l'attacco). Il cambio campo dopo l'half **non cambia i dati**; l'orientamento sullo schermo (verticale/orizzontale, direzione) è solo una scelta di visualizzazione.
- **Distanze**: da coordinate × dimensioni `fld`. Mai misure fisse nel codice.
- **Posizione ignota = campo `c` assente.** Un validatore rifiuta coordinate parziali, fuori scala o non intere; le heatmap contano e mostrano quanti eventi hanno coordinate.
- **Chiavi brevi ASCII**, valori numerici/codici corti: compatibili con `impClean`.

### 6.3 Possessi (derivati, mai salvati)
`advPoss(meta)` scorre gli eventi e restituisce i possessi: `{di:'us'|'them', inizio, passaggi, fine:'goal'|'to'|'def'|…, tracciato}`.
- Il nostro possesso inizia a inizio meta in attacco, oppure dopo `def`/`opp`; l'avversario dopo un nostro `to` o a inizio meta in difesa (dopo il pull).
- `tracciato = true` solo se **ogni passaggio** del possesso è registrato (catena continua dal primo lanciatore all'evento finale). Le statistiche dei passaggi usano **solo possessi tracciati**: il denominatore è sempre «possessi/lanci effettivamente registrati».
- Possessi avversari: se ne conoscono **inizio e fine** (non i passaggi); la durata solo dove ci sono i tempi `d`.

### 6.4 Cambio di modalità a partita in corso
- Ammesso **fra una meta e l'altra** (nella schermata «Inizio meta») e anche **durante** una meta. Nulla viene riscritto.
- Dal momento del cambio, i nuovi eventi sono avanzati; il possesso in corso diventa «non tracciato» finché non ricomincia una catena completa. Le statistiche semplici restano **identiche** in ogni caso, perché i loro eventi non cambiano.

### 6.5 Modifica e cancellazione
- Un evento avanzato si modifica come oggi (`putEv`), con in più: cambio di lanciatore/ricevitore, spostamento delle coordinate, eliminazione di un passaggio.
- **Ripristino coerente**: dopo ogni modifica si ricalcolano i possessi e `issues()` verifica la catena (il ricevitore di un passaggio è il lanciatore del successivo; nessun passaggio dopo l'evento finale; goal con assist coerente con l'ultimo ricevitore, ecc.). Le statistiche **non sono mai salvate**: si ricalcolano dagli eventi, quindi si aggiornano da sole.
- **Chiamata contestata / violazione**: il passaggio annullato si **elimina** (il disco torna al lanciatore); segnalino facoltativo `rp` per la cronologia, **non** contato nelle statistiche.

### 6.6 Moduli nuovi (nomi unici, prefisso `adv`)
| File | Contenuto | Tipo |
|---|---|---|
| `js/27a-avanzata-modello.js` | forma degli eventi, validatori, coordinate, distanze, huck, `advPoss` | funzioni pure, testabili in Node |
| `js/27b-avanzata-statistiche.js` | tutte le formule, con copertura e denominatori | funzioni pure |
| `js/33a-avanzata-campo.js` | campo SVG (misure, orientamento, hit-test normalizzato) | interfaccia |
| `js/33b-avanzata-tracking.js` | flusso live (lanciatore→ricevitore, esiti, correzioni) | interfaccia |
| `js/33c-avanzata-viste.js` | heatmap, play-by-play, confronto, dashboard | interfaccia |
| `js/34d-esporta-csv.js` | CSV e JSON strutturato | esportazione |

Il resto si riusa. **La barra, il vetro liquido e la modalità semplice non si toccano.**

### 6.7 Spazio (rischio 1) — come lo si controlla
Misura sulla partita sintetica; budget per partita; formato compatto (nessun id su `ps`: l'ordine nell'array è la sequenza; `i` solo dove serve riferirsi a un evento); indicatore di spazio nella card «Salvataggio» (già c'è `STOR.usage`); avviso sopra il 70 % del tetto con l'invito a esportare e archiviare le stagioni vecchie. Se la misura mostra che non basta, la decisione («spostare i dettagli in IndexedDB») viene presa **dopo** i numeri e con la tua conferma, perché cambia il salvataggio.

---

## 7. Rischi

| # | Rischio | Gravità | Contromisura |
|---|---|---|---|
| 1 | Spazio nel `localStorage` con molte partite avanzate | alta | §6.7; misura nella Fase 2; test con 100 partite sintetiche |
| 2 | Regressione della modalità semplice | alta | gli eventi esistenti non cambiano; golden master e screenshot attuali **devono restare identici**; modalità semplice senza una riga di codice nuova nel suo percorso |
| 3 | Doppio conteggio (assist/Callahan/block/turnover) | alta | nessun evento parallelo; test «semplice = avanzata» sulle statistiche comuni (la stessa partita registrata nei due modi dà gli stessi numeri) |
| 4 | Velocità di registrazione dal vivo | alta | ricevitore→lanciatore automatico; un tocco sul campo + uno sul giocatore; nessuna conferma; misura dei tocchi per passaggio |
| 5 | `render()` ricostruisce tutto a ogni tocco | media | SVG leggero, griglia a celle, eventi delegati; misura dei tempi di render su iPhone vecchio (stima con throttling) |
| 6 | Coordinate imprecise su schermi piccoli | media | zona di tocco minima, anteprima del punto, correzione con trascinamento; coordinate **facoltative** sempre |
| 7 | Dimensioni del campo non confermate (beach) | media | configurabili per partita; valori di partenza segnati «da confermare» |
| 8 | Formati dati: una versione vecchia dell'app che riceve dati avanzati | bassa | gli eventi `ps` sono ignorati dalla logica vecchia; nessun errore (si verifica con test) |
| 9 | `impClean` scarta campi nuovi | media | test di andata e ritorno su backup, importazione, sincronizzazione |
| 10 | Sincronizzazione di partite più grandi | bassa | limite 4 MB per documento: ampio margine (partita avanzata ~40 KB) |
| 11 | Formule non verificabili sulla fonte (Statto/WFDF non raggiungibili) | media | formule **esplicite e documentate** in `docs/STATISTICHE-AVANZATE.md`; dove la definizione è nostra lo dichiariamo |
| 12 | Safari/WebKit e telefoni veri non provabili | media | checklist manuale; nessuna dichiarazione di prove non fatte |

---

## 8. Piano per fasi

Ogni fase: moduli piccoli, test mirati, `npm test` verde, commit descrittivo sul ramo `modalita-avanzata`, documentazione aggiornata. **Nessuna pubblicazione.**

### Fase 2 — Fondamenta (senza interfaccia)
`27a-avanzata-modello.js`: schema degli eventi, validatori, coordinate e distanze, soglia huck, `advPoss`, estensione di `issues()`. Generatore sintetico di partite avanzate (in `tests/fixtures`). **Misura dello spazio** e decisione sul formato. `SCHEMA` → 4 con migrazione e test; prova di andata e ritorno con backup/importazione/sincronizzazione.
Test: unitari del modello e dei possessi (partita senza turnover, con molti turnover, goal dopo recupero, turnover e recupero dello stesso possesso, passaggi incompleti, drop, block, Callahan, azioni annullate, cambio lato), coerenza semplice = avanzata, mutazioni.

### Fase 3 — Tracking
Scelta della modalità nel form «Nuova partita» e salvataggio nella partita; campo SVG interattivo; flusso dal vivo (passaggio, turnover, goal, assist, block, stall, pull, recupero); correzioni rapide; annullamento; cambio di modalità a partita in corso; uso a una mano su telefono e layout tablet; tema chiaro/scuro.
Test: scenario nel browser (nuovo) con tocchi veri sul campo (mouse e touch), screenshot nuovi, tutti gli esistenti **invariati**, misura dei tocchi per passaggio.

### Fase 4 — Statistiche
`27b-avanzata-statistiche.js` e `docs/STATISTICHE-AVANZATE.md` (formule, denominatori, esempi numerici). Individuali (partecipazione, lanci, ricezioni, attacco, difesa), squadra (attacco, difesa, possessi), tabelle e distinzione **semplice / solo avanzata / non rilevata / parziale** con copertura.
Test: verifica matematica con casi calcolati a mano; mutazioni sulle formule; nessuna percentuale senza denominatore.

### Fase 5 — Analisi
Heatmap (squadra e giocatore, con conteggio degli eventi considerati), play-by-play (timeline e ricostruzione sul campo, avanti/indietro, animazione del solo disco), confronto giocatori, dashboard e classifiche (estendendo quelle esistenti), rotazioni (gruppi, cronologia, confronto formazioni), filtri coerenti.

### Fase 6 — Affidabilità
CSV (statistiche, eventi, passaggi con coordinate; apostrofi e accenti), JSON strutturato, importazione; prova offline completa; sincronizzazione dopo disconnessione e anti-duplicati con partite avanzate; chiusura improvvisa; partite storiche; prestazioni con 100 partite sintetiche; sicurezza (importazione ostile con campi nuovi); documentazione e checklist per iPhone/iPad/Android.

---

## 9. Decisioni e punti da confermare

| Tema | Scelta di partenza | Quando serve la tua conferma |
|---|---|---|
| Modello dati compatibile (§6) | sì | **prima di pubblicare**: dopo la pubblicazione il formato non si cambia più facilmente |
| Spazio / IndexedDB | formato compatto; decisione dopo la misura | se la misura (Fase 2) mostra che non basta |
| Unità | **metri**, con impostazione «yard» (lo hai scritto «yard»: se preferisci le yard come predefinite, dimmelo) | nessuna: è un'impostazione |
| Soglia huck predefinita | 30 m, configurabile | nessuna |
| Dimensioni campo | grass 100 × 37 m, end zone 18 m (da confermare); **beach da impostare** (non verificate) | quando avrai il PDF del regolamento a portata |
| Beach 5v5 / Beach 4s | numero di giocatori per partita configurabile; 5v5 come oggi | nessuna |
| Definizione di «tocco» e «utilization» | ricezioni + riprese del disco; utilization = quota dei tocchi della squadra nelle mete giocate | confermata o corretta in `STATISTICHE-AVANZATE.md` |
| Cambio di modalità mid-meta | ammesso, il possesso in corso diventa «non tracciato» | nessuna |
