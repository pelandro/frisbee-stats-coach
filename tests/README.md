# Test

Rete di sicurezza per sviluppare senza cambiare il comportamento dell'app. Tutto parte dall'**originale congelato** in `../original/`.

| Comando | Cosa fa | Tempo |
|---|---|---|
| `npm test` | Tutto: unitari + golden master + visivi | ~2 min |
| `npm run test:quick` | Unitari + golden master (senza screenshot) | ~1 min |
| `npm run test:unit` | Logica e statistiche, numeri calcolati a mano | pochi secondi |
| `npm run test:golden` | Scenari completi nel browser: confronta HTML, file generati e stato salvato con la baseline | ~50 s |
| `npm run test:visual` | Screenshot (telefono chiaro/scuro e schermo largo) con tolleranza per la sfocatura | ~50 s |
| `npm run test:mutation` | "Test dei test": introduce 14 difetti noti nell'originale e controlla che vengano rilevati | ~15 min |

Richiede Node ≥ 20 e Playwright (`npm install`; se manca il browser: `npx playwright install chromium`).

## Come funzionano

- **Golden master** (`tests/golden/`): 7 scenari in Chromium con orologio finto sospeso (i timer avanzano solo quando lo decide il test), `Math.random` a seme fisso e movimento ridotto. A ogni passo si salva l'HTML dell'app (più barra titolo, tab, anteprima report, avvisi), i file generati (backup JSON, PDF byte-per-byte) e lo stato salvato. Misura anche la **copertura** delle azioni dell'interfaccia (`data-a`): oggi 126/126 raggiungibili.
- **Baseline** (`tests/golden/baseline/`, `tests/visual/baseline/`): generata **solo** dall'originale (`npm run golden:update`, `npm run visual:update` rifiutano altri target). Se un cambiamento di comportamento è voluto, si rigenera la baseline *a mano e rivedendo la differenza*.
- **Unitari** (`tests/unit/`): caricano il JavaScript originale in un ambiente isolato di Node (`node:vm`) con un DOM finto. Dati di prova in `tests/fixtures/builders.mjs` (solo dati sintetici).
- **S5** (`s5-casi-limite`) fotografa due difetti noti (archivio corrotto sovrascritto, `id` malevolo non sanificato): in Fase 3 cambieranno di proposito.

## Quando un test fallisce

`tests/golden/run.mjs` stampa la prima riga diversa fra atteso e ottenuto e salva il risultato in `tests/golden/actual/` (ignorato da git); gli screenshot diversi finiscono in `tests/visual/actual/`.
