/* Collegamento al servizio online (Supabase). Con url e key vuoti la sincronizzazione è spenta e l'app funziona solo sul dispositivo.
   La chiave "anon" (pubblica) è fatta per stare nel codice di un'app: da sola non dà accesso a nulla, perché i dati sono protetti dalle
   regole per utente. La chiave "service_role" NON va mai messa qui. Si compila seguendo docs/SUPABASE-GUIDA.md.
   otp: true aggiunge nel foglio di accesso il pulsante «codice via email» (serve un server email SMTP configurato in Supabase: con il servizio
   email incluso i modelli non si possono modificare e il codice non arriva). Di norma si accede con email e password. */
window.FSC_SYNC = window.FSC_SYNC || { url: '', key: '', otp: false };
