# Checklist su iPhone reale

Indirizzo dell'app: **https://frisbee-stats-coach.ale-spiritigliozzi.workers.dev** (apri con Safari).

Da eseguire insieme nella **Fase 4**, con l'app installata dalla schermata Home (non da Safari). Segnare ✅/❌ e annotare iOS e modello.

## Salvataggio file (Fase 2)
- [ ] Squadra → **Scarica backup**: si apre il foglio di condivisione
- [ ] «Salva su File» mostra **iCloud Drive**; il file si chiama `frisbee-backup-AAAA-MM-GG.json`
- [ ] **Importa backup / PDF** → selettore file → scelgo il `.json` da iCloud Drive → «Importate N partite»
- [ ] Partita → **Scarica PDF**: foglio di condivisione, «Salva su File» → PDF leggibile
- [ ] Chiudo il foglio senza scegliere: compare «Download annullato»
- [ ] PDF «Generali» con molte partite: la condivisione parte comunque (gesto non scaduto)
- [ ] PDF salvato → **Importa** → la partita viene riconosciuta (backup incorporato)

## Aspetto e uso (rischi B1–B5 del piano)
- [ ] B1 Barra di stato/notch: il titolo non finisce sotto la barra, nessun doppio margine in alto/basso
- [ ] B2 Vibrazione tattile su goal/turnover
- [ ] B3 Tabelle giocatori: altezza corretta (`100vh`), scorrimento fluido
- [ ] B4 Durante una partita lo schermo si spegne? (valutare *wake lock*)
- [ ] B5 «Copia come testo» e «Copia» dal report funzionano
- [ ] Tema chiaro/scuro seguono l'impostazione del telefono
- [ ] Rotazione orizzontale: layout a due colonne nella partita

## PWA (Fase 4)
- [ ] Aggiungi alla schermata Home: l'icona è il disco su verde e il nome è «Frisbee Stats» (non tagliato)
- [ ] Si apre a **tutto schermo** (senza barra di Safari)
- [ ] Barra di stato (ora, batteria): leggibile sia in tema chiaro sia scuro; se c'è una fascia bianca/nera sopra il titolo, dimmelo (si può passare allo stile «translucent»)
- [ ] Primo avvio con internet, poi **modalità aereo**: l'app si apre e funziona
- [ ] Modalità aereo: l'app si apre e funziona, dati presenti
- [ ] Chiudo l'app dal selettore e la riapro: riprende la partita in corso
- [ ] Dopo un aggiornamento dell'app: parte la versione nuova alla riapertura
