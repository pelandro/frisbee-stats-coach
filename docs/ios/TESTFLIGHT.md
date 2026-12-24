# Installare l'app sull'iPhone con TestFlight (senza Mac)

La compilazione e l'invio li fa GitHub (**Actions → TestFlight**). Tu devi preparare una volta sola l'account Apple e quattro «segreti». Si può fare tutto dal browser dell'iPhone o dell'iPad.

## 0. Apple Developer Program (obbligatorio, a pagamento: 99 € l'anno)
Senza non esistono né TestFlight né iCloud. Si attiva dall'app **Apple Developer** sull'iPhone (Account → Enroll). Apple deve approvare l'iscrizione prima che i passi seguenti funzionino.

## 1. Team ID
[developer.apple.com/account](https://developer.apple.com/account) → **Membership details** → copia il **Team ID** (10 caratteri).

## 2. Identificativi
Stessa pagina → **Certificates, Identifiers & Profiles → Identifiers** → tasto **+**.

1. **iCloud Containers** → identificativo `iCloud.it.ultimatestats.app`.
2. **App IDs → App** → Bundle ID *Explicit* `it.ultimatestats.app` → spunta **iCloud** («Include CloudKit support») → **Continue → Register**. Poi riapri l'App ID dall'elenco: accanto a iCloud ora c'è **Edit** → scegli il contenitore del punto 1 → **Save** (il tasto Edit compare solo dopo la registrazione).
3. **App IDs → App** → `it.ultimatestats.app.widget` (nessuna funzione da spuntare).

Se Apple dice che `it.ultimatestats.app` è già preso, scegline un altro (per esempio `it.tuonome.ultimatestats`), usalo nei tre punti qui sopra e scrivilo su GitHub in **Settings → Secrets and variables → Actions → Variables**, nome `APP_ID`.

## 3. Scheda dell'app
[appstoreconnect.apple.com](https://appstoreconnect.apple.com) → **App → + → Nuova app**: piattaforma iOS, nome «Ultimate Stats» (se è occupato, un altro: sotto l'icona resta «Ultimate Stats»), lingua italiano, Bundle ID del punto 2, SKU `ultimatestats`.

## 4. Chiave per l'invio
App Store Connect → **Utenti e accessi → Integrazioni → API di App Store Connect → Chiavi del team → +**: nome «GitHub», accesso **Admin** (serve per la firma). Scarica il file `.p8` (**si può scaricare una volta sola**) e annota **Key ID** e **Issuer ID**.

## 5. I quattro segreti su GitHub
Nel repository: **Settings → Secrets and variables → Actions → New repository secret**.

| Nome | Contenuto |
|---|---|
| `APPLE_TEAM_ID` | Team ID del punto 1 |
| `APPSTORE_KEY_ID` | Key ID del punto 4 |
| `APPSTORE_ISSUER_ID` | Issuer ID del punto 4 |
| `APPSTORE_KEY_P8` | **tutto** il testo del file `.p8`, righe `BEGIN` e `END` comprese |

Sull'iPhone il `.p8` sta nell'app File: rinominalo in `.txt` per aprirlo e copiarne il testo. Non mandare la chiave in chat né salvarla nel repository.

## 6. Archivio iCloud (una volta)
TestFlight usa l'iCloud «di produzione», che va preparato a mano: [icloud.developer.apple.com](https://icloud.developer.apple.com) → **CloudKit Console** → contenitore del punto 2 → ambiente **Development** → **Schema → Record Types → +**:

- tipo di record **`Doc`** (maiuscola iniziale)
- campi: **`u`** = Int(64), **`deleted`** = Int(64), **`data`** = Asset

Poi **Deploy Schema Changes** (verso Production). Se salti questo passo l'app funziona, ma i dati non passano da un dispositivo all'altro.

## 7. Invio
GitHub → **Actions → TestFlight → Run workflow** (ramo `main`, casella «Solo prova» spenta). Il flusso compila, controlla i permessi, firma e invia. Quando Apple ha finito di elaborare la versione, ti arriva un'email.

Se l'invio resta in coda e viene annullato perché non si libera un Mac («not acquired by Runner»), nella casella **Mac da usare** si può scegliere `macos-26` (Xcode 26).

Dopo la firma, anche se l'invio fallisce, il flusso revoca l'eventuale certificato **di sviluppo** creato da Xcode su quel Mac (`tools/revoca-certificato-ci.mjs`): lo riconosce dalla chiave privata presente nel portachiavi, mai dal nome o dalla data, e non tocca i certificati di distribuzione.

## 8. Installazione
App Store Connect → la tua app → **TestFlight → Test interni → +**: crea un gruppo, aggiungi te stesso, attiva la distribuzione automatica. Sull'iPhone installa l'app **TestFlight**, accetta l'invito e premi **Installa** (vale anche per l'iPad con lo stesso account). I test interni non passano dalla revisione di Apple; ogni versione scade dopo 90 giorni.

## Se qualcosa non va
| Messaggio | Rimedio |
|---|---|
| «mancano i segreti» | punto 5 |
| «No suitable application records» | manca la scheda dell'app (punto 3) o il Bundle ID non coincide |
| «permesso iCloud» mancante | punto 2: l'App ID deve avere iCloud e il contenitore |
| Errori di firma o «cloud signing permission» | la chiave del punto 4 deve avere accesso **Admin** |
| Serve provare senza iCloud | variabile GitHub `ICLOUD_ENABLED` = `NO` |
