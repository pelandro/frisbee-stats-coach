# App iOS · Matrice di parità

**Legenda.** *Logica*: provata eseguendo il motore dell'app (JavaScript) o il nucleo Swift. *Schermo*: «vista (foto)» = la schermata è stata fotografata nel simulatore iPhone, chiara e scura, con dati inventati, e confrontata con la PWA: vale per l'aspetto, non per i gesti. «Da verificare» = mai vista.

| Funzione (PWA: presente) | In iOS | Differenze | Prova della logica | Schermo | Aperto |
|---|---|---|---|---|---|
| Creazione partita e formati | componenti | selettori iOS per data e ora | parità s1, s16, s20 | vista (foto) | |
| Linea, meta, eventi, timeout, annulla | vista su misura | | parità s1, s2, s5, s7; contratto; Swift | vista (foto) | |
| Conto alla rovescia del timeout | vista su misura | il tempo lo fa scorrere iOS | prove del motore e Swift | da verificare | |
| Confronto fra partite, «Completa», linee salvate | componenti | | contratto; parità | da verificare | |
| Immagine per la chat | disegnata da SwiftUI | stesso contenuto, disegno proprio | Swift (dati) | da verificare | |
| Siri, Spotlight, tasto Azione | **solo iOS** | assente nel sito | — | da verificare | |
| Tasti di gioco di lato | **iPad e iPhone in orizzontale** | nel sito restano in basso | — | da verificare | |
| Mixed | vista su misura | | parità s2; contratto | vista (foto) | |
| Registrazione avanzata e campo | dati + `Canvas` toccabile | | parità s12, s13; contratto | vista (foto) | precisione del tocco |
| Modifica a posteriori, fine, riapertura | componenti | | parità s1, s5, s7 | vista (foto) | |
| Statistiche a quattro livelli, filtri | componenti + `Canvas`, barre divise e ordinate native | colonne a gruppi; solo «Tutte» scorre di lato | parità s3, s12, s19; disegni | vista (foto) | |
| Scheda giocatore e foto | componenti; selettore foto di iOS | ritaglio 128 px come nella PWA | parità s19; contratto | vista (foto) | |
| Rosa, squadre, eventi | componenti | | parità s3, s17; contratto | vista (foto) | |
| Elimina partita | scorrimento / menu contestuale | gesto di iOS | contratto | vista (foto) | |
| Report testuale («Copia», «Riassunto») | appunti / pannello | | prove del motore e Swift | vista (foto) | |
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
| Modalità campo | testo, contrasto, effetti | bordi e testi più marcati, non identici al CSS | contratto | vista (foto) | |
| Aiuto | pannello | senza la sezione «Da computer», che parla della tastiera del sito | contratto | vista (foto) | |
| Effetto vetro regolabile | **assente** | materiali di iOS (Liquid Glass automatico con SDK 26) | — | — | scelta voluta |
| Barra «premi e trascina», scorciatoie da tastiera | **assenti** | barra di schede di iOS | — | — | |
| Installazione/aggiornamento PWA | **assente** | App Store / TestFlight | — | — | |

## Solo nell'app iOS
| Funzione | Stato |
|---|---|
| Punteggio sul blocco schermo e Dynamic Island | vista nel simulatore nella Dynamic Island; schermata di blocco mai vista |
| Blocco con Face ID / Touch ID | compilato, mai provato |
| Promemoria «partita aperta» | compilato, mai provato |

**Parità con la PWA in Chromium:** 16 scenari identici, 0 diversi, 6 non rigiocabili (s9, s10, s11, s15, s22, s23: manipolano la pagina dall'interno).
