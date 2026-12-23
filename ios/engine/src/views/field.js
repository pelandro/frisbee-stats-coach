/* Il campo della registrazione avanzata, come dati: SwiftUI lo disegna e rimanda il tocco come frazioni 0…1 (azione av_f),
   le stesse coordinate che la PWA ricava dal tocco sull'SVG. Il contenuto ripete trkSvg di 33a-avanzata-campo.js. */
import { trkPend, trkHold } from '../../../../app/js/05a-avanzata-stato.js';
import { trkScr, trkFld, trkZona, trkThrows } from '../../../../app/js/27a-avanzata-modello.js';

export function liveField(g) {
  const c = g.cur, T = trkPend(g), o = T.o || 'r', f = trkFld(g), k = trkHold(g), q = k.d.q;
  const at = p => { const s = trkScr(o, p[0], p[1]); return { x: s[0], y: s[1] }; };
  const passes = q ? trkThrows(c, g).filter(t => t.tr && t.kind === 'ps' && t.c && t.ei >= q.a).map(t => ({ from: at([t.c[0], t.c[1]]), to: at([t.c[2], t.c[3]]) })) : [];
  return {
    orientation: o, length: f.L, width: f.W, endZone: f.Z,
    passes,
    pending: k.us && k.from && k.h && T.x ? { from: at(k.from), to: at(T.x) } : null,
    disc: k.us && k.from && (!T.x || k.h) ? at(k.from) : null,
    start: T.s ? at(T.s) : null,
    target: T.x ? at(T.x) : null,
    targetScores: !!(T.x && trkZona(g, T.x[0]) === 'att')
  };
}
