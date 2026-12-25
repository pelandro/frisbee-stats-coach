import {stepRow} from './01-util.js';
export const FORMATI = {
  grass:  {nome: 'Grass',          ico: '🌱', n: 7, cap: 15, tmax: 2, fld: {L: 100, W: 37, Z: 18}, huck: 35},
  beach:  {nome: 'Beach',          ico: '🏖', n: 5, cap: 13, tmax: 1, fld: {L: 75, W: 25, Z: 15}, huck: 35},
  indoor: {nome: 'Indoor',         ico: '🏟', n: 5, cap: 13, tmax: 1, fld: {L: 36, W: 18, Z: 4}, huck: 12},
  custom: {nome: 'Personalizzata', ico: '⚙️', n: 5, cap: 13, tmax: 1, fld: {L: 36, W: 18, Z: 4}, huck: null}
};
export const FMT_ORD = ['grass', 'beach', 'indoor', 'custom'];
export const FMT_LIM = {n: [3, 9], cap: [3, 25], L: [20, 200, 5], W: [10, 100, 1], Z: [0, 30, 1]};
export const TMO_MAX = 9;
export const tmoStep = (n, v) => Math.max(0, Math.min(TMO_MAX, n + (v === '+' ? 1 : -1)));
export const fmtTmax = mode => (FORMATI[mode] || FORMATI.grass).tmax;
export function fmtSpec(o) {
  const b = FORMATI[o && o.mode] || FORMATI.grass;
  const fld = o && o.fld && o.fld.L ? o.fld : b.fld;
  if (o && o.mode === 'custom') return {n: o.n || b.n, cap: o.cap || b.cap, fld, cont: !!o.cont};
  return {n: b.n, cap: b.cap, fld};
}
export function fmtLabel(g, corto) {
  const q = FORMATI[g && g.mode]; if (!q) return '';
  const n = (g.maxp || (g.mode === 'custom' ? g.n : 0)) || q.n;
  if (corto) return q.nome + (g.mode === 'custom' ? ' ' + n + 'v' + n : '');
  return q.ico + ' ' + q.nome + ' ' + n + 'v' + n;
}
export const fmtInfo = (o, senzaCampo) => { const s = fmtSpec(o); return s.n + 'v' + s.n + ' · fino a ' + s.cap + (s.cont ? ' · continuous play' : '') + (senzaCampo ? '' : ' · campo ' + s.fld.L + ' × ' + s.fld.W + ' m, mete ' + s.fld.Z + ' m'); };
export const fmtContHtml = (a, on) => `<div class="mu fs12 mt8">Come si riparte dopo una meta</div><div class="row segc mt4" role="group" aria-label="Come si riparte dopo una meta"><button data-a="${a}" data-v="0" class="${on ? '' : 'on'}" aria-pressed="${!on}">Pull ogni meta</button><button data-a="${a}" data-v="1" class="${on ? 'on' : ''}" aria-pressed="${!!on}">Continuous play</button></div>${on ? '<div class="mu fs12 mt4">Il pull c\u2019è solo alla prima meta. Poi chi segna lascia il disco a terra e lo raccoglie l\u2019altra squadra: si riparte subito, a ruoli invertiti.</div>' : ''}`;
export const fmtLim = (k, L) => [FMT_LIM[k][0], k === 'Z' ? Math.min(FMT_LIM.Z[1], Math.floor((L || 100) / 3)) : FMT_LIM[k][1]];
export function fmtStep(k, cur, dir, L) {
  const [lo, max] = fmtLim(k, L);
  return Math.max(lo, Math.min(max, cur + dir * (FMT_LIM[k][2] || 1)));
}
export const fmtRow = (a, vp, lab, k, cur, L) => stepRow(a, lab, cur + ('LWZ'.includes(k) ? ' m' : ''), cur, ...fmtLim(k, L), {vp});
export const DAY_MAX = 30;   
export function fmtTweak(o, k, dir) {
  if (!o || !o.mode) return;
  const b = fmtSpec(o);
  if (k === 'R') { if (o.mode !== 'custom') delete o.fld; }
  else if (k === 'n' && o.mode === 'custom') o.n = fmtStep('n', b.n, dir);
  else if (k === 'cap' && o.mode === 'custom') o.cap = fmtStep('cap', b.cap, dir);
  else if (k === 'cont' && o.mode === 'custom') { if (o.cont) delete o.cont; else o.cont = 1; }
  else if (k === 'L' || k === 'W' || k === 'Z') { const x = Object.assign({}, b.fld); x[k] = fmtStep(k, x[k], dir, x.L); x.Z = Math.min(x.Z, Math.floor(x.L / 3)); o.fld = x; }
}
export function fmtSwitch(o, to) {
  const b = o.mode ? fmtSpec(o) : FORMATI.custom;
  o.mode = to;
  if (to === 'custom') { o.n = b.n; o.cap = b.cap; o.fld = Object.assign({}, b.fld); if (b.cont) o.cont = 1; }
  else { delete o.n; delete o.cap; delete o.fld; delete o.cont; }
}
export const fmtFldStd = o => { const b = FORMATI[o && o.mode]; if (!b || !o.fld) return true; return o.fld.L === b.fld.L && o.fld.W === b.fld.W && o.fld.Z === b.fld.Z; };
