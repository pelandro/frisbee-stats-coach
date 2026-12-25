# Dati

Come sono fatti i dati dell'app, dove stanno, come cambiano di versione, come si esportano e si importano e come viaggiano online. Il codice di riferimento è indicato fra parentesi.

## 1. Dove stanno i dati

| Posto | Chiave / nome | Contenuto | Chi lo scrive |
|---|---|---|---|
| `localStorage` | **`ult-stats2`** | **Archivio principale**: tutto lo stato `S` in JSON (**in chiaro** fino a 1 milione di caratteri; oltre, le partite senza meta in corso sono compresse: vedi «Formato dell'archivio principale» sotto) | `persistLocal()` ad ogni salvataggio (sincrono) |
| `localStorage` | `ult-stats2.corrupt-<impronta>` | Copia di un archivio **illeggibile** trovato all'avvio (una per contenuto) | `storedQuarantine()` |
| `localStorage` | `ult-stats2.premig-v<n>` | Copia grezza dei dati prima di una migrazione dalla versione `n` | `03-stato-dati.js` |
| `localStorage` | `ult-stats2.presync` · `ult-stats2.preimport` | Copia prima di una sincronizzazione che sostituisce modifiche non inviate / prima di un'importazione (solo se IndexedDB non c'è) | `syBackupFirst` · `impBackupFirst` |
| `localStorage` | `ult-stats` | Formato **più vecchio** (v0), solo letto per migrare | — |
| `localStorage` | `ult-meta` | `{lb}`: data dell'ultimo backup scaricato davvero | `metaWrite()` |
| `localStorage` | `ult-auth` | Sessione Supabase (token); **mai la password** | `sySave()` |
| `localStorage` | `ult-sync` | Stato di sincronizzazione di questo dispositivo: `uid`, `linked`, `last`, `known{docId: u}`, `del{docId: u}`, `sent{docId: impronta}` (invii di cui non è ancora arrivata la risposta) | `sySave()` |
| IndexedDB `frisbee-stats` (v1) | store `kv` → `current` | **Ultimo salvataggio** (testo JSON + impronta + `lok` + `hd`) | `archPutCur()` |
| | store `snaps` / `snapdata` | **Copie automatiche**: descrizione / testo JSON | `archSnapNow()` |
| Supabase | tabella `docs` | Copia online (§6) | motore di sincronizzazione |

Il service worker ha una sola copia in memoria, `fsc-<versione>`, che contiene i file dell'app, non i dati.

### Formato dell'archivio principale (`ult-stats2`): in chiaro o compresso
Il `localStorage` ha un limite di circa 5 MB per sito (e non è certo se un browser lo conti in caratteri o in byte da 2 per carattere: per prudenza si ragiona su ~2,5 milioni di caratteri). Per non raggiungerlo con tante partite avanzate (100 partite avanzate ≈ 2,65 milioni di caratteri), `persistLocal()` usa `statePack(S)` (`02a-archivio-base.js`), il compressore è `02c-archivio-compresso.js`:
- **Fino a 1 000 000 di caratteri (`ZMIN`): JSON in chiaro, identico a prima** (chi usa poche partite non cambia di un byte).
- **Oltre:** il valore comincia con **`FSZ1:`** seguito da un JSON in cui ogni partita **senza una meta in corso** e lunga almeno 2000 caratteri (`ZGAME`) diventa `{fsz: "<testo compresso>", h: <impronta del testo originale>}`; le altre partite e tutto il resto restano in chiaro. L'ordine delle partite non cambia. Si legge con `storedRead()` → `stateUnpack()`, che controlla l'impronta di ogni blocco: se qualcosa non torna l'archivio risulta **illeggibile** e si segue il percorso di sempre (messo da parte in `ult-stats2.corrupt-…`, nessuna sovrascrittura, offerta della copia in IndexedDB).
- **Compressione:** LZW sui byte UTF-8, codici di larghezza variabile (da 9 bit) impacchettati a 15 bit per carattere (caratteri 32…32799); circa **7 volte** più corta sui dati di prova (100 partite avanzate: 2,65 M → 0,38 M caratteri; 300 partite: 7,95 M → 1,13 M). Ogni blocco si **riverifica subito** (decompresso = originale) altrimenti quella partita resta in chiaro. Le partite non modificate non si ricomprimono (cache per testo); chi apre l'archivio la riempie dai blocchi letti.
- **Non cambia nient'altro:** `S` in memoria, backup, PDF, sincronizzazione, copie automatiche e seconda copia in IndexedDB sono **sempre JSON in chiaro**. Se i dati calano sotto metà soglia si torna al formato in chiaro.
- **Ritorno a una versione precedente dell'app:** il valore `FSZ1:…` non è JSON, quindi la versione precedente lo tratta come «dati illeggibili» (lo mette da parte, non lo sovrascrive) e propone la copia di IndexedDB, che è in chiaro. Nessuna perdita, ma conviene aggiornare tutti i dispositivi insieme.
- Costi misurati (macchina di prova, in un contesto Node isolato più lento del browser): primo salvataggio sopra soglia con 100 partite ≈ 2 s (una tantum), salvataggio a ogni tocco con la cache calda ≈ 40 ms, riapertura ≈ 1,5 s; sono limiti larghi da riverificare su un telefono vero.

## 2. Lo stato `S` (salvato in `ult-stats2`)

| Campo | Tipo | Significato |
|---|---|---|
| `roster` | lista di giocatori | La rosa |
| `games` | lista di partite | Tutte le partite (§3) |
| `events` | lista di eventi | Tornei/eventi: `{id, name, cat?, mode?, tmax?, team?}` |
| `teams` | lista di squadre | `{id, name, cat, mode, mem:[idGiocatore], nums:{idGiocatore: numero}}` (numero di maglia per squadra) |
| `exc` | lista di id partita | Partite **escluse** dal conteggio in *Generali* |
| `dels` | lista di id partita | Partite **eliminate** (servono alla sincronizzazione per mandare la «lapide»; un'importazione che le riaggiunge le toglie da qui) |
| `lines` | lista | **Linee salvate**: `{id, name, ids:[idGiocatore]}`. Assente finché non se ne crea una. Viaggia nel backup e, nella sincronizzazione, dentro il documento della rosa (campo `ln`) |
| `tod` | secondi | Durata del conto alla rovescia di un timeout (15–300, di base 75). Preferenza di questo dispositivo |
| `tmv` | 1 | Marcatore storico della versione 2 dello schema (§4) |
| `schema` | numero | **Versione dello schema** (oggi 3) |
| `ru` | ms | Data dell'ultima modifica a rosa/eventi/squadre (la mette `stamp()`) |
| `glass` · `cat` · `tf` | numero · `'O'`/`'M'` · id squadra | Impostazioni: effetto vetro, categoria e filtro squadra in *Generali* |
| `tab` · `gid` · `evId` · `tm` · `nf` | — | **Stato dell'interfaccia** (scheda aperta — `home`, `all`, `team`, `set` (Impostazioni), `game`, `stats` —, partita aperta, evento aperto, squadra selezionata, modulo «nuova partita»): vengono salvati ma non sono dati |

Le giocatrici/i hanno: `{id, name, num, role: 'H'|'C'|null, line: 'O'|'D'|null, gen: 'M'|'F'|null}`.

**Identificativi:** una lettera + cifre: `p<ora><n>` (giocatore), `g<ora>` (partita), `e<ora>` (evento), `t<ora>` (squadra), con l'ora in millisecondi. Gli id importati o scaricati devono essere di sole lettere, cifre, `-` e `_` (massimo 64 caratteri): gli altri vengono scartati.

## 3. Una partita

```
{ id, name, date:'20/10/2026', time:'10:30', team, ev, day,        // dove e quando (ev = evento, team = squadra)
  cat:'O'|'M', mode:'grass'|'beach', maxp, cap, tmax, first:'O'|'D', // regole: giocatori in campo, tetto, timeout per tempo, chi attacca per primo
  half, tos:[{team:'us'|'them', pt, h}],                              // half (indice della meta dopo cui si cambia) e timeout chiamati
  roster:[…giocatori della partita…], A:'M'|'F',                      // chi gioca; A = maggioranza della prima meta nel Mixed
  points:[ meta, … ],  cur: meta in corso | null,  sel:[…], ov,      // mete concluse, meta in corso, selezione per la prossima, tipo forzato (O/D)
  t0, tend,                                                           // inizio e fine (ms); tend assente = partita non conclusa
  u, notes }                                                          // u = data dell'ultima modifica (ms); notes = note libere
```

**Una meta** (`point`): `{players:[id], field:[id], events:[…], type:'O'|'D', t0, t1?, z?, maj?, marks?}` — `type` = si parte in attacco (O) o in difesa (D); `z` = contro zona; `maj` = maggioranza del Mixed; `marks` = `{idGiocatore: ['star'|'skull']}` (⭐ e 💀).

**Gli eventi di una meta** (`events`), in ordine:

| `t` | Campi | Significato |
|---|---|---|
| `goal` | `s` (chi segna), `a` (assist; `null` = Callahan), `k` | Goal. `k`: `'n'` passaggio normale, `'s'` sparo. `'unk'` = «non ricordato» |
| `to` | `p`, `k`, `loc?` | Turnover nostro. `k`: `'l'` errore di lancio, `'p'` errore di presa, `'d'` grande difesa avversaria, `'s'` stall out. `loc`: `'c'` centro campo / `'m'` in meta |
| `def` | `p`, `k` | Difesa nostra. `k`: `'n'` normale, `'t'` in tuffo, `'s'` stall out |
| `pull` | `p`, `out` | Pull (`out` = fuori) |
| `inj` | `o`, `i`, `n` | Cambio per infortunio (esce `o`, entra `i`) |
| `opp` | — | Errore dell'avversario (torniamo in possesso) |
| `them` | — | Meta subita |

L'esito di una meta è l'ultimo evento: `goal` = segnata, `them` = subita. Il possesso, il punteggio, hold/break e le altre statistiche **si calcolano da questi eventi** (non sono salvati): vedi `06-regole-partita.js`, `07-statistiche.js`, `12-vista-statistiche.js`.

### Campi aggiunti con la revisione di dicembre 2026
Tutti facoltativi: le partite di prima restano come sono, `SCHEMA` resta 3.

| Dove | Campo | Significato |
|---|---|---|
| partita | `tmax` | timeout per squadra, **0–9**, modificabile anche a partita iniziata. Oltre il numero l'app registra lo stesso e avvisa |
| partita | `hc` | a quanto scatta l'half, se diverso dalla metà del punteggio |
| partita | `cap0` | il punteggio previsto all'inizio, quando `cap` è stato cambiato (time cap) |
| timeout (`tos`) | `e` | quanti eventi aveva la meta quando è stato chiamato: serve ad Annulla per togliere l'ultima cosa davvero fatta |
| partita | `tend` con punteggio pari | partita **pareggiata**: conta come «pari» nel bilancio |
| evento `pull` | `x:1` | pull saltato: non entra nelle statistiche |
| evento `to` | `k:null` | turnover con il tipo ancora da precisare |

### Registrazione avanzata (opzionale, aggiunta dopo la versione pubblicata `f1c5b91d`)
Una partita registrata «passaggio per passaggio» ha gli stessi dati di sempre più campi **facoltativi**; le partite semplici non li hanno e non cambiano. Dettagli, motivazioni e numeri: `docs/MODALITA-AVANZATA-PIANO.md`; codice: `js/27a-avanzata-modello.js`.

| Dove | Campo | Significato |
|---|---|---|
| partita | `rec:'a'` · `rv:1` · `sq` · `fld:{L,W,Z}` · `hk` | registrazione avanzata (assente = semplice) · versione del formato · contatore degli id evento · dimensioni del campo in metri · soglia huck in metri |
| meta | `ra` · `rz` | indice dell'evento da cui si registra in avanzato (0 = dall'inizio; assente = mai) · indice da cui si è tornati alla registrazione semplice (assente = mai). Un possesso nostro è «tracciato» solo se inizia a partire da `ra` e finisce prima di `rz` |
| evento | `q` · `d` | progressivo stabile nella partita · secondi dall'inizio della meta |
| evento | `c` | posizioni, testo base 36 a 2 caratteri per numero; interi 0–1000, riferimento relativo all'attacco della nostra squadra; assente = posizione ignota. Passaggio, goal con assist e turnover (non stall): **4 numeri** (x0,y0,x1,y1 = partenza e arrivo) oppure **2 numeri = solo l'ARRIVO**; la partenza allora è l'arrivo dell'evento prima nello stesso possesso e non si ricava se la catena è interrotta. Gli altri eventi (pull, difesa, errore avversario, stall, Callahan) hanno un punto solo. Nell'app si salva di norma il solo arrivo |
| `ps` (nuovo) | `{t:'ps', r, f?, c?, y?, q, d}` | passaggio completato: ricevitore, lanciatore (solo se non si ricava dal passaggio precedente), posizioni, tipo di lancio |
| `to` / `def` | `f` `r` `y` `ic` | lanciatore di un drop, ricevitore previsto, tipo di lancio, intercetto |

**Dal vivo** (`js/05a-avanzata-stato.js`, `33a-avanzata-campo.js`, `33b-avanzata-azioni.js`): il punto toccato sul campo e il portatore scelto a mano non sono dati, stanno in `UI.T` e valgono solo per lo stato in cui sono stati scelti (meta e numero di eventi). Un tocco su un giocatore registra il passaggio (o, se non si sa chi ha il disco, dice chi lo ha); goal, turnover, difesa, errore avversario e pull restano le azioni di sempre e ricevono id, tempo e posizione dopo il tocco. Il cambio di modalità a partita iniziata imposta `ra`/`rz` della meta in corso; `annulla` e le modifiche agli eventi li riallineano.

**Non riusare** i campi che gli eventi di prima usano già: `t s a k p loc out o i n`. Le statistiche non sono salvate: si ricalcolano dagli eventi. `SCHEMA` resta 3.

### Vento (facoltativo, P6)
`g.wind = {s, d?, src, t?}`: `s` km/h (0–200), `d` gradi da cui soffia (0 = Nord, 90 = Est), `src` `'m'` (a mano) o `'o'` (dal meteo online), `t` quando è stato letto. Assente nelle partite vecchie e in quelle senza vento: nessuna migrazione, nessun cambio di `rv`. `normG` lo ripulisce (un valore non valido sparisce); l'importazione lo fa passare perché è composto solo da numeri e da `m`/`o`. Viaggia con la partita nella sincronizzazione e nel backup. La posizione usata per leggerlo dal meteo **non è mai salvata**.

### Compatibilità fra versioni dell'app (revisione UI/UX, macroarea 1)
- **Dati di una versione più recente sul telefono** (`schema` più alto di `SCHEMA`, o una partita avanzata con `rv` più alto di `TRK_RV`): all'avvio si **leggono ma non si riscrive niente** (`SYS.NEWER`, `SAVELOCK`), nemmeno migrando; foglio non chiudibile con «Aggiorna l'app», «Scarica i dati» (copia intatta col loro schema) e «Continua senza salvare».
- **Importazione**: un backup/PDF con schema o `rv` più alto è rifiutato prima di qualunque scrittura (messaggio: aggiorna l'app).
- **Sincronizzazione**: ogni documento inviato porta `sch` (schema di chi scrive; si toglie alla lettura, non resta nei dati locali). Un documento online con `sch`/`rv` più alto **non si scarica e non si sovrascrive** (`SY.newer`, in memoria): vale per scarico, conflitti, scelta «mia/online», rosa e primo collegamento; l'avviso resta finché non si aggiorna. Nessuna modifica allo schema SQL.
- **Aggiornamento della PWA**: la versione nuova si scarica da sola e **non ricarica mai la pagina**; avviso discreto «Nuova versione pronta» (non nella partita); «Ricarica» non parte durante una meta in corso.

## 4. Versioni dello schema e migrazioni

| Versione | Riconoscibile da | Cosa cambia |
|---|---|---|
| **v0** | chiave `ult-stats` (formato più vecchio) | Si legge e si converte (`03-stato-dati.js`) |
| **v1** | `ult-stats2` senza `tmv` | Timeout per squadra assenti: partite con `tmax:1` vengono portate a 2 |
| **v2** | `tmv: 1` | Timeout per squadra |
| **v3** | `schema: 3` | Versione scritta nei dati; serve a decidere se migrare |

All'avvio: lettura protetta (`storedRead`) → normalizzazione (`normS`: scarta elementi rotti senza andare in errore) → migrazioni → se `schema` < 3 e ci sono dati, **copia grezza `ult-stats2.premig-v<n>`** prima di aggiornare. Per cambiare lo schema: alza `SCHEMA` (`02a-archivio-base.js`), scrivi la migrazione, aggiungi un test in `tests/unit/archivio.test.mjs`.

## 5. Backup, PDF e importazione

**Backup `.json` (formato 2)** — `backupBuild()` in `34a-backup-importa.js`:

```
{ v:2, format:'frisbee-stats-backup', version:2, app:'Frisbee Stats', schema:3, exportedAt:'2026-10-20T10:00:00.000Z',
  counts:{games, roster, events, teams}, checksum:'…',
  roster, events, teams, pf, games, settings:{glass?, cat?, tf?, exc} }
```
- **Compatibile col formato 1** (`{v:1, roster, events, teams, pf, games}`): le chiavi di prima sono al loro posto, quindi anche l'originale lo legge (c'è un test).
- `checksum` = impronta (cyrb53) di `[roster, events, teams, pf, games, settings]`; un file il cui `checksum` non torna viene **rifiutato** («Backup danneggiato»). I file senza `checksum` (formato 1) si accettano.
- Le partite nel backup hanno `cur:null, sel:[], ov:null` (una partita in corso non si esporta: va chiusa prima).
- Il nome è `frisbee-backup-AAAA-MM-GG.json`; «Ultimo backup» si aggiorna solo se il foglio di condivisione non è stato annullato.

**PDF dell'app:** contengono il backup delle partite incorporato (`FRISBEESTATS1:` + base64 nelle parole chiave): si possono reimportare. I PDF scaricati prima dell'aggiornamento non lo contengono.

**Importazione** (`impFiles`): il tipo di file si riconosce dal **contenuto** (un PDF comincia con `%PDF`), non dal nome (iPhone può salvare un backup come `.json.txt`). Poi:
1. **Pulizia** (`impClean`, §8 di `ARCHITETTURA.md`): id e testi tecnici controllati, nomi senza `< >`, tetti (5000 partite, 2000 giocatori/eventi, 1000 squadre), profondità massima, niente `__proto__`.
2. **Un solo backup completo in un archivio che ha già dati** → foglio **Unisci / Ripristina tutto**; con archivio vuoto, o più file, o PDF → si unisce direttamente.
3. **Unisci** aggiunge solo ciò che manca (stesse regole di sempre: per id; le partite nuove vanno in cima; una partita reimportata esce da `dels`). **Ripristina tutto** sostituisce i dati con quelli del file; le partite che c'erano e nel file non ci sono finiscono in `dels`.
4. **Prima di cambiare** si salva una copia («Prima di un'importazione»).
5. Messaggi per ogni motivo di rifiuto: file non leggibile, PDF senza dati dell'app, backup danneggiato, backup senza partite («aggiunti N giocatori…»), «N scartate», «N valori non validi rimossi».

## 6. Documenti della sincronizzazione (Supabase)

Tabella **`docs`** (`docs/supabase/schema.sql`):

| Colonna | Significato |
|---|---|
| `user_id` | Proprietario (`auth.uid()`); chiave primaria insieme a `id` |
| `id` | `'roster'` oppure `'g_<id partita>'` (validato) |
| `data` | jsonb: per `roster` `{list, ev, tm, u}`; per le partite l'intera partita; `null` se `deleted` |
| `u` | **Versione** del documento, decisa dal dispositivo (per la rosa è `S.ru`, per una partita `game.u`): a ogni modifica `max(ora in ms, u precedente + 1, versione online nota + 1)`, quindi sale sempre anche con l'orologio indietro; di solito coincide con la data in ms |
| `deleted` | `true` = lapide (partita eliminata) |
| `updated_at` | Data del server (non usata per decidere) |

- **Sicurezza:** RLS attiva e forzata; select/insert/update/delete solo sulle proprie righe; nessun permesso per `anon`.
- **`put_docs(p_docs)`:** scrive fino a 200 documenti; **una versione con `u` minore o uguale non sovrascrive**; rifiuta `u` oltre 2 giorni nel futuro; risponde per ogni documento `{id, u, ok}`. Se il documento porta `base` (numero = la versione online che il dispositivo conosceva; 0 = «online non c'è») la scrittura passa **solo se online c'è ancora quella versione**; senza `base` vale la regola semplice (compatibile con le versioni precedenti dell'app).
- **Lato dispositivo:** `SY.known[id]` = `u` della versione con cui il dispositivo è allineato; **«in attesa»** = `u` locale > `known`. `S.dels` + `SY.del[id]` (data dell'eliminazione) producono le lapidi.
- **Regola di confronto** (`syPlan(L, R, K)`, K = `SY.known`): online assente → invio; locale assente → scarico (se online non è una lapide). Con la versione nota `k`: locale cambiato = `u locale > k`, online cambiato = `u online ≠ k`; nessuno → allineato; solo il locale → invio; solo l'online → scarico; **entrambi → si confrontano i contenuti** (forma canonica, senza `u`): uguali → allineati, diversi → **conflitto** (`SY.conf`, con un riassunto di ciascuna parte: nome, data, mete, punteggio; per la rosa giocatori/eventi/squadre e chi c'è solo da una parte); entrambe eliminate → allineato. Senza versione nota (primo collegamento) vale la `u` più alta, perché «Unisci» lo ha scelto l'utente. Prima di sostituire un documento con modifiche non inviate si salva una copia; una modifica fatta **mentre si scarica** non viene sovrascritta.
- **Invio:** prima una richiesta leggera (id/u/deleted) sui soli documenti da inviare: se online sono cambiati dopo l'ultimo allineamento non si scrive e si passa al giro completo. Poi `put_docs` con `base` = versione nota. I documenti in conflitto non partono finché l'utente non sceglie.
- **Scelte su un conflitto** (`syResolve`): `mine` (la versione di questo dispositivo diventa la più recente e sale online), `theirs` (si applica quella online), `both` (partite: la mia resta, l'online viene aggiunta come partita nuova «… (versione online)»), `merge` (rosa: unione per id). Prima si salva una copia («Prima di sincronizzare»); se nel frattempo online è cambiato di nuovo non si applica nulla e si ricalcola.
- **Proprietario dell'archivio** (`ult-owner` = `{uid, email}`, nel `localStorage` del telefono fuori dai dati): scritto quando il collegamento è deciso. Se si accede con un account diverso, o se i dati non sono mai stati collegati, o se online c'è già qualcosa, il primo giro **non invia né scarica** e mostra la scelta (`SY.ask`): collega/unisci, archivio separato (copia `prima-account`, poi archivio vuoto), non collegare. I dati di allineamento (`ult-sync`) restano anche se la sessione scade, così con lo stesso account si riprende senza domande.
- **Più account sul telefono** (`ult-acct.<id account>` nel `localStorage`, uno per ogni altro account; `ult-acct.local` = dati senza account): `{v:1, uid, email, t, games, roster, sync, sess, state}`. `state` = l'archivio dell'account, nello stesso formato (anche compresso) di `ult-stats2`; `sync` = `{linked, last, known, del}` (l'allineamento online di quell'account); `sess` = la sua sessione, se non è uscito. L'archivio attivo resta `ult-stats2` (proprietario `ult-owner`); il cassetto dell'account attivo contiene solo `sync` (`state` vuoto). Il cassetto si scrive e si rilegge prima di ogni cambio: se non riesce, non cambia niente. Le copie automatiche (IndexedDB) e le copie di sicurezza (`ult-stats2.*`) sono del telefono, non di un account.
- **Dati scaricati:** passano da `impClean` come i file importati; un documento incoerente (id diverso, non è una partita) non viene applicato.
- **Limiti noti:** al primo collegamento («Unisci») di una partita presente da entrambe le parti con contenuti diversi vince la `u` più alta (la perdente resta nella copia di sicurezza), perché non c'è una storia in comune; rosa/eventi/squadre sono un unico documento (in caso di conflitto si può unire per id); se online un documento torna a una versione più bassa di quella nota (ripristino manuale del database) l'app lo tratta come cambiato.

## 7. Copie automatiche (IndexedDB)

- **Ultimo salvataggio:** riscritto 1,5 s dopo un salvataggio (raggruppa i tocchi) e subito quando la pagina va in secondo piano; solo se il contenuto è cambiato; **mai con uno stato vuoto**. Annota `lok` (la memoria del telefono funzionava?) e `hd` (impronta dei soli dati).
- **Copie** (`snaps`): `avvio` (a ogni apertura, se i dati sono cambiati: ultime **3**), `giorno` (una al giorno: ultime **7**), `prima-*` di sicurezza (prima di ripristini, importazioni, sincronizzazioni che sostituiscono, ripartenze da zero: ultime **5**, non scadono con la routine). Tetto di spazio **40 milioni di caratteri**: superato, si tolgono le automatiche più vecchie (mai la nuova né quelle di sicurezza); se il browser dice «spazio pieno» se ne libera una e si riprova.
- **Integrità:** ogni copia ha un'impronta; una copia alterata viene scartata.
- **Elenco per l'utente:** le copie con gli stessi dati (`hd`) compaiono una volta sola.
- **Recupero all'avvio:** se l'archivio del telefono è illeggibile o vuoto, o se `lok` era falso e i dati differiscono, l'app **propone** la copia (fogli «Dati non leggibili», «Ho trovato una copia dei tuoi dati», «Dati più recenti trovati»); finché non si sceglie non si scrive nulla.
- **Ripristino:** sostituisce i dati (restano nome/logo del PDF e la schermata Partite) dopo aver salvato lo stato attuale come copia di sicurezza. Se quella copia non si riesce a scrivere (memoria piena) il ripristino non parte e lo si dice.
- **Frequenza:** 1,5 secondi dopo un salvataggio; con un archivio grande si aspetta in proporzione al tempo che serve a prepararla (`archWait`, al massimo 15 secondi). Quando l'app va in secondo piano si scrive subito. L'archivio principale è scritto a ogni tocco.

### Che cosa legge l'utente (`svNow` in `34-persistenza-cloud.js`)
Una frase sola per ogni situazione, la stessa nella card «Salvataggio», in cima alle Partite e nell'app iPhone (che al posto di «online» dice «iCloud»: `ios/engine/src/cloud.js`).

| Colore | Quando | Frase | Tasto |
|---|---|---|---|
| verde | tutto scritto, senza account | Tutto salvato su questo dispositivo | Salva ora |
| verde | tutto scritto e sincronizzato | Tutto salvato (con l'ora dell'ultima sincronizzazione) | Sincronizza ora |
| grigio | sincronizzazione in corso, senza rete, modifiche che stanno per partire | dove sono già i dati e che cosa parte da solo | Sincronizza ora |
| arancio | non riuscita, conflitto, scelta del collegamento in sospeso | che cosa non va e che cosa fare | Riprova ora · Scegli cosa tenere · Scegli adesso |
| arancio | la memoria non salva | dove sono al sicuro i dati, oppure che non lo sono | Riprova a salvare |

Il tasto è in evidenza solo se c'è davvero qualcosa da fare: l'app salva da sola a ogni tocco. Le date passano sempre da `quando()` («oggi alle 9:17», «ieri alle…», «12/12 alle…»).

## 8. Dati sintetici nei test

I test usano solo dati inventati (`tests/fixtures/builders.mjs`: `makeRoster`, `genGame`, `makeState`, `mkGame`): le partite generate rispettano le regole dell'app (possesso, pull, alternanza, half). **I dati veri dell'utente non sono mai stati letti né messi nel repository.**
