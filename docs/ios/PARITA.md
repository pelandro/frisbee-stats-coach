# App iOS · Matrice di parità

**Legenda.** *Logica*: provata eseguendo il motore dell'app (JavaScript) o il nucleo Swift. *Schermo*: nel simulatore iPhone sono stati percorsi e fotografati benvenuto, Squadra, nuova partita, linea, meta, marcatore, Impostazioni e statistiche generali; le funzioni non toccate da quel percorso restano «da verificare».

| Funzione (PWA: presente) | In iOS | Differenze | Prova della logica | Schermo | Aperto |
|---|---|---|---|---|---|
| Creazione partita e formati | blocchi | selettori iOS per data e ora | parità s1, s16, s20 | da verificare | |
| Linea, meta, eventi, timeout, annulla | vista su misura | | parità s1, s2, s5, s7; contratto; Swift | da verificare | |
| Mixed | vista su misura | | parità s2; contratto | da verificare | |
| Registrazione avanzata e campo | dati + `Canvas` toccabile | | parità s12, s13; contratto | da verificare | precisione del tocco |
| Modifica a posteriori, fine, riapertura | blocchi | | parità s1, s5, s7 | da verificare | |
| Statistiche a tre livelli, filtri | blocchi + `Canvas` | tabelle a scorrimento orizzontale | parità s3, s12, s19; disegni | da verificare | resa dei grafici |
| Scheda giocatore e foto | blocchi; selettore foto di iOS | ritaglio 128 px come nella PWA | parità s19; contratto | da verificare | |
| Rosa, squadre, eventi | blocchi | | parità s3, s17; contratto | da verificare | |
| Elimina partita | scorrimento / menu contestuale | gesto di iOS | contratto | da verificare | |
| Report testuale («Copia», «Riassunto») | appunti / pannello | | prove del motore e Swift | da verificare | |
| Backup, PDF, CSV/JSON | foglio di condivisione | | parità s4, s8; Swift | da verificare | |
| Importazione | selettore file di iOS | limite 30 MB per file | parità s4; Swift | da verificare | |
| Salvataggio, riavvio, archivio rovinato, spazio pieno | file | | prove del motore e Swift | su dispositivo da verificare | |
| Copie automatiche e recupero | file al posto di IndexedDB | | prova del motore (in PWA: s9) | da verificare | |
| Archivio compresso, formato vecchio, versione più recente | invariati | | parità s6; prove del motore (in PWA: s15, s23) | — | s15 non rigiocata in iOS |
| Sincronizzazione e conflitti | **iCloud** al posto di Supabase, senza accesso | più account sullo stesso telefono: non serve; niente in background | prove con iCloud finto (motore e Swift) | da verificare | **CloudKit vero mai provato** |
| Vento dal meteo | posizione di iOS | permesso di sistema | parità s21 | da verificare | |
| Vibrazioni | Haptic Engine | | eventi emessi | da verificare | |
| Schermo sempre acceso | `isIdleTimerDisabled` | | dato dalla vista | da verificare | |
| Avvisi con «Annulla» | avviso in alto | | prove del motore | da verificare | |
| Modalità campo | testo, contrasto, effetti | bordi e testi più marcati, non identici al CSS | contratto | da verificare | |
| Aiuto | pannello | la sezione «Da computer» parla della tastiera del sito | contratto | da verificare | testo da adattare |
| Effetto vetro regolabile | **assente** | materiali di iOS (Liquid Glass automatico con SDK 26) | — | — | scelta voluta |
| Barra «premi e trascina», scorciatoie da tastiera | **assenti** | barra di schede di iOS | — | — | |
| Installazione/aggiornamento PWA | **assente** | App Store / TestFlight | — | — | |

## Solo nell'app iOS
| Funzione | Stato |
|---|---|
| Punteggio sul blocco schermo e Dynamic Island | avviata nel simulatore, aspetto mai visto |
| Blocco con Face ID / Touch ID | compilato, mai provato |
| Promemoria «partita aperta» | compilato, mai provato |

**Parità con la PWA in Chromium:** 16 scenari identici, 0 diversi, 6 non rigiocabili (s9, s10, s11, s15, s22, s23: manipolano la pagina dall'interno).
