# App iOS · Avanzamento

Ramo `claude/kind-carson-daixvf`. **Niente è stato unito o pubblicato.**

## Stato
| Fase | Stato |
|---|---|
| Analisi, architettura, motore, nucleo Swift | fatti e provati |
| Interfaccia SwiftUI, widget, prove di interfaccia | **compilati con Xcode 27** su GitHub (commit `c2c0b52`) |
| Correzioni successive (tasti, tastiera, schermo di blocco) | **non ancora compilate**: GitHub non avvia più le compilazioni (fatturazione o limite di spesa dell'account) |
| Schermate viste nel simulatore | solo benvenuto e Squadra (prima delle correzioni) |
| iCloud, Face ID, notifiche, punteggio sul blocco schermo | scritti; **mai eseguiti su un dispositivo** |
| Compilazione Release, iPad | mai arrivati in fondo |
| TestFlight / App Store | da fare, servono le tue decisioni |

## Prove eseguite (dicembre 2026)
| Prova | Risultato |
|---|---|
| `ios/engine`: `npm test` | 32 su 32 |
| `ios/engine`: `npm run test:parity` (contro la PWA in Chromium) | 16 identici, 0 diversi, 6 non rigiocabili |
| `ios/UltimateCore`: `swift test` | 20 su 20 (Linux; anche su macOS in CI) |
| Xcode 27: app, widget e prove di interfaccia per il simulatore | compilano (`c2c0b52`) |
| Percorso nelle schermate (XCUITest) | fermato al terzo passo dalla tastiera che copriva la barra; corretto, da rieseguire |

### Tempi del motore (Node senza JIT, come un'app iOS; processore del server, **non un iPhone**)
| Partite sintetiche (24 mete) | 50 | 150 | 300 |
|---|---|---|---|
| Avvio | 0,5–1 s | 1,5–2,3 s | 3,4–4,5 s |
| Statistiche generali | 0,04 s | 0,9–1 s | 2 s |
| Tocco con salvataggio | 20 ms | 26 ms | 40–47 ms |

## Limiti noti e lavori successivi
1. Rieseguire la compilazione su Mac (GitHub sbloccato, oppure il tuo Mac) e finire il percorso nelle schermate.
2. Provare su iPhone e iPad veri: iCloud, Face ID, notifiche, blocco schermo (vedi `COMPILARE.md` §4).
3. Il motore gira sul filo principale: con molte partite spostarlo in secondo piano.
4. VoiceOver: i grafici hanno solo un'etichetta, senza i valori; le celle toccabili delle tabelle sono piccole.
5. Testi pensati per il sito (sezione «Da computer» dell'Aiuto; «telefono» anche su iPad).
6. iCloud senza notifiche silenziose: un dispositivo chiuso si aggiorna quando lo riapri. Il punteggio sul blocco schermo si aggiorna solo dal dispositivo su cui usi l'app.
7. Non fatti: widget nella schermata Home, comandi rapidi, link profondi; traduzioni (l'app è solo in italiano).
