# Test

Rete di sicurezza per sviluppare senza cambiare il comportamento dell'app. Tutto parte dall'**originale congelato** in `../original/`.

| Comando | Cosa fa | Tempo |
|---|---|---|
| `npm test` | Tutto: struttura + controllo statico + unitari + golden master + visivi | ~1 min |
| `npm run test:quick` | Come sopra, senza screenshot | ~40 s |
| `node tools/verify-split.mjs` | Mostra esattamente quali file di `app/` differiscono dall'originale e se sono tra le modifiche dichiarate (`tools/modifiche-consentite.json`) | 1 s |
| `node tools/lint-app.mjs` | Variabili non definite o ridefinite nell'insieme dei file JS | 2 s |
| `npm run test:unit` | Logica e statistiche, numeri calcolati a mano | pochi secondi |
| `npm run test:golden` | Scenari completi nel browser: confronta HTML, file generati e stato salvato con la baseline | ~50 s |
| `npm run test:visual` | Screenshot (telefono chiaro/scuro e schermo largo) con tolleranza per la sfocatura | ~50 s |
| `npm run test:pwa` | Versione pubblicabile (`dist/`) sotto un sottopercorso: manifest, icone, installabilità, precache, uso con la rete spenta (il server fa cadere le connessioni), dati che restano, aggiornamento; profili iPhone (schermo/agente) e Android | ~40 s |
| `npm run test:mutation` | "Test dei test": introduce 14 difetti noti nell'originale e controlla che vengano rilevati | ~15 min |

Richiede Node ≥ 20 e Playwright (`npm install`; se manca il browser: `npx playwright install chromium`).

## Baseline: due cartelle

- `baseline-originale/` (golden e visivi): **congelata**, generata dall'originale. Serve da riferimento fisso e al test dei test.
- `baseline/`: quella dell'**app**. Parte uguale all'originale e si cambia solo con `--approve="motivo"`: ogni approvazione finisce in `baseline/APPROVAZIONI.md` con le istantanee cambiate. La differenza fra le due cartelle (`git diff --no-index baseline-originale baseline`) è l'elenco esatto di ciò che è cambiato di proposito.

Per rivedere una modifica voluta: `node tests/golden/run.mjs --target=app --summary` raggruppa tutte le righe cambiate; se sono quelle attese, `node tests/golden/run.mjs --target=app --update --approve="motivo"`.

## Come funzionano

- **Golden master** (`tests/golden/`): 7 scenari in Chromium con orologio finto sospeso (i timer avanzano solo quando lo decide il test), `Math.random` a seme fisso e movimento ridotto. A ogni passo si salva l'HTML dell'app (più barra titolo, tab, anteprima report, avvisi), i file generati (backup JSON, PDF byte-per-byte) e lo stato salvato. Misura anche la **copertura** delle azioni dell'interfaccia (`data-a`): oggi 126/126 raggiungibili.
- **Unitari** (`tests/unit/`): caricano il JavaScript originale in un ambiente isolato di Node (`node:vm`) con un DOM finto. Dati di prova in `tests/fixtures/builders.mjs` (solo dati sintetici).
- **S8** (`s8-salvataggio-file`): scenario solo-app per `saveFile()` (foglio di condivisione riuscito/annullato/rifiutato, download normale) con verifiche esplicite.
- **S5** (`s5-casi-limite`) fotografa due difetti noti (archivio corrotto sovrascritto, `id` malevolo non sanificato): in Fase 3 cambieranno di proposito.

## Quando un test fallisce

`tests/golden/run.mjs` stampa la prima riga diversa fra atteso e ottenuto e salva il risultato in `tests/golden/actual/` (ignorato da git); gli screenshot diversi finiscono in `tests/visual/actual/`.
