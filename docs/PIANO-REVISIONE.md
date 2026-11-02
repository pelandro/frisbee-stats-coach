# Piano di revisione (P0 → P7)

Ramo di lavoro: `revisione-p0-analisi` (da `sviluppo` alla versione pubblicata 132). Nessun codice dell'app è stato modificato in P0. Regole: una macroarea alla volta; dopo ognuna resoconto + due autorizzazioni distinte (integrazione/pubblicazione, poi macroarea successiva); nessun merge, push o pubblicazione senza autorizzazione esplicita.

## 1. Fotografia del progetto (P0)

| Aspetto | Com'è oggi |
|---|---|
| Tecnologia | PWA senza framework: 67 moduli ES in `app/js` (circa 487 KB), 16 fogli CSS (circa 130 KB), nessuna dipendenza a runtime. Dipendenze solo di sviluppo (Playwright, ESLint, PGlite per lo schema SQL). |
| Stato | Tre oggetti: `S` (dati: rosa, partite, eventi, squadre), `UI` (interfaccia), `SYS` (sistema, salvataggio, cloud). Il disegno è «a ridisegno completo» (`render`) con mantenimento dello scorrimento (`renderKeep`). I click sono delegati (`data-a` / `data-v` → `33-gestore-click.js`). |
| Persistenza | `localStorage` (`ult-stats2`, compresso sopra 1 milione di caratteri) + seconda copia in IndexedDB + copie automatiche; archivio illeggibile = quarantena, mai sovrascritto. Backup `.json` v2 con checksum, importazione con pulizia dei campi. |
| Sincronizzazione | Facoltativa (Supabase): documenti `roster` e `g_<id>` con versioni monotone, lapidi per le eliminazioni, conflitti con scelta guidata, più account sullo stesso telefono con archivi separati. |
| Statistiche | Di sempre (`07`, `16`, `26`, `24`) + avanzate sui passaggi (`27a…27h`): una sola fonte di eventi, con possessi derivati (mai salvati). La modalità semplice non cambia con i dati avanzati (test dedicato). |
| Test | 399 unitari, 19 scenari golden (HTML e stato finale), 123 screenshot (chiaro, scuro, largo), suite pwa / security / barra / vetro / sql, lint dell'app e dei CSS, «test dei test» con difetti simulati. Copertura delle azioni dell'interfaccia: 100 % (golden). |

## 2. Già presente (da non rifare)
- Annulla sempre visibile in partita; «Stessa linea della meta precedente» per la formazione; recap per meta.
- Registrazione avanzata: portatore del disco dedotto dall'ultimo ricevitore, posizione sul campo facoltativa, «Chi ha il disco», «Sposta disco», correzione degli eventi, ritorno alla modalità semplice senza perdere dati.
- Statistiche su tre livelli (Riepilogo / Analisi / Dettagli), sei numeri chiave con denominatori, «Cosa è cambiato», contro zona e contro uomo, tabella passaggi ordinabile, confronto giocatori, radar, heat map con filtri, scheda giocatore con filtri.
- Tema scuro, «Modalità campo» (Impostazioni → Aspetto), animazioni ridotte (7 fogli rispettano `prefers-reduced-motion`), effetto vetro regolabile, layout largo.
- Open e Mixed separati (filtro categoria), campo per formato, formati personalizzati, continuous play.

## 3. Problemi e rischi trovati (con evidenza)
1. **Radar giocatori: il dato mancante diventa 0.** `anPlayerRadar` disegna `null` come 0 (`mine == null ? 0 : …`). (P4)
2. **«Plus/minus» è un'altra cosa.** Il campo `pm` è `G + A + D − TO` (`07-statistiche.js`); l'etichetta «+/−» e «Plus/minus» si confonde con il plus/minus sui punti in campo. (P4)
3. **«Precisione» (completamento senza drop) era stata tolta** su decisione precedente (`REGISTRO-PASSI.md`, anche dai CSV). Il punto P4 chiede un indicatore che escluda i drop: serve una tua conferma prima di reintrodurlo.
4. **Salvataggio a ogni tocco di tutto l'archivio.** `persistLocal` riscrive l'intero JSON a ogni salvataggio: 32 ms con 80 partite (760 KB) su un PC; su iPhone sarà più lento e cresce con lo storico. Da verificare su telefono vero. (P7)
5. **Bersagli di tocco piccoli in partita.** Su 23 controlli visibili in «Partita in corso» 12 sono sotto 44 pt: «?» 30×30, «Uomo/Zona» 34 px, «Infortunio»/«Modifica» 38 px, i nomi per ⭐/💀 40 px. I tasti principali (Goal, Turnover, Difesa) sono grandi. (P1/P5)
6. **I tasti principali stanno nel terzo alto dello schermo** (sotto la scheda della meta): poco comodi con una mano. (P1)
7. **Passi per registrare:** goal = Goal → chi segna → assist → tipo (sempre chiesto); difesa = 3 tocchi; turnover = 3 tocchi (più «dove» in semplice). Il tipo di assist e di difesa si può rendere facoltativo o mostrare nello stesso foglio. (P1)
8. **Modalità campo solo in Impostazioni:** non raggiungibile dalla partita. (P5)
9. **Nessun dato di vento; ⭐ / 💀 fissi; «ultima squadra» non proposta** (si propone solo il formato dell'ultima partita). (P6)
10. **Mappe di calore: solo frequenza.** Nessuna mappa di efficienza (turnover su tentativi per zona). (P6)
11. **Nessun controllo di accessibilità automatico** (contrasto, ordine del focus, VoiceOver): i nomi dei controlli ci sono, il resto non è misurato. (P5/P7)
12. **Funzioni nuove poco provate sul campo:** più account (v131), continuous play, heat map dei lanci: provate solo col servizio finto e con dati sintetici.
13. **Non verificabile da qui:** iPhone/iPad reali (Safari, PWA installata, memoria, sole), servizio Supabase vero, orientamento orizzontale su iPad.

## 4. Piano per macroarea

| # | Interventi (solo ciò che manca) | Dipendenze | Rischi | Test principali |
|---|---|---|---|---|
| **P1** Registrazione | Azioni principali nel pollice (barra in basso, sopra le schede) o ordine rivisto; bersagli ≥ 44 pt; goal/difesa con meno tocchi (tipo facoltativo, un solo foglio); avanzata: passaggio rapido senza posizione già c'è → verificare i tocchi, ripresa dopo passaggi persi con possesso marcato «parziale» senza inventare eventi; coerenza dopo annulla. | Nessuna | Cambio di abitudini dello statistico; layout: va provato a mano su iPhone. | Scenari golden di registrazione, test annulla/correzioni, conteggio tocchi (nuovo test), visual. |
| **P2** Riepilogo | Riorganizzare il Riepilogo in tre domande (attacco / difesa / dove perdiamo efficienza) con i numeri già esistenti (hold, clean hold, break, break chance, turnover per meta/possesso, zona/uomo, tipi di turnover, mete 1°/2° half); «efficienza offensiva» (goal / possessi nostri) calcolabile anche in semplice. | P0 | Nuove definizioni: vanno scritte in `STATISTICHE-AVANZATE.md`. | `livelli.test`, nuovi test sui denominatori, golden/visual. |
| **P3** Tabelle e navigazione | iPhone: colonne essenziali + «altre colonne», riga espandibile; iPad: tabella completa; filtri attivi sempre visibili e «azzera»; barre flottanti senza sovrapposizioni. | P2 (struttura delle schede) | Perdere ordinamenti o colonne: restano tutte accessibili. | Golden, visual (telefono/largo), test ordinamenti. |
| **P4** Accuratezza | Rinominare «+/−» (es. «Impatto»), valori per meta/possesso, radar con «non disponibile» (non 0) e confronto per ruolo, indicatore «completamento senza drop» (se approvi), segnalare campione e copertura. | Conferma su «precisione» | Cambiare il significato di dati storici: nessuna formula cambia, solo nomi e presentazione. | Casi noti con valori attesi, `avanzata-statistiche`, docs. |
| **P5** UI/animazioni | Meno vetro nei contenuti statistici; controllo contrasto e dimensioni; animazioni brevi su goal, turnover, annulla, cambio possesso; «Modalità campo» dalla partita. | P1/P3 | Regressioni visive: tutte le baseline cambiano e vanno riviste. | Visual, vetro, barra, `prefers-reduced-motion`. |
| **P6** Funzioni | Vento (direzione/intensità, facoltativo) e analisi solo con campione; mappe di efficienza con copertura; etichette ⭐/💀 personalizzabili; ultima squadra proposta. | P4 | Nuovo campo nei dati (facoltativo, retrocompatibile, da inserire nella sincronizzazione e nel backup). | Test di import/sync con e senza il campo. |
| **P7** Verifica finale | Prestazioni con partite lunghe e archivio grande (salvataggio incrementale se serve), recupero dopo chiusura improvvisa, sincronizzazione senza duplicati, controllo manuale su iPhone/iPad. | Tutte | — | Suite completa una volta, prove manuali elencate. |

## 5. Decisioni prese (risposte dell'utente dopo P0)
- **«+/−» (`G + A + D − TO`) e salvataggio a ogni tocco: restano come sono.**
- **Vento:** facoltativo, preso da una fonte online (da definire in P6: posizione, privacy, uso offline).
- **⭐ / 💀:** non personalizzabili. **Ultima linea:** già proposta (chip «Stessa linea della meta N»).
- **iPad e schermi grandi:** usare tutto lo spazio dello schermo per le informazioni.
- «Precisione» senza drop: non decisa → si riprende in P4, non prima.

## 6. Decisioni da prendere (storico P0)
1. **«Precisione» senza drop:** la reintroduciamo (come indicatore aggiuntivo)?
2. **Nome della metrica `G + A + D − TO`:** proposta «Impatto» (e spiegazione in legenda). Altri nomi?
3. **Regola sui push:** in questa revisione lavoro sul ramo locale `revisione-p0-analisi` e non faccio push né merge finché non lo autorizzi (prima lo facevo a ogni checkpoint).
