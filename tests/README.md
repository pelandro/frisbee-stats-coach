# Test

Rete di sicurezza per sviluppare senza cambiare il comportamento dell'app. Tutto parte dall'**originale congelato** in `../original/`.
Panoramica, strategia, baseline e approvazioni, errori tipici e cosa i test non coprono: **[`../docs/TEST.md`](../docs/TEST.md)**. Qui ci sono i dettagli tecnici del harness.

| Comando | Cosa fa | Tempo |
|---|---|---|
| `npm test` | Tutto: controllo statico e struttura dei moduli + unitari + golden master + schema SQL + sicurezza + PWA + visivi | ~2 min |
| `npm run test:quick` | Come sopra, senza screenshot | ~40 s |
| `node tools/lint-app.mjs` | Moduli: nomi non definiti o ridefiniti, importazioni verso nomi esportati, nessuna istruzione al primo livello, `initNN()` in `main.js` (`--warnings` mostra il codice non usato; `--app=<cartella>` prova una copia) | 3 s |
| `node tools/lint-css.mjs` | Fogli di stile: una classe definita in due fogli con proprietà quasi del tutto diverse (stesso nome, due significati: è così che si sovrapposero i testi di «Cosa è cambiato»). Le eccezioni volute stanno in `tools/lint-css-eccezioni.json` | 1 s |
| `npm run test:unit` | Logica e statistiche, numeri calcolati a mano | pochi secondi |
| `npm run test:golden` | Scenari completi nel browser: confronta HTML, file generati e stato salvato con la baseline | ~50 s |
| `npm run test:visual` | Screenshot (telefono chiaro/scuro e schermo largo) con tolleranza per la sfocatura | ~50 s |
| `npm run test:vetro` | Vetro liquido della barra (Chromium): livelli `refract`/`css`/`solid`, filtro SVG, allineamento della lente sui pixel, ombra gemella, cambi a caldo, nessun `url()` nei fogli di stile | ~40 s |
| `npm run test:barra` | Barra delle schede con gesti veri (mouse e tocco, anche con «Riduci movimento»): tocco, premi e trascina, interruzione, rilascio oltre il bordo | ~25 s |
| `npm run test:pulsanti` | Ogni tipo di pulsante premuto davvero da 8 situazioni (errori, tasti muti o coperti, «Annulla»), poi le schermate ridisegnate su 8 formati (testi tagliati o sovrapposti, tasti piccoli). `--solo=partita` per una situazione, `--elenco` per l'elenco delle azioni | ~170 s |
| `npm run test:sql` | Schema SQL dell'archivio online provato con Postgres vero in-process (PGlite): regole per utente, vince la modifica più recente, lapidi, limiti | ~5 s |
| `npm run test:security` | Prova di iniezione di HTML: backup malevoli importati e 19 schermate percorse; la Content-Security-Policy ferma gli script | ~10 s |
| `npm run test:pwa` | Versione pubblicabile (`dist/`) sotto un sottopercorso: manifest, icone, installabilità, precache, uso con la rete spenta (il server fa cadere le connessioni), dati che restano, aggiornamento; profili iPhone (schermo/agente) e Android | ~40 s |
| `npm run test:mutation-app` | "Test dei test" per il codice nuovo della Fase 3: introduce 46 difetti in una copia di `app/` e controlla che i test unitari li rilevino | ~1 min |
| `npm run test:mutation` | "Test dei test": introduce 14 difetti noti nell'originale e controlla che vengano rilevati | ~15 min |

Richiede Node ≥ 20 e Playwright (`npm install`; se manca il browser: `npx playwright install chromium`).

## Baseline: due cartelle

- `baseline-originale/` (golden e visivi): **congelata**, generata dall'originale. Serve da riferimento fisso e al test dei test.
- `baseline/`: quella dell'**app**. Parte uguale all'originale e si cambia solo con `--approve="motivo"`: ogni approvazione finisce in `baseline/APPROVAZIONI.md` con le istantanee cambiate. La differenza fra le due cartelle (`git diff --no-index baseline-originale baseline`) è l'elenco esatto di ciò che è cambiato di proposito.

Per rivedere una modifica voluta: `node tests/golden/run.mjs --target=app --summary` raggruppa tutte le righe cambiate; se sono quelle attese, `node tests/golden/run.mjs --target=app --update --approve="motivo"`.

## Come funzionano

- **Golden master** (`tests/golden/`): 11 scenari in Chromium con orologio finto sospeso (i timer avanzano solo quando lo decide il test), `Math.random` a seme fisso e movimento ridotto. A ogni passo si salva l'HTML dell'app (più barra titolo, tab, anteprima report, avvisi), i file generati (backup JSON, PDF byte-per-byte) e lo stato salvato. Misura anche la **copertura** delle azioni dell'interfaccia (`data-a`): oggi 126/126 raggiungibili.
- **Unitari** (`tests/unit/`): caricano il JavaScript originale in un ambiente isolato di Node (`node:vm`) con un DOM finto. Dati di prova in `tests/fixtures/builders.mjs` (solo dati sintetici).
- **S8** (`s8-salvataggio-file`): scenario solo-app per `saveFile()` (foglio di condivisione riuscito/annullato/rifiutato, download normale) con verifiche esplicite.
- **S5** (`s5-casi-limite`) fotografa due difetti noti dell'originale (archivio corrotto sovrascritto, `id` malevolo non sanificato); nell'app il ramo `h.target === 'app'` prova le correzioni della Fase 3 (foglio «Dati non leggibili», quarantena, id scartati).
- **S9** (`s9-copie-automatiche`) e **S10** (`s10-memoria-piena`): scenari solo-app con **IndexedDB vero** (`idb: true`; di norma il harness lo spegne per non rendere i test dipendenti dai tempi): copie automatiche, ripristino, archivio illeggibile/vuoto con copia disponibile, memoria del telefono piena. Anche `navigator.storage` ha valori fissi nel harness.
- Dopo un ricaricamento della pagina gli scenari chiamano `h.harvest()` prima (altrimenti file e azioni toccate andrebbero persi).

## Quando un test fallisce

`tests/golden/run.mjs` stampa la prima riga diversa fra atteso e ottenuto e salva il risultato in `tests/golden/actual/` (ignorato da git); gli screenshot diversi finiscono in `tests/visual/actual/`.
- **Sincronizzazione (Fase 6):** `tests/helpers/fake-supabase.mjs` è un servizio online FINTO (stessi indirizzi e stesse regole di Supabase + `schema.sql`; si possono simulare assenza di rete, errori 401/429/500, sessioni scadute o revocate, orologio). I test unitari (`tests/unit/sync.test.mjs`) lo collegano a due «dispositivi» (due app caricate in Node); lo scenario `s11-sincronizzazione` usa richieste vere dal browser, intercettate con `page.route`. Con `sync: true` nello scenario il harness imposta `FSC_SYNC` e crea il servizio finto (`h.fake`); `h.until(espressione)` aspetta, in tempo reale, la fine di una sincronizzazione. Con l'orologio fisso due modifiche avrebbero la stessa data: lo scenario avanza il tempo di un minuto prima di ogni modifica.

