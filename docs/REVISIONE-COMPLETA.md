# Revisione completa di Ultimate Stats

24 dicembre 2026 · app iPhone/iPad e web app, codice di `main` (174b23d). L'analisi qui sotto descrive l'app **prima** delle modifiche; che cosa è stato fatto dopo è nella tabella «Stato dei 28 punti», in fondo.

**Da dove viene ogni osservazione**
- 🧪 **provato**: l'ho eseguito e misurato (motore dell'app iOS o web app, con dati inventati)
- 👁 **visto**: nelle foto automatiche del simulatore iPhone e iPad (iOS 26)
- 📖 **letto**: ricavato dal codice, non eseguito

Nulla è stato provato su un iPhone o iPad vero. Che cosa resta da provare è alla fine della sezione F.

---

## A. Valutazione generale

**L'app è solida nei dati e veloce nella registrazione. I punti deboli sono gli errori di tocco a bordo campo, la scelta della linea e alcune statistiche che possono ingannare.**

### Punti forti
- **Statistiche corrette** 🧪. Ho ricalcolato da zero 3.200 valori dei giocatori (40 partite) e 180 valori di squadra (60 partite): nessuna differenza.
- **Pochi tocchi** 🧪. Difesa 2, goal 3, meta subita 1.
- **Dati al sicuro** 🧪. Chiudendo il motore a metà meta e riaprendolo, tutto è al suo posto. In 7.500 azioni casuali: nessun errore e nessun dato incoerente.
- **Regole di gioco che aiutano**: attacco o difesa si calcolano da soli, l'half scatta da solo, i tasti impossibili sono spenti e dicono perché.
- **Grafica riconoscibile e coerente** 👁, in chiaro e in scuro.

### Problemi principali
| # | Problema | Perché conta |
|---|---|---|
| 1 | Sull'iPhone manca la protezione dal doppio tocco che la web app ha | Un tocco doppio può registrare l'assist sbagliato senza avvisi |
| 2 | «Annulla» non si può annullare | Un tocco di troppo e l'evento è perso |
| 3 | I nomi cambiano posto a ogni meta | Il pollice non impara mai dove sono |
| 4 | Fra una meta e l'altra si vede circa una riga e mezza di giocatori | È il momento con meno tempo |
| 5 | Una partita pari non si può chiudere, e il time cap non esiste | Amichevoli e gironi restano «in corso» |
| 6 | Alcuni filtri dicono di valere per tutto, ma non è vero | Si leggono numeri sbagliati credendoli filtrati |
| 7 | L'etichetta di 💀 è una bestemmia | Finisce anche nei PDF per lo staff ed è un rischio con Apple |

### Priorità consigliate
Prima l'affidabilità del tocco e la correttezza di ciò che si legge (gruppo «alta», sezione G). Poi linee salvate e lettura rapida della partita. Le funzioni nuove solo dopo una partita vera registrata per intero.

---

## B. Analisi schermata per schermata

### 1. Partite (home)
- **Funziona**: partita in corso in evidenza, tasto «Crea partita» sempre in vista, guida in tre passi al primo avvio.
- **Problemi** 👁
  - La partita in corso compare due volte: in alto e nell'elenco. Era una scelta, perché l'elenco è l'unico posto con «Elimina».
  - Ogni partita occupa circa 190 punti: se ne vedono due o tre. Con 30 partite si scorre molto e non c'è ricerca.
  - Gli eventi vuoti mostrano «0 vinte · 0 perse».
- **Proposta**: schede più basse per le partite finite (nome, risultato e data su due righe); menu ⋯ sulla scheda in evidenza, così il doppione si può togliere; «Nessuna partita» negli eventi vuoti.

### 2. Nuova partita
- **Funziona**: categoria, formato e timeout si riempiono da soli dalla squadra o dall'evento.
- **Problema** 👁: il modulo è lungo quattro schermate. A bordo campo bastano avversario e squadra.
- **Proposta**: in alto solo avversario, squadra, evento e «si parte in»; il resto in una riga riassuntiva da aprire («Grass 7v7 · a 15 · 2 timeout»).

### 3. Scelta della linea (fra una meta e l'altra)
È la schermata più importante da migliorare.
- **Funziona**: linea consigliata per prima, «Stessa linea» e «Ultima linea in attacco/difesa»: due tocchi per ripartire 🧪.
- **Problemi**
  - Titolo, etichette e «Prossima meta» occupano oltre metà schermo. Sopra i tasti fissi resta **circa una riga e mezza di giocatori** 👁. Con 20 giocatori servono dieci righe.
  - Attacco/Difesa restano grandi anche quando sono già decisi e non si possono cambiare 👁.
  - Una linea nuova costa **8 tocchi** 🧪: non esistono linee salvate.
  - «1 su 1 mete»: il singolare manca nell'app iOS (`LiveView.swift:339` e `:373`), mentre nella web app è corretto 👁.
- **Proposta**: dalla seconda meta in poi una sola riga in alto («Meta 8 · Difesa · half»), poi subito i giocatori, più bassi e su tre colonne se i nomi lo permettono. Obiettivo: 14 giocatori visibili senza scorrere.

### 4. Meta in corso
- **Funziona**: quattro tasti grandi sotto il pollice, colori distinti, possesso scritto e colorato, «Annulla» dice che cosa annulla.
- **Problemi**
  - **Due tasti cambiano significato senza cambiare nome** 🧪. Con il disco agli avversari, «Turnover» registra subito il *loro* errore e «Goal» vale come Callahan.
  - Finché non si registra il pull tutto è bloccato 🧪. Se te lo perdi servono due tocchi («Non ricordo») mentre il gioco corre.
  - Il tipo di turnover è obbligatorio: toccando prima il nome non succede nulla e appare solo un suggerimento 🧪.
- **Proposta**: con il disco agli avversari i tasti si chiamano «Loro errore» e «Callahan»; durante il pull resta visibile un tasto piccolo «Salta pull»; il nome registra subito il turnover «da precisare» e il tipo si aggiunge dopo.

### 5. Fogli di scelta (chi ha segnato, assist, turnover, difesa)
- **Funziona**: si aprono dal basso, nomi grandi su due colonne, marcatore escluso dagli assist.
- **Problemi**
  - **L'ordine dei nomi è quello in cui li hai scelti per la linea** 🧪. Scegliendo 7, 1, 10, 2… il foglio mostra 7, 1, 10, 2… e alla meta dopo cambia tutto.
  - Il foglio dell'assist prende il posto di quello del marcatore nello stesso punto: con un doppio tocco si registra un assist a caso.
- **Proposta**: ordine fisso per numero di maglia, ovunque; breve pausa di sicurezza fra un foglio e l'altro.

### 6. Registrazione avanzata (passaggi sul campo)
- **Funziona**: campo leggibile, il ricevente si registra con un tocco, goal e assist si ricavano dai passaggi.
- **Limite** 👁: campo, nomi e tasti non stanno insieme sullo schermo di un iPhone, quindi si scorre fra un passaggio e l'altro.
- **Giudizio**: è adatta a una seconda persona o al video, non a chi allena da solo. Va detto così nella scelta della modalità.

### 7. Modifica di una meta
- **Funziona**: si cambia tutto, e una sequenza impossibile viene segnalata («passaggio senza avere il disco») 🧪.
- **Problema**: correggere il marcatore appena inserito costa **5 tocchi** 🧪 e un cambio di schermata.
- **Proposta**: dopo un goal, un avviso «Goal #1, assist #5 · Correggi» che riapre direttamente la scelta dei nomi: 3 tocchi.

### 8. Partita finita
- Banner del risultato, quattro numeri chiave e andamento: chiara e ben riuscita 👁. Manca solo una frase di lettura (sezione D).

### 9. Statistiche: Riepilogo, Analisi, Dettagli
- **Funziona**: le tre domande del Riepilogo («Come abbiamo attaccato?», «Come abbiamo difeso?», «Dove abbiamo perso efficienza?») sono un'ottima idea. Sotto ogni percentuale c'è il numero di casi.
- **Problemi**
  - Hold e Clean hold tornano in Riepilogo, Analisi e Dettagli 👁: tre posti per lo stesso numero.
  - «Dettagli» è lunga circa sei schermate in una partita e sette in Generali 👁.
  - La tabella giocatori ha 14 colonne: sul telefono se ne vedono quattro, e le più importanti (assist, +/−) restano fuori 👁.
- **Proposta**: colonne in ordine di utilità (Mete, +/−, Goal, Ass, TO, Dif, poi il resto); in Analisi togliere ciò che è già nel Riepilogo.

### 10. Generali
- **Problemi**
  - Tre riquadri di impostazioni prima del primo numero 👁.
  - Toccare un avversario **esclude le altre partite in modo permanente**: restano escluse anche dopo il riavvio 🧪. La scheda del giocatore conta allora meno partite, ma scrive ancora «Tutte le partite» e non avvisa 🧪.
  - I filtri non valgono ovunque (sezione F).
- **Proposta**: una sola riga in alto («5 partite · tutte · nessun filtro») che apre un foglio unico; il tocco su un avversario apre una pagina sua, senza cambiare la selezione.

### 11. Squadra e scheda giocatore
- **Funziona**: aggiunta rapida, ruoli e linee per squadra, calcolo del plus/minus spiegato riga per riga.
- **Problemi** 👁: la scheda mostra prima i filtri e poi il nome; il plus/minus viene prima di goal e assist; nella rosa l'ordine iniziale è «Inserimento», mentre il numero è più utile.

### 12. Impostazioni e aiuto
- «Modalità campo» in cima è la scelta giusta. «Dati salvati sul telefono» compare anche su iPad.
- «Come funziona» è completo ma lungo: serve a casa, non in partita.

### 13. iPad 👁
- La vista a due colonne con il recap a destra è utile.
- I tasti di gioco stanno al centro in basso: tenendo l'iPad con due mani, i pollici arrivano ai lati. Proposta: tasti ancorati a destra o a sinistra, a scelta.
- Durante la prima meta metà schermo è vuota: lì starebbero bene punteggio delle linee e numeri rapidi.

---

## C. Analisi delle funzionalità

### Tocchi per registrare 🧪
| Azione | Tocchi | Possibile |
|---|---|---|
| Meta subita | 1 | 1 |
| Errore avversario | 1 | 1 |
| Difesa | 2 | 2 |
| Pull | 2 | 2 |
| Goal con assist | 3 | 3 |
| Turnover | 3 | **2** (tipo facoltativo dopo) |
| Ripartire con la stessa linea | 2 | 2 |
| Linea nuova | 8 | **2** (linee salvate) |
| Correggere il marcatore | 5 | **3** |

### Efficaci: non toccare
Attacco/difesa automatici, half automatico, tipo di difesa già scelto, «Non ricordo», uomo/zona, timeout con motivo, continuous play, regole Mixed, importazione e PDF, copie automatiche.

### Da perfezionare
| Funzione | Problema | Proposta |
|---|---|---|
| **Annulla** | Non c'è ritorno. Ignora i timeout: dopo un timeout toglie l'inizio della meta 🧪 | «Ripristina» nell'avviso; annullare in ordine tutto ciò che si è fatto |
| **Termina partita** | Bloccata in parità 🧪 | «Chiudi in parità», con conferma |
| **Punteggio massimo** | Solo quello deciso all'inizio; nessun time cap | «Nuovo obiettivo» durante la partita |
| **Timeout** | Con due a squadra, il secondo nello stesso tempo è rifiutato 🧪 | Avvisare, non impedire (nota sotto) |
| **Backup** | Con una meta in corso la lascia fuori, ma dice solo «Backup pronto ✓» 🧪 | Dirlo nell'avviso o includerla |
| **⭐ / 💀** | Due tocchi, ma l'etichetta è una bestemmia | «Giocata da dimenticare» |

> **Timeout.** Il [confronto ufficiale WFDF 2025–2028](https://rules.wfdf.sport/wp-content/uploads/2026/03/WFDF-Rules-of-Ultimate-2025-2028-USAU-Comparison-v2.pdf) dice «2 timeouts for the game (A4.5)», senza citare un limite per tempo. Altre fonti trovate non concordano e non ho potuto aprire il testo completo del regolamento. Se il limite viene dai tuoi tornei, conviene tenerlo come avviso.

### Ridondanti
- Partita in corso mostrata due volte in home.
- Hold e Clean hold ripetuti nei tre livelli.
- «Questa meta» in alto e la matita accanto a ogni evento: due strade per la stessa correzione. Tenere la matita, spostare «Questa meta» nel menu ⋯.

### Presenti ma poco pratiche
- **Registrazione avanzata** per chi è solo.
- **Tabella completa sul telefono**: utile su iPad o nel PDF.
- **Vento**: interessante dopo, da non chiedere durante la partita.

---

## D. Nuove funzionalità proposte

### Durante la partita
| Funzione | Problema che risolve | Come funziona | Complessità |
|---|---|---|---|
| **Linee salvate** | Otto tocchi a linea nuova | Da Squadra si creano 2–6 linee con un nome («Attacco», «Zona»). Sopra i giocatori diventano tasti: un tocco le sceglie, poi si cambia chi serve | Media |
| **Chi è fresco** | Si gestisce la fatica a memoria | Al posto di «3 su 8 mete»: «fuori da 2» oppure «3 di fila», con colore solo oltre una soglia. I dati ci sono già | Bassa |
| **Numeri rapidi** | Oggi si cambia scheda e si perde il filo | Sotto i giocatori una riga chiusa: «Hold 5/7 · Break 2/6 · Turnover 9». Si apre senza lasciare la partita | Bassa |
| **Time cap** | Punteggio obiettivo sbagliato nei tornei | «Time cap»: propone il punteggio più alto + 1, modificabile. Vale anche per l'half | Media |
| **Conto alla rovescia** | Il tempo di timeout si tiene a occhio | Dopo un timeout parte un conto visibile, con vibrazione alla fine. Durata impostabile | Bassa |

### Dopo la partita
| Funzione | Problema che risolve | Come funziona | Complessità |
|---|---|---|---|
| **In breve** | Molti numeri, nessuna sintesi | Tre o quattro frasi solo di fatti: «9 turnover su 15 sono errori di lancio», «Break solo nel secondo tempo». Nessun giudizio, e nessuna frase sotto un numero minimo di casi | Media |
| **Squadra con il giocatore in campo** | Il plus/minus premia chi tocca il disco, non chi fa vincere le mete | Due colonne: hold e break con lui in campo, accanto alla media di squadra. Prova sui dati inventati: squadra 30/39 in attacco, una giocatrice 24/31 🧪 | Bassa |
| **Confronto fra due partite** | Oggi si va avanti e indietro | Si scelgono due partite o due eventi: gli stessi otto numeri affiancati | Media |
| **Andamento di un giocatore** | Si vede il totale, non se migliora | Nella scheda, un grafico per partita di plus/minus e turnover | Bassa |
| **Immagine per lo staff** | Il PDF è lungo per una chat | Un'immagine con risultato, quattro numeri e i migliori tre. Il PDF resta | Bassa |

### Che cosa sconsiglio
- **Statistiche sui singoli avversari**: raddoppiano i tocchi.
- **Tasti di registrazione sul blocco schermo o su Apple Watch**: troppo facile toccarli per errore.
- **Consigli tattici automatici**: con 15–20 mete a partita i numeri sono troppo pochi.
- **Chat, calendario, presenze**: li fanno già altre app.

---

## E. Analisi UI/UX e iOS

### Grafica
Lo stile va mantenuto: verde e lime, schede chiare, numeri grandi. È sportivo e professionale. Restano da rifinire:
- **Titoli diversi** 👁: grandi in Partite e Impostazioni, piccoli in Generali. È voluto (sotto ci sono i livelli fissi), ma passando da una scheda all'altra il titolo salta.
- **Due colori per «selezionato»** 👁: nero nei selettori, verde nelle liste. È una scelta già registrata: la lascerei.
- **Testo piccolo** 👁: ruolo e mete giocate sotto i nomi sono a 12,5 punti. Al sole si leggono male, e proprio lì serve l'informazione sulla fatica.
- **La parola «meta»** indica sia il punto giocato sia la zona («In meta»). Nel turnover meglio «Zona di meta».

### Che cosa è già nativo
Schede, fogli, menu, gesto per tornare indietro, scorrimento per eliminare, vibrazioni, tema scuro, testo ingrandito, schermo sempre acceso, Live Activity, Face ID, promemoria, iCloud.

### Che cosa migliorare
| Aspetto | Situazione | Proposta |
|---|---|---|
| **Orizzontale su iPhone** | È permesso, ma i tasti fissi occupano circa 200 punti su 390: resta pochissimo spazio 📖 | Solo verticale su iPhone; tutte le direzioni su iPad |
| **VoiceOver** | I grafici hanno un'etichetta ma non i valori 📖 | Riassunto a parole di ogni grafico |
| **Vibrazioni** | Goal e meta subita usano lo stesso segnale forte 📖; mai sentite su un telefono | Due vibrazioni diverse: si capisce che cosa si è registrato senza guardare |
| **Avviso dopo un evento** | «Meta subita» chiude la meta senza avvisi 🧪 | Avviso breve con «Annulla» |

### Fattibile subito
Tutte le proposte alte e medie della sezione G: l'interfaccia è SwiftUI e la logica è condivisa con la web app.

### Richiede lavoro nativo o di architettura
| Idea | Che cosa serve |
|---|---|
| Widget nella Home con l'ultima partita | Archivio condiviso fra app e widget |
| «Apri la partita in corso» da Siri o dal tasto Azione | App Intents: contenuto, utile |
| Condivisione in tempo reale con lo staff | Condivisione iCloud o un server: grande, da valutare solo se richiesta |
| Aggiornamento di un dispositivo chiuso | Notifiche silenziose di iCloud |

---

## F. Analisi tecnica

### Organizzazione
Una sola fonte per regole e statistiche (moduli JavaScript), usata dalla web app e, in JavaScriptCore, dall'app iOS. È la scelta giusta: niente numeri diversi fra le due. Il costo è che molti moduli hanno righe lunghissime (fino a 4.924 caratteri), difficili da leggere e da correggere.

### Difetti confermati 🧪
1. **Doppio tocco non protetto su iOS.** Dopo un cambio di schermata la web app ignora i tocchi per 260 ms, ma solo quelli «veri» (`33-gestore-click.js:42`). Il ponte iOS li dichiara tutti non veri (`bridge.js:87`), quindi la protezione non scatta. Provato sul motore: il secondo tocco immediato registra l'assist. Le conferme di eliminazione hanno una protezione propria, che funziona.
2. **Filtri incoerenti.** Con «2° half» la pagina passa da 80 a 12 mete e dichiara «I filtri valgono per tutte le statistiche». Ma «Per avversario», «Per evento» e «Andamento partite» restano identici (`18-vista-andamento.js`, `19-vista-generali.js`).
3. **Esclusioni permanenti e non segnalate** (sezione B, punto 10).
4. **Ricalcolo continuo su iOS.** Due timer (uno da 1 secondo, uno da 0,9) svegliano l'app **circa due volte al secondo**, e ogni volta si ricalcola tutta la schermata sul filo principale. In home e in partita, inoltre, una volta al secondo la schermata si ridisegna per un cronometro che iOS già muove da solo.

   | Schermata | 15 partite | 60 partite |
   |---|---|---|
   | Partite | 4 ms | 15 ms |
   | Partita dal vivo | 15 ms | 16 ms |
   | Generali · Dettagli | 16 ms | 49 ms |

   Tempi per ogni risveglio, sul server e senza compilazione veloce: **non sono tempi di un iPhone**. Lo spreco però c'è: batteria, e possibili scatti nello scorrimento.
5. **«Annulla» e timeout** (sezione C).
6. **Backup senza la meta in corso**, senza dirlo.

### Prestazioni con molti dati 🧪
| | 30 partite | 100 partite |
|---|---|---|
| Avvio | 0,6 s | 1,5 s |
| Generali · Dettagli | 0,07 s | 0,18 s |
| Tocco su un giocatore | 22 ms | 37 ms |

Per una o due stagioni va bene. Oltre le 150 partite converrà spostare il motore fuori dal filo principale.

### Sincronizzazione
Le prove automatiche coprono conflitti, eliminazioni, assenza di rete e versioni diverse, e passano. Se due dispositivi modificano **la stessa partita**, l'app chiede quale tenere: nulla si perde, ma due persone non possono registrare insieme. Va scritto nell'aiuto.

### Prove eseguite oggi
| Prova | Esito |
|---|---|
| Unitarie della web app | 487 superate, 0 fallite, 3 saltate |
| Scenari completi nel browser | tutti identici; 193 azioni su 198 coperte |
| Accessibilità | 77 su 77 |
| Sicurezza | superata |
| Barra delle schede | 37 su 37 |
| Prove «iPhone», in Chromium | 37 su 37 (con il motore di Safari non eseguite: qui non è installato) |
| Motore iOS | 34 su 34 |
| Azioni casuali sul motore iOS | 7.500, nessun errore |

**Trappola**: `npm run test:unit` da solo prova la vecchia versione originale e mostra 24 errori che non riguardano l'app. Serve `APP_TARGET=app`.

### Mai verificato su dispositivi veri
iCloud fra due dispositivi, Face ID, promemoria, punteggio sul blocco schermo, vibrazioni, lettura al sole, uso con una mano, batteria in una giornata di torneo, comportamento su iOS 27. Il doppio tocco è dimostrato nel motore: quanto spesso capiti con il dito va visto sul telefono.

---

## G. Piano di miglioramento prioritizzato

### Priorità alta
| # | Intervento | Beneficio | Complessità | Rischi e dipendenze |
|---|---|---|---|---|
| 1 | **Protezione dal doppio tocco su iOS** | Niente assist sbagliati in silenzio | Bassa | Non deve rallentare chi tocca veloce: solo dopo un cambio di foglio |
| 2 | **Ordine fisso dei giocatori** per numero | Il pollice impara le posizioni | Bassa | Nessuno sui dati |
| 3 | **Ripristina dopo Annulla**, timeout compresi | Nessun evento perso | Media | Tocca le regole: servono prove dedicate |
| 4 | **Nome neutro per 💀** in tabelle, PDF, testo | PDF presentabili; meno rischio in revisione Apple | Bassa | Scegliere il nome |
| 5 | **Filtri ed esclusioni coerenti** | I numeri sono quelli che si credono | Media | Alcune prove automatiche andranno aggiornate |
| 6 | **Scelta della linea compatta** | 14 giocatori visibili subito | Media | Provare con testo grande e Mixed |
| 7 | **«Loro errore» e «Callahan»** con il disco agli avversari | Il tasto dice ciò che fa | Bassa | Aggiornare l'aiuto |
| 8 | **Chiudere in parità** | Amichevoli e gironi entrano nelle statistiche | Media | Vinte/perse diventano vinte/pari/perse ovunque |
| 9 | **Meno ricalcoli su iOS** | Batteria e scorrimento fluido | Bassa | Verificare avvisi e sincronizzazione |
| 10 | **Prova su iPhone in una partita vera** | Scopre ciò che qui non si vede | Bassa, ma serve il tuo tempo | Richiede l'invio a TestFlight |

### Priorità media
| # | Intervento | Beneficio | Complessità | Rischi e dipendenze |
|---|---|---|---|---|
| 11 | Linee salvate | Da 8 a 2 tocchi | Media | Dopo il punto 6; nuovo dato da sincronizzare |
| 12 | Turnover in due tocchi | Meno tempo a testa bassa | Media | Statistiche con tipo «da precisare» |
| 13 | Time cap e nuovo obiettivo | Punteggio giusto nei tornei | Media | Dopo il punto 8 |
| 14 | Chi è fresco, numeri rapidi | Decisioni senza cambiare schermata | Bassa | Dopo il punto 6, per lo spazio |
| 15 | Correzione rapida dopo il goal | Da 5 a 3 tocchi | Bassa | Insieme al punto 3 |
| 16 | «Salta pull» | Non si resta indietro sul gioco | Bassa | Nessuno |
| 17 | Hold e break con il giocatore in campo | Mostra chi incide senza toccare il disco | Bassa | Minimo di mete per non ingannare |
| 18 | «In breve» e colonne riordinate | Si capisce la partita in dieci secondi | Media | Solo fatti, mai giudizi |
| 19 | Backup che dichiara la meta in corso | Nessuna sorpresa | Bassa | Nessuno |
| 20 | Timeout: avvisare invece di impedire | Si registra ciò che è successo | Bassa | Decidere la regola |

### Priorità bassa
| # | Intervento | Beneficio | Complessità | Rischi e dipendenze |
|---|---|---|---|---|
| 21 | iPhone solo verticale; tasti laterali su iPad | Uso più comodo | Bassa | Nessuno |
| 22 | Home e «Nuova partita» più compatte | Meno scorrimento | Media | Dopo le schermate di gioco |
| 23 | Conto alla rovescia, andamento giocatore, immagine per lo staff | Comodità | Bassa | Uno alla volta |
| 24 | Confronto fra due partite | Preparare gli avversari | Media | Dopo il punto 5 |
| 25 | Valori dei grafici per VoiceOver | Accessibilità | Media | Nessuno |
| 26 | Singolare «1 su 1 meta», «telefono» su iPad, «Zona di meta» | Cura | Bassa | Nessuno |
| 27 | Comando `test:unit` sull'app vera; righe lunghe da spezzare | Manutenzione più sicura | Bassa / media | Spezzare le righe solo dove si lavora |
| 28 | Widget Home e Siri | Accesso rapido | Alta | Lavoro nativo |

### Ordine consigliato
1. **Primo giro**: punti 1, 2, 4, 7, 9 e 26. Interventi piccoli, a basso rischio, che si sentono subito.
2. **Secondo giro**: punti 3, 5, 6 e 8. Toccano regole e statistiche, con prove dedicate.
3. **Prova in partita** (punto 10), poi si decide il resto con quello che hai notato.

### Decisioni che spettano a te
- Il nome al posto dell'etichetta di 💀.
- Se il pareggio deve contare come «pari» nel bilancio o restare fuori.
- Se il limite di un timeout per tempo è una regola dei tuoi tornei.

---

## Stato dei 28 punti (24 dicembre 2026)

Fatto sul ramo di lavoro, **non pubblicato e non inviato a TestFlight**.

| Punti | Stato |
|---|---|
| 1–9, 11–20, 22–27 | ✅ fatti nella web app e nell'app iOS |
| 21 | ✅ fatto nell'app iOS; aspetto su iPad in orizzontale da provare su un iPad vero |
| 10 | ⏳ prova su iPhone in partita: serve prima l'invio a TestFlight |
| 28 | ◐ Siri, Spotlight e tasto Azione: «Apri la partita in corso» e «Nuova partita». **Widget nella Home: non fatto**, perché serve un gruppo di app (App Group) da registrare nel portale Apple e da aggiungere alla firma |

**Decisioni prese con le proposte di questo documento** (si cambiano facilmente): 💀 si chiama «Giocata da dimenticare»; il pareggio conta come «pari»; oltre il numero di timeout l'app registra e avvisa.

**In più, su richiesta:** il numero di timeout per squadra (0–9) si cambia dalla schermata della partita.
