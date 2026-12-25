# App iOS · Analisi della PWA e inventario

Fotografia della PWA di partenza (versione pubblicata v150, commit `fb82707`). Per i dettagli di codice e dati: [`../ARCHITETTURA.md`](../ARCHITETTURA.md), [`../DATI.md`](../DATI.md), [`../STATISTICHE-AVANZATE.md`](../STATISTICHE-AVANZATE.md).

## 1. Com'è fatta la PWA
- JavaScript in moduli ES senza librerie (~70 file in `app/js/`), 17 fogli di stile, nessun framework.
- Stato unico `S` (dati), `UI` e `SYS` (interfaccia); un solo gestore dei tocchi basato su `data-a` / `data-v`.
- Dati: `localStorage` (principale, compresso oltre 1 M di caratteri), IndexedDB (seconda copia e copie automatiche), Supabase facoltativo.
- Rete: solo Supabase (se si accede) e Open-Meteo (vento, su richiesta).
- Uso offline e aggiornamento con service worker. Pubblicazione su Cloudflare.

## 2. Inventario delle funzionalità

### Partite e registrazione
- Creazione partita: nome, data, ora, evento, squadra, categoria Open/Mixed, erba/sabbia, giocatori in campo, tetto, timeout per tempo, chi attacca per primo, formati personalizzati (anche «continuous play»).
- Preparazione della meta: scelta della linea, selezione rapida (ultima linea, tutti, nessuno), linee di attacco/difesa, maggioranza di genere nel Mixed, tipo O/D, half.
- Meta dal vivo: pull (dentro/fuori), goal con assist e tipo (normale/sparo), Callahan, turnover per tipo e zona, difesa per tipo, errore avversario, meta subita, infortunio e cambio, stelle e 💀, zona/uomo, timeout nostri e loro, annulla, correzione immediata degli eventi.
- Registrazione avanzata (facoltativa): passaggi, campo toccabile, posizioni, dimensioni del campo, soglia «huck», cambio di modalità a partita iniziata.
- Fine, riapertura, modifica a posteriori di mete ed eventi, note, vento (a mano o da meteo online), eliminazione con annulla.

### Statistiche
- Quattro livelli (Riepilogo, Analisi, Giocatori, Mete o Storico) per partita e generali; filtri per periodo e uomo/zona; categoria e squadra.
- Hold, break, clean hold, break chance, turnover e difese per meta, andamento, confronto 1º/2º tempo, uomo contro zona, connection, linee, per evento e per avversario.
- Tabella e scheda giocatore (con foto, grafici, filtri); passaggi: percentuali, distanze, heat map, play-by-play.
- Recap per meta e riepilogo testuale da copiare.

### Rosa, squadre, eventi
- Giocatori: nome, numero, ruolo, linea, genere, foto; numeri e ruoli per squadra.
- Squadre ed eventi/tornei con pagina riassuntiva ed esportazione.

### Salvataggio, esportazione, sincronizzazione
- Salvataggio a ogni tocco, copie automatiche e recupero da archivio rovinato, protezione da versioni più recenti.
- Backup JSON, PDF con backup incorporato, CSV/JSON avanzati, importazione «Unisci» o «Ripristina tutto» con pulizia dei dati.
- Account email/password, sincronizzazione fra dispositivi con gestione dei conflitti, più account sullo stesso telefono.

### Interfaccia e preferenze
- Tema chiaro/scuro di sistema, Modalità campo (contrasto alto, effetti ridotti, testo grande, schermo sempre acceso), Aiuto, stati vuoti, avvisi con «Annulla», vibrazioni.
- Solo web: effetto «vetro» regolabile, barra trascinabile, scorciatoie da tastiera, installazione e aggiornamento della PWA.

## 3. Problemi, debito tecnico e rischi trovati

| # | Cosa | Gravità | Stato |
|---|---|---|---|
| 1 | Il progetto Supabase configurato non è più raggiungibile (dominio inesistente; il flusso «Tieni attivo Supabase» fallisce dal 4 dicembre 2026). Sincronizzazione e accesso non funzionano nella PWA (l'app iOS ora usa iCloud e non ne ha bisogno) | **Alta** | **Da risolvere da parte tua** nel pannello Supabase |
| 2 | L'etichetta «Dio porco» (scheda della meta, tabella, legenda, report) è una bestemmia: probabile rifiuto in revisione (linee guida 1.1) | Alta per l'App Store | **Risolto**: ora si chiama «Giocata da dimenticare» |
| 3 | «Frisbee» è un marchio registrato (Wham-O) | Media | Risolto: l'app si chiama «Ultimate Stats». Va verificato che il nome sia libero in App Store |
| 4 | Nella PWA i token di accesso stanno in `localStorage` | Media | In iOS stanno nel Portachiavi |
| 5 | `npm audit` segnala 1 vulnerabilità critica in `cross-spawn` (solo dipendenza di sviluppo, non finisce nell'app) | Bassa | Non corretta |
| 6 | Il flusso «Prove» usava `ubuntu-latest`, diventato incompatibile con il WebKit di Playwright | Bassa | Corretto (`ubuntu-24.04`), non ancora eseguito |
| 7 | 40 moduli si importano in ciclo; gestore dei tocchi a catena `if/else` | Debito tecnico | Invariato (la PWA non è stata toccata) |

## 4. Sicurezza
- Positivo: Content-Security-Policy; regole per utente nel database (RLS) e ruolo anonimo senza permessi; importazione ripulita; nel codice solo la chiave pubblica «anon» (verificato anche in `engine.js`: nessuna `service_role`/`secret`).
- App iOS: in rete solo `api.open-meteo.com` (HTTPS, senza cookie né cache, reindirizzamenti rifiutati) e iCloud tramite CloudKit; nessun accesso né password; file protetti fino al primo sblocco; nessun tracciamento, pubblicità o libreria di terze parti.
- Il database in sé non è stato riesaminato dal vivo (servizio non raggiungibile).
