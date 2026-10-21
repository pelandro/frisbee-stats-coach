# Pubblicare e installare l'app

L'indirizzo dell'app sarà: **https://pelandro.github.io/frisbee-stats-coach/**

## Una volta sola (tu, dal browser)

1. **Rendi pubblico il repository** (GitHub Pages gratuito funziona solo così; nel repository non ci sono dati personali né chiavi, solo codice, test con dati inventati e documentazione).
   GitHub → repository → **Settings → General** → in fondo, *Danger Zone* → **Change visibility → Make public**.
2. **Attiva Pages**: **Settings → Pages** → *Build and deployment* → *Source*: **Deploy from a branch** → *Branch*: **gh-pages**, cartella **/ (root)** → **Save**.
3. Dopo circa un minuto, in cima alla stessa pagina compare l'indirizzo qui sopra.

> Se preferisci tenere il repository **privato**: usa Netlify o Cloudflare Pages (gratuiti, collegano il repository con un clic). Impostazioni: *Build command* `node tools/build-dist.mjs`, *Publish directory* `dist`.

## Ad ogni aggiornamento (lo faccio io)

`npm run publish:pages` costruisce la versione, la salva sul ramo `gh-pages` e la pubblica. Pages la mette online in circa un minuto.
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
