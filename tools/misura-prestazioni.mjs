// Misura i tempi dell'app con un archivio grande (milisecondi per operazione, media di 10 prove): salvataggio a ogni tocco, firma per la sincronizzazione, statistiche e ridisegni.
// Uso: node tools/misura-prestazioni.mjs [partite=60] [rallentamento CPU=1]   (4 = circa un telefono medio; i numeri veri su iPhone vanno presi a mano)
// Metà delle partite sono in registrazione avanzata (con passaggi), 20 mete ciascuna.
import { createHarness, shutdown } from '../tests/golden/lib/harness.mjs';
import { makeRoster, makeState, genGame, gid, BASE_TS } from '../tests/fixtures/builders.mjs';
import { toAvanzata } from '../tests/fixtures/avanzata.mjs';
const roster = makeRoster(14, { gender: false });
const N = +process.argv[2] || 60;
const games = Array.from({ length: N }, (_, i) => { const g = genGame({ id: gid(i + 1), name: 'vs ' + (i + 1), roster, date: '18/10/2026', startTs: BASE_TS - (N - i) * 86400000, seed: 100 + i, nPoints: 20 }); return Object.assign(i % 2 ? toAvanzata(g, { seed: i + 1, kmin: 2, kspan: 6 }) : g, { u: 1 }); });
const h = await createHarness({ target: 'app', seed: makeState({ roster, games, extra: { ru: 1 } }), viewport: { width: 390, height: 844 } });
const cdp = await h.page.context().newCDPSession(h.page); const TH = +process.argv[3] || 1; if (TH > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: TH });
const R = 10, res = { games: N, cpu: 'x' + TH };
const timeit = async (name, code) => { const a = process.hrtime.bigint(); await h.page.evaluate(`(()=>{for(let i=0;i<${R};i++){${code}}})()`); res[name] = Math.round(Number(process.hrtime.bigint() - a) / 1e6 / R); };
res.json_kb = await h.page.evaluate(() => Math.round(JSON.stringify(S).length / 1024));
await timeit('persist_ms', 'persistLocal()'); await timeit('stamp_ms', 'stamp()');
await timeit('stats_tutte_ms', 'stats(aggP())'); await timeit('trkStatAll_ms', 'trkStatAll(S.games)');
await timeit('render_home_ms', "S.tab='home';render()"); await timeit('render_generali_ms', "S.tab='all';UI.LV='r';render()"); await timeit('render_generali_dettagli_ms', "S.tab='all';UI.LV='d';render()"); await timeit('render_generali_analisi_ms', "S.tab='all';UI.LV='a';render()");
await h.page.evaluate(id => { S.gid = id; S.tab = 'stats'; UI.LV = 'd'; render(); }, gid(N)); await timeit('render_stats_partita_ms', 'render()');
const t = res;
console.log(JSON.stringify(t));
await h.close(); await shutdown();
