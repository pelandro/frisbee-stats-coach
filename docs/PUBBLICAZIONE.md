# Pubblicare e installare l'app

Il codice sta nel repository **privato** `pelandro/frisbee-stats-coach`. L'app pronta da servire è nel ramo **`gh-pages`**: la costruisco io con `npm run publish:pages` (contiene già tutto, non c'è nulla da compilare). Cloudflare Pages legge quel ramo e lo mette online.

## Una volta sola — Cloudflare Pages (repository privato)

L'interfaccia di Cloudflare cambia spesso: se un nome è leggermente diverso, cerca quello più simile.

1. Entra in **dash.cloudflare.com** → **Workers & Pages** → **Create** (Crea applicazione).
   Cloudflare propone di default "Workers": cerca il collegamento **«Looking to deploy Pages? Get started»** (o la scheda **Pages**) → **Connect to Git** (*Import an existing Git repository*).
2. Scegli **GitHub** e il tuo account. Se il repository `frisbee-stats-coach` non compare, usa **Configure GitHub App / Add account** e consenti l'accesso a quel repository (va bene "Only select repositories").
3. Seleziona **frisbee-stats-coach** → **Begin setup**.
4. Compila così:
   - **Project name:** per esempio `frisbee-stats` (l'indirizzo sarà `https://frisbee-stats.pages.dev`; se il nome è occupato, aggiungi qualcosa).
   - **Production branch:** `gh-pages`
   - **Framework preset:** `None`
   - **Build command:** *lascialo vuoto*
   - **Build output directory:** *lascialo vuoto* (se il campo è obbligatorio: `/`)
5. **Save and Deploy.** Dopo circa un minuto compare l'indirizzo dell'app.
6. **Consigliato:** nel progetto → **Settings → Builds → Branch control** → *Preview branches* → **None** (altrimenti Cloudflare pubblica anche i rami `main` e `sviluppo`, che non contengono l'app pronta).

Quando ho il tuo indirizzo, lo scrivo qui nel documento e nella checklist.

> Il sito sarà raggiungibile da chiunque conosca l'indirizzo, ma l'ho impostato per **non farsi indicizzare** dai motori di ricerca (file `_headers`) e non contiene dati tuoi: i dati restano sul tuo telefono.
> Alternativa gratuita con repository pubblico: GitHub Pages (*Settings → Pages → Deploy from a branch → gh-pages / root*), indirizzo `https://pelandro.github.io/frisbee-stats-coach/`.

## Ad ogni aggiornamento (lo faccio io)

`npm run publish:pages` aggiorna il ramo `gh-pages`; Cloudflare lo ripubblica da solo in circa un minuto (in Cloudflare → *Deployments* vedi lo stato).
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

Fonti: [Cloudflare Pages – guida](https://developers.cloudflare.com/pages/get-started/guide/) · [Cloudflare Pages – file `_headers`](https://developers.cloudflare.com/pages/configuration/headers/)
