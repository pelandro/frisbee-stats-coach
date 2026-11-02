/* Collegamento al servizio online (Supabase). Con url e key vuoti la sincronizzazione è spenta e l'app funziona solo sul dispositivo.
   La chiave "anon" (pubblica) è fatta per stare nel codice di un'app: da sola non dà accesso a nulla, perché i dati sono protetti dalle
   regole per utente. La chiave "service_role" NON va mai messa qui. Si compila seguendo docs/SUPABASE-GUIDA.md.
   Si accede con email e password (account creato nel pannello di Supabase). */
window.FSC_SYNC = window.FSC_SYNC || {
  url: 'https://wwuatqlifrjzhpdtuqaj.supabase.co',
  key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind3dWF0cWxpZnJqemhwZHR1cWFqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI1OTM1MDgsImV4cCI6MjEwODE2OTUwOH0.wzJUgQEqoYpv2ZTtD6VEupdb3aKeOnKlSi4xOb0fTYk',   // chiave pubblica (role: anon)
};
