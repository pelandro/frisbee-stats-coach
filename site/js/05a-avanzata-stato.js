import {UI} from './00a-stato.js';
import {fmtStep} from './01a-formati.js';
import {trkDisc, trkFld, trkHuck, trkHuckM, trkMode, trkZona, TRK_RV} from './27a-avanzata-modello.js';

const realId = x => !!x && x !== 'unk' && x !== 'team';
const keyOf = g => g.id + '|' + g.points.length + '|' + g.cur.events.length;
export const trkLive = g => !!g && !!g.cur && trkMode(g) === 'a' && g.cur.ra != null && g.cur.rz == null;
export function trkPend(g) {
  const T = UI.T, k = trkLive(g) ? keyOf(g) : null;
  if (T.k !== k) { T.x = null; T.s = null; T.h = null; T.y = null; T.ch = false; T.mv = false; T.k = k; }
  trkSideStart(g);
  return T;
}
export function trkHold(g) {
  const T = trkPend(g), d = trkDisc(g.cur, g), h = d.us ? (T.h || d.h || null) : null;
  return { us: d.us, tr: !!d.q && d.q.tr, h, man: !!T.h, from: T.h ? (T.s || d.x) : d.x, d };
}
export function trkAssist(g, s) {
  if (!trkLive(g)) return null;
  const k = trkHold(g);
  return k.us && k.tr && realId(k.h) && k.h !== s ? k.h : null;
}
const FLIPO = {r: 'l', l: 'r', u: 'd', d: 'u'};
const flipAt = (g, j) => j > 0 && (g.cont && g.mode === 'custom' ? g.half != null && j === g.half : g.half != null && j === g.half ? j % 2 === 1 : true);   
function trkSideBase(g, n, o) { let f = g.sl === 'l' ? 1 : 0; for (let j = 1; j <= n; j++) if (flipAt(g, j)) f++; const v = o === 'u' || o === 'd'; return v ? (f % 2 ? 'd' : 'u') : (f % 2 ? 'l' : 'r'); }   
export function trkSideSet(g, v) { if (v === 'l') g.sl = 'l'; else delete g.sl; UI.T.sd = null; }
export function trkSideStart(g) {
  if (!g || !g.cur || trkMode(g) !== 'a') return;
  const T = UI.T, n = g.points.length, k = g.id + ':' + n;
  if (T.sd === k) return;   
  const i = typeof T.sd === 'string' ? T.sd.lastIndexOf(':') : -1, seq = i > 0 && T.sd.slice(0, i) === g.id && +T.sd.slice(i + 1) === n - 1;
  T.sd = k;
  if (seq) { if (flipAt(g, n)) T.o = FLIPO[T.o || 'r']; }
  else T.o = trkSideBase(g, n, T.o);   
}
export const trkAnOri = o => (o === 'u' || o === 'd' ? 'u' : 'r');
export function trkSparo(g) {
  if (!trkLive(g)) return false;
  const T = trkPend(g), f = trkHold(g).from;
  return !!(T.x && f && trkHuck(g, [f[0], f[1], T.x[0], T.x[1]]));
}
export function trkLoc(g) {
  if (!trkLive(g)) return null;
  const T = trkPend(g);
  return T.x ? (trkZona(g, T.x[0]) === 'mid' ? 'c' : 'm') : null;
}
export function trkToP(g) { const h = trkAssist(g, null); return h ? { k: 'to2', p: h, av: 1 } : { k: 'to1' }; }
export function trkTySet(g, v) { if (v === '1') g.ty = 1; else delete g.ty; }
export function trkClamp(p) { ['ra', 'rz'].forEach(k => { if (p[k] != null && p[k] > p.events.length) p[k] = p.events.length; }); }
export function trkShift(p, i, d) { ['ra', 'rz'].forEach(k => { if (p[k] != null && i < p[k]) p[k] = Math.max(0, p[k] + d); }); }
export const HUCK_LIM = [5, 100];   
export const trkFldIsStd = g => { const q = {mode: g.mode}, a = trkFld(g), b = trkFld(q); return 'LWZ'.split('').every(k => a[k] === b[k]) && trkHuckM(g) === trkHuckM(q); };
export function trkFldSet(g, v) {
  if (v === 'R') { delete g.fld; delete g.hk; return; }
  const a = v.charAt(0), d = v.charAt(1) === '+' ? 1 : -1, f = trkFld(g), n = { L: f.L, W: f.W, Z: f.Z };
  if (a === 'H') { g.hk = Math.max(HUCK_LIM[0], Math.min(HUCK_LIM[1], trkHuckM(g) + 5 * d)); return; }
  if (!(a in n)) return;
  n[a] = fmtStep(a, n[a], d, n.L);
  n.Z = Math.min(n.Z, Math.floor(n.L / 3));
  g.fld = n;
}
export function trkSwitch(g, to) {
  const c = g.cur;
  if (to === 'a') {
    if (trkMode(g) === 'a') return '';
    g.rec = 'a'; if (!g.rv) g.rv = TRK_RV; if (!Number.isInteger(g.sq)) g.sq = 0;
    if (c && c.ra == null) { c.ra = c.events.length; return 'Passaggi registrati dal prossimo possesso'; }
    return c ? 'Dalla prossima meta (in questa hai già tornato al semplice)' : 'Dalla prossima meta';
  }
  if (trkMode(g) !== 'a') return '';
  delete g.rec;
  if (c && c.ra != null && c.rz == null) c.rz = c.events.length;
  return 'Registrazione semplice';
}
