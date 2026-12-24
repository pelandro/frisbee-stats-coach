/* Conto alla rovescia dopo un timeout: una riga sotto i tasti dei timeout, con la durata che si cambia lì (la ricorda per le volte dopo).
   È solo un orologio: non entra nei dati della partita. Su iPhone (app nativa) il tempo e la vibrazione li gestisce iOS. */
import {S, UI} from './00a-stato.js';
import {fmt} from './05-helper-partita.js';
import {haptic} from './31-effetti.js';

export const TMC_STEP = 15, TMC_MIN = 15, TMC_MAX = 300;
export const tmcLen = () => { const n = +S.tod; return n >= TMC_MIN && n <= TMC_MAX ? n : 75; };   /* 75 secondi: la durata più comune; si cambia con − e + */
/* a che punto è la partita (i cambi per infortunio si fanno anche a gioco fermo): se cambia, si è ripreso a giocare */
const tmcAt = g => g.points.length + ':' + (g.cur ? g.cur.events.filter(e => e.t !== 'inj').length : -1);
export function tmcStart(g, team) { UI.TMC = {gid: g.id, team, t0: Date.now(), said: false, at: tmcAt(g), n: g.tos.length}; }
export function tmcStop() { UI.TMC = null; }
/* il conto della partita aperta, o null. Sparisce da solo un minuto dopo la fine, quando il timeout viene annullato o quando il gioco riprende */
export function tmcNow(g) {
  const c = UI.TMC; if (!c || !g || c.gid !== g.id || g.tend) return null;
  const end = c.t0 + tmcLen() * 1000, left = end - Date.now();
  if (left < -60000 || g.tos.length < c.n || tmcAt(g) !== c.at) { UI.TMC = null; return null; }
  return {who: c.team === 'us' ? 'Timeout noi' : 'Timeout loro', start: c.t0, end, left: Math.max(0, left), over: left <= 0, len: tmcLen()};
}
export function tmcAct(a, v) {
  if (a === 'tmcx') tmcStop();
  else if (a === 'tmcd') { S.tod = Math.max(TMC_MIN, Math.min(TMC_MAX, tmcLen() + (v === '-' ? -TMC_STEP : TMC_STEP))); if (UI.TMC) UI.TMC.said = false; }
}
const tmcTxt = c => c.over ? 'Tempo finito' : fmt(Math.ceil(c.left / 1000) * 1000);
export function tmcRow(g) {
  const c = tmcNow(g); if (!c) return '';
  return `<div class="tmc${c.over ? ' over' : ''}"><div class="tmcl"><span>${c.who}</span><b id="tmct" role="timer">${tmcTxt(c)}</b></div><div class="stp"><button data-a="tmcd" data-v="-" aria-label="Durata del timeout: meno 15 secondi (ora ${fmt(c.len * 1000)})">−15</button><i></i><button data-a="tmcd" data-v="+" aria-label="Durata del timeout: più 15 secondi (ora ${fmt(c.len * 1000)})">+15</button></div><button class="tmcx" data-a="tmcx" aria-label="Chiudi il conto alla rovescia">✕</button></div>`;
}
/* ogni secondo (solo web): aggiorna il testo e, alla fine, vibra una volta */
export function tmcTick(g) {
  const c = tmcNow(g), el = document.getElementById('tmct'); if (!c) { if (el) el.closest('.tmc').remove(); return; }
  if (el) { el.textContent = tmcTxt(c); el.closest('.tmc').classList.toggle('over', c.over); }
  if (c.over && UI.TMC && !UI.TMC.said) { UI.TMC.said = true; haptic(2); }
}
