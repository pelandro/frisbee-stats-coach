# Attivare la sincronizzazione online (Supabase) — guida passo passo

Tempo: circa **15 minuti**, una volta sola. Serve un computer (o il telefono, ma è più comodo da computer) e la tua email.
Alla fine mi dai **due valori pubblici** (un indirizzo e una chiave) e io collego l'app. I nomi dei menu di Supabase cambiano ogni tanto: se un nome non coincide, cerca quello più simile.

> **Cosa NON mi devi mai dare:** la chiave **«service_role»** (o «secret») e la **password del database**. Non servono e non devono stare né nell'app né nel repository.

## 1. Account e progetto
1. Vai su **supabase.com** → **Start your project** → accedi con il tuo account **GitHub** (il più semplice).
2. **New project** (se chiede un'organizzazione, creane una col tuo nome):
   - **Name:** `frisbee-stats`
   - **Database password:** premi «Generate» e **salvala** nel gestore password. L'app non la usa, ma serve per emergenze.
   - **Region:** una europea (ad esempio **Frankfurt** o **Paris**): i dati dei giocatori restano in UE.
   - **Plan:** Free.
3. Attendi un paio di minuti finché il progetto è pronto.

## 2. Creare l'archivio (copia e incolla)
1. Menu a sinistra → **SQL Editor** → **New query**.
2. Apri il file **`docs/supabase/schema.sql`** del repository, copia **tutto** il contenuto e incollalo nell'editor.
3. Premi **Run**. Deve comparire «Success. No rows returned».
   - Si può rilanciare senza danni. Lo schema crea la tabella `docs` e le regole di sicurezza: **ognuno vede e scrive solo le proprie righe** e chi non ha fatto l'accesso non può fare nulla. È provato con un Postgres vero (`npm run test:sql`).

## 3. Accesso con email e codice
L'app usa «email + codice di 6 cifre» (il link nell'email su iPhone si aprirebbe in Safari, che non condivide i dati con l'app installata).
1. Menu a sinistra → **Authentication** → **Sign In / Providers** (o «Providers») → **Email**: deve essere **attivo**. Lascia attivo anche **«Allow new users to sign up»** per ora.
2. **Authentication** → **Email Templates**. Ci sono due modelli che interessano:
   - **Magic Link** (per chi ha già un account)
   - **Confirm signup** (per la primissima volta)

   In **tutti e due** il testo deve contenere il codice: sostituisci il contenuto con qualcosa come

   ```html
   <h2>Il tuo codice per Frisbee Stats</h2>
   <p>Inseriscilo nell'app: <strong>{{ .Token }}</strong></p>
   <p>Vale circa un'ora. Se non l'hai chiesto tu, ignora questa email.</p>
   ```
   e salva. (`{{ .Token }}` è il segnaposto che Supabase sostituisce con le 6 cifre.)
3. **Mittente («Sender email»): lascia stare.** Quel campo è nelle impostazioni **SMTP** (server email personalizzato) e **non serve**: Supabase usa un suo mittente già incluso. Nel piano gratuito spedisce solo agli indirizzi dei membri dell'organizzazione del progetto, e il proprietario sei tu: il codice arriva alla tua email, valida per tutti i tuoi dispositivi. Non attivare «Custom SMTP» (chiede server, utente e password di un servizio di invio; scrivere la propria email non basta). Servirebbe solo se altre persone dovessero accedere con le loro email.
4. **Limite di invii:** il servizio email incluso nel piano gratuito manda **poche email all'ora**. Basta per accedere una volta per dispositivo; se l'app dice «troppi tentativi», aspetta un'ora.

## 3 bis. Dopo il tuo primo accesso: chiudi le registrazioni
Quando avrai fatto l'accesso dall'app (passo 5), torna in **Authentication → Sign In / Providers** e **disattiva «Allow new users to sign up»**: così nessun altro può creare un account nel tuo progetto. Tu e i tuoi dispositivi continuate ad accedere normalmente.

## 4. I due valori da darmi
Menu a sinistra → **Project Settings** (ingranaggio) → **API** (o «Data API» / «API Keys»):
- **Project URL**: tipo `https://abcdefghijkl.supabase.co`
- **Chiave pubblica**: quella chiamata **anon** / **anon public** (oppure **publishable**, tipo `sb_publishable_…`).

Incollami questi due valori in chat. Sono fatti per stare nel codice di un'app (da soli non danno accesso a nulla). Io li metto in `app/sync-config.js`, pubblico, e ti dico quando provare.

## 5. Primo accesso dall'app (dopo che ho pubblicato)
1. Chiudi e riapri l'app **due volte** (aggiornamento).
2. **Squadra** → card **Salvataggio** → **Accedi per sincronizzare**.
3. Scrivi la tua email → **Invia codice** → apri l'email, copia le 6 cifre → **Conferma**.
4. Se online non c'è ancora nulla, i dati del telefono partono da soli. Se ci sono dati da entrambe le parti, l'app chiede **«Collegare i dati online?»** → **Unisci** (prima salva una copia).
5. Sugli altri dispositivi: stessa cosa (stessa email): i dati arrivano da soli.

## Cose da sapere
- **iPhone non sincronizza in background.** Le modifiche partono quando l'app è aperta (dopo pochi secondi) e, appena la riapri, l'app scarica quelle degli altri dispositivi. Nella card vedi «ultima sincronizzazione» e «N modifiche in attesa».
- **Senza rete** l'app funziona come sempre; le modifiche aspettano e partono quando torna la rete.
- **Se due dispositivi cambiano la stessa partita nello stesso periodo**, vince la modifica più recente; l'altra versione resta nelle *Copie automatiche* («Prima di sincronizzare»).
- **Le eliminazioni arrivano su tutti i dispositivi.** Una partita eliminata e poi modificata altrove ritorna.
- **Progetto in pausa:** il piano gratuito mette in pausa il progetto dopo circa **7 giorni senza richieste**. In Supabase compare «Restore project» (un clic). Finché è in pausa l'app dice «il servizio non risponde» e continua a funzionare sul telefono. Se vuoi evitarlo, posso aggiungere un controllo settimanale automatico.
- **I tuoi dati sono tuoi:** da Supabase puoi esportarli (Table Editor → `docs`) e l'app ha sempre il backup `.json` e le copie automatiche.
- **Uscire** (card Salvataggio → «Esci dall'account») non cancella nulla, né sul telefono né online.
