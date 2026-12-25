import {trkC, trkEnd, trkHuck, trkPoss, trkThrows, trkZona} from './27a-avanzata-modello.js';

const aReal = x => !!x && x !== 'unk' && x !== 'team';
export const TRK_HK = ['arr', 'dep', 'lanci', 'goal', 'ass', 'to', 'blk', 'hk', 'pull', 'eff'];
export const TRK_HKA = ['lanci', 'hk', 'ass'];   
export const TRK_HKP = ['pull'];          
export const trkHkFor = who => TRK_HK.filter(k => who ? k !== 'dep' : true);   
export const trkHkFix = (k, who) => who && k === 'dep' ? 'lanci' : k;   
export const TRK_EFFMIN = 4;   
export const TRK_HKF = ['lanci', 'hk'];   
export const TRK_HF = ['all', 'ok', 'ko'];   
export const TRK_HKL = {arr: 'Prese', dep: 'Partenze', lanci: 'Lanci', goal: 'Mete', ass: 'Assist', to: 'Turnover', blk: 'Difese', hk: 'Huck', pull: 'Pull', eff: 'Efficienza'};
export const TRK_HKD = {
  arr: 'Prese: dove viene preso il disco (arrivo dei lanci completati). Per un giocatore, dove prende il disco lui.',
  dep: 'Partenze: da dove si lancia (la partenza di tutti i lanci, completati o no).',
  lanci: 'Lanci: una freccia dal punto di partenza (pallino giallo) al punto di arrivo. Bianca = lancio riuscito. Arancione = errore di lancio. Bianca con un pallino arancione in fondo = lancio droppato o intercettato (il pallino è dove è finito il disco). Con «Mostra» vedi solo i riusciti o solo i non riusciti.',
  goal: 'Mete: dove è stata fatta la meta, cioè il punto in cui chi segna prende il disco.',
  ass: 'Assist: una freccia dal punto da cui parte il lancio dell\'assist al punto in cui segna chi riceve (pallino giallo = partenza). Dove manca una delle due posizioni la freccia non si può disegnare: il numero sotto la mappa dice quanti sono.',
  to: 'Turnover: dove finisce il lancio sbagliato o cade il disco. Dove si conosce la partenza si vede anche il lancio: freccia arancione per un errore di lancio, bianca con il pallino arancione per un drop o un intercetto.',
  blk: 'Difese: dove la nostra difesa recupera il disco.',
  eff: 'Efficienza: da ogni zona del campo, quanti lanci riescono (completati o assist) sul totale lanciato da lì. Per la squadra ogni zona mostra la percentuale solo con almeno 4 lanci (con meno è un campione troppo piccolo e si vede solo il numero); per un singolo giocatore, che ha pochi lanci, la percentuale c’è da 1 lancio e sotto è scritto quanti lanci sono. Colori: meno del 60 %, 60–79 %, 80–89 %, 90 % o più.', hk: 'Huck: una freccia dalla partenza all\'arrivo di ogni lancio che guadagna almeno la soglia huck (35 m di base), completato o no. Bianca = riuscito; arancione = errore di lancio; bianca con pallino arancione = droppato o intercettato. Con «Mostra» vedi solo i riusciti o solo i non riusciti.', pull: 'Pull: un pallino nel punto preciso dove è finito il disco (un pull fuori dal campo non ha posizione).'
};

export function trkHeat(games, o) {
  const nx = o.nx || 16, ny = o.ny || 8, k = o.k, who = o.who || null, cells = Array.from({length: ny}, () => new Array(nx).fill(0)), okc = Array.from({length: ny}, () => new Array(nx).fill(0)), zones = {att: 0, mid: 0, dif: 0};
  let n = 0, tot = 0, max = 0;
  const arrows = [], dots = [], pts = [], lone = [], ok = id => !who || id === who, fl = o.fl || 'all';
  const put = (pt, g) => {
    n++; pts.push(pt); const ix = Math.min(nx - 1, Math.floor(pt[0] / 1000 * nx)), iy = Math.min(ny - 1, Math.floor(pt[1] / 1000 * ny));
    if (++cells[iy][ix] > max) max = cells[iy][ix]; zones[trkZona(g, pt[0])]++;
    return [ix, iy];
  };
  games.forEach(g => g.points.concat(g.cur ? [g.cur] : []).forEach(p => {
    if (k === 'goal') {   
      p.events.forEach(e => { if (e.t === 'goal' && ok(e.s) && (!who || aReal(e.s))) { tot++; const c = trkEnd(e); if (c) put(c, g); } });
      return;
    }
    if (k === 'pull') {   
      p.events.forEach(e => { if (e.t === 'pull' && ok(e.p)) { tot++; const c = trkC(e); if (c && c.length === 2) { n++; dots.push(c); } } });
      return;
    }
    if (k === 'blk') {
      p.events.forEach(e => { if (e.t === 'def' && ok(e.p)) { tot++; const c = trkC(e); if (c && c.length === 2) put(c, g); } });
      return;
    }
    trkThrows(p, g).forEach(t => {
      if (!t.tr || t.kind === 'stall') return;
      let take = false, who1 = t.f, pt = null;
      if (k === 'arr') { take = t.ok; who1 = t.r; pt = t.e; }
      else if (k === 'dep') { take = true; pt = t.s; }
      else if (k === 'eff') { take = true; pt = t.s; }   
      else if (k === 'ass') { take = t.kind === 'goal'; pt = null; }     
      else if (k === 'lanci') { take = true; pt = null; }
      else if (k === 'to') { take = t.kind === 'to'; who1 = t.err === 'r' ? t.r : t.f; pt = t.e; }
      const fail = t.kind === 'to';
      if ((k === 'lanci' || k === 'hk') && (fl === 'ok' ? fail : fl === 'ko' ? !fail : false)) return;   
      else if (k === 'hk') { take = !!t.c && trkHuck(g, t.c); pt = t.e; }   
      if (!take || !ok(who1) || (who && !aReal(who1))) return;
      tot++;
      const ar = () => { const bad = fail && t.err === 't' && t.ek !== 'd' && t.ek !== 'i'; arrows.push({s: t.s, e: t.e, fail, bad, drop: fail && t.err === 'r', dot: fail && !bad}); };
      if (k === 'lanci' || k === 'hk' || k === 'ass') { if (t.s && t.e) { n++; ar(); } } else { if (pt) { const c = put(pt, g); if (k === 'eff' && !fail) okc[c[1]][c[0]]++; if (k === 'to' && !(t.s && t.e)) lone.push(pt); } if (k === 'to' && t.s && t.e) ar(); }
    });
  }));
  return {cells, ok: okc, n, tot, max, zones, arrows, dots, pts, lone};
}

export function trkSoft(cells, L, W, sig) {
  const ny = cells.length, nx = ny ? cells[0].length : 0;
  if (!nx) return {cells, max: 0};
  const ker = s => { const r = Math.max(1, Math.ceil(s * 3)), k = []; let t = 0; for (let i = -r; i <= r; i++) { const v = Math.exp(-i * i / (2 * s * s)); k.push(v); t += v; } return k.map(v => v / t); };
  const kx = ker(sig / (L / nx)), ky = ker(sig / (W / ny)), rx = (kx.length - 1) / 2, ry = (ky.length - 1) / 2;
  const tmp = cells.map(row => row.map((_, x) => { let v = 0; for (let i = -rx; i <= rx; i++) { const c = row[x + i]; if (c) v += c * kx[i + rx]; } return v; }));
  let max = 0;
  const out = tmp.map((_, y) => tmp[y].map((__, x) => { let v = 0; for (let j = -ry; j <= ry; j++) { const r = tmp[y + j]; if (r) v += r[x] * ky[j + ry]; } if (v > max) max = v; return v; }));
  return {cells: out, max};
}

export function trkPlay(g, pi) {
  const pts = g.points.concat(g.cur ? [g.cur] : []), p = pts[pi];
  if (!p) return null;
  let u = 0, th = 0; pts.slice(0, pi).forEach(x => { const e = x.events[x.events.length - 1]; if (e && e.t === 'goal') u++; else if (e && e.t === 'them') th++; });
  const last = p.events[p.events.length - 1], end = last && (last.t === 'goal' || last.t === 'them') ? last.t : null;
  const TH = {}; trkThrows(p, g).forEach(t => { TH[t.ei] = t; });
  const Q = trkPoss(p), qOf = i => Q.findIndex(q => i >= q.a && (q.b == null || i <= q.b));
  const steps = [];
  p.events.forEach((e, i) => {
    if (e.t === 'inj') return;
    const t = TH[i], c = trkC(e), at = c && c.length === 2 ? c : null, qi = qOf(i), st = {ei: i, t: e.t, k: e.k || null, y: e.y || null, poss: qi, pdi: qi >= 0 ? Q[qi].di : null, d: e.d == null ? null : e.d, f: null, r: null, p: e.p || null, s: null, e: null, at: null, ok: null, tr: !!(t && t.tr)};
    if (t && t.kind !== 'stall') { st.f = t.f; st.r = t.r; st.s = t.s; st.e = t.e; st.ok = t.ok; if (t.err) st.err = t.err; }
    else if (e.t === 'goal') { st.p = e.s; st.at = at; }
    else if (e.t === 'to' && e.k === 's') st.at = at;
    else st.at = at;
    if (e.t === 'goal') st.p = e.s;
    steps.push(st);
  });
  return {pi, type: p.type, before: [u, th], after: end ? (end === 'goal' ? [u + 1, th] : [u, th + 1]) : null, end, steps, tr: Q.some(q => q.di === 'us' && q.tr)};
}

export const TRK_CM = [
  ['g', 'Goal ogni 10 mete', 'per', 'La'], ['a', 'Assist ogni 10 mete', 'per', 'La'], ['df', 'Difese ogni 10 mete', 'per', 'La'], ['to', 'Turnover ogni 10 mete', 'per', 'La'],
  ['tc', 'Tocchi ogni 10 mete', 'per', 'Av'], ['sa', 'Assist secondari ogni 10 mete', 'per', 'Av'], ['cmp', 'Lanci completati', 'pct', 'Av'], ['ric', 'Presa (ricezioni su lanci diretti a lui)', 'pct', 'Av'], ['adv', 'Avanzamento medio di un lancio completato', 'avg', 'Av']
];
export function trkCmp(rows, P, ids) {
  const by = {}; rows.forEach(r => { by[r.id] = r; });
  const mk = (num, den) => ({num, den, v: den > 0 ? num / den : null});
  return TRK_CM.map(([k, label, kind, src]) => ({k, label, kind, src, vals: ids.map(id => {
    const r = by[id] || {pt: 0, g: 0, a: 0, df: 0, to: 0}, x = P[id] || {};
    if (k === 'g' || k === 'a' || k === 'df' || k === 'to') return mk(r[k] || 0, r.pt || 0);
    if (k === 'tc') return mk(x.tc || 0, x.mp || 0);
    if (k === 'sa') return mk(x.sa || 0, x.mp || 0);
    if (k === 'cmp') return mk(x.lc || 0, x.lt || 0);
    if (k === 'ric') return mk(x.rc || 0, (x.rc || 0) + (x.rd || 0));
    return mk(x.cf || 0, x.cn || 0);
  })}));
}
