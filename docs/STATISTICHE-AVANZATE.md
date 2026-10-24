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
| `rn, rf` | ricezioni con posizione: numero e avanzamento totale ricevuto (m) |
| `mp` | mete in cui il giocatore era in campo e c'era almeno un possesso tracciato |
| `tcT` | tocchi della squadra in quelle mete (denominatore dell'uso) |

**Lunghezza** di un lancio = distanza in metri fra partenza e arrivo, dalle dimensioni del campo della partita (`fld`, 100 × 37 m di base): `√((Δx/1000·L)² + (Δy/1000·W)²)`.
**Avanzamento** = `Δx/1000·L`: metri guadagnati verso la meta che attacchiamo (negativo se il lancio va indietro).
**Huck** = lancio con avanzamento **pari o oltre la soglia** (30 m di base, configurabile per partita). Conta anche se incompleto (huck *tentato*). Un lancio laterale lungo non è un huck.

## 4. Statistiche individuali (formule)

| Statistica | Formula | Denominatore mostrato |
|---|---|---|
| **Tocchi** | `tc` | — |
| **Tocchi per meta** | `tc / mp` | mete `mp` |
| **Uso** (offensive utilization) | `tc / tcT` | tocchi della squadra nelle mete del giocatore. Con 7 in campo la media è ~14 %: è una **quota**, non un voto |
| **Lanci completati** | `lc / lt` | `lt` |
| **Precisione del lancio** (esclusi i drop) | `lc / (lt − ld)` | `lt − ld` |
| **Lanci per drop altrui** | `ld` | — |
| **Ricezioni** | `rc` | — |
| **% presa** | `rc / (rc + rd)` | `rc + rd`: i lanci diretti al giocatore che sappiamo come sono finiti (completi o drop). I lanci sbagliati dal lanciatore non penalizzano il ricevitore |
| **Lunghezza media dei lanci** | `gd / gn` | `gn` lanci con posizione |
| **Avanzamento medio dei lanci completati** | `cf / cn` | `cn` |
| **Avanzamento ricevuto medio** | `rf / rn` | `rn` |
| **Huck** | `hc / hn` e `ha` | `hn` huck tentati |

Il confronto fra giocatori usa **sempre** questi numeri con il campione accanto (nessun indice composto inventato).

## 5. Statistiche di squadra (formule)

| Statistica | Formula | Denominatore |
|---|---|---|
| **Possessi per origine** | possessi nostri chiusi, per origine: inizio attacco, dopo difesa, dopo errore avversario, Callahan | — |
| **Conversione per origine** | `possessi chiusi a goal / possessi chiusi` | possessi chiusi di quell'origine (i possessi ancora aperti non contano) |
| **Conversione dei recuperi** | `goal dei possessi dopo difesa o errore avversario / possessi chiusi dopo recupero` | possessi chiusi dopo recupero |
| **Passaggi per possesso** | `Σ passaggi completati / possessi tracciati chiusi` | possessi tracciati chiusi (il passaggio dell'assist conta) |
| **Probabilità empiriche** | per fascia di passaggi completati (0–2, 3–5, 6–9, 10+): `goal / possessi` | possessi tracciati chiusi della fascia — **sono frequenze osservate, non previsioni** |
| **Lanci completati / precisione / huck / lunghezza / avanzamento** | come §4, sommando tutti i lanci | come §4 |
| **Durata media dei possessi** | `Σ durate / possessi con tempi noti` | possessi con inizio e fine in secondi |
| **Possessi avversari chiusi, durata media** | `Σ durate / possessi con tempi noti` | idem |
| **Copertura** | mete con possessi tracciati su mete totali; possessi tracciati su possessi nostri; lanci con posizione su lanci | sempre mostrata |

## 6. Esempio svolto (partita di prova dei test)

Meta 1 (attacco): `a→b` (20 m), `b→c` (40 m, **huck**), `c→d` (senza posizione), `d→a` (senza posizione di partenza), assist `a→e` (15 m) e goal di `e`.
- Lanci: 5 tentati, 5 completati. Tocchi di squadra: 5 ricezioni + 1 ripresa (a) = **6**. Per `a`: 1 ricezione + 1 ripresa = **2 tocchi**, 2 lanci (a→b, assist).
- Posizioni: 3 lanci su 5 hanno partenza e arrivo; `c→d` non ha arrivo e `d→a` non ha partenza: **non** entrano nella lunghezza media (`gn = 3`, non 5).
- Possesso: chiuso a goal con 5 passaggi completati → fascia 3–5.
- Uso di `a` nelle sue 3 mete tracciate: `tc / tcT = 3 / 10 = 30 %`.

## 7. Cosa NON si fa (apposta)
- Nessuna stima di minuti giocati, nessun «punteggio» o «indice» che mescoli statistiche diverse.
- Nessuna percentuale senza il numero di casi; nessuna statistica avanzata per le mete registrate in semplice.
- Nessun ricalcolo retroattivo dei goal/assist/turnover di sempre.
