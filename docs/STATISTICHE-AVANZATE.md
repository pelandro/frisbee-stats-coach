# Statistiche della registrazione avanzata — formule, denominatori, copertura

Codice: `app/js/27b-avanzata-statistiche.js` (funzioni pure) e `app/js/33c-avanzata-viste.js` (schede). Test: `tests/unit/avanzata-statistiche.test.mjs`.
Le definizioni **«tocco»**, **«uso»** e **«huck»** sono **nostre** (le fonti pubbliche su Statto non le documentano: vedi `MODALITA-AVANZATA-PIANO.md` §4.1): se vuoi un'altra formula, si cambia qui e nel codice.

## 1. Regole che valgono per tutte le statistiche

1. **Possessi tracciati.** Un lancio entra nelle statistiche dei passaggi solo se il suo possesso è *tracciato*: è iniziato a partire da `ra` (da quando si registra in avanzato) ed è finito prima di `rz` (se si è tornati al semplice). Lì ogni passaggio è stato registrato, quindi i **denominatori sono giusti**. I possessi iniziati prima del cambio di modalità non entrano mai nei rapporti dei passaggi.
2. **Niente dati inventati.** Un lanciatore o un ricevitore «non ricordo» conta per la squadra e non per nessun giocatore. Un lancio senza posizione (o senza partenza nota) entra nei conteggi dei lanci ma **non** nelle statistiche di distanza: non vale «0 metri». Accanto a ogni media di distanza c'è il numero dei lanci con posizione.
3. **Denominatore esplicito.** Ogni percentuale e ogni media mostra anche «x su N». Se N = 0 si scrive «–», **mai 0 %**.
4. **Contatori grezzi.** Il modulo conta numeri additivi (`trkStatG`); più partite si sommano (`trkStatMerge`) e solo alla fine si calcolano i rapporti (`trkPct`, `trkAvg`). Così le statistiche generali sono la somma vera delle partite, non una media di medie.
5. **Goal, assist, turnover e difese** restano quelli delle statistiche di sempre (`07-statistiche.js`): non si ricontano. Le statistiche avanzate sono **in aggiunta**.
6. **Punti ≠ minuti.** «Mete giocate» sono mete, non tempo in campo. La durata di un possesso si calcola solo dove si conoscono inizio e fine in secondi, e non è mai stimata.
7. **Mai attribuire a un giocatore l'errore degli avversari.** Un lancio incompleto per errore avversario (`opp`) non esiste come lancio nostro; un drop è del ricevitore, non del lanciatore.

## 2. Disponibilità: cosa dà ogni modalità

| Statistica | Registrazione semplice | Registrazione avanzata | Note |
|---|---|---|---|
| Goal, assist, turnover, difese, pull, +/−, hold/break | ✅ | ✅ | invariate |
| Possessi nostri per origine (inizio attacco, dopo difesa, dopo errore avversario, Callahan) e **conversione** | ✅ (dagli eventi di sempre) | ✅ | tutti i possessi, anche delle mete in semplice |
| Passaggi per possesso, fasce di passaggi, probabilità empiriche | ❌ non rilevato | ✅ solo possessi tracciati | |
| Lanci tentati/completati/incompleti, % completamento | ❌ | ✅ | |
| Ricezioni, drop, % presa | ❌ | ✅ | un drop dà il turnover al ricevitore |
| Tocchi e **uso** | ❌ | ✅ | |
| Distanza, avanzamento, huck | ❌ | ✅ **parziale**: solo lanci con posizione | copertura sempre mostrata |
| Durata dei possessi | ❌ | ✅ parziale: solo dove i tempi ci sono | mai stimata |
| Intercetti | ❌ | ❌ non rilevato | il campo `ic` esiste ma l'interfaccia non lo chiede ancora |

## 3. Definizioni dei contatori

*Lancio* = un passaggio completato (`ps`), il passaggio dell'assist di un goal, un lancio non riuscito (`to` che non è stall). Lo *stall* non è un lancio.

| Sigla | Significato |
|---|---|
| `lt` lanci tentati | tutti i lanci con lanciatore noto |
| `lc` completati | `ps` + assist |
| `li` incompleti | turnover per lancio sbagliato o grande difesa avversaria |
| `ld` incompleti per drop | il disco ha raggiunto il ricevitore ma non è stato preso (non è colpa del lanciatore) |
| `rc` ricezioni completate | un `ps` o un assist in cui il giocatore è il ricevitore; **per il goal è chi segna** |
| `rd` drop | `to` di tipo «errore di presa»: `p` è chi ha lasciato cadere il disco |
| `pk` riprese | il giocatore ha preso il disco senza riceverlo da un passaggio: primo lancio (o stall) di un possesso (inizio attacco, dopo una difesa o un errore avversario) e il Callahan di chi segna |
| `tc` **tocchi** | `rc + pk`: ogni volta che il giocatore ha avuto il disco in mano |
| `gn, gd` | lanci con posizione: numero e somma delle lunghezze (m) |
| `cn, cd, cf` | lanci completati con posizione: numero, lunghezza totale (m), avanzamento totale verso la meta (m, può essere negativo) |
| `hn, hc, ha` | huck tentati, completati, huck assist |
| `sa` **assist secondari** | il giocatore ha lanciato il passaggio completato **subito prima dell'assist**, nello stesso possesso, preso da chi ha poi fatto l'assist (a→b, b→c, assist c→d, goal di d: l'assist secondario è di **b**). Non si conta se prima dell'assist non c'è un passaggio registrato (chi fa l'assist ha ripreso lui il disco), se manca chi ha lanciato o chi ha ricevuto («non ricordo»), o se la catena è interrotta. È un dato **solo delle mete con i passaggi registrati**: per questo sta nella tabella dei passaggi (colonna **Ass.2**), nella scheda del giocatore e nelle statistiche di squadra, **non** nella tabella di sempre (che conta tutte le mete). Per la squadra si mostra anche `ga` = goal con assist registrati (il denominatore: «x su N») |
| `rn, rf` | ricezioni con posizione: numero e avanzamento totale ricevuto (m) |
| `mp` | mete in cui il giocatore era in campo e c'era almeno un possesso tracciato |
| `tcT` | tocchi della squadra in quelle mete (denominatore dell'uso) |

**Lunghezza** di un lancio = distanza in metri fra partenza e arrivo, dalle dimensioni del campo della partita (`fld`, 100 × 37 m di base): `√((Δx/1000·L)² + (Δy/1000·W)²)`.
**Avanzamento** = `Δx/1000·L`: metri guadagnati verso la meta che attacchiamo (negativo se il lancio va indietro).
**Huck** = lancio con avanzamento **pari o oltre la soglia** (35 m di base, configurabile per partita). È anche la soglia dello **sparo**: un goal il cui assist avanza almeno quanto la soglia riceve da solo il tipo «sparo» (senza chiederlo). Conta anche se incompleto (huck *tentato*). Un lancio laterale lungo non è un huck.

## 4. Statistiche individuali (formule)

| Statistica | Formula | Denominatore mostrato |
|---|---|---|
| **Tocchi** | `tc` | — |
| **Tocchi per meta** | `tc / mp` | mete `mp` |
| **Uso** (offensive utilization) | `tc / tcT` | tocchi della squadra nelle mete del giocatore. Con 7 in campo la media è ~14 %: è una **quota**, non un voto |
| **Lanci completati** | `lc / lt` | `lt` |
| **Lanci per drop altrui** | `ld` | — |
| **Ricezioni** | `rc` | — |
| **% presa** | `rc / (rc + rd)` | `rc + rd`: i lanci diretti al giocatore che sappiamo come sono finiti (completi o drop). I lanci sbagliati dal lanciatore non penalizzano il ricevitore |
| **Avanzamento medio dei lanci completati** | `cf / cn` | `cn` |
| **Avanzamento ricevuto medio** | `rf / rn` | `rn` |
| **Huck** | `hc / hn` e `ha` | `hn` huck tentati |
| **Assist secondari** | `sa` (a squadra: `sa` su `ga`) | mete con passaggi registrati in cui era in campo (`mp`) |

Il confronto fra giocatori usa **sempre** questi numeri con il campione accanto (nessun indice composto inventato).

## 5. Statistiche di squadra (formule)

| Statistica | Formula | Denominatore |
|---|---|---|
| **Passaggi per possesso** | `Σ passaggi completati / possessi tracciati chiusi` | possessi tracciati chiusi (il passaggio dell'assist conta) |
| **Probabilità empiriche** | per fascia di passaggi completati: `goal / possessi`. Le **fasce sono adattive**: quartili dei passaggi dei possessi tracciati chiusi (di tutte le partite incluse), quindi ognuna contiene circa un quarto dei possessi; con meno di 8 possessi, o se tutti hanno lo stesso numero di passaggi, non si fanno fasce | possessi tracciati chiusi della fascia — **sono frequenze osservate, non previsioni** |
| **Lanci completati / huck / avanzamento** | come §4, sommando tutti i lanci | come §4 |
| **Durata media dei possessi** | `Σ durate / possessi con tempi noti` | possessi con inizio e fine in secondi |
| **Possessi avversari chiusi, durata media** | `Σ durate / possessi con tempi noti` | idem |
| **Copertura** | mete con possessi tracciati su mete totali; possessi tracciati su possessi nostri; lanci con posizione su lanci | sempre mostrata |

## 6. Esempio svolto (partita di prova dei test)

Meta 1 (attacco): `a→b` (20 m), `b→c` (40 m, **huck**), `c→d` (senza posizione), `d→a` (senza posizione di partenza), assist `a→e` (15 m) e goal di `e`.
- Lanci: 5 tentati, 5 completati. Tocchi di squadra: 5 ricezioni + 1 ripresa (a) = **6**. Per `a`: 1 ricezione + 1 ripresa = **2 tocchi**, 2 lanci (a→b, assist).
- Posizioni: 3 lanci su 5 hanno partenza e arrivo; `c→d` non ha arrivo e `d→a` non ha partenza: **non** entrano nell'avanzamento medio (si contano i lanci con posizione: `gn = 3`, non 5).
- Possesso: chiuso a goal con 5 passaggi completati → fascia 3–5.
- Uso di `a` nelle sue 3 mete tracciate: `tc / tcT = 3 / 10 = 30 %`.

## 7. Analisi sul campo (vista «Avanzate» → «Avanzate · analisi sul campo»)
Codice: `27d-avanzata-analisi.js` (calcoli), `27e-avanzata-vista-analisi.js` (schede), `33c-analisi-azioni.js` (azioni `an_*`). Le schede compaiono **solo se c'è almeno un possesso tracciato** e sono chiuse finché non le si apre.

- **Mappa di calore.** Densità a **5 livelli netti** (griglia fine 48 × 24 con macchie gaussiane la cui larghezza cresce con il numero di eventi; il livello più alto è il colore pieno, scala relativa al massimo) e numeri esatti sui riquadri 16 × 8 con almeno 2 eventi, sul campo (sempre nel riferimento «attacco verso destra»: il cambio campo a ogni meta riguarda solo il campo dal vivo; con «Verticale» la mappa diventa verticale, attacco verso l'alto). Nel PDF di una singola partita ci sono anche le mappe dei turnover e delle difese. Tipi: *prese* (dove si prende il disco: arrivo dei lanci completati), *lanci (partenze)* di tutti i lanci (per la squadra), *lanci* di un giocatore (frecce dalla partenza all'arrivo: arancioni solo se errore di lancio o difesa avversaria, bianche tutte le altre; un lancio giusto ma non preso per errore di ricezione, il drop, è bianco con un pallino arancione dove è caduto; per un giocatore sostituiscono «partenze»), *mete* (dove si segna: dove prende il disco chi segna, anche Callahan), *assist* (da dove parte il lancio dell'assist), *turnover* (dove finisce il lancio sbagliato; un drop è del ricevitore), *difese* (dove si recupera), *huck* (freccia partenza → arrivo dei lanci ≥ soglia, completati o no), *pull* (un pallino nel punto preciso dove è finito il disco, niente zone colorate; un pull fuori campo non ha posizione). Filtri: squadra o un giocatore; periodo, contesto uomo/zona e partite incluse sono quelli della pagina. I colori sono quelli dell'app (turnover arancione, difesa blu, goal verde). Le scelte vanno a capo (nessuna voce tagliata). **Si disegnano solo gli eventi con posizione** e sotto la mappa c'è sempre «N eventi con posizione su M»: gli altri non sono sulla mappa, non in un punto inventato. Una riga dice quanti eventi cadono nell'end zone che attacchiamo, in centro, nell'end zone che difendiamo.
- **Avanzamento** = quanto un lancio ci avvicina alla meta: metri guadagnati verso la end zone che attacchiamo, solo sui lanci **completati** con posizione (laterale = 0, indietro = negativo). La *lunghezza* del lancio (distanza in linea retta) non si calcola più: non interessa. Un huck è un lancio con avanzamento ≥ soglia.
- **Avanzamento totale** (l'equivalente delle «yards»): somma dei metri guadagnati verso la meta. **Squadra** = `cf` (somma dell'avanzamento dei lanci completati con posizione). **Giocatore** = `cf` (con i suoi lanci) + `rf` (con le sue ricezioni): «m lanci», «m ric.» e «m tot.» nella tabella dei passaggi e nella scheda del giocatore (tessera «Avanzamento totale»). Solo lanci con posizione (si dice sempre «su quanti»); un lancio indietro conta in negativo. Nei CSV: `avanzamento_lanci_m`, `avanzamento_ricevuto_m`, `avanzamento_totale_m`.
- **Frecce dei lanci nella heat map.** «Lanci» (squadra o giocatore) disegna una freccia dalla partenza (pallino giallo) all'arrivo. **Bianca** = lancio riuscito. **Arancione** = **errore di lancio** (senza pallino). **Bianca con un pallino arancione** in fondo = lancio **droppato** o **intercettato** (o grande difesa avversaria): il lancio era giusto, il pallino è dove è finito il disco. «Mostra: Tutti / Riusciti / Non riusciti» (anche per gli huck) filtra le frecce. Nella mappa «Turnover» restano le zone dove cade il disco e in più si vedono le stesse frecce (se si conosce la partenza). Il play-by-play è arancione solo per l'errore di lancio.
- **Colore del campo** per formato: grass verde, **beach sabbia**, **indoor blu** (personalizzata verde); nella heat map il fondo è più scuro, così macchie e frecce si leggono.
- **Tipo di lancio** (backhand, forehand, hammer, scoober, blade, altro): si registra se la partita ha «Chiedilo a ogni lancio». Si vede nell'elenco eventi della meta, nel play-by-play, nei CSV/JSON e nella scheda «Tipo di lancio» delle statistiche avanzate: lì solo **Backhand**, **Forehand** e **Altri** (hammer, scoober, blade e altro insieme), completati su tentati, solo squadra.
- **Play-by-play** (solo dalla singola partita). Per ogni meta: elenco dei passi (pull, difesa, passaggi, turnover, goal, meta subita) con lanciatore e ricevitore, punteggio prima e dopo; la ricostruzione sul campo mostra i passi fino a quello scelto (◀ ▶ ⏮ ⏭). **Riproduci** avanza di un passo ogni 0,9 s e si ferma da sola; si muove solo il disco lungo le traiettorie registrate. Dove la posizione manca il passo c'è ma non si disegna nulla. Le mete registrate in semplice si leggono come elenco, senza posizioni.
- **Confronto fra giocatori** (2–4). Per ogni riga: valore e «su quanti». Per meta: goal, assist, difese, turnover (sulle mete giocate, statistiche di sempre) e tocchi (sulle mete con registrazione); percentuali: lanci completati (`lc/lt`), presa (`rc/(rc+rd)`); avanzamento medio dei lanci completati (m, sui completati con posizione). **Nessun punteggio complessivo.** Barre: in proporzione al valore più alto fra i giocatori scelti. Radar: sei assi, ciascuno da 0 al valore più alto fra i giocatori scelti (è una scala, non un voto); dove non c'è dato il punto resta al centro ma l'asse porta «n.d.» e una nota lo dice: **dato mancante non è zero** (il valore 0 vero, per esempio 0 goal su 8 mete, resta 0). Sotto 5 mete compare «Pochi dati».

## 8. Classifiche e rotazioni (rimosse)
Rimosse su richiesta dell'utente: le classifiche erano ridondanti con la tabella ordinabile della vista «Avanzate»; le rotazioni e i gruppi di linea non servivano. Il codice si recupera dal tag locale `checkpoint-prima-rimozione-classifiche-rotazioni`. Le **classifiche** si leggono nella tabella ordinabile «per giocatore» (sezione 4); il campo `lg` (gruppi di linea) può restare nei dati di una squadra ma l'app non lo usa né lo mostra.

## 9. Esportazioni (vista «Avanzate» → scheda «📤 Esporta dati»)
Codice: `27g-avanzata-esporta.js` (funzioni pure), `33c-analisi-azioni.js` (azioni `an_ex`, `an_sp`). Si esporta **ciò che si sta guardando**: la partita aperta, oppure le partite incluse in «Generali» (stesso periodo, contesto e partite incluse della pagina; le partite senza mete non compaiono). **Un file per tocco** (su iPhone il foglio di condivisione parte solo da un tocco diretto).

**Formato dei file CSV** (uguale per tutti): UTF-8 **con BOM** (Excel legge accenti e apostrofi), righe separate da CRLF, prima riga = intestazioni. Due varianti a scelta: **Excel italiano** (separatore `;`, virgola decimale: è quella iniziale) e **internazionale** (separatore `,`, punto decimale). Un testo con separatore, virgolette o spazi ai bordi va tra virgolette (le virgolette interne raddoppiate); gli a capo dentro un testo diventano spazi. **Un testo che comincia con `=`, `+`, `-`, `@` o tabulazione riceve davanti un apice** (`'`): così il foglio di calcolo lo legge come testo e non come formula (nome di un giocatore ostile = niente formule eseguite). **Una cella vuota è «dato non rilevato», mai 0**; i sì/no sono 1/0; i numeri hanno al massimo 3 decimali.

**Nome del file:** `frisbee-<nome partita>-<contenuto>-<data>.csv` (o `.json`); il nome è ripulito (minuscolo, senza accenti, solo lettere, cifre e trattini); per le statistiche generali `generali`.

| File | Una riga per… | Contenuto |
|---|---|---|
| **statistiche** | giocatore | `id_giocatore`, `giocatore`, `numero`; dati di sempre: `mete_giocate`, `goal`, `assist`, `difese`, `turnover`; dati dei passaggi (solo mete tracciate, §3): `mete_con_passaggi`, `tocchi`, `riprese`, `ricezioni`, `drop`, `lanci`, `lanci_completati`, `lanci_incompleti`, `lanci_incompleti_per_drop`, `perc_completati` = completati / lanci, `perc_presa` = ricezioni / (ricezioni + drop), `uso_perc` = tocchi / tocchi della squadra nelle sue mete, `lanci_con_posizione`, `avanzamento_medio_m` (sui **completati** con posizione), `huck_tentati`, `huck_completati`, `huck_assist`, `assist_secondari`. Le percentuali hanno **un decimale** e sono vuote se il denominatore è 0. |
| **eventi** | evento di ogni meta (anche quelle semplici e la meta in corso) | partita, meta, tipo meta (O/D), n. evento, id e tempo (s) se registrati, evento, giocatore, lanciatore (ricavato dal passaggio prima se non scritto), ricevitore, dettaglio (tipo di turnover/difesa/assist/pull), tipo di lancio, `tracciato`, posizioni `x0 y0 x1 y1` come registrate (un solo punto = arrivo). |
| **passaggi** | lancio (passaggi, assist e turnover di lancio o di presa; **non** gli stall) | meta, possesso, tracciato, evento, lanciatore, ricevitore, `completato`, `errore_di` (lanciatore o ricevitore), tipo di lancio, partenza e arrivo **risolti** (la partenza mancante è l'arrivo dell'evento prima, se la catena è intatta), `avanzamento_m` (negativo se indietro), `huck`, `zona_arrivo`. Un lancio senza posizione c'è, con le misure vuote. |
| **possessi** | possesso (nostri e avversari) | meta, possesso, `di` (noi/avversari), tracciato (solo nostri), origine, esito (anche «in corso»), passaggi completati (solo nostri tracciati), durata (s, solo se si conoscono inizio e fine). |
| **dati (JSON)** | — | `formato: "frisbee-stats-analisi"`, versione, data, nota sulle coordinate, `copertura`, partite → mete → possessi, lanci ed eventi come registrati (con campo, soglia huck, id e tempi), `statistiche` (contatori grezzi per giocatore e squadra, §3). **Non sostituisce il backup**: serve per analisi esterne, non per ripristinare. |

**Coordinate nei file:** sempre numeri **0–1000** nel riferimento d'attacco (x: 0 = fondo dell'end zone che difendiamo, 1000 = fondo di quella che attacchiamo; y: da sinistra a destra guardando l'attacco); per i lanci si aggiungono i **metri** calcolati con le misure del campo di quella partita (§1). Chi vuole rifare una mappa fuori dall'app ha tutto.

**Controlli:** i test rileggono i CSV scritti e confermano che si ritrovano uguali (anche con virgolette, punti e virgola, a capo e formule nei nomi), che righe e totali coincidono fra i file e il JSON, e un «test dei test» introduce 55 difetti nel codice di esportazione (formato, formule, denominatori, copie dei dati, nome del file) che devono essere tutti rilevati.

## 10. Cosa NON si fa (apposta)
- Nessuna stima di minuti giocati, nessun «punteggio» o «indice» che mescoli statistiche diverse.
- Nessuna percentuale senza il numero di casi; nessuna statistica avanzata per le mete registrate in semplice.
- Nessun ricalcolo retroattivo dei goal/assist/turnover di sempre.
- Nessuna esportazione PDF con il campo disegnato (i PDF di sempre restano uguali, senza i dati dei passaggi): i dati con le posizioni si ottengono dai CSV e dal JSON.
- Nessun invio automatico dei file: l'esportazione parte solo da un tocco, e il file va dove lo mandi tu.

## Radar del giocatore (scheda del giocatore)
«Rispetto ai compagni»: sulla partita singola se si guardano le statistiche di una partita, sulle partite incluse se si guardano le generali. I compagni sono i giocatori con almeno una meta giocata lì dentro. Categorie: goal, assist, difese, tocchi (per meta), lanci completati, presa, avanzamento medio (solo quelle su cui almeno un compagno ha un dato; se sono meno di 3, il radar non si disegna). Ogni asse va da 0 al valore più alto fra i compagni — **è una scala, non un voto**; la linea tratteggiata è la media degli altri compagni; la tabella sotto dà valore, media e posto («2° su 7»).

> Le schede «Possessi chiusi a goal» e «per come iniziano» sono state tolte (ripetevano hold, break e break chance delle statistiche di sempre): restano le fasce dei goal per passaggi.

## Regola della end zone che attacchiamo
Dentro la end zone che attacchiamo **non si passa**: chi riceve lì ha segnato (il tocco sul campo in quella zona avvia sempre la meta). Di conseguenza:
- un disco **recuperato** (difesa o errore avversario) dentro quella end zone si rimette in gioco dalla **linea di meta**: il primo lancio parte da lì (`trkGoalX`/`trkRecov`; il punto registrato della difesa non cambia), e lo stesso vale per un portatore scelto a mano con «Chi ha il disco?»;
- un `ps` che arriva, o un lancio che parte, dentro la end zone che attacchiamo è segnalato come incoerente nei controlli di «Modifica meta».

## Riepilogo in tre domande (revisione P2)
> Dal 25 dicembre 2026 la disposizione è quella di [`PRESENTAZIONE-DATI.md`](PRESENTAZIONE-DATI.md) (quattro livelli). Le formule qui sotto restano valide; che cosa è cambiato è in fondo, in «Nuova disposizione».
Il Riepilogo (partita, evento, Generali) è organizzato in tre domande. Nessuna formula esistente è cambiata; le definizioni nuove sono in fondo. Tutto si calcola anche in registrazione semplice (le mete concluse bastano) e sui dati storici.

| Domanda | Numero | Formula | Note |
|---|---|---|---|
| Come abbiamo attaccato? | Hold | mete segnate partendo in attacco / mete partite in attacco | come prima |
| | Clean hold | hold senza alcun turnover / hold | come prima |
| | Efficienza offensiva | possessi nostri chiusi in goal / possessi nostri | **nuovo**, vedi sotto |
| | Contro uomo / contro zona | tabella già esistente, ora in una riga che si apre | |
| Come abbiamo difeso? | Break | mete segnate partendo in difesa / mete partite in difesa | come prima |
| | Break chance convertite | break / occasioni di break (dischi recuperati nelle mete partite in difesa) | come prima |
| | Recuperi trasformati in goal | recuperi chiusi in goal / tutti i recuperi (anche dopo un nostro turnover) | **nuovo** |
| | A uomo / a zona | tabella già esistente, in una riga che si apre | |
| Dove abbiamo perso efficienza? | Possessi non convertiti | possessi nostri − possessi chiusi in goal (= finiti in turnover) | **nuovo**, su possessi nostri |
| | Mete con recupero non segnate | mete partite in difesa con almeno un recupero, senza goal | **nuovo**; conta mete, non singole occasioni |
| | Turnover per tipo | lancio / intercetto / presa / stall out, sul totale dei turnover | come prima |
| | Dove perdiamo il disco | centro campo / in meta, solo se indicato | in una riga che si apre |

**Possesso** (derivato dagli eventi delle sole mete concluse, `possNums` in `07-statistiche.js`): comincia quando una meta parte in attacco, quando recuperiamo il disco (difesa o errore avversario) o quando segniamo senza che risulti un possesso già aperto (Callahan); finisce con un goal nostro o con un nostro turnover. Un possesso non si salva: si ricostruisce. Il **recupero** è l'inizio di un possesso non dovuto a un pull/meta in attacco. Una meta subita o un turnover dell'avversario senza nostro evento non apre possessi.

**Campione:** sotto 5 mete (in attacco o in difesa) compare «Pochi dati: N mete…». I denominatori sono sempre scritti sotto il numero («7 su 11»). «Turnover per meta» e «Difese per meta» restano in Analisi; «Cosa è cambiato» e Andamento restano nel Riepilogo.

## Revisione P4 — accuratezza e presentazione (nessuna formula cambiata)
- **Radar (confronto e scheda giocatore):** un valore senza denominatore (per esempio i lanci completati di chi non ha lanciato) non si disegna più come 0: il punto resta al centro, l'asse porta «n.d.» e sotto c'è «n.d. = dato non disponibile (non è zero)» con i nomi. Nella tabella il valore resta «–».
- **Campione:** se un giocatore ha meno di 5 mete compare «Pochi dati: N mete (meno di 5); i valori per meta possono cambiare molto» (stesso limite del Riepilogo).
- **Confronto per ruolo:** nel radar della scheda giocatore, se il giocatore ha un ruolo (Handler / Cutter) e ci sono altri compagni dello stesso ruolo, il tasto «Solo Handler» / «Solo Cutter» confronta solo con loro (media e posto). Stato dell'interfaccia: non cambia nessun dato.
- **Invariato per scelta dell'utente:** «+/−» (goal + assist + difese − turnover) e la «precisione del lancio» senza drop resta tolta (restano «Compl.» e «Presa», che separano l'errore di chi lancia da quello di chi riceve).

## Revisione P6 — mappa «Efficienza» e vento
- **Mappa «Efficienza»** (Analisi → Passaggi → Heat map → «Efficienza», squadra o giocatore): il campo è diviso in 8 × 4 zone **per punto di partenza del lancio**; in ogni zona si legge *lanci riusciti / lanci partiti da lì* (riuscito = completato o assist; non riuscito = errore di lancio, drop, intercetto, grande difesa avversaria). La percentuale compare **solo con almeno 4 lanci** nella zona; sotto si vede solo il numero (campione troppo piccolo). Colori: meno del 60 %, 60–79 %, 80 % o più, **sempre con il numero scritto** (il colore non è l'unica informazione). I lanci senza partenza registrata non sono in griglia ma contano nel totale mostrato sotto la mappa. Non dice dove il lancio arriva.
- **Vento**: dati in `DATI.md`. Fasce: calmo (< 10 km/h), moderato (10–24), forte (≥ 25). Nelle statistiche generali → Dettagli: per fascia, partite, mete, hold, break e turnover per meta (stesse definizioni di sempre), con «pochi dati» sotto 3 partite per fascia. **La direzione è registrata ma non entra nei confronti**: non si conosce l'orientamento del campo rispetto ai punti cardinali, quindi «vento contro / a favore» non si può calcolare senza inventare.

## Ritocchi del 31 ottobre (richieste dell'utente)
- **Tabella per giocatore:** una sola tabella con **tutte le colonne sempre visibili** (scorrono di lato, il nome resta fermo): Mete, M.Att, M.Dif, Goal, Ass, G+A, **G+A/meta**, +/−, TO, Dif, ⭐, 💀, Pull e, nelle statistiche generali, **Mete/partita**. Tolto il tasto «Altre colonne»; **tolte le colonne Sparo, Tuffo, Stall out e Callahan** (i dati restano registrati e visibili nei recap e nella scheda del giocatore). La vecchia tabella «Avanzate · giocatori» non c'è più: le sue colonne utili sono qui; l'interruttore «Statistiche avanzate» ora mostra solo i passaggi per giocatore (dove ci sono partite in registrazione avanzata).
- **Heat map:** la barra delle zone dice «Difendiamo / Centro / **Segniamo**» (era «Attacchiamo»; è la end zone che attacchiamo, cioè dove segniamo). **Assist**: frecce dalla partenza dell'assist a dove segna chi riceve (niente zone né puntini; senza filtro riusciti/non riusciti: gli assist sono sempre riusciti). **Turnover**: se c'è almeno una freccia (partenza → dove è finito il disco) si vedono solo frecce, con il pallino arancione dove il disco è finito per drop e intercetti e un pallino arancione senza freccia dove si conosce solo l'arrivo; senza nessuna freccia restano le zone. L'**errore di lancio** è la freccia arancione (verificato con un test su dati con errori di lancio, drop e intercetti). **Efficienza**: quattro fasce, sul numero mostrato: sotto il 60 %, 60–79 %, 80–89 %, **90–100 %**.
- **Riepilogo:** «Dove perdiamo il disco» (centro campo / in meta / non indicato, con la quota sui turnover) è sempre visibile.
- **Efficienza di un singolo giocatore:** ogni zona con almeno **1 lancio** mostra la percentuale e colore, con scritto sotto quanti lanci sono («2 lanci»): un giocatore ha pochi lanci, quindi con 1–3 la percentuale dice poco (la legenda lo ricorda). Per la squadra la soglia resta 4 lanci per zona (sotto, solo il numero).

## Nuova disposizione (25 dicembre 2026)
Nessun dato salvato e nessuna formula di base è cambiata. Cambiano dove si leggono i numeri e, in tre casi, il denominatore mostrato.

- **Mete divise per esito** (`scoreParts` in `07-statistiche.js`, solo mete concluse). In attacco: hold senza turnover + hold dopo un turnover + break subiti = mete partite in attacco. In difesa: break fatti + disco recuperato ma non segnato + disco mai recuperato = mete partite in difesa. «Recuperato» = almeno una difesa nostra o un errore loro in quella meta.
- **Hold senza turnover** (o *clean hold*) è sempre sulle **mete partite in attacco**, anche nel PDF e nel testo. Prima in alcuni punti era sugli hold, in altri sulle mete: due percentuali diverse con lo stesso nome. La quota sugli hold resta scritta accanto, in Analisi → Attacco.
- **Frequenze dei giocatori: ogni 10 mete giocate** («1,2» invece di «0,12 a meta»), in tabella, scheda, confronto e PDF. I file CSV e JSON non cambiano: hanno i conteggi e le frequenze per meta di prima.
- **Tipi e posizione dei turnover:** le percentuali contano solo i turnover con quel dato; sotto c'è scritto quanti ne mancano.
- **Media delle altre partite:** stesse squadra e categoria, partite finite e non escluse, stessi filtri, almeno due partite e almeno 5 casi.
- **«Possessi non convertiti»** e **«Mete con recupero non segnate»** non hanno più un riquadro loro: il primo è il complemento dell'efficienza offensiva, il secondo è la parte ambra della barra della difesa.
