# Pubblicare e installare l'app

**Indirizzo dell'app: https://frisbee-stats-coach.ale-spiritigliozzi.workers.dev**

Il codice sta nel repository **privato** `pelandro/frisbee-stats-coach`. L'app pronta da servire è nel ramo **`gh-pages`**: la costruisco io con `npm run publish:pages` (contiene già tutto, non c'è nulla da compilare). Cloudflare Pages legge quel ramo e lo mette online.

## Una volta sola — Cloudflare (repository privato)

Cloudflare propone oggi due strade: **Workers** (quella che trovi di default) e **Pages**. Questa guida usa **Workers con file statici**: il progetto si collega al repository GitHub e pubblica il ramo `gh-pages`, che contiene già tutto il necessario (cartella `site/` con l'app e il file di configurazione `wrangler.jsonc`, generati da me).

1. **dash.cloudflare.com → Workers & Pages → Create → Import a repository** (collegamento a GitHub) → scegli `pelandro/frisbee-stats-coach` (se non compare: *Configure GitHub App* e consenti l'accesso a quel repository).
2. Nel progetto → **Settings → Builds**:
   - **Production branch:** `gh-pages`
   - **Build command:** *vuoto* (None)
   - **Deploy command:** `npx wrangler deploy` (quello di default, va bene)
   - **Root directory:** `/`
3. **Il nome del progetto (Worker) deve essere `frisbee-stats-coach`** (è quello scritto in `wrangler.jsonc`). Se nel tuo progetto è diverso, dimmelo e lo cambio io (oppure ricrea il progetto con quel nome).
4. Dopo il salvataggio parte un build; puoi rilanciarlo da **Deployments → Retry build** o aspettare il prossimo aggiornamento.
5. L'indirizzo dell'app è quello del Worker: `https://frisbee-stats-coach.ale-spiritigliozzi.workers.dev`.
6. **Consigliato:** in *Settings → Builds → Branch control* → *Preview branches* → **None**, così Cloudflare non prova a costruire anche `main` e i rami di lavoro (non contengono il sito pronto: nelle pull request comparirebbe un controllo rosso «Workers Builds»).

**Controllo rapido che sia online e di che versione è:** apri l'indirizzo in una **finestra privata** (lì non c'è nessuna copia in memoria) e guarda in Impostazioni → Salvataggio la riga **«Versione dell'app: …»**; oppure apri `…/sw.js` sempre in finestra privata: nelle prime righe c'è `const VERSION = "…"`. Nella finestra normale (e nell'app installata) `/sw.js` e l'app possono mostrare la versione **precedente**, perché il service worker serve la copia in memoria finché non scarica quella nuova (a un'apertura) e non la attiva (alla successiva; su iPhone chiudendo l'app dal selettore). `…/robots.txt` deve mostrare `Disallow: /` (il sito non si fa indicizzare).

**Se il build fallisce**, apri *View build* e dimmi l'ultima riga rossa. Le cause più probabili: nome del Worker diverso da `frisbee-stats-coach`, oppure il ramo di produzione non è `gh-pages`.

> Il sito sarà raggiungibile da chiunque conosca l'indirizzo, ma è impostato per **non farsi indicizzare** (`robots.txt` e intestazioni `_headers`) e non contiene dati tuoi: i dati restano sul tuo telefono.
> Alternative: Cloudflare **Pages** (stessa app, `node tools/publish-pages.mjs --layout=flat`: file alla radice del ramo) oppure GitHub Pages con repository pubblico.

## Ad ogni aggiornamento (lo faccio io)

`npm run publish:pages` (serve `npm ci` una volta: lo strumento che toglie i commenti usa `espree`) aggiorna il ramo `gh-pages` con il sito **senza i commenti** dei file `js/` e `css/` (`tools/strip-comments.mjs`; per una copia con i commenti: `node tools/build-dist.mjs <cartella> --con-commenti`); Cloudflare lo ripubblica da solo in circa un minuto (in Cloudflare → *Deployments* vedi lo stato).
Le app già installate ricevono l'aggiornamento da sole: **la prima riapertura scarica la novità, la riapertura successiva la mostra** (le pagine aperte non cambiano a metà partita).

## Installare l'app

**iPhone** (usa Safari, non altri browser)
1. Apri l'indirizzo in **Safari**.
2. Tocca **Condividi** (il quadrato con la freccia) → **Aggiungi alla schermata Home** → **Aggiungi**.
3. Apri l'app **dall'icona** sulla schermata Home. Deve aprirsi a tutto schermo, senza la barra di Safari.
4. Apri l'app una volta con internet acceso (scarica tutto), poi prova la **modalità aereo**: deve funzionare lo stesso.

**Android** (Chrome): apri l'indirizzo → menu ⋮ → **Installa app**.

## Da sapere

- **I dati sono separati.** L'app installata ha un archivio suo: non vede i dati di Safari né quelli dell'Artifact. All'inizio è vuota: usala per provare. I dati veri si portano dentro con «Importa backup» (Fase 5).
- **Se cancelli l'app dalla Home** (o i dati del sito dalle impostazioni di Safari) i dati dell'app vanno persi: fai ogni tanto «Scarica backup» e salvalo su iCloud Drive.
- **Senza internet** funziona tutto ciò che c'è oggi; la sincronizzazione online arriva nella Fase 6.
- Dopo la prova sul telefono, segui `docs/CHECKLIST-IPHONE.md` e dimmi cosa non va.

Fonti: [Cloudflare Workers – file statici](https://developers.cloudflare.com/workers/static-assets/) · [Cloudflare Pages – file `_headers`](https://developers.cloudflare.com/pages/configuration/headers/)
