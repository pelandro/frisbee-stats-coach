# App iOS · Avanzamento

Ramo `claude/kind-carson-daixvf`. **Niente è stato unito o pubblicato.**

## Fasi
| Fase | Stato |
|---|---|
| Analisi e inventario | fatto ([`ANALISI.md`](ANALISI.md)) |
| Architettura | fatto ([`ARCHITETTURA-IOS.md`](ARCHITETTURA-IOS.md)) |
| Motore (logica della PWA) | fatto e provato |
| Nucleo Swift | fatto e provato su Linux |
| Interfaccia SwiftUI, funzioni native | **scritta, mai compilata** (controllata solo la sintassi) |
| Progetto Xcode, icona, manifesto privacy, CI | scritti, mai eseguiti |
| Prove su simulatore/dispositivo, prestazioni reali, accessibilità | **da fare** |
| TestFlight / App Store | da fare, servono le tue decisioni |

## Prove eseguite (dicembre 2026)
| Prova | Risultato |
|---|---|
| `ios/engine`: `npm test` | 22 su 22 |
| `ios/engine`: `npm run test:parity` (contro la PWA in Chromium) | 16 identici, 0 diversi, 6 non rigiocabili |
| `ios/UltimateCore`: `swift test` (Linux) | 15 su 15 |
| `swiftc -parse` sui file dell'app | sintassi corretta (i tipi **non** sono verificati) |

### Tempi del motore (Node senza JIT, come un'app iOS; processore del server, **non un iPhone**)
| Partite sintetiche (24 mete) | 50 | 150 | 300 |
|---|---|---|---|
| Avvio | 0,5–1 s | 1,5–2,3 s | 3,4–4,5 s |
| Statistiche generali | 0,04 s | 0,9–1 s | 2 s |
| Tocco con salvataggio | 20 ms | 26 ms | 40–47 ms |

## Limiti noti e lavori successivi
1. Compilare su macOS e correggere ciò che emerge (probabile qualche errore di tipo).
2. Il motore gira sul filo principale: con molte partite spostarlo in secondo piano.
3. VoiceOver: i grafici hanno solo un'etichetta, senza i valori; le celle toccabili delle tabelle sono piccole.
4. Testi pensati per il sito (sezione «Da computer» dell'Aiuto).
5. Non fatti: notifiche, widget, Live Activity (la più utile: punteggio sul blocco schermo), comandi rapidi, iCloud, Face ID, link profondi; traduzioni (l'app è solo in italiano).
