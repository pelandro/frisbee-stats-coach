# App iOS · Avanzamento

Ramo `claude/kind-carson-daixvf`. **Niente è stato unito o pubblicato.**

## Stato
| Fase | Stato |
|---|---|
| Analisi, architettura, motore, nucleo Swift | fatti e provati |
| App, widget e prove di interfaccia con Xcode 27 | **compilano** (per dispositivi e per simulatore) |
| Percorso nelle schermate (iPhone, simulatore) | **superato**: squadra, partita, linea, meta, goal, impostazioni, statistiche |
| Punteggio sul blocco schermo | attività avviata e presente nella Dynamic Island del simulatore; **aspetto mai visto** |
| iCloud, Face ID, notifiche | scritti; **mai provati su un dispositivo** |
| iPad | **non verificato** (l'accensione del simulatore bloccava la macchina di GitHub) |
| TestFlight | **primo invio riuscito** il 23 dicembre 2026 (firma con permesso iCloud e caricamento); installazione sul dispositivo da verificare |

## Prove eseguite (23 dicembre 2026)
| Prova | Risultato |
|---|---|
| `ios/engine`: `npm test` | 33 su 33 |
| `ios/engine`: `npm run test:parity` (contro la PWA in Chromium) | 16 identici, 0 diversi, 6 non rigiocabili |
| `ios/UltimateCore`: `swift test` | 20 su 20 (Linux e macOS) |
| Xcode 27: compilazione Release e percorso nel simulatore | superati |

### Difetto trovato con il simulatore e corretto
All'avvio l'app chiedeva al servizio notifiche di iOS, sul filo principale, di togliere il promemoria: se il servizio non rispondeva, l'app restava congelata. Ora la chiamata passa da una coda separata e a promemoria spento non si fa.

### Tempi del motore (Node senza JIT, come un'app iOS; processore del server, **non un iPhone**)
| Partite sintetiche (24 mete) | 50 | 150 | 300 |
|---|---|---|---|
| Avvio | 0,5–1 s | 1,5–2,3 s | 3,4–4,5 s |
| Statistiche generali | 0,04 s | 0,9–1 s | 2 s |
| Tocco con salvataggio | 20 ms | 26 ms | 40–47 ms |

## Limiti noti e lavori successivi
1. Provare su iPhone e iPad veri (TestFlight): iCloud, Face ID, notifiche, blocco schermo.
2. Il motore gira sul filo principale: con molte partite spostarlo in secondo piano.
3. VoiceOver: i grafici hanno solo un'etichetta, senza i valori; le celle toccabili delle tabelle sono piccole.
4. Testi pensati per il sito (sezione «Da computer» dell'Aiuto; «telefono» anche su iPad).
5. iCloud senza notifiche silenziose: un dispositivo chiuso si aggiorna quando lo riapri. Il punteggio sul blocco schermo si aggiorna solo dal dispositivo su cui usi l'app.
6. Non fatti: widget nella schermata Home, comandi rapidi, link profondi; traduzioni (l'app è solo in italiano).
