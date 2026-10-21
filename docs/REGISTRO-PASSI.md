# Registro dei passi

Ogni passo è un commit sul ramo `sviluppo`. I tag git si creano in locale ma l'ambiente di sviluppo non riesce a pubblicarli su GitHub: per questo gli hash dei checkpoint sono annotati qui.

| Passo | Commit | Stato |
|---|---|---|
| Originale congelato + piano | `44d8575` (tag locale `v0-originale`) | ✅ su GitHub (`main`) |
| Fase 0 — rete di sicurezza | vedi `git log` (commit "Fase 0") | ✅ completata: 71 test unitari, 7 scenari golden (126/126 azioni), 42 screenshot, 14 difetti introdotti rilevati |
| Fase 1 — divisione in file | vedi `git log` (commit "Fase 1") | ✅ `app/` = originale riga per riga (`node tools/verify-split.mjs`); suite completa identica sul target `app` |
