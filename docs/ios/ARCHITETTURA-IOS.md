# App iOS · Scelta architetturale

## Alternative valutate
| Strada | Pro | Contro | Esito |
|---|---|---|---|
| Riscrittura completa in Swift | tutto nativo, prestazioni migliori | statistiche, regole, salvataggio e sincronizzazione da riscrivere e tenere allineati a mano: alto rischio di numeri diversi | scartata |
| Capacitor (PWA in una WebView) | rapida, riuso totale | resta un sito in un guscio (linea guida 4.2) | scartata (richiesta esplicita) |
| React Native | interfaccia nativa | riscrittura comunque dell'interfaccia, nuova dipendenza pesante | scartata |
| **Interfaccia SwiftUI + logica della PWA eseguita in JavaScriptCore** | interfaccia davvero nativa; **un'unica fonte** per regole, statistiche, dati e sincronizzazione; nessuna dipendenza nell'app | la logica resta JavaScript; alcune schermate hanno un aspetto «a elenco» | **scelta** |

## Come funziona
```
 SwiftUI (ios/App) ── tocco ──► AppController (Swift) ──► Engine ──► engine.js in JavaScriptCore
        ▲                                                            (moduli di app/js, invariati)
        └──────── vista (dati, non HTML) ◄───────────────────────────────┘
 Il motore chiede al nativo: salvare, condividere, scegliere file/foto, rete, posizione, vibrare, avvisare.
```
- `ios/engine/` impacchetta i moduli della PWA (`npm run build` → `engine.js`). Solo tre moduli che disegnano nella pagina (`32-render`, `21-avvisi`, `31-effetti`) sono sostituiti; `41-pwa` e la barra «vetro» non servono.
- **Niente WebView.** Home e partita dal vivo hanno viste su misura; le altre schermate vengono tradotte in **blocchi** (titoli, testi, tasti, campi, tabelle, riquadri) e i grafici in **forme da disegnare** con `Canvas`.
- Le azioni sono quelle della PWA: le prove di contratto falliscono se la vista nativa offre un'azione che la PWA non ha, o perde un'azione di gioco.
- `ios/UltimateCore/` è il pacchetto Swift (motore, archivio su file, Portachiavi, controllore): si prova anche su Linux.
- **Nessun codice scaricato**: `engine.js` è dentro l'app e si aggiorna solo con una nuova versione (linea guida 2.5.2).

## Scelte collegate
- **iOS 16.0 minimo** (`NavigationStack`, pannelli a due altezze, `Grid`). iPhone e iPad.
- **Archivio** in `Application Support/data` (entra nel backup del dispositivo), segreti nel Portachiavi.
- **Sincronizzazione**: la stessa configurazione della PWA (`app/sync-config.js`), solo chiave pubblica.
- **Reversibilità**: la PWA non è stata modificata; l'app iOS vive in `ios/` e si può togliere o riscrivere senza toccarla.

## Aggiornare PWA e app insieme
Si cambia la logica in `app/js` → `cd ios/engine && npm test && npm run build && npm run test:parity` → nuova versione dell'app. Se cambia una schermata disegnata su misura (home, partita) le prove di contratto lo segnalano.
