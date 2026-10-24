/* ---- Registrazione avanzata: azioni delle analisi (prefisso an_) e riproduzione del play-by-play ----
   Tutto stato dell'interfaccia (UI.AN): nessuna di queste azioni modifica i dati della partita. */
import {S, UI} from './00a-stato.js';
import {G} from './05-helper-partita.js';
import {render} from './32-render.js';
import {TRK_HK, trkPlay} from './27d-avanzata-analisi.js';

const ANCP_MAX = 4;
/* chiamata dal gestore dei tocchi per le azioni an_*; g = la partita aperta (o null nelle statistiche generali) */
export function anAct(a, v, g) {
  const A = UI.AN;
  if (a === 'an_hk') { if (TRK_HK.includes(v)) A.hk = v; }
  else if (a === 'an_hw') A.hw = !v || v === A.hw ? null : v;
  else if (a === 'an_pp') { const i = +v; if (Number.isInteger(i) && i >= 0) { A.pi = i; A.st = 0; A.play = false; } }
  else if (a === 'an_ps') {
    const N = g ? (trkPlay(g, A.pi) || {steps: []}).steps.length : 0; A.play = false;
    if (v === 'r') A.st = 0; else if (v === 'b') A.st = Math.max(0, A.st - 1); else if (v === 'n') A.st = Math.min(N, A.st + 1); else if (v === 'e') A.st = N;
  } else if (a === 'an_pl') {
    A.play = !A.play;
    if (A.play) { const m = g ? trkPlay(g, A.pi) : null; if (!m || A.st >= m.steps.length) A.st = 0; }
  } else if (a === 'an_cp') {
    const i = A.cp.indexOf(v);
    if (i >= 0) A.cp.splice(i, 1); else { if (A.cp.length >= ANCP_MAX) A.cp.shift(); A.cp.push(v); }
  } else if (a === 'an_cm') A.cm = v === 'r' ? 'r' : 'b';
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
