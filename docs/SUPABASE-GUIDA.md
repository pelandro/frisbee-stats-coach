# Attivare la sincronizzazione online (Supabase) — guida passo passo

Tempo: circa **15 minuti**, una volta sola. Serve un computer (o il telefono, ma è più comodo da computer) e la tua email.
Alla fine mi dai **due valori pubblici** (un indirizzo e una chiave) e io collego l'app. I nomi dei menu di Supabase cambiano ogni tanto: se un nome non coincide, cerca quello più simile.

> **Cosa NON mi devi mai dare:** la chiave **«service_role»** (o «secret»), la **password del database** e la **password del tuo account** dell'app. Non servono e non devono stare né nell'app né nel repository.

**Come si accede:** con **email e password**, come in qualunque sito. L'account lo crei tu una volta nel pannello di Supabase (passo 3) e poi l'app fa solo il login: non parte nessuna email, quindi non serve configurare un server email, non ci sono limiti di invio e non si finisce nella posta indesiderata. (Il «codice via email» richiederebbe un server email proprio: vedi in fondo.)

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
   - **Se avevi già eseguito lo script in passato, rieseguilo** dopo questo aggiornamento: la funzione `put_docs` si aggiorna (i dati non si toccano) e il servizio smette di accettare scritture che cancellerebbero modifiche fatte da un altro dispositivo. L'app funziona anche senza questo passo (fa lo stesso controllo da sola), ma con la funzione nuova il controllo è completo.
   - Si può rilanciare senza danni. Lo schema crea la tabella `docs` e le regole di sicurezza: **ognuno vede e scrive solo le proprie righe** e chi non ha fatto l'accesso non può fare nulla. È provato con un Postgres vero (`npm run test:sql`).

## 3. Creare il tuo account (email + password)
1. Menu a sinistra → **Authentication** → **Sign In / Providers** (o «Providers») → **Email**: deve essere **attivo**.
   - Se c'è l'opzione **Minimum password length**, mettila a **12**.
   - Disattiva **«Allow new users to sign up»**: così nessun altro può creare un account nel tuo progetto. (L'account lo crei tu a mano al punto successivo, quindi non serve lasciarlo aperto.)
   - **«Confirm email»** può restare com'è: non è coinvolto, perché non c'è nessuna registrazione dall'app.
2. **Authentication** → **Users** → **Add user** → **Create new user**:
   - **Email:** la tua
   - **Password:** una password **lunga e unica** (meglio generata dal gestore password: la scriverai nell'app una volta per dispositivo, e l'iPhone può ricordarla)
   - spunta **«Auto Confirm User»** (importante: senza, l'account risulta «non confermato» e l'accesso non funziona)
3. **Non toccare** i modelli email e **non attivare SMTP**: non servono.

## 4. I due valori da darmi
Menu a sinistra → **Project Settings** (ingranaggio) → **API** (o «Data API» / «API Keys»):
- **Project URL**: tipo `https://abcdefghijkl.supabase.co`
- **Chiave pubblica**: quella chiamata **anon** / **anon public** (oppure **publishable**, tipo `sb_publishable_…`).

Incollami questi due valori in chat. Sono fatti per stare nel codice di un'app (da soli non danno accesso a nulla). Io li metto in `app/sync-config.js`, pubblico, e ti dico quando provare.

## 5. Primo accesso dall'app (dopo che ho pubblicato)
1. Chiudi e riapri l'app **due volte** (aggiornamento).
2. **Impostazioni** → card **Salvataggio** → **Accedi per sincronizzare**.
3. Scrivi email e password del punto 3 → **Accedi**.
4. Se online non c'è ancora nulla, i dati del telefono partono da soli. Se ci sono dati da entrambe le parti, l'app chiede **«Collegare i dati online?»** → **Unisci** (prima salva una copia).
5. Sugli altri dispositivi: stessa cosa (stessa email e password): i dati arrivano da soli.

## Cose da sapere
- **La password non viene salvata nell'app:** serve solo per ottenere una sessione, che resta sul dispositivo (e si rinnova da sola). Se la sessione viene rifiutata l'app chiede di accedere di nuovo e i dati restano.
- **Password dimenticata:** si cambia dal pannello (Authentication → Users → i tre puntini accanto al tuo utente → «Send password recovery» o ricreare l'utente). Senza server email, il modo più semplice è **eliminare l'utente e ricrearlo con la stessa email**: attenzione, i dati online sono legati all'utente e andrebbero persi; i dati sul telefono restano e si reinviano al primo accesso. Meglio: conserva la password nel gestore password.
- **iPhone non sincronizza in background.** Le modifiche partono quando l'app è aperta (dopo pochi secondi) e, appena la riapri, l'app scarica quelle degli altri dispositivi. Nella card vedi «ultima sincronizzazione» e «N modifiche in attesa».
- **Senza rete** l'app funziona come sempre; le modifiche aspettano e partono quando torna la rete.
- **Se due dispositivi cambiano la stessa partita (o la rosa) nello stesso periodo**, l'app **non sceglie da sola**: non sovrascrive niente, mostra «⚠ N elementi modificati su due dispositivi» (nella Home e nella card Salvataggio) e ti fa scegliere, con i numeri delle due versioni (data, mete, punteggio; per la rosa chi c'è solo da una parte): **Tieni entrambe** (la tua resta e quella online diventa una partita a parte), **Tieni quella di questo telefono**, **Usa quella online**; per rosa ed eventi anche **Unisci**. Prima di ogni scelta si salva una copia di sicurezza («Prima di sincronizzare»). Se hai cambiato la stessa cosa in modo identico, non c'è nessun conflitto.
- **Se una partita è eliminata su un dispositivo e modificata sull'altro** è lo stesso: scegli tu se ripristinarla o eliminarla.
- **Le versioni** non dipendono più dall'orologio del telefono: a ogni modifica salgono sempre, anche se l'ora del telefono è sbagliata o torna indietro.
- **Più account sullo stesso telefono:** ogni account ha **i suoi dati** sul telefono. Se accedi con un altro account (card Salvataggio → «Aggiungi o cambia account») i dati del primo vengono messi da parte e il nuovo account parte dal suo archivio: vuoto, o quello che ha già online. **Niente si mescola e niente va online sull'account sbagliato.** Nella stessa card, «Account su questo telefono» elenca gli altri account: **«Passa a»** li apre subito (senza password se non sei uscito; altrimenti chiede la password) e **«Rimuovi»** toglie i loro dati dal telefono (online non cambia niente). Resta la scelta («Collega…», «Archivio separato», «Non collegare») solo per i dati mai collegati a un account. Vale per gli allenatori che usano lo stesso telefono.
- **Le eliminazioni arrivano su tutti i dispositivi.** Una partita eliminata e poi modificata altrove ritorna.
- **Progetto in pausa:** il piano gratuito mette in pausa il progetto dopo circa **7 giorni senza richieste**. In Supabase compare «Restore project» (un clic). Finché è in pausa l'app dice «il servizio non risponde» e continua a funzionare sul telefono. Per evitarlo c'è un controllo automatico due volte a settimana: vedi «Tenere attivo il progetto» più sotto.
- **I tuoi dati sono tuoi:** da Supabase puoi esportarli (Table Editor → `docs`) e l'app ha sempre il backup `.json` e le copie automatiche.
- **Uscire** (card Salvataggio → «Esci dall'account») non cancella nulla, né sul telefono né online.

## Tenere attivo il progetto (piano gratuito)
Il piano gratuito mette in pausa il progetto dopo circa una settimana senza richieste. Un'attività pianificata di **GitHub** lo evita: **lunedì e giovedì** (alle 06:23 UTC, un po' di margine rispetto ai 7 giorni) chiama una funzione minuscola, `ping()`, che esegue una query sul database e risponde 1. Non legge né scrive dati; usa solo l'indirizzo e la chiave pubblica già presenti in `app/sync-config.js`, quindi **non serve nessun segreto**.

**Da fare una volta sola:**
1. Supabase → **SQL Editor → New query** → incolla **tutto** `docs/supabase/attivita-settimanale.sql` → **Run** (crea la funzione `ping`).
2. Su GitHub apri il repository → **Actions** → **Tieni attivo Supabase** → **Run workflow** → deve diventare verde (compare «Supabase risponde…» nel dettaglio). Se Actions chiede di essere abilitato, abilitalo.

**Come funziona e cosa sapere:**
- Il file del flusso è `.github/workflows/supabase-attivo.yml` sul ramo **main**: GitHub esegue le attività pianificate solo dal ramo predefinito. Il flusso scarica il ramo `sviluppo` e lancia `node tools/keepalive-supabase.mjs`.
- **Se fallisce, GitHub ti scrive per email.** Di solito vuol dire che il progetto è già in pausa («Restore project» nel pannello) oppure che manca la funzione `ping` (passo 1).
- Costa quasi niente: pochi secondi di calcolo a settimana, ben dentro la quota gratuita di GitHub.
- Supabase non pubblica la definizione esatta di «inattività»: una query vera sul database è il metodo usato di solito, ma il primo riscontro è nei fatti (il progetto non va in pausa). Se un giorno vedi il flusso disattivato in Actions, basta riattivarlo.

## Vedere e leggere i dati degli utenti (solo tu, dal pannello)
L'app non ha nessuna funzione per guardare i dati altrui: gli utenti vedono solo i propri (regole di sicurezza del database). **Tu**, come proprietario del progetto, puoi leggere tutto dal pannello Supabase. Per fare solo qualche controllo, senza installare nulla:

1. **Chi è chi:** Authentication → Users mostra le email. Nella tabella `docs` ogni riga ha un `user_id` (un codice lungo): è l'`id` che vedi accanto all'email in Users.
2. **Dati grezzi:** Table Editor → `docs`. La colonna `data` è JSON (clic sulla cella per aprirla); `id` è `roster` (rosa, eventi, squadre) oppure `g_…` (una partita); `deleted` = partita eliminata. È completo ma poco leggibile.
3. **Dati leggibili (consigliato):** SQL Editor → New query → incolla **tutto** `docs/supabase/lettura-admin.sql` → Run (una volta sola). Crea tre «viste» nello schema `admin`, che l'API non espone e che nessun utente può usare:
   - `admin.utenti`: email, quante partite, peso dei dati, ultimo salvataggio e ultimo accesso
   - `admin.partite`: utente, nome, data, evento, squadra, punteggio (noi–loro), mete, conclusa/in corso
   - `admin.giocatori`: utente, giocatore, maglia

   Si leggono con una nuova query, ad esempio `select * from admin.utenti;` oppure `select * from admin.partite where email = 'qualcuno@esempio.it';`, oppure da Table Editor scegliendo lo schema **admin** nel menu in alto. Il risultato si scarica in CSV (pulsante «Download CSV» sotto la tabella) e si apre in Excel o Fogli.
4. **Non creare queste viste nello schema `public`**: lì l'API le renderebbe raggiungibili e mostrerebbero i dati di tutti a chiunque abbia fatto l'accesso. Un test (`npm run test:sql`) controlla che lo script le metta in `admin` e che un utente non possa leggerle.
5. **Privacy:** se negli archivi ci sono dati di altre persone (nomi, maglie, magari minorenni), guardali solo per assistenza o controlli e di' agli utenti che il proprietario del progetto può vederli.
