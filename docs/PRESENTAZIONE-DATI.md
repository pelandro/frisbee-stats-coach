# Presentazione dei dati — analisi, progetto e regole

Revisione del 25 dicembre 2026. Vale per il sito e per l'app iPhone/iPad (che usa la stessa logica).
Metodo: ho guardato a tutta altezza ogni pagina di dati (partita in corso, finita, avanzata, Generali, scheda giocatore) a 390 px, poi mi sono chiesto quale domanda dell'allenatore soddisfa ogni numero e quanti tocchi servono per arrivarci.

## 1. Le domande a cui i dati devono rispondere

| Quando | Domanda | Tempo a disposizione |
|---|---|---|
| Fra una meta e l'altra | Chi faccio giocare? Chi è stanco? Come sta andando? | 30–90 secondi |
| All'half | Dove stiamo perdendo mete? Uomo o zona? Che cosa è cambiato? | 5–10 minuti |
| Dopo la partita | Come è nato il risultato? Chi ha inciso? Che cosa mando alla squadra? | con calma |
| Fra un torneo e l'altro | Stiamo migliorando? Contro chi soffriamo? Quali linee e coppie funzionano? | con calma |

## 2. Che cosa non andava

1. **Il risultato non era spiegato.** In Ultimate il punteggio nasce dai *break*: quelli fatti e quelli **subiti**. I break subiti non comparivano in nessun riepilogo.
2. **Riepilogo lungo quattro schermate**, con il grafico della partita in fondo e otto riquadri tutti uguali: nessun numero spiccava.
3. **Stessi numeri ripetuti.** I tipi di turnover erano in Riepilogo, in Analisi, in Dettagli e nella pagina di fine partita. «Possessi non convertiti» era quasi sempre il numero dei turnover, detto in un altro modo.
4. **La tabella dei giocatori era difficile da trovare**: a metà di «Dettagli», mentre «Analisi → Giocatori» apriva un confronto vuoto. «Analisi» e «Dettagli» dicono quanto si va a fondo, non che cosa c'è dentro.
5. **Colonne nascoste.** La tabella dei giocatori ha 16 colonne e sul telefono se ne vedono 7. Sull'iPhone la freccia che indica le altre copriva un numero.
6. **Percentuali senza riferimento.** «Hold 58%»: è tanto o poco per noi?
7. **Formati diversi per lo stesso dato**: «58% · 7 su 12» in un punto, «7/12 · 58%» in un altro.
8. **Troppa sicurezza con pochi dati.** «1 su 1 = 100%» era in verde come valore migliore; «3 su 8 → 4 su 4» diventava «+62 punti, meglio».
9. **Numeri difficili da leggere**: «0,08 a meta» contro «0,10 a meta».
10. **Dati mancanti mostrati come dati.** «Non indicato: 15» era il riquadro più grande di «Dove perdiamo il disco», e non c'era un modo rapido per completarlo.
11. **Scheda del giocatore**: goal, assist, difese e turnover ripetuti tre volte (riquadri, conto del plus/minus, tabella sotto il radar).
12. **Cronologia pesante.** Ogni meta occupava mezza schermata: una partita di 24 mete era alta circa 8000 px.
13. **Mappa del campo sotto 400 px di comandi.** Toccando un comando la mappa non si vedeva cambiare.
14. **Partite senza nome nei grafici**: «partita 5» invece dell'avversario; la tabella partita per partita esisteva solo nel PDF.

## 3. Le regole (valgono anche per il futuro)

1. **Prima la risposta, poi il dettaglio.** In cima a ogni pagina c'è ciò che risponde alla domanda; il resto si apre.
2. **Ogni numero ha una casa sola.** Altrove si mette un collegamento, non una copia. Unica eccezione: i tipi di turnover, che stanno nel Riepilogo (come è andata) e in Analisi → Turnover (dove si aggiungono posizione, attacco o difesa e i due half).
3. **Le sezioni hanno il nome di ciò che contengono**: Riepilogo, Analisi (il gioco di squadra), Giocatori, Mete (nella partita) o Storico (in Generali).
4. **Un formato per ogni tipo di dato**
   - quota: percentuale in grande e «7 su 12» in piccolo;
   - frequenza di squadra: «0,88 turnover per meta» con «21 in 24 mete»;
   - frequenza di un giocatore: **ogni 10 mete giocate**, con un decimale («1,2»);
   - tempo: `m:ss`; distanza: metri interi.
5. **Il disegno segue la domanda**: parti di un totale → barra divisa; confronto fra voci → barre ordinate; andamento → linea; tanti valori per tante persone → tabella.
6. **Il colore ha un significato, mai da solo**: verde = segnata, rosso = break subito, ambra = occasione non sfruttata, grigio = neutro. Accanto c'è sempre il numero o la parola.
7. **Pochi dati si dichiarano.** Sotto i 5 casi niente verde o rosso e niente «meglio/peggio»: c'è scritto «pochi casi».
8. **Ciò che manca non è un dato.** Le quote si calcolano su ciò che è stato indicato; quanto manca è scritto accanto, con il tasto per completarlo.
9. **Nessun giudizio inventato.** L'unico riferimento è la media della squadra nelle sue altre partite.

## 4. La nuova mappa

### Partita → Statistiche
| Livello | Domanda | Che cosa c'è |
|---|---|---|
| **Riepilogo** | Come è nato il risultato? | mete in attacco e in difesa divise per esito, con la media delle altre partite · andamento con i break in evidenza · turnover · i migliori · 1° e 2° half · note · esporta |
| **Analisi** | Dove si vince e dove si perde? | Attacco · Difesa · Turnover · Zona · Passaggi (se registrati) |
| **Giocatori** | Chi? | Tabella (colonne a gruppi: niente nascosto di lato) · Confronto · Linee |
| **Mete** | Che cosa è successo, e devo correggere qualcosa? | una riga per meta che si apre · filtro «break fatti / subiti» · durata e timeout · modifica dei dati della partita |

### Generali
Riepilogo, Analisi e Giocatori sono uguali (in Giocatori ci sono anche le **Coppie**). Al posto di «Mete» c'è **Storico**: per partita, per evento, per avversario, per vento, e il confronto fra due partite.

### Scheda del giocatore
Il conto del plus/minus in una riga → impiego → rispetto ai compagni (barre con la media; il radar resta come seconda vista) → la squadra quando gioca → altri numeri → andamento e partite.

## 5. Raccolta dei dati
La registrazione in partita non cambia: il nome subito, tipo e posizione facoltativi. Si aggiunge **«Completa»**: scorre uno alla volta i turnover senza tipo o senza posizione, un tocco per ciascuno. Si usa all'half o a fine partita, quando c'è tempo e ci si ricorda ancora.

## 6. Che cosa non cambia
Dati salvati, formule, sincronizzazione, backup, PDF importabile, file CSV e JSON, registrazione in partita, identità grafica. Nessuna funzione è stata tolta: alcune hanno cambiato posto.

## 7. Stato dei lavori (per riprendere)
- [x] Inventario e progetto
- [x] Sito e motore: Riepilogo, Analisi, Giocatori, Mete/Storico
- [x] Sito e motore: scheda del giocatore, «Completa»
- [x] App iPhone/iPad: componenti nuovi (barre divise, barre ordinate, righe delle mete)
- [x] Prove aggiornate e nuove, documenti, foto mirate
- [ ] Pull request verso `main` (si unisce solo con l'autorizzazione)
