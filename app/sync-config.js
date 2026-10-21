/* Collegamento al servizio online (Supabase). Con url e key vuoti la sincronizzazione è spenta e l'app funziona solo sul dispositivo.
   La chiave "anon" (pubblica) è fatta per stare nel codice di un'app: da sola non dà accesso a nulla, perché i dati sono protetti dalle
   regole per utente. La chiave "service_role" NON va mai messa qui. Si compila seguendo docs/SUPABASE-GUIDA.md. */
window.FSC_SYNC = window.FSC_SYNC || { url: '', key: '' };
