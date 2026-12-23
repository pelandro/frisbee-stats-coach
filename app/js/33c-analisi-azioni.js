/* ---- Registrazione avanzata: azioni delle analisi (prefisso an_) e riproduzione del play-by-play ----
   Tutto stato dell'interfaccia (UI.AN): nessuna di queste azioni modifica i dati della partita. */
import {S, UI} from './00a-stato.js';
import {G} from './05-helper-partita.js';
import {saveFile} from './00-piattaforma-file.js';
import {stats} from './07-statistiche.js';
import {agg} from './16-aggregati-linee.js';
import {fv} from './26-filtri.js';
import {toast} from './21-avvisi.js';
import {render} from './32-render.js';
import {TRK_HF, TRK_HK, trkPlay} from './27d-avanzata-analisi.js';
import {TRK_EXPF, trkCsv, trkJson, trkRowsEve, trkRowsPas, trkRowsPos, trkRowsSta} from './27g-avanzata-esporta.js';

const ANCP_MAX = 4;
/* chiamata dal gestore dei tocchi per le azioni an_*; g = la partita aperta (o null nelle statistiche generali) */
export function anAct(a, v, g) {
  const A = UI.AN;
  if (a === 'an_hk') { if (TRK_HK.includes(v)) A.hk = v; }
  else if (a === 'an_hw') A.hw = !v || v === A.hw ? null : v;
  else if (a === 'an_hv') A.hv = v === 'p' ? 'p' : 'z';
  else if (a === 'an_hf') A.hf = TRK_HF.includes(v) ? v : 'all';
  else if (a === 'an_pp') { const i = +v; if (Number.isInteger(i) && i >= 0) { A.pi = i; A.st = 0; A.play = false; } }
  else if (a === 'an_ps') {
    const N = g ? (trkPlay(g, A.pi) || {steps: []}).steps.length : 0; A.play = false;
    if (v === 'r') A.st = 0; else if (v === 'b') A.st = Math.max(0, A.st - 1); else if (v === 'n') A.st = Math.min(N, A.st + 1); else if (v === 'e') A.st = N;
  } else if (a === 'an_pj') {   /* si va a un passo preciso dell'elenco (v = indice del passo: si vede fino a quello) */
    const N = g ? (trkPlay(g, A.pi) || {steps: []}).steps.length : 0, i = +v; A.play = false;
    if (Number.isInteger(i) && i >= 0 && i < N) A.st = i + 1;
  } else if (a === 'an_pl') {
    A.play = !A.play;
    if (A.play) { const m = g ? trkPlay(g, A.pi) : null; if (!m || A.st >= m.steps.length) A.st = 0; }
  } else if (a === 'an_cp') {
    const i = A.cp.indexOf(v);
    if (i >= 0) A.cp.splice(i, 1); else { if (A.cp.length >= ANCP_MAX) A.cp.shift(); A.cp.push(v); }
  } else if (a === 'an_cm') A.cm = v === 'r' ? 'r' : 'b';
  else if (a === 'an_rr') A.rr = v === '1' ? 1 : 0;
  else if (a === 'an_sp') A.sp = v === ',' ? ',' : ';';
  else if (a === 'an_ex') anExport(v, g);
}
/* esportazione: i dati che si stanno guardando (partita aperta, o partite incluse nelle statistiche generali), un file per tocco */
const slug = t => String(t || 'dati').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'dati';
function anExport(v, g) {
  if (!TRK_EXPF[v]) return;
  const b = g ? fv(g) : agg(), gl = (b.gm || [b]).filter(x => x.points.length || x.cur), o = {sep: UI.AN.sp === ',' ? ',' : ';'};
  const ros = {}; [].concat(...gl.map(x => x.roster)).forEach(r => { ros[r.id] = r; });
  const ctx = {games: gl, rows: stats(b), name: id => String((ros[id] || {name: '?'}).name), num: id => (ros[id] && ros[id].num != null && ros[id].num !== '' ? ros[id].num : null)};
  const rows = {sta: trkRowsSta, eve: trkRowsEve, pas: trkRowsPas, pos: trkRowsPos}[v];
  const text = v === 'jso' ? JSON.stringify(trkJson(ctx), null, 1) : trkCsv(rows(ctx), o);
  const fn = 'ultimate-' + slug(g ? g.name : 'generali') + '-' + TRK_EXPF[v] + '-' + new Date().toISOString().slice(0, 10) + (v === 'jso' ? '.json' : '.csv');
  saveFile(fn, new Blob([text], {type: v === 'jso' ? 'application/json' : 'text/csv;charset=utf-8'})).then(r => toast(r.status === 'declined' ? 'Download annullato' : 'File pronto ✓'), () => toast('Errore nel salvataggio',{err:1}));
}
/* un passo ogni 0,9 secondi finché la riproduzione è accesa; si ferma alla fine o se si lascia la schermata delle statistiche */
export function anTick() {
  const A = UI.AN; if (!A.play) return false;
  const g = S.gid ? G() : null;
  if (!g || S.tab !== 'stats') { A.play = false; return false; }
  const m = trkPlay(g, A.pi);
  if (!m || A.st >= m.steps.length) { A.play = false; return true; }
  A.st++; if (A.st >= m.steps.length) A.play = false;
  return true;
}
export function init33c() { setInterval(() => { if (anTick()) render(); }, 900); }
