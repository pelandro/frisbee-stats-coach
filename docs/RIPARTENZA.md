# Ripartenza: come riprendere il lavoro in una chat nuova

Nota per chi (persona o assistente) riparte da zero. Non è un file letto in automatico: va indicato all'inizio della chat («leggi `docs/RIPARTENZA.md`»). Lo stato preciso degli interventi è in `docs/REGISTRO-PASSI.md`.

## Cos'è
**Frisbee Stats Coach**: PWA per registrare e analizzare partite di Ultimate Frisbee (italiano). Codice senza framework: moduli ES in `app/js/` (numerati, l'ordine dei numeri è l'ordine logico), CSS in `app/css/00…15`. Persistenza in `localStorage` (`ult-stats2`) con copie automatiche; sincronizzazione online con Supabase facoltativa; pubblicazione su Cloudflare dal ramo `gh-pages`.

Dove guardare:
- Stato globale: `app/js/00a-stato.js` (`S` dati salvati, `UI` stato dell'interfaccia, `SYS`).
- Click: `app/js/33-gestore-click.js` (attributi `data-a` / `data-v`); campi: `39-gestori-input.js`.
- Disegno: `app/js/32-render.js` (`render`, `renderKeep`).
- Come si mostrano i dati (regole e mappa): `docs/PRESENTAZIONE-DATI.md`; pezzi in `12a-componenti-dati.js`, pagine in `27h-statistiche-livelli.js`.
- Statistiche di sempre: `07-statistiche.js`; avanzate (passaggi, campo, heat map): `27a…27h`, `33a…33c`, `05a`.
- Colori, testi, angoli, durate: token in `app/css/00-token.css` (nessun valore a caso; vedi `tools/lint-css.mjs`).
- Documenti: `docs/ARCHITETTURA.md`, `docs/STATISTICHE-AVANZATE.md` (formule), `docs/PUBBLICAZIONE.md`, `docs/TEST.md`.

Versioni: ogni pubblicazione ha un **codice** (hash del contenuto, 12 caratteri) e un **numero progressivo**. Il numero parte da 86 (l'ultima versione dell'artefatto da cui è nata l'app, dato fornito dall'utente: `buildBase` in `tools/hosting.json`) e sale di uno a ogni contenuto nuovo: la 36ª pubblicazione dal repository, e9fe2b88e502, è la **122**. Si vede in Impostazioni → Salvataggio come «Versione dell’app: 123 · codice» (la prima con il numero è la 123); lo scrive `tools/publish-pages.mjs` in `build.json`.

## Regole di lavoro concordate con l'utente
- Risposte e rapporti **in italiano**, semplici ma completi e precisi. Rapporto finale: cosa cambia / test passati / cosa resta.
- **Test mirati** a ogni modifica; commit e push a ogni checkpoint su un ramo con nome parlante. **Niente lavoro inutile a ogni aggiornamento:** si prova e si tocca solo ciò che il cambiamento riguarda (un ritocco di colori → lint dei fogli, accessibilità/vetro/barra se toccano quelle parti; non la suite intera, non le baseline, non le mutazioni). La suite completa (`npm test`) serve prima di una pubblicazione, non a ogni modifica.
- **Prima di lavorare, leggere i documenti**: questo file, `docs/TEST.md` e, per l'area toccata, `docs/ARCHITETTURA.md` e `docs/REGISTRO-PASSI.md`. Le regole concordate sono qui, non nella memoria della chat.
- **Pubblicare solo dopo la conferma esplicita dell'utente** (mai di propria iniziativa, nemmeno dopo un «aggiorna l'app»). Quando scrive «pubblica»: ci si mette su `main` aggiornato (il lavoro ci arriva con una pull request), `npm run publish:pages`, poi dire l'id versione e come verificarla (Impostazioni → Salvataggio).
- **Unire in `main` passa sempre da una pull request:** (1) si apre la PR dal ramo di lavoro verso `main`; (2) si aspetta che le prove siano verdi; (3) si fa il merge; (4) si controlla che il ramo della PR sia sparito: GitHub lo elimina da solo, se non succede lo elimina l'assistente, dopo aver verificato che tutti i suoi commit siano in `main`. Il lavoro successivo riparte da `main` aggiornato. Rami fissi, da non eliminare mai: `main` (l'unica versione buona) e `gh-pages` (il sito pronto, scritto solo da `publish:pages`). Il controllo «Workers Builds» di Cloudflare può essere rosso sulle PR: non riguarda il codice (`docs/PUBBLICAZIONE.md`, passo 6). Il merge si fa quando l'utente lo ha chiesto o autorizzato; pubblicare il sito e inviare a TestFlight restano autorizzazioni a parte.
- **Foto dell'app iOS: solo quelle che servono.** Non si rifotografa tutto a ogni pull request: si indicano le schermate toccate con `[foto: linea meta]` nel messaggio del commit (iPhone, tema scuro, anche di lato) e si guardano solo quelle. Se la modifica non tocca la grafica dell'app, niente foto: bastano le prove e la compilazione. «Tutti» gli stati solo dopo un cambio della grafica generale o su richiesta.
- Niente `CLAUDE.md`, niente sotto-agenti.
- Non dire mai di aver verificato su iPhone/iPad o online ciò che non è stato verificato: il browser di prova è headless e il proxy blocca `workers.dev`.
- Dati di prova e immagini: solo nomi e facce inventati.

## Come si prova
```
node tools/lint-app.mjs        node tools/lint-css.mjs
APP_TARGET=app npm run -s test:unit       # senza APP_TARGET=app molti test dell'app si saltano
node tests/golden/run.mjs      node tests/visual/run.mjs
node tests/pwa/run.mjs  tests/security/run.mjs  tests/barra/run.mjs  tests/vetro/run.mjs  tests/sql/run.mjs
```
- Aggiornare le baseline solo dopo aver guardato le differenze: `node tests/golden/run.mjs --update --approve="motivo"` e, dopo `rm -rf tests/visual/actual`, `node tests/visual/run.mjs --update --approve="motivo"`.
- Le immagini visive vengono riscritte anche per rumore di sfocatura: dopo l'aggiornamento **ripristinare con `git checkout` quelle che non c'entrano** e correggere l'elenco in `tests/visual/baseline/APPROVAZIONI.md`.
- Le schermate per Google Play si generano con `node tools/schermate-play.mjs <cartella> [telefono|tablet|tutto]`.

## Cose da sapere (già inciampate)
- Il click è delegato: un nuovo comando è un `data-a="nome"` più un ramo in `33-gestore-click.js` (o `33a/33b/33c` per l'avanzata).
- Dentro gli SVG i testi usano unità del disegno (1.7 / 2.4 / 3.6), mai i token da schermo (test `svg-testi.test.mjs`).
- `offA(why, cls)` genera già l'attributo `class`: non scriverne un secondo.
- Una classe CSS non va riusata con significati diversi tra fogli (`tools/lint-css.mjs`).
- Le classi che il codice aggiunge al volo (per esempio `prs` sul tasto premuto, `classList.add`) non devono essere riusate come classi di markup: una regola come `display:none` su quel nome farebbe sparire il tasto sotto il dito (bug dei tasti di Squadra, test `squadra-tasti.test.mjs`).
- Qualunque testo che arriva da file o dalla rete passa da `impClean` (`34a-backup-importa.js`); il campo `img` (foto del giocatore) accetta solo un JPEG in data URL (`IMG_OK` in `03-stato-dati.js`).
- Se Cloudflare scrive «error occurred while fetching repository» è l'accesso di Cloudflare a GitHub, non l'app: Retry, poi ricollegare il repository nelle impostazioni del progetto e controllare l'app GitHub. Il ramo `gh-pages` è piccolo (meno di 1 MB).

- La versione pubblicata è l'hash del contenuto **servito**, cioè senza commenti (`tools/strip-comments.mjs`): cambiare solo un commento non produce una versione nuova. Un test che vuole una «versione B» deve cambiare il codice (vedi `tests/pwa/run.mjs`).

## Idee aperte (non decise)
- Pacchetto per Google Play (TWA con Bubblewrap o PWABuilder), icona 512×512 e immagine 1024×500, didascalie sulle schermate.
- PDF di partita: la heat map usa ancora riquadri grandi (16 × 8).
- Foto del giocatore: oggi solo nella scheda giocatore e nella rosa.
- Pagine oltre i 1000 px: solo la registrazione avanzata usa tutta la larghezza.
