# App iOS · Avanzamento

La **nuova grafica** e i **28 punti della revisione** (tranne prova in partita e widget) sono in `main`. Su TestFlight c’è la versione **1.0.0 (6.1)**, inviata il 24 dicembre 2026 da `main` (commit `91c869c`).

## Stato
| Fase | Stato |
|---|---|
| Analisi, architettura, motore, nucleo Swift | fatti e provati |
| App, widget e prove di interfaccia con Xcode 27 | **compilano** (per dispositivi e per simulatore) |
| Nuova grafica di tutte le schermate | fatta; 56 stati fotografati su iPhone e iPad, chiari e scuri, con dati inventati |
| Percorso nelle schermate (iPhone, simulatore) | **superato** con la nuova grafica su iOS 26: squadra, partita, linea, meta, goal, impostazioni, statistiche. Su iOS 27 **non verificato**: quel simulatore sommerge i Mac di GitHub e l'app non riesce ad aprirsi |
| Punteggio sul blocco schermo | visto nel simulatore nella Dynamic Island, chiusa e aperta; **sulla schermata di blocco mai visto** |
| iCloud, Face ID, notifiche | scritti; **mai provati su un dispositivo** |
| iPad | aspetto visto nelle foto (iOS 26); gesti **non provati** |
| TestFlight | ultimo invio riuscito il 24 dicembre 2026, versione 1.0.0 (6.1), con Xcode 27; la nuova versione **non è ancora stata provata** su un dispositivo |

## Prove eseguite (24 dicembre 2026)
| Prova | Risultato |
|---|---|
| `ios/engine`: `npm test` | 39 su 39 |
| `ios/engine`: `npm run test:parity` (contro la PWA in Chromium) | 16 identici, 0 diversi, 6 non rigiocabili |
| `ios/UltimateCore`: `swift test` | 24 prove: 23 superate, 1 saltata (Linux) |
| Xcode 27: compilazione Release e per il simulatore | superate |
| Foto di ogni schermata (Xcode 26, iOS 26) | 58 stati su iPhone e iPad, chiari e scuri, più iPad in orizzontale e immagine per la chat: nessuna schermata senza risposta |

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
3. VoiceOver: i grafici ora leggono i valori (da provare sul dispositivo); le celle toccabili delle tabelle sono piccole.
4. Widget nella Home: serve un App Group registrato nel portale Apple.
5. iCloud senza notifiche silenziose: un dispositivo chiuso si aggiorna quando lo riapri. Il punteggio sul blocco schermo si aggiorna solo dal dispositivo su cui usi l'app.
6. Non fatti: widget nella schermata Home, comandi rapidi, link profondi; traduzioni (l'app è solo in italiano).

## Colori, guida della linea, iPhone di lato, blocco schermo (branch `claude/kind-carson-daixvf`, non ancora in TestFlight)
- **iPhone in orizzontale**: tutte le schermate; in partita guida e tasti stanno a destra (`LiveView`, `short`), le tabelle mostrano più colonne. In verticale una tabella che non ci sta lo dice («Gira il telefono per vedere più colonne»).
- **Tabellone unico** (`ios/App/Shared/LiveScoreViews.swift`) per blocco schermo, Dynamic Island e partita in corso in «Partite». Lime = disco nostro o noi avanti, corallo = loro. Mostra ultima meta, obiettivo e conto del timeout.
- **Guida sopra «Inizia meta»**: attacco o difesa, posti pieni e vuoti, scorciatoie alle altre linee, nomi a linea completa.
- **Tasti**: tre altezze (56, 46, 40) in `Metric`, sempre a capsula.
- Le foto automatiche comprendono l'iPhone di lato (`lato-scuro-*`) e il tabellone in quattro momenti (`blocco-schermo.png`): sono disegni dell'app nel simulatore, **non** la vera schermata di blocco.

## Revisione rigorosa (branch `claude/kind-carson-daixvf`, non ancora in TestFlight)
Corretti nell'app: legenda «Hold/Break» con i colori, testi a capo, mappe di calore nel riassunto, sezione scelta sempre visibile nelle righe che scorrono, aree di tocco da 44 punti, file illeggibile che ferma l'avvio (`UnreadableFile`), conto del timeout che si chiude con «Annulla» o alla ripresa, copie automatiche più leggere con archivi grandi. Dettagli in `docs/REGISTRO-PASSI.md`.
Poi: nei fogli larghi dell'iPad i nomi stanno su tre colonne (così «Annulla» si vede senza scorrere); un tocco sull'avviso in alto lo chiude; «Annulla» corretto dopo una meta scartata con un timeout. «Nuova partita» e «Apri la partita in corso» (Siri, Spotlight, tasto Azione) ora funzionano da qualunque schermata: prima, durante una partita, il primo tornava solo all'elenco (il secondo comando veniva preso per un doppio tocco), e con una scheda giocatore o il modulo «Nuova partita» aperti non si arrivava. Ora decide il motore (`shortcut` in `bridge.js`). Se si rinomina la partita in corso, il nome cambia anche sul blocco schermo (prima restava quello vecchio).

## Presentazione dei dati (branch `claude/kind-carson-daixvf`, non ancora in TestFlight)
- Stessa disposizione del sito su quattro livelli (`docs/PRESENTAZIONE-DATI.md`). Il motore consegna blocchi nuovi: barra divisa (`split`), barre ordinate (`bars`), conto del plus/minus (`equation`), mete che si aprono; li disegnano `BlocksView.swift` e `BlockParts.swift` con i colori di `Palette.bar`.
- «Completa» è un foglio nativo: un tocco per il tipo, uno per il dove, e passa da solo al turnover seguente.
- Le tabelle dei giocatori stanno nello schermo in verticale: le colonne si scelgono a gruppi e, se serve, si avvicinano (`values(gap:)` in `BlockParts.swift`). Viste sulle foto: prima `+/−` restava fuori.
- Il testo in grassetto con un colore suo lo tiene (`runsText`): in un `Text` di SwiftUI vince il primo colore applicato, e quello del grassetto copriva gli altri (legenda dell'andamento bianca).

## Pulsanti, formati e velocità (branch `claude/kind-carson-daixvf`, non ancora in TestFlight)
- Corretto: «Ricostruzione della meta» non si apriva se un passo non aveva l'orario. I «−/+» della partita dal vivo si spengono al limite, come sul sito.
- `giro.test.mjs`: percorsi a caso che confrontano ogni comando dell'app con il sito, provano «Annulla»/«Ripristina» e la riapertura dell'app.
- Motore più veloce nelle statistiche (calcoli ripetuti una volta sola per schermata). Misurato in Node senza JIT, **non** su un iPhone vero.

## Salvataggio, coerenza e testi (branch `claude/kind-carson-daixvf`, non ancora in TestFlight)
- «Salvataggio» ha una frase sola per situazione, con le parole di iCloud (`cloud.js`), e «Sincronizza ora» si può sempre premere. Quando la rete torna l'account iCloud si ricontrolla da solo (`AppModel`).
- `StepperRow` anche nella partita dal vivo: nel motore `limit` e `steps` sono blocchi `StepperBlock` (etichetta, valore, meno, più).
- Le schede non selezionate dichiarano già il titolo grande: se compariva dopo, iOS lo mostrava ridotto.
- In «Modifica meta» il tasto «Modifica» accanto ad «Azioni» non c'è più: su iPhone «Elimina» si vede sempre.
- Foto: 7 stati nuovi (`home-icloud`, `impostazioni-icloud`, `impostazioni-icloud-errore`, `salvataggio-copie`, `-ripristina`, `-dettagli`, `-importa`), 74 in tutto.
