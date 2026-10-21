# Registro dei passi

Ogni passo è un commit sul ramo `sviluppo`. I tag git si creano in locale ma l'ambiente di sviluppo non riesce a pubblicarli su GitHub: per questo gli hash dei checkpoint sono annotati qui.

| Passo | Commit | Stato |
|---|---|---|
| Originale congelato + piano | `44d8575` (tag locale `v0-originale`) | ✅ su GitHub (`main`) |
| Fase 0 — rete di sicurezza | vedi `git log` (commit "Fase 0") | ✅ completata: 71 test unitari, 7 scenari golden (126/126 azioni), 42 screenshot, 14 difetti introdotti rilevati |
| Fase 1 — divisione in file | vedi `git log` (commit "Fase 1") | ✅ `app/` = originale riga per riga (`node tools/verify-split.mjs`); suite completa identica sul target `app` |
| Fase 2 — stacco dagli Artifacts | vedi `git log` (commit "Fase 2") | ✅ `saveFile()` al posto di `window.claude.downloads`; rimossi `db`/`user` (`initDb`/`pushAll`); 5 file modificati + 1 nuovo, CSS invariato (`node tools/verify-split.mjs`); differenze approvate in `tests/golden/baseline/APPROVAZIONI.md` |
| Fase 4 — PWA installabile e offline | vedi `git log` (commit "Fase 4") | ✅ manifest, icone, meta iOS, service worker con precache, `dist/` + pubblicazione su `gh-pages`; 44 controlli PWA (offline vero, aggiornamento, installabilità). **Da provare su iPhone reale**: `docs/PUBBLICAZIONE.md` + `docs/CHECKLIST-IPHONE.md` |

## Fase 2 in dettaglio

**Cosa è cambiato per l'utente** (tutto il resto è identico, verificato dai test):
- *PDF e backup* si salvano con il foglio di condivisione di sistema (su iPhone: Salva su File → iCloud Drive, AirDrop, …); dove non c'è, download normale. Messaggi: «PDF pronto ✓» / «Backup pronto ✓» (prima «…salvato ✓», che non si può più garantire) e «Download annullato».
- *Tab Squadra → Salvataggio*: il testo di stato è «Dati salvati sul telefono» (prima, fuori dagli Artifacts, aggiungeva «· online non attivo (…)»). **Salva ora** salva sul telefono e lo conferma; **Riprova online** avvisa che la sincronizzazione non è ancora disponibile (torna utile nella Fase 6).
- Niente più chiamate a `window.claude`: l'app non dipende dagli Artifacts.

**Da verificare su iPhone reale (Fase 4)** — non provabile da qui:
1. `canShare()` per file JSON: se Safari lo rifiuta si riprova come testo semplice (nome `.json` invariato); se rifiuta anche quello, si scarica.
2. Il foglio di condivisione deve partire dentro il tocco: `saveFile()` è chiamata in modo sincrono, ma una generazione PDF molto lunga potrebbe far scadere il gesto (in quel caso c'è il ripiego sul download).
3. In modalità «schermata Home» un download via `<a download>` potrebbe comportarsi diversamente da Safari.
4. «Salva su File» mostra iCloud Drive e conserva il nome `.json`/`.pdf`.

**Involucro dell'Artifact (non replicato di proposito).** Fuori dagli Artifacts la pagina non aggiunge più il reset dell'involucro (`font:14px`, `body{background:#fff}`, `img{max-width:100%}`, regola `[hidden]`): il CSS dell'app definisce già tutto questo o non lo usa (verificato: nessun uso di `hidden`/`<img>`). Unica eccezione da verificare su iPhone: l'involucro aggiungeva `padding-top/bottom: env(safe-area-inset-*)` su `:root`, mentre l'app gestisce già le aree sicure nel proprio `body`: replicarlo rischierebbe un doppio margine. Controllo B1 nella checklist iPhone (Fase 4); `<title>` e icona si sistemano nella Fase 4.

## Fase 4 in dettaglio

- **Nome/icona:** «Frisbee Stats», disco dell'app su verde `#0c7a55` (180 per iOS, 192/512, maskable per Android).
- **Barra di stato iOS:** stile `default` (testo sempre leggibile, content sotto la barra). L'alternativa `black-translucent` dà un look a tutto schermo ma il testo della barra può risultare invisibile su sfondo chiaro: da decidere dopo la prova (voce in checklist).
- **Aggiornamenti:** il service worker precarica tutti i file con versione = hash dei contenuti; la nuova versione arriva alla riapertura successiva a quella in cui viene scaricata; le vecchie cache vengono eliminate. Nessuna interfaccia nuova (D8).
- **Registrazione solo su https o localhost**; in sviluppo (`app/` servita direttamente) il service worker non memorizza nulla.
- **Lezione dai test:** la simulazione «offline» di Playwright non ferma le richieste del service worker; il test ora spegne la rete facendo cadere le connessioni del server, ed è stato verificato introducendo 3 difetti (cache ignorata, file non precaricato, vecchia cache non eliminata).
- **Non verificabile qui:** WebKit/Safari reali (solo Chromium con profilo iPhone/Pixel).

**Pubblicazione:** Cloudflare Workers (Static Assets) dal ramo `gh-pages` del repository privato → https://frisbee-stats-coach.ale-spiritigliozzi.workers.dev (build riuscito). Intestazioni e comportamento sul server reale non verificati da questa sessione (la rete li blocca).
