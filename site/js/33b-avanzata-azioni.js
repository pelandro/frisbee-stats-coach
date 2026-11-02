import {UI} from './00a-stato.js';
import {toast} from './21-avvisi.js';
import {trkFldSet, trkHold, trkLive, trkPend, trkSideSet, trkSwitch, trkTySet} from './05a-avanzata-stato.js';
import {pick} from './06-regole-partita.js';
import {trkEnc, trkRecov, trkStamp, trkUnscr, trkZona, TRK_TIPI} from './27a-avanzata-modello.js';

const FLIP = {r: 'l', l: 'r', u: 'd', d: 'u'}, TURN = {r: 'u', u: 'r', l: 'd', d: 'l'};
export function trkAct(a, v, b, ev, g) {
  if (a === 'av_sw') { const m = trkSwitch(g, v === 'a' ? 'a' : 's'); if (m) toast(m); return; }
  if (a === 'av_fld') { trkFldSet(g, String(v)); return; }
  if (a === 'av_ty') { trkTySet(g, String(v)); return; }
  if (a === 'av_sl') { trkSideSet(g, String(v)); return; }
  if (!trkLive(g)) return;
  const T = trkPend(g);
  if (a === 'av_f') {
    const r = b.getBoundingClientRect();
    if (!r.width || !r.height || !ev) return;
    const pt = trkUnscr(T.o || 'r', (ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height), k = trkHold(g);
    if (T.mv && k.us && k.tr) {   
      if (k.man) T.s = trkRecov(g, pt); else if (!k.h) T.x = pt;
      T.mv = false; return;
    }
    if (k.us && k.tr && !k.h && k.from && !T.ch) { toast('Il disco è dove è stato difeso: tocca chi lo ha preso. Per spostarlo usa «Sposta disco»'); return; }   
    T.x = pt;
  } else if (a === 'av_cx') { T.x = null; T.mv = false; }
  else if (a === 'av_fl') { T.o = FLIP[T.o || 'r']; }
  else if (a === 'av_vh') { T.o = TURN[T.o || 'r']; }
  else if (a === 'av_ch') { T.ch = !T.ch; }
  else if (a === 'av_mv') { T.mv = !T.mv; }
  else if (a === 'av_y') { T.y = T.y === v || !TRK_TIPI.includes(v) ? null : v; }
  else if (a === 'av_p') {
    const k = trkHold(g), c = g.cur;
    if (!k.us || !k.tr) return;
    if (!T.ch && T.x && trkZona(g, T.x[0]) === 'att') { UI.P = {k: 'g1'}; pick(g, v); return; }
    if (T.ch || !k.h) {   
      if (v === 'unk') return;
      T.h = v === k.d.h ? null : v; T.s = T.h ? trkRecov(g, T.x) : null;   T.x = null; T.ch = false; return;
    }
    if (v === k.h) return;   
    const e = {t: 'ps', r: v};
    if (k.man) e.f = k.h;   
    if (T.x) e.c = trkEnc(k.man && T.s ? [T.s[0], T.s[1], T.x[0], T.x[1]] : T.x);   
    if (T.y) e.y = T.y;
    trkStamp(g, c, e);
    c.events.push(e);
  }
}

export function trkSnap(g) {
  if (!g || UI.ED !== null || !trkLive(g)) return null;
  const k = trkHold(g), T = UI.T;
  return {p: g.cur, n: g.cur.events.length, x: T.x ? T.x.slice() : null, s: k.man && T.s ? T.s.slice() : null, y: T.y || null, from: k.from ? k.from.slice() : null, h: k.h, ph: k.d.h};
}
export function trkAfter(g, sn) {
  if (!sn) return;
  const p = sn.p, E = p.events;
  for (let i = sn.n; i < E.length; i++) {
    const e = E[i];
    if (e.q != null) continue;
    trkStamp(g, p, e);
    if (i !== sn.n) continue;
    const x = sn.x, f = sn.from, arr = () => trkEnc(sn.s ? [sn.s[0], sn.s[1], x[0], x[1]] : x);   
    if (e.t === 'pull' || e.t === 'def' || e.t === 'opp') { if (x) e.c = trkEnc(x); }
    else if (e.t === 'goal') { if (e.a) { if (x) e.c = arr(); if (sn.y) e.y = sn.y; } else if (x) e.c = trkEnc(x); }
    else if (e.t === 'to') {
      if (e.k === 's') { const s = x || f; if (s) e.c = trkEnc(s); }
      else { if (x) e.c = arr(); if (sn.y) e.y = sn.y; }
      if (e.k === 'p' && sn.h && !sn.ph && sn.h !== e.p) e.f = sn.h;   
    }
  }
}
