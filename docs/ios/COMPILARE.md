# App iOS · Compilare, provare, distribuire

Serve un **Mac con Xcode 27** (App Store Connect richiede almeno Xcode 26), Node 20+ e Homebrew.

## 1. Preparare il progetto
```bash
git checkout claude/kind-carson-daixvf
brew install xcodegen
cd ios/engine && npm ci && npm test        # motore: deve essere tutto verde
cd ../UltimateCore && swift test            # nucleo Swift (il Portachiavi non ha prove automatiche)
cd .. && xcodegen generate && open UltimateStats.xcodeproj
```
`UltimateStats.xcodeproj` e `App/Info.plist` sono generati da `ios/project.yml`: le modifiche si fanno lì.

## 2. Sul tuo iPhone e iPad
1. In `ios/project.yml` cambia `APP_ID` in un identificativo tuo (es. `it.tuonome.ultimatestats`): app, widget e contenitore iCloud derivano da lì.
2. **iCloud richiede l'Apple Developer Program** (99 €/anno). Con un Apple ID gratuito metti `ICLOUD_ENABLED: "NO"`: tutto il resto funziona, ma i dati restano sul singolo dispositivo e l'app scade dopo 7 giorni.
3. `xcodegen generate`, apri il progetto e, per i target *UltimateStats* e *UltimateWidget*, in *Signing & Capabilities* scegli il tuo team (firma automatica: Xcode crea il contenitore iCloud).
4. Collega il dispositivo, abilita la *Modalità sviluppatore* (Impostazioni → Privacy e sicurezza), sceglilo e premi ▶.
5. Per iCloud fai lo stesso sul secondo dispositivo, con lo **stesso account Apple**.

## 3. Portare i dati dalla PWA
L'app **non può leggere** l'archivio del browser. Nella PWA: Impostazioni → Salvataggio → *Scarica backup* (salvalo in File/iCloud). Nell'app: Impostazioni → *Importa backup / PDF*. La PWA resta com'è.

## 4. Prove da fare su dispositivo (mai eseguite finora)
- [ ] Primo avvio, chiusura forzata durante una meta, riavvio: tutto presente
- [ ] Una partita intera, anche Mixed e avanzata (controlla il punto toccato sul campo)
- [ ] Modalità aereo dall'inizio alla fine
- [ ] Backup, PDF, importazione, foto, vento (anche negando il permesso)
- [ ] VoiceOver, testo molto grande, contrasto aumentato, riduci movimento, tema scuro
- [ ] iPhone SE, un Pro Max, iPad (anche orizzontale e schermo diviso)
- [ ] Aggiornamento sopra la versione precedente senza perdere dati
- [ ] iCloud fra iPhone e iPad: rosa e partite passano; modifica della stessa partita su entrambi senza rete → scelta guidata
- [ ] iPhone di lato: statistiche con più colonne, scelta della linea e tasti di gioco a destra, niente sotto la Dynamic Island; tornando in verticale tutto torna al suo posto
- [ ] Punteggio sul blocco schermo: compare, si aggiorna, sparisce a partita chiusa
- [ ] Blocco con Face ID: richiesta al rientro, codice se il volto non va, dati nascosti nell'elenco delle app
- [ ] Promemoria dopo 3 ore con partita aperta
- [ ] Instruments: tempo di avvio e apertura delle statistiche con molte partite

## 5. TestFlight e App Store (richiede Apple Developer Program, 99 €/anno)
0. **Prima di TestFlight**: nella [console CloudKit](https://icloud.developer.apple.com/) apri il contenitore `iCloud.<APP_ID>` e usa *Deploy Schema Changes* per portare lo schema (tipo `Doc`) da *Development* a *Production*. Lo schema nasce da solo la prima volta che l'app salva da Xcode. Senza questo passo la sincronizzazione non funziona per chi installa da TestFlight.
1. Crea l'app in App Store Connect con lo stesso identificativo.
2. Xcode → *Product* → *Archive* → *Distribute App* → *App Store Connect*.
3. TestFlight: aggiungi i tester. Per i tester esterni serve una breve revisione.
4. Prima dell'invio servono:
   - **informativa sulla privacy pubblicata** a un indirizzo (obbligatoria; bozza in [`PRIVACY-BOZZA.md`](PRIVACY-BOZZA.md));
   - risposte sulla privacy coerenti con `App/Resources/PrivacyInfo.xcprivacy` (solo posizione approssimativa per il vento; nessun tracciamento; i dati su iCloud privato non sono raccolti dallo sviluppatore);
   - nell'app non ci sono account né accessi: non servono account di prova né cancellazione dell'account;
   - screenshot iPhone e iPad, descrizione, categoria Sport, classificazione per età;
   - verifica che il nome «Ultimate Stats» sia libero;
   - Open-Meteo gratuito è per uso non commerciale: se l'app diventa a pagamento serve un piano o un altro servizio.

Nessuna pubblicazione parte da sola.

## 6. Compilazione automatica su GitHub
`.github/workflows/ios.yml` usa un Mac con **Xcode 27**: prove del motore e del nucleo, compilazione Release e per il simulatore. Il percorso delle schermate (iPhone) parte solo se il messaggio dell'ultimo commit contiene `[schermate]`.

**Senza Mac:** per installare l'app sull'iPhone con TestFlight vedi [`TESTFLIGHT.md`](TESTFLIGHT.md). Foto e registro del percorso sono nell'allegato `schermate-…` della run (3 giorni); se il percorso si ferma, il flusso interrompe l’app e riporta che cosa stava eseguendo.

`.github/workflows/foto.yml` fotografa **solo le schermate indicate**, con dati inventati (`ios/foto.sh`, `Gallery.swift`, solo in Debug). Con `[foto: linea meta]` nel messaggio dell'ultimo commit: gli stati il cui nome contiene una di quelle parole, su iPhone, tema scuro, in verticale e di lato, più il tabellone del blocco schermo. A mano (Actions → Foto) si scelgono anche iPad, tema chiaro o «tutti». Le foto sono negli allegati `foto-…`.

Entrambi partono al `push` sui rami `claude/**` che toccano `ios/`, oppure a mano. Il repository è pubblico: i minuti non si pagano, ma i Mac sono pochi e una run può restare in coda; se GitHub non ne assegna uno, si rilancia.
