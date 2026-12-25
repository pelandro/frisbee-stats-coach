/* ---- Formati di partita: valori di partenza e nomi (dati puri, nessun accesso a S o UI) ----
   n = giocatori per squadra in campo · cap = punti per vincere · tmax = timeout per squadra · fld = campo in metri (L lunghezza totale con le end zone, W larghezza, Z profondità delle mete) ·
   huck = soglia di partenza degli huck (m; null = un terzo e rotti della lunghezza, vedi trkHuckM).
   INDOOR 5v5: regole del beach, campo di circa 30–40 × 15–20 m con mete da 3–5 m: i valori di partenza stanno nel mezzo (36 × 18 m, mete 4 m) e si possono cambiare partita per partita.
   PERSONALIZZATA: n, cap, tmax e campo li sceglie chi crea la partita (partono dal formato scelto prima) e restano nella partita (`maxp`, `cap`, `tmax`, `fld`).
   `cont` (solo personalizzata): continuous play, il pull c'è solo alla prima meta; dopo una meta il disco resta a terra e lo raccoglie chi l'ha subita (vedi `npSet` in 05-helper-partita.js). */
import {stepRow} from './01-util.js';
export const FORMATI = {
  grass:  {nome: 'Grass',          ico: '🌱', n: 7, cap: 15, tmax: 2, fld: {L: 100, W: 37, Z: 18}, huck: 35},
  beach:  {nome: 'Beach',          ico: '🏖', n: 5, cap: 13, tmax: 1, fld: {L: 75, W: 25, Z: 15}, huck: 35},
  indoor: {nome: 'Indoor',         ico: '🏟', n: 5, cap: 13, tmax: 1, fld: {L: 36, W: 18, Z: 4}, huck: 12},
  custom: {nome: 'Personalizzata', ico: '⚙️', n: 5, cap: 13, tmax: 1, fld: {L: 36, W: 18, Z: 4}, huck: null}
};
export const FMT_ORD = ['grass', 'beach', 'indoor', 'custom'];
/* limiti dei valori personalizzati (il campo è lo stesso intervallo accettato da trkFld) */
export const FMT_LIM = {n: [3, 9], cap: [3, 25], L: [20, 200, 5], W: [10, 100, 1], Z: [0, 30, 1]};   // [minimo, massimo, passo]
/* timeout per squadra: di più o di meno (da 0 a TMO_MAX), per la partita, la partita nuova e l'evento */
export const TMO_MAX = 9;
export const tmoStep = (n, v) => Math.max(0, Math.min(TMO_MAX, n + (v === '+' ? 1 : -1)));
export const fmtTmax = mode => (FORMATI[mode] || FORMATI.grass).tmax;
/* valori della partita (o del modulo «nuova partita») in base al formato; per la personalizzata contano i valori scelti */
export function fmtSpec(o) {
  const b = FORMATI[o && o.mode] || FORMATI.grass;
  const fld = o && o.fld && o.fld.L ? o.fld : b.fld;   // misure scelte per questa partita/evento (valgono per ogni formato)
  if (o && o.mode === 'custom') return {n: o.n || b.n, cap: o.cap || b.cap, fld, cont: !!o.cont};
  return {n: b.n, cap: b.cap, fld};
}
/* nome da mostrare: «🌱 Grass 7v7», «🏟 Indoor 5v5», «⚙️ Personalizzata 4v4»; senza formato scelto, vuoto. `corto`: senza icona né giocatori («Beach») */
export function fmtLabel(g, corto) {
  const q = FORMATI[g && g.mode]; if (!q) return '';
  const n = (g.maxp || (g.mode === 'custom' ? g.n : 0)) || q.n;
  if (corto) return q.nome + (g.mode === 'custom' ? ' ' + n + 'v' + n : '');
  return q.ico + ' ' + q.nome + ' ' + n + 'v' + n;
}
export const fmtInfo = (o, senzaCampo) => { const s = fmtSpec(o); return s.n + 'v' + s.n + ' · fino a ' + s.cap + (s.cont ? ' · continuous play' : '') + (senzaCampo ? '' : ' · campo ' + s.fld.L + ' × ' + s.fld.W + ' m, mete ' + s.fld.Z + ' m'); };
/* scelta «Pull ogni meta» / «Continuous play» (partita, evento e modulo «nuova partita» personalizzati): a = azione del tasto (il valore non serve, è un interruttore) */
export const fmtContHtml = (a, on) => `<div class="mu fs12 mt8">Come si riparte dopo una meta</div><div class="row segc mt4" role="group" aria-label="Come si riparte dopo una meta"><button data-a="${a}" data-v="0" class="${on ? '' : 'on'}" aria-pressed="${!on}">Pull ogni meta</button><button data-a="${a}" data-v="1" class="${on ? 'on' : ''}" aria-pressed="${!!on}">Continuous play</button></div>${on ? '<div class="mu fs12 mt4">Il pull c\u2019è solo alla prima meta. Poi chi segna lascia il disco a terra e lo raccoglie l\u2019altra squadra: si riparte subito, a ruoli invertiti.</div>' : ''}`;
/* un passo avanti o indietro di un valore personalizzato (k: n, cap, L, W, Z), dentro i limiti; Z non supera un terzo di L (come trkFld) */
export const fmtLim = (k, L) => [FMT_LIM[k][0], k === 'Z' ? Math.min(FMT_LIM.Z[1], Math.floor((L || 100) / 3)) : FMT_LIM[k][1]];
export function fmtStep(k, cur, dir, L) {
  const [lo, max] = fmtLim(k, L);
  return Math.max(lo, Math.min(max, cur + dir * (FMT_LIM[k][2] || 1)));
}
/* la riga «− valore +» di un valore del formato (azione a, inizio di data-v vp) */
export const fmtRow = (a, vp, lab, k, cur, L) => stepRow(a, lab, cur + ('LWZ'.includes(k) ? ' m' : ''), cur, ...fmtLim(k, L), {vp});
export const DAY_MAX = 30;   /* giorni di un torneo */
/* un passo (dir = +1 / −1) su un oggetto con un formato (la partita, il modulo «nuova partita» o un evento): k = L, W, Z cambia il campo in ogni formato; n e cap solo nella personalizzata; 'R' toglie le misure scelte */
export function fmtTweak(o, k, dir) {
  if (!o || !o.mode) return;
  const b = fmtSpec(o);
  if (k === 'R') { if (o.mode !== 'custom') delete o.fld; }   // misure standard del formato (la personalizzata non ne ha: ha le sue)
  else if (k === 'n' && o.mode === 'custom') o.n = fmtStep('n', b.n, dir);
  else if (k === 'cap' && o.mode === 'custom') o.cap = fmtStep('cap', b.cap, dir);
  else if (k === 'cont' && o.mode === 'custom') { if (o.cont) delete o.cont; else o.cont = 1; }   // continuous play: sì / no
  else if (k === 'L' || k === 'W' || k === 'Z') { const x = Object.assign({}, b.fld); x[k] = fmtStep(k, x[k], dir, x.L); x.Z = Math.min(x.Z, Math.floor(x.L / 3)); o.fld = x; }
}
/* passa a un altro formato mantenendo i valori sensati: la personalizzata parte da quelli del formato di prima (o dell'indoor); gli altri formati cancellano i valori personalizzati */
export function fmtSwitch(o, to) {
  const b = o.mode ? fmtSpec(o) : FORMATI.custom;
  o.mode = to;
  if (to === 'custom') { o.n = b.n; o.cap = b.cap; o.fld = Object.assign({}, b.fld); if (b.cont) o.cont = 1; }
  else { delete o.n; delete o.cap; delete o.fld; delete o.cont; }
}
/* le misure del campo sono quelle standard del formato (nessuna scelta diversa)? */
export const fmtFldStd = o => { const b = FORMATI[o && o.mode]; if (!b || !o.fld) return true; return o.fld.L === b.fld.L && o.fld.W === b.fld.W && o.fld.Z === b.fld.Z; };
