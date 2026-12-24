# App iOS · Scelta architetturale

## Alternative valutate
| Strada | Pro | Contro | Esito |
|---|---|---|---|
| Riscrittura completa in Swift | tutto nativo, prestazioni migliori | statistiche, regole, salvataggio e sincronizzazione da riscrivere e tenere allineati a mano: alto rischio di numeri diversi | scartata |
| Capacitor (PWA in una WebView) | rapida, riuso totale | resta un sito in un guscio (linea guida 4.2) | scartata (richiesta esplicita) |
| React Native | interfaccia nativa | riscrittura comunque dell'interfaccia, nuova dipendenza pesante | scartata |
| **Interfaccia SwiftUI + logica della PWA eseguita in JavaScriptCore** | interfaccia davvero nativa; **un'unica fonte** per regole, statistiche, dati e sincronizzazione; nessuna dipendenza nell'app | la logica resta JavaScript | **scelta** |

## Come funziona
```
 SwiftUI (ios/App) ── tocco ──► AppController (Swift) ──► Engine ──► engine.js in JavaScriptCore
        ▲                                                            (moduli di app/js, invariati)
        └──────── vista (dati, non HTML) ◄───────────────────────────────┘
 Il motore chiede al nativo: salvare, condividere, scegliere file/foto, rete, posizione, vibrare, avvisare.
```
- `ios/engine/` impacchetta i moduli della PWA (`npm run build` → `engine.js`). Solo tre moduli che disegnano nella pagina (`32-render`, `21-avvisi`, `31-effetti`) sono sostituiti; `41-pwa` e la barra «vetro» non servono.
- **Niente WebView.** Home e partita dal vivo hanno viste su misura; le altre schermate vengono tradotte in **componenti con un nome** (piastrelle, recap di una meta, riga di un giocatore, sezioni che si aprono, tasti, campi, tabelle) riconosciuti dalle classi della PWA (`ios/engine/src/views/document.js`), e i grafici in **forme da disegnare** con `Canvas`. Ciò che non ha un componente suo diventa titoli, testi e tasti: nessuna funzione resta fuori.
- **Aspetto** (`Views/Theme.swift`, `Components.swift`): colori della PWA in chiaro e scuro, carattere Plus Jakarta Sans incluso nell'app (cresce con il testo di iOS), simboli di iOS al posto delle emoji-icona, vetro di iOS 26 solo su ciò che galleggia; prima di iOS 26 il materiale di sistema.
- Le azioni sono quelle della PWA: le prove di contratto falliscono se la vista nativa offre un'azione che la PWA non ha, o perde un'azione di gioco.
- `ios/UltimateCore/` è il pacchetto Swift (motore, archivio su file, Portachiavi, controllore): si prova anche su Linux.
- **Nessun codice scaricato**: `engine.js` è dentro l'app e si aggiorna solo con una nuova versione (linea guida 2.5.2).

## Scelte collegate
- **iOS 16.0 minimo** (`NavigationStack`, pannelli a due altezze, `Grid`). iPhone e iPad.
- **Archivio** in `Application Support/data` (entra nel backup del dispositivo), segreti nel Portachiavi.
- **Sincronizzazione**: iCloud (database privato di CloudKit), senza accesso né server nostri. La web app continua a usare Supabase.
- **Reversibilità**: la PWA non è stata modificata; l'app iOS vive in `ios/` e si può togliere o riscrivere senza toccarla.

## Sincronizzazione con iCloud
Il motore della PWA (versioni, conflitti, eliminazioni) non è stato riscritto: crede di parlare con il suo servizio a un indirizzo interno (`icloud.ultimate.invalid`, mai contattato in rete) e a rispondere è `CloudGateway` (Swift), che applica le stesse regole di `docs/supabase/schema.sql`. `CloudKitStore` conserva un record per documento (rosa, o una partita) nella zona `Docs`; la scrittura usa `ifServerRecordUnchanged`, quindi due dispositivi non si sovrascrivono.
- Il primo collegamento fra i tuoi dispositivi unisce i dati senza chiedere (prima salva una copia). Se cambia l'account Apple, chiede cosa fare.
- Si aggiorna all'apertura dell'app, dopo ogni modifica e ogni 2 minuti mentre è aperta. Non ci sono notifiche silenziose: un dispositivo chiuso si aggiorna quando lo riapri.
- Se elimini i dati dell'app dalle impostazioni di iCloud, al prossimo avvio vengono ricaricati dal dispositivo.

## Funzioni di sistema
| Funzione | Come | Predefinito |
|---|---|---|
| Punteggio sul blocco schermo e Dynamic Island | Live Activity (`ios/Widget`), iOS 16.2 o successivo; si aggiorna quando usi l'app | attivo mentre c'è una partita in corso |
| Blocco dell'app | `LocalAuthentication` (Face ID / Touch ID, con il codice come riserva) | spento |
| Promemoria partita aperta | notifica **locale** dopo 3 ore | spento |

## Aggiornare PWA e app insieme
Si cambia la logica in `app/js` → `cd ios/engine && npm test && npm run build && npm run test:parity` → nuova versione dell'app. Se cambia una schermata disegnata su misura (home, partita) le prove di contratto lo segnalano.
