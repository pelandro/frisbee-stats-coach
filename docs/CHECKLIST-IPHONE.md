# Checklist su iPhone reale

Indirizzo dell'app: **https://frisbee-stats-coach.ale-spiritigliozzi.workers.dev** (apri con Safari).

Da eseguire insieme nella **Fase 4**, con l'app installata dalla schermata Home (non da Safari). Segnare ✅/❌ e annotare iOS e modello.

## Salvataggio file (Fase 2)
- [ ] Impostazioni → **Scarica backup**: si apre il foglio di condivisione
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
- [ ] B4 **Schermo sempre acceso** (`31c-schermo-acceso.js`, Screen Wake Lock): apro una partita in corso e lascio il telefono fermo oltre il tempo di blocco automatico: lo schermo **resta acceso**; torno alle Partite o la finisco: dopo il solito tempo si spegne di nuovo. **Da verificare con l'app installata:** su iOS la funzione nelle app dalla schermata Home è affidabile solo da iOS 18.4; con versioni precedenti può non funzionare (l'app non dà errori, semplicemente lo schermo si spegne come prima)
- [ ] B4b Impostazioni → Aspetto → «Schermo sempre acceso in partita»: se lo spengo, lo schermo si spegne come prima; l'impostazione resta su questo telefono (non si sincronizza e non è nel backup)
- [ ] Statistiche (Riepilogo/Analisi/Giocatori/Mete): **scorro il dito di lato** sul contenuto e il livello cambia (verso sinistra = successivo, verso destra = precedente); non cambia se parto dal bordo dello schermo, da un grafico, da una tabella che scorre di lato o con un foglio aperto; il gesto «indietro» di iOS dal bordo sinistro funziona ancora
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

## Salvataggio affidabile (Fase 3)
Prima chiudi e riapri l'app **due volte** (la versione nuova si scarica alla prima riapertura e parte alla seconda). Usa dati di prova, non quelli veri.
- [ ] Impostazioni → card **Salvataggio**: in alto una frase sola («Tutto salvato su questo dispositivo · L’app salva da sola a ogni tocco»), poi «In archivio · N partite · N giocatori», un tasto (**Salva ora**) e l'elenco **Scarica backup**, **Importa backup / PDF**, **Copie automatiche**, **Dettagli**, ognuno con a che cosa serve
- [ ] **Dettagli**: se dopo «Memoria del dispositivo · funziona» c'è «non viene svuotata da sola», l'iPhone ha concesso l'archiviazione persistente (se non compare non è un errore)
- [ ] **Scarica backup** → «Salva su File» → torna nell'app: sotto «Scarica backup» ora c'è «Ultimo: oggi alle …» (prima «Mai fatto…»)
- [ ] **Importa backup / PDF** → scelgo il backup appena salvato → compare **«Importare il backup?»** con i conteggi → **Unisci** → «Partite già presenti: nessuna importata.»
- [ ] Aggiungo un giocatore di prova, poi **Copie automatiche** → tocco «Inizio sessione» → «Ripristina»: il giocatore sparisce; riapro l'elenco: c'è «Prima di un ripristino» → lo ripristino e il giocatore ritorna
- [ ] Importo di nuovo il backup → **Ripristina tutto**: i dati tornano quelli del file e nell'elenco c'è «Prima di un'importazione»
- [ ] Chiudo l'app dal selettore, la riapro: nessun avviso, i dati ci sono
- [ ] (facoltativo) modalità aereo: tutto quanto sopra funziona anche senza rete

## Scheda Impostazioni (4ª scheda della barra in basso)
- [ ] La barra in basso ha **quattro** schede: Partite · Generali · Squadra · **Impostazioni** (icona a ingranaggio); «Impostazioni» è scritto per intero e non è tagliato
- [ ] Impostazioni: ci sono le card **Aspetto** (effetto vetro) e **Salvataggio**; nella scheda **Squadra** restano solo Squadre e Rosa
- [ ] Chiudo l'app dal selettore mentre sono in Impostazioni e la riapro: si riapre lì

## Barra delle schede: premi e trascina
- [ ] Tengo il dito su una scheda e lo faccio scorrere verso un'altra: il **vetro si ingrandisce** e mi **segue**; l'icona sotto il dito diventa verde
- [ ] Alzo il dito: l'app va sulla scheda scelta e il vetro si assesta con il rimbalzo
- [ ] Alzo il dito tornando sulla scheda di partenza: non cambia niente e il vetro torna al suo posto
- [ ] Un tocco normale su una scheda funziona come prima (il vetro scivola e si allunga)
- [ ] Mentre trascino la pagina non scorre; nessuna selezione di testo né menu di sistema sulla barra
- [ ] Con **Riduci movimento** attivo (Impostazioni iOS → Accessibilità → Movimento) niente rimbalzo né allungamento, ma il trascinamento funziona

## Vetro liquido: barra delle schede, pannelli, avviso, menu, intestazioni, controlli e pulsanti principali (iPhone **e** Android)
Il comportamento e la geometria ora si provano con **Playwright WebKit** (`npm run test:iphone`), ma la **resa del vetro no**: WebKit su Linux non disegna la sfocatura, e non è Safari su iPhone. Il livello «css» è stato visto solo in Chromium. Va visto a occhio.
- [ ] **iPhone:** la barra sembra vetro: il contenuto dietro (liste, tabelle, grafici scorrendo) si vede **sfocato e più saturo**, con un filo di luce sul bordo alto e sulle curve, un leggero bagliore in alto a sinistra e un'ombra morbida; scorrendo la pagina niente scatti né sfarfallii
- [ ] **iPhone:** nessun alone, bordo spezzato o rettangolo diverso attorno alla barra; le icone e le scritte restano leggibili sia su fondo chiaro sia su fondo scuro dietro la barra
- [ ] **iPhone:** tema chiaro e scuro (Impostazioni iOS → Schermo) e **slider «Effetto vetro»** in Impostazioni: la barra cambia di conseguenza
- [ ] **iPhone:** Impostazioni iOS → Accessibilità → Schermo e dimensioni testo → **Riduci trasparenza**: la barra diventa piena e leggibile (anche con l'app già aperta, rientrando); **Aumenta contrasto**: bordo più marcato
- [ ] **iPhone in orizzontale** (con tacca): la barra non arriva sotto la tacca né agli angoli arrotondati
- [ ] **iPhone:** «premi e trascina», scorrimento della barra che si rimpicciolisce e passaggio fra le schede: ancora fluidi, come prima
- [ ] **Android (Chrome, app installata):** oltre a quanto sopra, ai **bordi della barra** il fondo appare **deviato come da una lente**, con una leggera frangia di colore; niente rettangolo o bande diverse dal vetro; la barra che si rimpicciolisce scorrendo e il trascinamento restano fluidi
- [ ] **Android:** con «Rimuovi animazioni»/risparmio energetico attivi la barra resta leggibile; telefono lento o sotto stress: se scatta, dimmelo (si può passare al livello senza rifrazione)
- [ ] **Pannelli dal basso** (es. «Come funziona» dentro una partita, la scelta del giocatore dopo un Callahan, i fogli di conferma): vetro con bordo luminoso e un leggero riflesso in alto a sinistra; il **testo si legge bene** sia in chiaro sia in scuro; il pannello compare e scende fluido, senza scatti
- [ ] **Avviso** («Partita salvata»…) e **menu contestuale** (tieni premuto su una partita, o tocca «···»): stesso vetro, leggibili sopra liste e carte colorate
- [ ] **Intestazione in alto** e **pulsante indietro** (tondo): la lista che scorre sotto si vede sfocata; il pulsante ha un filo di luce; nessuno sfarfallio scorrendo
- [ ] **Reattività**: registro goal, turnover e difese di fila: ogni tasto risponde subito (pressione visibile), nessuna onda a schermo intero, la targhetta «Disco nostro / avversario» cambia e pulsa, il punteggio scorre in breve; i selettori si aprono subito e non perdono tocchi se ne faccio due di fila
- [ ] **Modalità campo** (Impostazioni → Aspetto): «Trasparenze e animazioni: Ridotte» → niente vetro né movimenti; «Contrasto: Alto» → leggibile sotto il sole, pulsanti più grandi; entrambe valgono solo su questo telefono e restano dopo la chiusura dell'app
- [ ] **Statistiche su quattro livelli**: aprendo *Statistiche* compare il **Riepilogo** (mete in attacco e in difesa divise per esito, andamento, turnover, i migliori, i due half); la riga **Filtri** si apre per cambiare periodo e contesto e ha «Togli»; **Analisi** ha Attacco · Difesa · Turnover · Zona · Passaggi e mostra una sezione alla volta; **Giocatori** ha Tabella · Confronto · Linee e i gruppi di colonne; **Mete** ha una riga per meta che si apre con un tocco; in Generali l'ultima voce è **Storico**. Aprendo e chiudendo la pagina non salta
- [ ] **Pulsanti principali** («Crea partita», «Goal», «Pull»): riflesso in alto a sinistra e filo luminoso, stessi colori e stesse misure di prima; i pulsanti disattivati restano come prima
- [ ] **Tabelle, statistiche, grafici e righe** NON sono cambiati e restano leggibili
- [ ] **Aiuto per le prove:** aggiungendo all'indirizzo `?vetro=css`, `?vetro=refract` o `?vetro=solid` si forza un livello (in Safari `refract` viene ignorato); la versione dell'app è in Impostazioni → Salvataggio

### Liquid Glass più vicino a iOS (barra adattiva, bordi di scorrimento) — da vedere su iPhone vero
- [ ] **Barra delle schede in tema chiaro:** è **vetro chiaro** (non più la pillola scura); la scheda attiva ha icona e scritta **verdi** su una capsula grigia trasparente, senza alone verde; le altre sono grigio scuro e si leggono bene, anche sopra carte colorate o foto che scorrono sotto
- [ ] **Barra in tema scuro:** vetro scuro, scritte bianche attenuate, attiva in verde chiaro; nessun bordo bianco troppo acceso
- [ ] **Sfocatura vera:** in Safari e nell'app installata, scorrendo una lista il contenuto dietro la barra, il foglio dal basso e l'intestazione si vede **sfocato** (nelle prove automatiche non si può vedere)
- [ ] **Bordo basso:** scorrendo, il contenuto sfuma prima di arrivare sotto la barra (fascia di circa 90 px più l'indicatore Home); non copre testi utili quando si è in fondo alla pagina e non blocca i tocchi; con contrasto alto non c'è
- [ ] **Intestazioni ferme in alto** (Statistiche, Squadra…): il contenuto che passa sotto si legge come «sotto», senza testo sovrapposto leggibile a metà
- [ ] **Safari con barra degli indirizzi visibile e nascosta** (scorrendo): la barra delle schede resta sopra l'indicatore Home e non salta; con la barra di Safari in basso non si sovrappongono
- [ ] **App installata (Aggiungi a Home):** in alto la barra di stato non copre il titolo (l'app usa lo stile «default»: si suppone che il contenuto parta sotto la barra di stato; se così non fosse, dimmelo); in basso stessa distanza dall'indicatore Home
- [ ] **Tastiera aperta** (nome giocatore, note): la barra delle schede non resta a metà schermo sopra la tastiera e il campo resta visibile
- [ ] **Orizzontale** (tacca a sinistra e a destra): barra e contenuto dentro i margini, nessun angolo tagliato; tornando in verticale tutto torna al suo posto
- [ ] **Riduci trasparenza / Aumenta contrasto / Riduci movimento** di iOS: barra piena e leggibile, niente animazioni di passaggio fra schede
- [ ] **Fluidità** su un iPhone non recente: scorrimento lungo in Statistiche → Mete senza scatti con barra e bordi sfumati

## Moduli ES (Fase 7) — da fare con la versione nuova (versione `a43ae570`), prima di considerarla definitiva
Chiudi e riapri l'app **due volte** (la versione nuova si scarica alla prima riapertura e parte alla seconda). Serve un backup recente (**Scarica backup**) prima di cominciare. Non togliere l'icona dalla Home: cancellerebbe i dati.
- [ ] Impostazioni, in fondo: «Versione N (xxxxxxxx)» è **cambiata** rispetto a prima
- [ ] L'app **si apre** (non resta bianca o ferma sul fondo verde) e mostra i tuoi dati: partite, giocatori, statistiche uguali a prima
- [ ] Apro una partita, registro un'azione (es. un goal), Annulla: funziona
- [ ] Tema chiaro/scuro, rotazione e barra in basso come prima (nessuna differenza di aspetto)
- [ ] **Modalità aereo**, chiudo l'app dal selettore e la riapro: si apre e i dati ci sono (è la prova che tutti i file dei moduli sono nella copia offline)
- [ ] **Scarica backup** e **Importa** (Unisci) funzionano come prima
- [ ] Se hai la sincronizzazione: «☁ Salvato online» e una modifica arriva sull'altro dispositivo
- [ ] Se qualcosa non va: dimmelo con una schermata; si torna alla versione precedente (ultima versione classica: commit `b33a221`, si ripubblica da lì con `npm run publish:pages`)

## Sincronizzazione online (Fase 6) — da fare dopo aver seguito `docs/SUPABASE-GUIDA.md`
Servono **due dispositivi** (ad esempio iPhone e un altro telefono o il computer) o, in alternativa, l'iPhone con l'app installata e Safari. Usa dati di prova.
- [ ] Impostazioni → Salvataggio: compare **«Accedi per sincronizzare»**
- [ ] Scrivo **email e password** (quelle create su Supabase) → Accedi → «Accesso eseguito»; con la password sbagliata compare «Email o password errate» e il campo si svuota
- [ ] L'iPhone propone di salvare la password; sul secondo dispositivo la propone da solo
- [ ] Nella card: «Tutto salvato · Su questo dispositivo e online · ultima sincronizzazione oggi alle …»; in cima alle Partite «☁ Tutto salvato, anche online»
- [ ] Aggiungo un giocatore: per un attimo «1 modifica sta per partire», poi torna «Tutto salvato»; sull'**altro dispositivo** (stessa email) compaiono i dati
- [ ] Modifico una partita sul secondo dispositivo → sul primo **Sincronizza ora** (o riapro l'app) → la modifica arriva
- [ ] **Elimino** una partita su un dispositivo → sull'altro sparisce dopo la sincronizzazione
- [ ] **Modalità aereo**: modifico qualcosa → la card dice «Salvato su questo dispositivo · Senza rete: 1 modifica parte da sola appena torna la connessione» (grigio, non un allarme); tolgo la modalità aereo → parte da sola
- [ ] Un dispositivo con dati propri che accede per la prima volta: compare la scelta («Collegare i dati a questo account?» se online è vuoto, «Collegare i dati online?» se ci sono già dati) e **non parte niente** finché non scelgo → **Collega / Unisci**
- [ ] **Più account sullo stesso telefono**: con l'account A collegato, «Aggiungi o cambia account» → accedo con B → i dati di A **non** compaiono su B (archivio vuoto o quello online di B), nessuna scelta da fare; in Impostazioni → Salvataggio compare «Account su questo dispositivo» con A e «Passa a» → torno ad A con i suoi dati; «Rimuovi» chiede conferma e toglie solo i dati locali
- [ ] **Dati mai collegati** (telefono con dati propri, nessun account): al primo accesso compare ancora la scelta («Collega…» / «Archivio separato» / «Non collegare»); con «Archivio separato» i dati restano nell'elenco come «Dati senza account»
- [ ] **Conflitto**: stessa partita modificata su due dispositivi (uno in modalità aereo) → dopo la rete compare «⚠ 1 elemento modificato su due dispositivi» nella Home e in Impostazioni → «Scegli cosa tenere» mostra i numeri delle due versioni → **Tieni entrambe** le tiene tutte e due
- [ ] **Esci dall'account**: i dati restano sul telefono


## Registrazione avanzata (campo e passaggi) — da provare con il dito vero
Finora provata solo in Chromium simulato (telefono e schermo largo), **non** su iPhone/Safari né su Android reali.
- [ ] *Nuova partita*: c'è «Registrazione: Semplice · Avanzata»; scelgo Avanzata e creo la partita: nell'intestazione compare «Avanzata»
- [ ] Meta in attacco: la scheda **Passaggi** con il campo sta sotto la scheda Meta e **Goal / Turnover restano raggiungibili senza scorrere** (iPhone piccolo compreso)
- [ ] Tocco sul campo: il cerchio giallo compare **dove ho toccato** (non spostato, nemmeno con il campo verticale o girato); il dito non fa zoom né selezione
- [ ] «punto sul campo → giocatore» è abbastanza veloce da seguire il gioco con **una mano**; i pulsanti dei giocatori si toccano senza sbagliare
- [ ] Senza toccare il campo basta toccare il giocatore: il passaggio si registra senza posizione
- [ ] Inizio attacco: il primo tocco dice chi ha il disco (non registra nulla); i successivi registrano i passaggi; «Annulla ultima azione» toglie l'ultimo passaggio
- [ ] **Goal** con il disco in mano a qualcuno: chiede solo «Chi ha segnato?» e il tipo di assist (l'assist è già il portatore); **Turnover**: chiede il tipo; con «errore di presa» chiede chi ha lasciato cadere
- [ ] **End zone avversaria = meta**: tocco il campo **dentro l'end zone che attacchiamo** (il punto diventa verde e il testo dice «End zone avversaria: tocca chi ha segnato»), poi tocco il giocatore che ha preso il disco: parte subito la meta (quel giocatore ha segnato, l'assist è chi aveva il disco; chiede solo il tipo di assist), **non** si registra un passaggio. Nella **nostra** end zone e in centro campo i passaggi si registrano come sempre; «Chi ha il disco?» e la modalità semplice non cambiano
- [ ] Campo girato («Cambia lato») e verticale: le frecce vanno nel verso giusto (l'attacco è sempre dal lato scelto)
- [ ] Tema scuro: campo, frecce e pulsanti leggibili; il portatore si riconosce anche senza colori (disco 🥏 accanto al nome)
- [ ] Tablet / telefono in orizzontale: campo a sinistra, pulsanti Goal/Turnover a destra
- [ ] Chiudo l'app a metà meta e la riapro: la meta e i passaggi ci sono
- [ ] *Statistiche → Modifica dati partita*: passo da Semplice ad Avanzata a partita iniziata; misure del campo e soglia huck si cambiano; le statistiche di sempre non cambiano
- [ ] Modalità aereo: tutto funziona (e poi si sincronizza al ritorno della rete)

### Analisi e esportazioni della modalità avanzata (Fasi 4–6) — da provare con il dito vero
Anche qui: finora provate solo in Chromium simulato.
- [ ] Una partita avanzata finita → *Statistiche → Avanzate*: le schede dei passaggi (tocchi, lanci, percentuali) hanno numeri plausibili e sotto ogni percentuale c'è il numero di casi
- [ ] **Mappa di calore**: si apre e si chiude con un tocco, si cambia tipo (arrivi, partenze, assist, turnover, difese, huck, pull), la scritta «N eventi con posizione su M» c'è; con il campo girato la mappa segue
- [ ] **Play-by-play**: ◀ ▶ ⏮ ⏭ avanzano di un passo; **Riproduci** muove il disco (un passo ogni ~1 s) e si ferma da solo; cambiando scheda o partita si ferma
- [ ] **Confronto** fra 2–4 giocatori (barre e radar): leggibile anche con 4 nomi lunghi; nessun «punteggio» complessivo
- [ ] **📤 Esporta dati**: ogni tasto (statistiche, eventi, passaggi, possessi, JSON) apre il **foglio di condivisione** (iPhone) o scarica il file (Android/computer); *Salva su File* / *Numbers* / *Excel*: accenti, apostrofi (D'Angelo) e numeri leggibili con «Excel italiano (;)»; se i numeri compaiono con il punto, prova «Internazionale (,)»
- [ ] Un giocatore con il nome che comincia con `=` o `-` (prova) compare nel foglio come **testo** (con un apice davanti), mai come formula
- [ ] Nelle statistiche generali l'esportazione include solo le partite incluse nella pagina
- [ ] Con 20–30 partite avanzate l'app si apre e le schede si aprono **senza attese lunghe** (se no: segna quante partite e quale telefono)
- [ ] Memoria: la card *Salvataggio* (Impostazioni) mostra lo spazio delle copie nella riga «Copie automatiche»; con tante partite avanzate non compaiono avvisi di memoria piena (se compaiono: vedi «limiti» in `docs/RAPPORTO-FINALE-MODALITA-AVANZATA.md`)

### Revisione UX/UI (azioni di gioco, colori, Impostazioni) — da provare con il dito vero, anche al sole
- [ ] Partita in corso: **Goal · Turnover · Difesa · Meta subita** in una griglia 2×2, tutti della stessa misura e facili da colpire con il pollice; sotto, **Annulla** e **Infortunio** più bassi
- [ ] All'aperto, in pieno sole: i quattro colori (verde, arancio, blu, rosso) si distinguono e le scritte si leggono, in tema chiaro **e** scuro
- [ ] Un tocco su un pulsante: affonda subito e torna con una piccola molla, senza ritardi (anche con tante partite nell'archivio)
- [ ] Nuova partita: Squadra ed Evento si scelgono con un tocco (selezione verde chiara con bordo); il pulsante in basso disattivato è un pulsante grigio, non testo sospeso
- [ ] Nuova partita: **Evento compare solo dopo aver scelto una squadra** (con una piccola animazione) e mostra solo gli eventi di quella squadra; cambiando squadra l'evento scelto si toglie; una partita in un evento senza squadra si crea entrando nell'evento e toccando «Crea partita»
- [ ] Statistiche → filtri di Contesto: una riga che scorre con il dito, senza andare a capo
- [ ] Impostazioni: card Salvataggio leggibile; con «Riduci movimento» e «Riduci trasparenza» attivi l'app resta chiara e senza animazioni

- [ ] **Ridisegno UI.** Partita in corso: barra di stato su una riga (stato · durata · meta · tetto), «Annulla» largo e sotto tre pulsanti piccoli (Infortunio · Modifica · Precedente), timeout leggibili anche da spenti; in scuro Turnover/Difesa/Meta subita ben visibili.
- [ ] Registrazione avanzata (telefono): Goal e Turnover restano fissi sopra la barra delle schede mentre si scorre il campo; i quattro comandi sotto il campo hanno l'etichetta.
- [ ] Home: «Crea partita» in alto, «Nuovo evento» piccolo accanto a «Eventi», «Importa PDF» in fondo; su iPad/desktop due colonne.
- [ ] Squadra: righe compatte (numero, nome, ruolo · linea · genere in piccolo); «Modifica» mostra per tutti i selettori; Impostazioni → Modalità campo con due interruttori; Salvataggio a elenco.
- [ ] Nuova partita: blocchi Partita / Gioco (tipo, registrazione, inizio e timeout sempre visibili) / Giocatori; il tipo di partita parte da quello dell'ultima partita.
- [ ] Statistiche: valore e denominatore sotto (es. «0,50» / «1 in 2 mete»), fine partita con 4 numeri, tabella dei giocatori intera senza scorrere di lato (con «Tutte» scorre e il nome resta fermo), mappa di calore gialla.
- [ ] **«Completa»** (Riepilogo, Turnover o fine partita): scorre i turnover senza tipo o posizione; con due tocchi si passa da solo al prossimo; «Precedente» permette di correggere.

### Revisione P1–P7 — da provare con il dito vero (iPhone **e** iPad), prima di fidarsi della versione 138 in partita
Non verificato da qui: Safari/PWA installata, sole, VoiceOver, memoria, permesso di posizione.
- [ ] **Registrazione veloce (P1).** Goal = «Goal» + chi segna + assist (3 tocchi); Difesa = «Difesa» + nome (2); Turnover = tipo + nome; Pull = «Pull» + nome. Il tipo di difesa (tuffo, stall out), di assist (sparo), «dove» del turnover e «fuori» del pull si scelgono PRIMA del nome. Tasti Goal/Turnover/Difesa/Meta subita/Annulla in basso, a portata di pollice. Il ✏ su un evento della meta in corso lo corregge senza perdere tipo e dove.
- [ ] **iPad (P1).** Orizzontale e verticale: meta a sinistra, comandi grandi a destra, pagina larga; nessun tasto coperto.
- [ ] **Riepilogo (P2).** Le tre domande (attacco, difesa, dove perdiamo efficienza); le righe «Contro uomo e contro zona» e «Dove perdiamo il disco» si aprono; «Pochi dati» sotto 5 mete; su iPad attacco e difesa affiancati.
- [ ] **Tabelle (P3).** tabelle dei giocatori con tutte le colonne (scorrono di lato, il nome resta fermo; niente «Altre colonne»; niente sparo/tuffo/stall/Callahan); «Azzera» nei filtri.
- [ ] **Radar (P4).** Giocatore senza passaggi: asse «n.d.» (non 0) e nota; «Solo Handler / Solo Cutter» nella scheda giocatore.
- [ ] **Modalità campo (P5), al sole.** Tasto ☀ in partita: contrasto alto, trasparenze ridotte, dimensione del testo (Normale / Grande / Massima) — con «Massima» niente esce dallo schermo; il testo è leggibile; VoiceOver legge «Modalità campo…».
- [ ] **Vento (P6).** A mano: ± 5 km/h e direzione in «Modifica dati partita». «Prendi dal meteo online»: il foglio spiega cosa va fuori; «Continua» chiede il permesso di posizione; il vento compare. Senza rete o senza permesso: messaggio chiaro, dati intatti. Poi Generali → Dettagli → «Vento».
- [ ] **Mappa «Efficienza» (P6).** Analisi → Passaggi → Heat map: % solo nelle zone con almeno 4 lanci.
- [ ] **Chiusura improvvisa (P7).** Durante una meta: chiudi Safari/la PWA di colpo dopo un tocco, riapri: la meta e gli eventi ci sono tutti; un foglio aperto a metà non lascia eventi a metà.
- [ ] **Archivio grande (P7).** Se hai molte partite: tocchi di registrazione ancora immediati? (misure sul PC: `docs/REGISTRO-PASSI.md`, sezione P7.)
- [ ] **Ritocchi del 31 ottobre.** «‹» sempre visibile nella scheda del giocatore scorrendo; «Passa a» (Impostazioni → account): foglio «Hai cambiato account» e riga «Account in uso» nelle Partite; legenda del radar con i nomi; «Dove perdiamo il disco» sempre aperto nel Riepilogo; heat map: assist con le frecce, turnover con le frecce (niente zone), errore di lancio arancione, efficienza con 4 colori.
- [ ] **Restyling sportivo.** Carattere (Plus Jakarta Sans) nitido e senza «salto» all'apertura; punteggio a tabellone leggibile; Goal lime, Turnover arancione, Difesa blu, Meta subita rosso leggibili **al sole**; PERSA rossa, VINTA lime; barra delle schede scura con la scheda attiva verde, anche sopra contenuti chiari e scuri; tema chiaro e scuro; Modalità campo (contrasto alto, trasparenze ridotte, Molto grande) ancora a posto; nei tasti dei giocatori i nomi lunghi restano su una riga.

## Salvataggio, coerenza e testi (dicembre) — app iPhone
- [ ] Impostazioni → Salvataggio: con iCloud «Tutto salvato · Su questo dispositivo e su iCloud…» e **Sincronizza ora**; senza account iCloud lo dice e propone il backup
- [ ] Modalità aereo: la card resta tranquilla («Senza rete… parte da sola»); aperta l'app senza rete, quando la rete torna l'account iCloud si ritrova senza riaprirla
- [ ] **Partite**, **Squadra** e **Impostazioni** si aprono tutte con il titolo grande
- [ ] Partita dal vivo: «Timeout per squadra» e «Si gioca a» hanno lo stesso comando − numero + delle altre schermate
- [ ] Una meta con ⚠ in Statistiche → Mete, aperta, dice che cosa controllare
