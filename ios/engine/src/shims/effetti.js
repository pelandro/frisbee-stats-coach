/* Sostituisce 31-effetti.js: le animazioni le fa SwiftUI; restano la vibrazione (che diventa un evento) e «movimento ridotto». */
import { S, UI } from '../../../../app/js/00a-stato.js';
import { G, last } from '../../../../app/js/05-helper-partita.js';
import { emit } from '../env.js';

export function fxN(g) { if (!g || S.tab !== 'game' || UI.ED !== null || UI.PLY || g.tend) return null; return { e: (g.cur ? g.cur.events.length : 0) + g.points.reduce((s, p) => s + p.events.length, 0), t: g.tos.length }; }
export function haptic(n) { emit('haptic', { kind: n > 1 ? 'strong' : 'light' }); }
export function fxAfter(f0) {
  if (!f0) return;
  const g = S.gid && G(), f1 = fxN(g);
  if (!f1) return;
  let k = null;
  if (f1.t > f0.t) k = 'tmo';
  else if (f1.e > f0.e) { const e = g.cur && g.cur.events.length ? last(g.cur) : g.points.length ? last(g.points[g.points.length - 1]) : null; if (e) k = { goal: 'goal', to: 'to', opp: 'to', def: 'def', them: 'them', pull: 'pull', inj: 'inj' }[e.t] || null; }
  else if (f1.e < f0.e || f1.t < f0.t) k = 'undo';
  if (!k) return;
  emit('haptic', { kind: k === 'goal' ? 'strong' : k === 'them' ? 'warning' : 'light', event: k });
}
export const RM = () => !!S.fxr || !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
export function gelMove() { return null; }
export function numFx() {}
export function preTap() {}
export function animUi() {}
