# App iOS · Compilare, provare, distribuire

Serve un **Mac con Xcode 26 o successivo** (richiesto da App Store Connect), Node 20+ e Homebrew.

## 1. Preparare il progetto
```bash
git checkout claude/kind-carson-daixvf
brew install xcodegen
cd ios/engine && npm ci && npm test        # motore: deve essere tutto verde
cd ../UltimateCore && swift test            # nucleo Swift (il Portachiavi non ha prove automatiche)
cd .. && xcodegen generate && open UltimateStats.xcodeproj
```
`UltimateStats.xcodeproj` e `App/Info.plist` sono generati da `ios/project.yml`: le modifiche si fanno lì.

## 2. Sul tuo iPhone (basta un Apple ID gratuito)
1. In `project.yml` cambia `PRODUCT_BUNDLE_IDENTIFIER` in uno tuo (es. `it.tuonome.frisbeestats`), poi `xcodegen generate`.
2. Xcode → target UltimateStats → *Signing & Capabilities* → spunta *Automatically manage signing* e scegli il tuo team.
3. Collega l'iPhone, abilita *Modalità sviluppatore* (Impostazioni → Privacy e sicurezza), scegli il telefono e premi ▶.
Con l'account gratuito l'app scade dopo 7 giorni.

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
- [ ] Instruments: tempo di avvio e apertura delle statistiche con molte partite

## 5. TestFlight e App Store (richiede Apple Developer Program, 99 €/anno)
1. Crea l'app in App Store Connect con lo stesso identificativo.
2. Xcode → *Product* → *Archive* → *Distribute App* → *App Store Connect*.
3. TestFlight: aggiungi i tester. Per i tester esterni serve una breve revisione.
4. Prima dell'invio servono:
   - **informativa sulla privacy pubblicata** a un indirizzo (obbligatoria; bozza in [`PRIVACY-BOZZA.md`](PRIVACY-BOZZA.md));
   - risposte sulla privacy coerenti con `App/Resources/PrivacyInfo.xcprivacy` (email, identificativo utente, contenuti per la sincronizzazione; posizione approssimativa per il vento; nessun tracciamento);
   - **account di prova** per i revisori, con il server acceso (l'app ha un accesso, anche se facoltativo);
   - se si aprono le registrazioni nell'app: **cancellazione dell'account** nell'app (oggi le registrazioni sono chiuse e l'app non crea account);
   - screenshot iPhone e iPad, descrizione, categoria Sport, classificazione per età;
   - decisione su etichetta «Dio porco» e nome «Frisbee» (vedi `ANALISI.md`);
   - Open-Meteo gratuito è per uso non commerciale: se l'app diventa a pagamento serve un piano o un altro servizio.

Nessuna pubblicazione parte da sola.

## 6. Compilazione automatica su GitHub
`.github/workflows/ios.yml` compila su macOS 26, avvia l'app nel simulatore e salva una schermata. Parte al `push` sui rami `claude/**` che toccano `ios/`, oppure a mano quando il file sarà su `main`. Il repository è privato: i minuti macOS contano 10 volte.
