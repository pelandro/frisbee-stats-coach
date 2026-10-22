# Portare i dati veri dall'Artifact all'app installata (Fase 5)

Serve a spostare **una volta sola** le partite e i giocatori che oggi sono nell'Artifact dentro l'app installata sull'iPhone.
L'Artifact **non si tocca e non si cancella**: resta come copia di riserva finché non sei tranquillo.

## Prima di cominciare
- Chiudi eventuali **partite in corso** nell'Artifact (premi «Termina»): una partita a metà non entra nel backup.
- Usa il dispositivo dove, nell'Artifact, vedi tutti i tuoi dati (di solito quello che usi alle partite).
- L'app installata deve essere aggiornata all'ultima versione (chiudila e riaprila due volte).

## Passi
1. **Artifact (vecchia app)** → tab **Squadra** → **Scarica backup** → «Salva su File» → scegli **iCloud Drive**. Il file si chiama `frisbee-backup-AAAA-MM-GG.json`.
   - Annota questi numeri dalla schermata **Generali** (servono per controllare): quante partite, quanti giocatori, e 2–3 statistiche di squadra (ad esempio gol fatti/subiti e % di hold).
2. **App installata** → tab **Impostazioni** → **Importa backup / PDF** → scegli il file appena salvato.
   - Se l'app è vuota: importa subito, compare «Importate N partite».
   - Se nell'app ci sono dati di prova: compare **«Importare il backup?»** → scegli **Ripristina tutto** (prima di sostituire, l'app salva una copia dei dati di prova nelle *Copie automatiche*).
3. **Controllo:** tab **Generali** dell'app installata: gli stessi numeri annotati al punto 1 devono essere **identici**. Controlla anche che Squadra mostri tutti i giocatori e che, aprendo una partita a caso, i punteggi coincidano.
   - Se vedi un messaggio con «scartate» o «valori non validi rimossi», **fermati e dimmelo prima di andare avanti**: significa che l'app ha tolto qualcosa dal file e voglio capire cosa.
4. **Subito dopo:** nell'app installata → Impostazioni → **Scarica backup** (è il primo backup nel formato nuovo) e tienilo in iCloud Drive. «Ultimo backup» nella card ora mostra la data.

## Cosa non viaggia nel backup dell'Artifact
Le impostazioni dell'aspetto («Effetto vetro»), il filtro di categoria/squadra in *Generali* e le partite escluse dal conteggio: vanno rimesse a mano (un minuto). I backup nuovi le includono.

## Dopo la migrazione
Usa **solo l'app installata** per le partite nuove (due app che raccolgono dati in parallelo non si sincronizzano). Quando sarà pronta la sincronizzazione online (Fase 6) i dati saranno al sicuro anche fuori dal telefono.
