# Modalità avanzata — analisi e piano (Fase 1)

Obiettivo: aggiungere a Frisbee Stats Coach una **registrazione avanzata** (passaggio per passaggio, con posizioni sul campo) accanto alla **registrazione semplice**, che resta com'è. Le due modalità condividono squadre, giocatori, eventi, partite, database e statistiche.

Stato: **solo analisi e piano, nessun codice dell'app è stato toccato.** Ramo di lavoro `modalita-avanzata` (da `sviluppo`, commit `ffcb49e`); punto di ritorno: tag locale `checkpoint-prima-modalita-avanzata`. Nulla viene pubblicato senza l'ok esplicito dell'utente.

---

## 1. Sintesi

1. **L'app ha già quasi tutto il necessario per un modello a eventi**: ogni meta ha una lista ordinata di eventi (`goal`, `to`, `def`, `pull`, `inj`, `opp`, `them`) e tutte le statistiche si calcolano da lì. Il possesso, il punteggio, hold/break non sono salvati ma derivati.
2. **Proposta**: tenere **gli eventi di oggi invariati** e aggiungere, solo per le mete registrate in modo avanzato, un nuovo evento `ps` (passaggio completato) e campi facoltativi (posizioni, lanciatore, ricevitore previsto) sugli eventi esistenti. In questo modo **la modalità semplice, i backup, la sincronizzazione, il PDF e tutte le statistiche attuali continuano a funzionare identici**, e le statistiche nuove si calcolano **soltanto dove i dati esistono**.
3. **Rischio principale**: lo spazio. Oggi una partita pesa circa **8 KB** (misurato su 28 mete, 81 eventi); una avanzata **29 KB** (misurato nella Fase 2, con id reali dei giocatori e 172 passaggi: **82 byte per passaggio**; vedi §10). Lo stato è tutto in un'unica chiave `localStorage` (limite tipico ~5 MB sui telefoni): con 100 partite avanzate si arriva a circa 3 MB. Formato già compattato; resta la decisione sullo spazio (§10.3), che va presa **prima di pubblicare** e con la tua conferma.
4. **Fonti esterne**: i siti di Statto, dell'App Store e del regolamento WFDF **non sono raggiungibili dal mio ambiente** (errore DNS); ho potuto usare solo i riepiloghi del motore di ricerca. Le formule e le dimensioni vanno quindi **confermate sul regolamento ufficiale** (vedi §4 e §9).

---

## 2. Audit del repository

### 2.1 Architettura
- PWA in HTML/CSS/JavaScript **a moduli ES, senza framework** (`app/js`, 53 moduli prima di questo lavoro, 54 ora; `main.js` importa tutto e chiama le `initNN()` nell'ordine dei file). 15 fogli CSS che si sovrappongono in ordine.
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
| Versionamento, migrazioni, compatibilità | ✅ | **`SCHEMA` resta 3** (alzarlo costerebbe a tutti una copia di sicurezza che raddoppia lo spazio e farebbe cambiare ogni baseline, senza dare nulla: i campi sono tutti facoltativi). La versione del formato avanzato sta **dentro la partita** (`rv`) |
| Offline, coda di sincronizzazione, anti-duplicati, conflitti, ripristino dopo crash | ✅ | già esistenti e provati; **vanno riprovati con partite avanzate** (dimensione, frequenza dei salvataggi) |

---

## 6. Architettura proposta

### 6.1 Principio
**Un solo registro di eventi per meta, compatibile all'indietro.** Gli eventi di oggi non cambiano forma. Per le mete registrate in modo avanzato:
- il **passaggio completato** è un nuovo evento `ps`;
- **goal / turnover / difesa / pull** restano gli stessi eventi, con campi **facoltativi** in più (lanciatore, ricevitore previsto, posizioni);
- **nessun conteggio parallelo**: un turnover per lancio sbagliato è **un** evento `to` (non «un `to` e un passaggio fallito»); un assist è nel `goal` (campo `a`), non in un evento a parte. Così assist, Callahan, block e turnover non possono essere contati due volte.

### 6.2 Forma dei dati (realizzata nella Fase 2: `js/27a-avanzata-modello.js`)
```
partita:  rec:'a' (assente = semplice) · rv:1 (versione del formato) · sq:n (contatore degli id) · fld:{L,W,Z} (metri) · hk:n (soglia huck, metri)
meta:     ra:n = indice dell'evento da cui si registra in avanzato (0 = dall'inizio; assente = mai)
ps:       {t:'ps', r:ricevitore, f?:lanciatore, c?:'e88c8d9u', y?, q, d}
goal:     {t:'goal', s, a, k, c?, q?, d?}                 to: {t:'to', p, k, loc?, f?, r?, c?, y?, q?, d?}
def:      {t:'def', p, k, ic?, c?, q?, d?}                 pull/opp: {…, c?, q?, d?}
```
- **Campi nuovi** (chiavi brevi, perché lo stato intero sta in un solo `localStorage`): `q` progressivo dell'evento (stabile: non si riusa dopo un annulla), `d` secondi dall'inizio della meta, `c` posizioni come testo base 36 a 2 caratteri per numero (`'e88c8d9u'` = x0,y0,x1,y1), `r` ricevitore, `f` lanciatore, `y` tipo di lancio, `ic` intercetto.
- **Il lanciatore `f` si salva solo quando non si ricava**: al primo lancio di un possesso, o se la catena si interrompe. Altrimenti è il ricevitore del passaggio precedente (verificato dai controlli di coerenza).
- **ATTENZIONE ai nomi dei campi**: gli eventi di prima usano già `t s a k p loc out o i n` (in particolare `inj` usa `i` per il giocatore che entra). Nella Fase 2 una prima versione usava `i` per il progressivo: il **golden master** ha rivelato l'errore (la pulizia alla lettura avrebbe cancellato il giocatore entrato dagli eventi `inj`). Ora il progressivo è `q`, e un test verifica che i nomi nuovi e vecchi non si incrocino mai.
- **Coordinate**: interi 0–1000 in un riferimento **relativo all'attacco della nostra squadra** (x: 0 = fondo dell'end zone che difendiamo, 1000 = fondo di quella che attacchiamo; y: da sinistra a destra guardando verso l'attacco). Il cambio campo dopo l'half **non cambia i dati**; l'orientamento sullo schermo è solo visualizzazione.
- **Distanze**: da coordinate × dimensioni `fld`. Mai misure fisse nel codice. Le misure del beach sono **provvisorie e segnalate** (`prov`).
- **Posizione ignota = campo `c` assente.** Il validatore rifiuta coordinate di lunghezza sbagliata, fuori scala o malformate; alla lettura si tolgono (mai inventate).
- Compatibili con `impClean` (backup, importazione, sincronizzazione): verificato con test di andata e ritorno.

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

### 6.7 Spazio (rischio 1)
Misurato nella Fase 2 (§10). Contromisure: formato compatto (fatto); indicatore di spazio nella card «Salvataggio» (c'è già `STOR.usage`); avviso sopra il 70 % del tetto con l'invito a esportare e archiviare le stagioni vecchie. La decisione sull'eventuale spostamento dei dettagli in IndexedDB è in §10.3.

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

### Fase 2 — Fondamenta (senza interfaccia) — **FATTA**
`27a-avanzata-modello.js`: schema degli eventi, validatori, coordinate e distanze, soglia huck, possessi derivati (`trkPoss`), lanci con lanciatore risolto (`trkThrows`), pulizia alla lettura, estensione di `issues()`. Generatore sintetico di partite avanzate (`tests/fixtures/avanzata.mjs`). Misura dello spazio. **Nessun cambio di `SCHEMA`** (vedi §5.4). Prova di andata e ritorno con backup/importazione e con la sincronizzazione.
Esito e numeri in §10.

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
| Dimensioni campo | grass 100 × 37 m, end zone 18 m (da confermare); **beach 75 × 25 m, end zone 15 m: deciso dall'utente prima della pubblicazione** (end zone 15 m ≈ 16 yard, da un documento di USA Ultimate; non verificata sul regolamento WFDF) | tutto modificabile per partita |
| Beach 5v5 / Beach 4s | numero di giocatori per partita configurabile; 5v5 come oggi | nessuna |
| Definizione di «tocco» e «utilization» | ricezioni + riprese del disco; utilization = quota dei tocchi della squadra nelle mete giocate | confermata o corretta in `STATISTICHE-AVANZATE.md` |
| Cambio di modalità mid-meta | ammesso, il possesso in corso diventa «non tracciato» | nessuna |

---

## 10. Esito della Fase 2

### 10.1 Cosa c'è
- **Modello** (`app/js/27a-avanzata-modello.js`, funzioni pure): campo e dimensioni, coordinate (codifica compatta), distanze, huck, zone, forma e validazione degli eventi, progressivi e tempi, pulizia alla lettura, **possessi derivati**, **lanci con lanciatore risolto**, copertura (mete e possessi tracciati), controlli di coerenza, id duplicati. Collegato a: `03-stato-dati.js` (pulizia alla lettura), `36-regole-modifica.js` (`issues()` ora controlla anche la catena dei passaggi), `06-regole-partita.js` (etichetta di «annulla passaggio»), `main.js`.
- **Generatore sintetico** `tests/fixtures/avanzata.mjs`: da una partita normale produce la **stessa partita registrata in modo avanzato** (stessi giocatori e stessi esiti), e `toSemplice` fa il percorso inverso.

### 10.2 Test (tutti verdi)
- **36 test nuovi** del modello e **1 di sincronizzazione**; **20 difetti nuovi** nel «test dei test», **tutti rilevati** (66 su 66 in totale).
- **La modalità semplice non cambia**: `stats`, `teamNums`, punteggio, possesso e break chance sono **identici** con o senza i dati avanzati, sulla stessa partita registrata nei due modi (3 partite sintetiche, Open e Mixed). Golden master (11 scenari, 144/144 azioni) e **75 screenshot invariati** senza nessuna approvazione.
- **Controllo incrociato fra livelli**: assist, turnover e goal contati dai lanci coincidono con quelli contati dagli eventi di sempre (5 partite sintetiche): nessun doppio conteggio.
- **Sincronizzazione**: una partita avanzata va online e torna identica, una modifica a un passaggio arriva sull'altro dispositivo, nessun duplicato.
- **Un errore vero trovato e corretto** (golden master s2): collisione del campo `i` con `inj` (§6.2). Aggiunto un test che impedisce collisioni future.

### 10.3 Spazio: i numeri e la decisione da prendere
Partita sintetica da 28 mete, **id reali dei giocatori** (17 caratteri), 172 passaggi (6,1 per meta):

| Formato | Dimensione | Per passaggio | 50 partite | 100 partite |
|---|---|---|---|---|
| Partita **semplice** | 14,8 KB | — | 0,7 MB | 1,5 MB |
| Avanzata, **primo disegno** (oggetti, id lunghi, ms) | 34,8 KB | 116 byte | 1,7 MB | 3,5 MB |
| Avanzata, formato della Fase 2 (coordinate base 36, lanciatore ricavato, secondi) | 29,0 KB | 82 byte | 1,4 MB | 2,9 MB |
| Avanzata, **formato attuale** (+ solo l'arrivo di ogni passaggio, la partenza si ricava: Fase 3) | **28,2 KB** | **78 byte** | **1,4 MB** | **2,8 MB** |
| Idee non adottate: indice dei giocatori / tabella di alias / stringa per meta | 20–26 KB | 28–67 byte | 1,0–1,3 MB | 2,0–2,6 MB |

Una partita vera ha 200–350 passaggi (non 172): contare **circa 35–40 KB**, cioè **3,5–4 MB per 100 partite avanzate** (contro il tetto tipico di ~5 MB del `localStorage`, che contiene anche le copie di sicurezza di migrazione/sincronizzazione). Una stagione (30–40 partite) sta comoda; **più stagioni di partite avanzate si avvicinano al tetto**.

Scartati: *indici nella lista dei giocatori della meta* (la modifica meta può togliere giocatori: gli indici si sposterebbero), *stringa per meta* (perde id e struttura per evento).

**Decisione, da prendere con te prima di pubblicare:**
1. **Restare nel `localStorage`** con avviso al 70 % e invito ad archiviare (esportare ed eliminare) le stagioni vecchie. Semplice e affidabile (salvataggio sincrono, sicuro in caso di crash). Limite: circa 80–100 partite avanzate in tutto.
2. **Spostare il solo dettaglio dei passaggi di partite concluse in IndexedDB** (restano nel `localStorage` partita, eventi di sempre e punteggio). Più capienza, ma salvataggio asincrono e codice nuovo: da provare con cura (crash, offline, sincronizzazione).
3. **Ridurre ancora** (tabella di alias dei giocatori per partita, −25 %): rimanda il problema, non lo risolve.
La mia raccomandazione: **1 adesso** (nessun rischio nuovo) e l'**avviso di spazio**; passare alla 2 solo se i dati reali lo richiedono. Non cambia nulla per le Fasi 3–5.


## 11. Esito della Fase 3 (registrazione dal vivo)

### 11.1 Cosa c'è
- **Scelta della modalità**: nel modulo *Nuova partita* («Registrazione: ⚡ Semplice · 🎯 Avanzata») e, **anche a partita iniziata**, in *Statistiche → Modifica dati partita*. La partita avanzata ha `rec:'a'`, `rv`, `sq`; la semplice non cambia di un byte.
- **Cambio a partita in corso** (§6.4 realizzato): semplice → avanzata a metà meta imposta `ra` (il possesso già iniziato **resta non tracciato**: i suoi passaggi non esistono e non vengono inventati; dal possesso dopo sì); avanzata → semplice imposta `rz`; un solo cambio per meta (un secondo vale dalla meta dopo). `annulla`, «elimina evento» e «aggiungi evento» riallineano `ra`/`rz`.
- **Campo interattivo** (SVG disegnato in metri veri dalle misure della partita): attacco verso destra, sinistra, alto o basso (solo visualizzazione: i dati non cambiano mai), end zone distinte, passaggi del possesso in corso con frecce, disco e punto in attesa. Misure e **soglia huck configurabili** per partita (pannello nei dati partita); le misure del beach sono **provvisorie** e lo dicono. **Regola dell'end zone:** un disco ricevuto nell'end zone che attacchiamo è una **meta** (il tocco sul giocatore avvia il goal, senza registrare un passaggio); nella propria end zone si passa normalmente.
- **Flusso dei passaggi** (due tocchi, uno facoltativo): *punto sul campo* (facoltativo) poi *giocatore*. Se si sa chi ha il disco il tocco su un giocatore registra il passaggio verso di lui; se non si sa (inizio attacco, dopo una difesa, dopo «non ricordo») il primo tocco dice chi ha il disco (non è un evento). «Chi ha il disco?» corregge a mano; «Non ricordo» per un ricevitore dimenticato; il portatore non si può toccare di nuovo.
- **Goal, turnover, difesa, errore avversario, pull** restano le azioni di sempre, ma: con il portatore noto il goal **salta «Assist di chi?»**, il turnover **salta «chi è coinvolto»**, l'errore di presa chiede **chi ha lasciato cadere il disco**; il punto toccato diventa la posizione dell'evento (un solo punto per pull/difesa/errore avversario/stall/Callahan; arrivo per goal e turnover). Tutti gli eventi ricevono id e tempo.
- **Tipo di lancio facoltativo** (`y`: backhand, forehand, hammer, scoober, blade, altro; assente = non registrato): si attiva per partita nei dati partita («Chiedilo a ogni lancio»); allora sopra i giocatori compare una riga di pulsanti, il tipo scelto vale per il prossimo passaggio, assist o turnover e poi si azzera. Di norma è spento: nessun tocco e nessuno spazio in più.
- **Correzioni**: «Annulla» toglie l'ultimo passaggio; in *Modifica meta* i passaggi si vedono (📍 = con posizione), si modificano (ricevitore e lanciatore o «come il precedente») e se ne aggiunge uno mancante; la modifica di un evento conserva id, tempo e posizioni (`trkKeep`).

### 11.2 Una correzione di formato fatta in corsa (e perché)
Un test sul flusso reale ha mostrato che con «partenza e arrivo sempre insieme» **saltare un solo tocco sul campo faceva perdere anche la posizione del passaggio dopo**: sotto pressione si salta, quindi i dati sarebbero stati poveri. Ora `c` può portare **solo l'arrivo** (2 numeri); la partenza è l'arrivo dell'evento prima nello stesso possesso e **non si ricava mai se la catena è interrotta** (chi lancia non è chi aveva ricevuto) o la posizione prima non si sa. Nulla è inventato; si salva meno (78 byte per passaggio contro 82). Il formato non era ancora pubblicato: nessuna migrazione.

### 11.3 Test
Vedi `docs/TEST.md`. Nuovi: 42 test del modello (+7) e 34 del flusso dal vivo (tocchi sul campo e sui giocatori, portatore, posizioni, goal/turnover con portatore noto, cambio di modalità, annulla, modifica meta, misure del campo); 50 difetti nuovi nel «test dei test», tutti rilevati (116 su 116); 2 scenari nel browser (`s12-avanzata`, `s13-cambio-modalita`) con **tutte le 155 azioni** dell'interfaccia toccate; 18 screenshot nuovi (telefono chiaro/scuro e schermo largo). **Le schermate della modalità semplice non cambiano** tranne le due volute: la scelta «Registrazione» nel modulo *Nuova partita* e nei dati partita.

### 11.4 Limiti noti e cose non ancora fatte
- **Nessuna statistica nuova ancora** (Fase 4), né heatmap, play-by-play, confronti, rotazioni, esportazioni (Fasi 5–6): per ora si registra e si corregge.
- Provato in Chromium simulato (telefono e schermo largo): **non** su iPhone/Safari o Android reali. Il tocco sul campo va provato con il dito vero (precisione, velocità, una mano): lista in `docs/CHECKLIST-IPHONE.md` (da aggiornare con i punti della registrazione avanzata).
- Le misure del **beach** sono provvisorie; il regolamento Beach 4s/5v5 non è stato verificato (fonti non raggiungibili).
- La decisione sullo **spazio** (§10.3) resta da prendere prima di pubblicare.


## 12. Esito della Fase 4 (statistiche)

### 12.1 Cosa c'è
- **`js/27b-avanzata-statistiche.js`** (funzioni pure): contatori additivi per giocatore e per squadra, calcolati **solo sui possessi tracciati** (lanci tentati/completati/incompleti/per drop, ricezioni, drop, riprese, **tocchi**, lunghezza e avanzamento in metri, **huck**, mete con registrazione), possessi per origine e conversione (validi **anche per le partite semplici**), passaggi per possesso, fasce di passaggi, durate dove i tempi ci sono, **copertura** (mete e possessi tracciati su totali). Più partite si sommano (`trkStatMerge`) e i rapporti si calcolano alla fine: le statistiche generali sono somme vere, non medie di medie.
- **`js/27c-avanzata-vista-statistiche.js`**: nella vista **«Avanzate»** (di una partita e di «Generali») compaiono 3 schede di squadra (lanci, tocchi, passaggi per possesso, huck, lunghezze, durate; possessi chiusi a goal per origine; goal in base ai passaggi) e la tabella per giocatore (mete, tocchi, uso, lanci, % completamento, precisione, ricezioni, drop, % presa, huck, lunghezza, avanzamento), con legenda. **Compaiono solo se c'è almeno un possesso tracciato**: per le partite semplici nulla cambia. Ogni valore ha il suo «su quanti»; senza dati si scrive «–», mai 0 %.
- **`docs/STATISTICHE-AVANZATE.md`**: regole generali, tabella «cosa dà ogni modalità» (semplice / avanzata / non rilevato / parziale), definizione di ogni contatore e formula di ogni statistica con il suo denominatore, esempio svolto.

### 12.2 Test
17 test nuovi (numeri **calcolati a mano** su una partita di prova di 4 mete, denominatori, `null` e non 0, Callahan, «non ricordo», stall, somma fra partite, soglia huck e misure del campo, partita con cambio di modalità, meta in corso, coerenza di 6 partite sintetiche, schede e legenda); 30 difetti nuovi sulle formule e sulle schede, **tutti rilevati** (146 su 146); scenari nel browser s12/s13 con la vista «Avanzate» e la legenda; 3 screenshot nuovi (telefono chiaro, scuro, schermo largo).

### 12.3 Definizioni nostre (da confermare)
**Tocco** (ricezioni + riprese), **uso** (quota dei tocchi della squadra nelle mete del giocatore), **precisione del lancio** (esclusi i drop), **% presa** (ricezioni su ricezioni + drop), **huck** (avanzamento ≥ 30 m, configurabile): le fonti pubbliche su Statto non le documentano, quindi sono definizioni nostre, scritte in `STATISTICHE-AVANZATE.md`: se preferisci altre formule, si cambiano in un punto solo.

### 12.4 Non ancora fatto
Intercetti (il campo `ic` esiste, l'interfaccia non lo chiede), confronto fra giocatori con grafici (Fase 5), heatmap, play-by-play, rotazioni, esportazioni.


## 13. Esito della Fase 5 (analisi)

### 13.1 Cosa c'è
Nella vista **«Avanzate»** (di una partita e di «Generali»), sotto le statistiche dei passaggi, cinque schede (più la scheda «Esporta dati» della Fase 6, §14) chiuse finché non si aprono (`hdb`, stesso tasto di sempre), **solo se c'è almeno un possesso tracciato** (nessun cambiamento per la modalità semplice):
- **🔥 Mappa di calore** — 7 tipi di evento, squadra o giocatore, con «N eventi con posizione su M» e la quota nelle tre zone del campo; si gira come il campo dal vivo.
- **▶ Play-by-play** — mete della partita, passi con lanciatore/ricevitore, ricostruzione sul campo, passo avanti/indietro, riproduzione del solo disco (un passo ogni 0,9 s).
- **⚖ Confronto giocatori** — barre (valore e campione per riga) e radar, fino a 4 giocatori, nessun punteggio complessivo.
- **🏆 Classifiche** — primi 5 per 8 metriche, con soglie minime di casi per le percentuali.
- **🔄 Rotazioni** — partecipazione, serie di mete consecutive, ruolo derivato (attacco/difesa/swing), cronologia delle formazioni, **gruppi di linea** salvati nella squadra e scelti a un tocco a inizio meta (partite registrate in avanzato).
Formule e regole: `docs/STATISTICHE-AVANZATE.md` §7–§8. Moduli: `27d` (calcoli), `27e` (schede), `27f` (rotazioni), `33c` (azioni `an_*` e riproduzione).

### 13.2 Scelte
- **Nessun nuovo schermo**: tutto dentro la vista «Avanzate» già esistente, così la barra e le schermate di sempre non cambiano.
- **Gruppi nella squadra** (`lg`), non nella partita: valgono per tutte le partite della squadra, e viaggiano con la rosa nel backup e nella sincronizzazione senza cambiare lo schema (la squadra senza gruppi non ha il campo). Nome automatico per tipo («Attacco 1»): nessun campo di testo da gestire.
- **Il ruolo attacco/difesa/swing è derivato**, non impostato: non cambia le impostazioni di giocatori e rose che l'app ha già (campo `line` O/D).
- **Una piccola regola per i test**: il controllo statico (`tools/lint-app.mjs`) ora segnala anche i **nomi di primo livello duplicati** fra moduli (il caricatore dei test li concatena: una collisione rompeva tutto).

### 13.3 Test
Nuovi: 17 test dei calcoli e delle schede di analisi (heatmap a mano su una partita di prova, play-by-play, confronto, classifiche, azioni, riproduzione) e 9 sulle rotazioni (soglie al limite, serie, cronologia, gruppi, lettura, backup); 41 difetti nuovi nel «test dei test»; lo scenario `s12` percorre tutte le schede e azioni (162 azioni dell'interfaccia toccate su 162).

### 13.4 Limiti
Le schede mostrano numeri e mappe semplici: niente grafici di tendenza nuovi (restano quelli di sempre); il play-by-play è della singola partita; la riproduzione non è un'animazione fluida ma un passo ogni 0,9 s (scelta di affidabilità su Safari/iPhone vecchi); i gruppi non si rinominano (nome automatico).


## 14. Esito della Fase 6 (esportazioni, affidabilità, chiusura)

### 14.1 Cosa c'è
- **Esportazioni** (`27g-avanzata-esporta.js`, scheda «📤 Esporta dati» nella vista «Avanzate»): CSV di **statistiche per giocatore, eventi, passaggi (con posizioni e metri), possessi** e **JSON strutturato**; Excel italiano (`;`, virgola decimale) o internazionale (`,`, punto); UTF-8 con BOM, righe CRLF, formule neutralizzate, cella vuota = dato mancante (mai 0), un file per tocco. Formati e colonne: `docs/STATISTICHE-AVANZATE.md` §9.
- **Rinforzo alla lettura**: i gruppi di linea non tengono più giocatori doppi.
- **Prove di affidabilità** (nessuna funzione nuova, solo prove): backup → ripristino identico; file ritoccato rifiutato; file ostile ripulito; riavvio a metà meta; memoria piena; conflitto fra due dispositivi con copia di sicurezza; gruppi di linea che viaggiano con la squadra; 100 partite avanzate (tempi e peso); partita avanzata registrata **senza rete** e ritrovata alla riapertura (suite PWA); campi avanzati ostili nelle schermate (suite sicurezza).

### 14.2 Scelte
- **Esportare ciò che si guarda** (stessi filtri della pagina) invece di una finestra a parte: nessun nuovo schermo, nessuna scelta in più.
- **Un file per tocco**: su iPhone il foglio di condivisione parte solo da un tocco diretto; cinque tasti separati sono più affidabili di un archivio unico.
- **`;` e virgola decimale come predefinito** (Excel italiano), con l'alternativa internazionale a un tocco.
- **Nessun PDF con il campo**: richiederebbe disegnare l'SVG nel generatore PDF proprio; i CSV/JSON portano già tutte le posizioni per rifare mappe fuori dall'app.
- **Nessuna modifica di formato**: schema locale (3) e Supabase invariati.

### 14.3 Misure (macchina di prova, dati sintetici)
100 partite avanzate da 28 mete con id reali: **16 034 passaggi, 2,65 MB** (165 byte per passaggio con tutto compreso); lettura e pulizia 0,1 s; statistiche dei passaggi 0,1 s; analisi 0,13 s; esportazione di tutti i passaggi 0,26 s; salvataggio 0,02 s. I limiti dei test (4 s) servono a fermare peggioramenti di ordine di grandezza, non a misurare un telefono vero.

### 14.4 Test
21 test unitari nuovi (13 esportazioni, 8 affidabilità); 2 controlli PWA, 3 di sicurezza; il golden `s12` scarica e rilegge i 5 file; 56 difetti nuovi nel «test dei test» (244 in totale, tutti rilevati). Corsa completa verde (vedi `docs/RAPPORTO-FINALE-MODALITA-AVANZATA.md` §5).

### 14.5 Limiti
Vedi `docs/RAPPORTO-FINALE-MODALITA-AVANZATA.md` §6: spazio (decisione da prendere), beach provvisorio, definizioni da confermare, intercetti non chiesti dall'interfaccia, gruppi non rinominabili, nessuna prova su telefoni veri.

### 14.6 Spazio: archivio compresso (aggiunta dopo la Fase 6, su richiesta dell'utente)
La decisione sullo spazio (§10.3) è stata presa così: **restare nel `localStorage` e comprimere**, invece di spostare i dati in IndexedDB (async, molte modifiche) o usarlo come archivio principale (rischio di perdere gli ultimi tocchi se il sistema chiude l'app).
- Oltre 1 milione di caratteri, le partite **senza meta in corso** si salvano compresse dentro lo stesso JSON (`FSZ1:` + blocchi `{fsz, h}`); sotto, JSON in chiaro **identico a prima**. Compressore LZW scritto a mano (`02c`), blocchi riverificati e con impronta, cache per non ricomprimere ciò che non cambia. Memoria, backup, sincronizzazione, PDF e copie in IndexedDB restano in chiaro.
- **Misure** (dati sintetici): 100 partite avanzate 2,65 M → 0,38 M caratteri (**7×**); 300 partite 7,95 M → 1,13 M. Con un limite simulato di 2,6 M caratteri (il caso peggiore di Safari) 100 e 300 partite si salvano; in chiaro non ci stavano. Capienza stimata: **circa 700 partite avanzate** sotto 2,6 M caratteri (3,8 mila caratteri a partita; i dati veri comprimeranno forse un po' meno), contro circa 100 in chiaro.
- **Costo:** una tantum il primo salvataggio sopra soglia comprime tutto (≈ 2 s con 100 partite nel contesto di prova, più lento del browser); poi ≈ 40 ms a tocco; riapertura ≈ 1,5 s con 100 partite (da riverificare su un telefono vero).
- **Rischio principale e come è coperto:** un errore del compressore sarebbe perdita di dati. Coperto da: riverifica di ogni blocco al momento della scrittura (altrimenti resta in chiaro), impronta di ogni blocco alla lettura (altrimenti «dati illeggibili», mai sovrascritti), seconda copia in IndexedDB sempre in chiaro, 14 test (andata e ritorno su 1500 testi casuali, testi rovinati, flusso costruito a mano, riavvio, spazio, velocità), uno scenario in Chromium (`s15`) e difetti simulati sul codice nuovo.
- **Limite noto:** i salvataggi «di sicurezza» nel `localStorage` usati solo se IndexedDB manca (`.presync`, `.preimport`) restano in chiaro: con dati molto grandi e senza IndexedDB potrebbero non starci (come prima).

