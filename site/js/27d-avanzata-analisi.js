/* ---- Registrazione avanzata: analisi (funzioni pure) — heatmap, play-by-play, confronto fra giocatori, classifiche ----
   Stesse regole di 27b (docs/STATISTICHE-AVANZATE.md §1): si usano solo i lanci dei possessi tracciati, niente dati inventati, ogni conteggio ha il suo totale
   (eventi con posizione su eventi totali), nessun indice composto. Le posizioni sono nel riferimento relativo all'attacco della nostra squadra (x: 0 = fondo dell'end zone che
   difendiamo, 1000 = fondo di quella che attacchiamo); come le si vede sullo schermo lo decide il disegno, non questi calcoli. */
import {trkC, trkHuck, trkPoss, trkThrows, trkZona} from './27a-avanzata-modello.js';

const aReal = x => !!x && x !== 'unk' && x !== 'team';
export const TRK_HK = ['arr', 'dep', 'ass', 'to', 'blk', 'hk', 'pull'];
export const TRK_HKL = {arr: 'Arrivi dei lanci', dep: 'Partenze dei lanci', ass: 'Assist (dove segna chi riceve)', to: 'Turnover (dove si perde il disco)', blk: 'Difese (dove si recupera)', hk: 'Huck (dove arrivano)', pull: 'Pull (dove atterrano)'};
export const TRK_HKD = {
  arr: 'Dove viene preso il disco: arrivo dei lanci completati.', dep: 'Da dove si lancia: partenza di tutti i lanci, completati o no.',
  ass: 'Dove prende il disco chi segna: arrivo dei lanci d\'assist.', to: 'Dove finisce il lancio sbagliato o cade il disco.',
  blk: 'Dove la nostra difesa recupera il disco.', hk: 'Arrivo dei lanci che guadagnano almeno la soglia huck, completati o no.', pull: 'Dove atterra il nostro pull.'
};

/* ---- heatmap: griglia nx × ny; o = {k tipo, who giocatore o null, nx, ny}; games = elenco di partite (anche filtrate con fv()) ----
   Restituisce {cells[ny][nx], n eventi con posizione (contati nella griglia), tot eventi di quel tipo (anche senza posizione), max, zones {att, mid, dif}}. */
export function trkHeat(games, o) {
  const nx = o.nx || 16, ny = o.ny || 8, k = o.k, who = o.who || null, cells = Array.from({length: ny}, () => new Array(nx).fill(0)), zones = {att: 0, mid: 0, dif: 0};
  let n = 0, tot = 0, max = 0;
  const ok = id => !who || id === who;
  const put = (pt, g) => {
    n++; const ix = Math.min(nx - 1, Math.floor(pt[0] / 1000 * nx)), iy = Math.min(ny - 1, Math.floor(pt[1] / 1000 * ny));
    if (++cells[iy][ix] > max) max = cells[iy][ix]; zones[trkZona(g, pt[0])]++;
  };
  games.forEach(g => g.points.concat(g.cur ? [g.cur] : []).forEach(p => {
    if (k === 'blk' || k === 'pull') {
      p.events.forEach(e => { if (e.t === (k === 'blk' ? 'def' : 'pull') && ok(e.p)) { tot++; const c = trkC(e); if (c && c.length === 2) put(c, g); } });
      return;
    }
    trkThrows(p).forEach(t => {
      if (!t.tr || t.kind === 'stall') return;
      let take = false, who1 = t.f, pt = null;
      if (k === 'arr') { take = t.ok; who1 = t.r; pt = t.e; }
      else if (k === 'dep') { take = true; pt = t.s; }
      else if (k === 'ass') { take = t.kind === 'goal'; pt = t.e; }
      else if (k === 'to') { take = t.kind === 'to'; who1 = t.err === 'r' ? t.r : t.f; pt = t.e; }
      else if (k === 'hk') { take = !!t.c && trkHuck(g, t.c); pt = t.e; }
      if (!take || !ok(who1) || (who && !aReal(who1))) return;
      tot++; if (pt) put(pt, g);
    });
  }));
  return {cells, n, tot, max, zones};
}

/* ---- play-by-play di una meta (indice nell'elenco delle mete della partita, meta in corso compresa) ----
   Ogni evento diventa un «passo»: {ei, t: tipo, f lanciatore, r ricevitore, p giocatore dell'evento, s partenza, e arrivo, at punto singolo, ok, poss: indice del possesso, k: tipo di turnover/difesa, y tipo di lancio}.
   s/e/at sono null dove la posizione non si conosce (il passo c'è lo stesso, con il testo: mai coordinate inventate). Il punteggio è quello PRIMA della meta; `after` quello dopo, se finita. */
export function trkPlay(g, pi) {
  const pts = g.points.concat(g.cur ? [g.cur] : []), p = pts[pi];
  if (!p) return null;
  let u = 0, th = 0; pts.slice(0, pi).forEach(x => { const e = x.events[x.events.length - 1]; if (e && e.t === 'goal') u++; else if (e && e.t === 'them') th++; });
  const last = p.events[p.events.length - 1], end = last && (last.t === 'goal' || last.t === 'them') ? last.t : null;
  const TH = {}; trkThrows(p).forEach(t => { TH[t.ei] = t; });
  const Q = trkPoss(p), qOf = i => Q.findIndex(q => i >= q.a && (q.b == null || i <= q.b));
  const steps = [];
  p.events.forEach((e, i) => {
    if (e.t === 'inj') return;
    const t = TH[i], c = trkC(e), at = c && c.length === 2 ? c : null, st = {ei: i, t: e.t, k: e.k || null, y: e.y || null, poss: qOf(i), f: null, r: null, p: e.p || null, s: null, e: null, at: null, ok: null, tr: !!(t && t.tr)};
    if (t && t.kind !== 'stall') { st.f = t.f; st.r = t.r; st.s = t.s; st.e = t.e; st.ok = t.ok; if (t.err) st.err = t.err; }
    else if (e.t === 'goal') { st.p = e.s; st.at = at; }
    else if (e.t === 'to' && e.k === 's') st.at = at;
    else st.at = at;
    if (e.t === 'goal') st.p = e.s;
    steps.push(st);
  });
  return {pi, type: p.type, before: [u, th], after: end ? (end === 'goal' ? [u + 1, th] : [u, th + 1]) : null, end, steps, tr: Q.some(q => q.di === 'us' && q.tr)};
}

/* ---- confronto fra giocatori ----
   rows = stats() di sempre (per giocatore: pt mete, g, a, df, to), P = contatori di trkStatAll; ids = giocatori scelti. Ogni valore ha il suo numeratore e denominatore:
   v = num/den (null se den = 0). Metriche «per meta» = valore / mete giocate; percentuali = rapporti con il loro campione. Nessun indice composto. */
export const TRK_CM = [
  ['g', 'Goal per meta', 'per', 'La'], ['a', 'Assist per meta', 'per', 'La'], ['df', 'Difese per meta', 'per', 'La'], ['to', 'Turnover per meta', 'per', 'La'],
  ['tc', 'Tocchi per meta', 'per', 'Av'], ['cmp', 'Lanci completati', 'pct', 'Av'], ['ric', 'Presa (ricezioni su ricezioni + drop)', 'pct', 'Av'], ['len', 'Lunghezza media dei lanci (m)', 'avg', 'Av']
];
export function trkCmp(rows, P, ids) {
  const by = {}; rows.forEach(r => { by[r.id] = r; });
  const mk = (num, den) => ({num, den, v: den > 0 ? num / den : null});
  return TRK_CM.map(([k, label, kind, src]) => ({k, label, kind, src, vals: ids.map(id => {
    const r = by[id] || {pt: 0, g: 0, a: 0, df: 0, to: 0}, x = P[id] || {};
    if (k === 'g' || k === 'a' || k === 'df' || k === 'to') return mk(r[k] || 0, r.pt || 0);
    if (k === 'tc') return mk(x.tc || 0, x.mp || 0);
    if (k === 'cmp') return mk(x.lc || 0, x.lt || 0);
    if (k === 'ric') return mk(x.rc || 0, (x.rc || 0) + (x.rd || 0));
    return mk(x.gd || 0, x.gn || 0);
  })}));
}

/* ---- classifiche: i primi n giocatori per una metrica, con il campione; chi ha meno di `min` casi nel denominatore non entra (niente 100 % su 1 lancio) ---- */
export const TRK_LD = [
  ['g', 'Goal', 'pt', 1], ['a', 'Assist', 'pt', 1], ['ga', 'Goal + assist', 'pt', 1], ['df', 'Difese', 'pt', 1],
  ['tc', 'Tocchi', 'mp', 1], ['cmp', 'Lanci completati', 'lt', 10], ['ric', 'Presa', 'rcd', 5], ['hk', 'Huck completati', 'hn', 3]
];
export function trkLeaders(rows, P, k, n) {
  const d = TRK_LD.find(x => x[0] === k); if (!d) return [];
  const min = d[3], out = [];
  rows.forEach(r => {
    const x = P[r.id] || {}; let num, den, sam, pct = false;
    if (k === 'g' || k === 'a' || k === 'ga' || k === 'df') { num = r[k] || 0; sam = r.pt || 0; den = sam; }
    else if (k === 'tc') { num = x.tc || 0; sam = x.mp || 0; den = sam; }
    else if (k === 'cmp') { num = x.lc || 0; den = x.lt || 0; sam = den; pct = true; }
    else if (k === 'ric') { num = x.rc || 0; den = (x.rc || 0) + (x.rd || 0); sam = den; pct = true; }
    else { num = x.hc || 0; den = x.hn || 0; sam = den; pct = true; }
    if (sam < min || (!pct && num <= 0)) return;
    out.push({id: r.id, num, den, sam, pct, v: pct ? (den > 0 ? num / den : null) : num});
  });
  /* a pari valore: nei conteggi passa chi li ha fatti in meno mete (più per meta); nelle percentuali chi ha il campione più grande (più affidabile) */
  const rate = x => x.sam > 0 ? x.num / x.sam : 0;
  return out.filter(x => x.v != null).sort((a, b) => b.v - a.v || (a.pct ? b.sam - a.sam : rate(b) - rate(a)) || b.sam - a.sam).slice(0, n || 5);
}
