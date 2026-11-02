// Costruttori di dati SINTETICI (nessun dato reale) con la stessa forma dello stato salvato dall'app.
// Le partite generate rispettano le regole dell'app (possesso, pull, alternanza attacco/difesa, half).
export const BASE_TS = 1792483200000; // 2026-10-20T08:00:00Z

export function rng(seed = 1) {
  let a = seed >>> 0;
  const f = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.int = n => Math.floor(f() * n);
  f.pick = a2 => a2[Math.floor(f() * a2.length)];
  return f;
}

export const NAMES = ['Anna', 'Bruno', 'Carla', 'Dario', 'Elena', 'Fabio', 'Giulia', 'Hugo', 'Irene', 'Luca', 'Marta', 'Nico'];

// Rosa: genere alternato F/M (per il Mixed), ruoli H/C e linee O/D alternati.
export function makeRoster(n = 10, { gender = true } = {}) {
  return NAMES.slice(0, n).map((name, i) => ({
    id: 'p' + (i + 1), name, num: i + 1,
    role: i % 3 === 2 ? null : (i % 2 ? 'C' : 'H'),
    line: i % 4 < 2 ? 'O' : 'D',
    gen: gender ? (i % 2 ? 'M' : 'F') : null
  }));
}

export const E = {
  goal: (s, a, k = null) => ({ t: 'goal', s, a, k }),
  callahan: s => ({ t: 'goal', s, a: null, k: null }),
  to: (p, k, loc) => Object.assign({ t: 'to', p, k }, loc ? { loc } : {}),
  def: (p, k = 'n') => ({ t: 'def', p, k }),
  pull: (p, out = false) => ({ t: 'pull', p, out }),
  inj: (o, i, n = false) => ({ t: 'inj', o, i, n }),
  opp: () => ({ t: 'opp' }),
  them: () => ({ t: 'them' })
};

const rosterOf = (roster, ids) => ids.map(id => { const p = roster.find(x => x.id === id); return { id: p.id, name: p.name, num: p.num, role: p.role || null, line: p.line || null, gen: p.gen || null }; });

// Genera una partita completa seguendo le regole dell'app.
export function genGame({ id, name, date = '20/10/2026', roster, ids = roster.map(p => p.id), seed = 1, nPoints = 12, first = 'O', cap = 15, maxp = 7,
  cat = 'O', mode = 'grass', ev = null, day = null, team = null, tmax = 2, zoneP = 0.25, finish = true, startTs = BASE_TS, time = '10:00', marksP = 0.12, live = false }) {
  const R = rng(seed), need = Math.min(maxp, ids.length);
  const mixed = cat === 'M';
  const byG = g => ids.filter(i => roster.find(p => p.id === i).gen === g);
  const M = byG('M'), F = byG('F');
  const ratio = [Math.ceil(maxp / 2), maxp - Math.ceil(maxp / 2)];
  // "linee" ricorrenti: poche formazioni che si ripetono, così compaiono le combinazioni di linea
  const mkLine = (k, maj) => {
    if (mixed && need >= maxp) {
      const [b, s] = ratio, nm = maj === 'M' ? b : s, nf = maj === 'M' ? s : b, r2 = rng(seed * 31 + k);
      const sh = a2 => a2.slice().sort(() => r2() - .5);
      return sh(M).slice(0, nm).concat(sh(F).slice(0, nf));
    }
    const r2 = rng(seed * 17 + k); return ids.slice().sort(() => r2() - .5).slice(0, need);
  };
  const lines = { M: [0, 1, 2].map(k => mkLine(k, 'M')), F: [0, 1, 2].map(k => mkLine(k, 'F')) };
  const points = []; let u = 0, t = 0, half = null, ts = startTs, A = null, cur = null;
  const total = live ? nPoints : nPoints;
  for (let i = 0; i < total; i++) {
    const prev = points[i - 1], scored = prev && prev.events[prev.events.length - 1].t === 'goal';
    const type = i === 0 ? first : (half === i ? (first === 'O' ? 'D' : 'O') : (scored ? 'D' : 'O'));
    let maj = null;
    if (mixed && need >= maxp) { if (!A) A = R() < .5 ? 'M' : 'F'; const k = i % 4; maj = (k === 0 || k === 3) ? A : (A === 'M' ? 'F' : 'M'); }
    const L = (mixed && need >= maxp ? lines[maj] : lines.M)[R() < .6 ? 0 : R.int(3)].slice();
    const evs = []; let poss = type === 'O'; let ended = false, win = false;
    const isLast = live && i === total - 1;
    if (type === 'D') evs.push(E.pull(R.pick(maj ? L.filter(x => roster.find(p => p.id === x).gen === maj) : L), R() < .2));
    for (let step = 0; step < 14 && !ended; step++) {
      if (isLast && step >= 2) break; // partita in corso: si ferma a metà della meta
      if (poss) {
        if (R() < .42) { const s = R.pick(L); let a = R.pick(L.filter(x => x !== s)); const r = R();
          evs.push(r < .06 ? E.goal(s, 'unk') : E.goal(s, a, r < .2 ? 's' : 'n')); if (r < .06) evs[evs.length - 1].k = null; ended = true; win = true; }
        else { evs.push(E.to(R.pick(L), R.pick(['l', 'l', 'p', 's']), R() < .5 ? R.pick(['c', 'm']) : undefined)); poss = false; }
      } else {
        const r = R();
        if (r < .30) { evs.push(E.them()); ended = true; }
        else if (r < .72) { evs.push(E.def(R.pick(L), R.pick(['n', 'n', 't', 's']))); poss = true; }
        else if (r < .97) { evs.push(E.opp()); poss = true; }
        else { evs.push(E.callahan(R.pick(L))); ended = true; win = true; }
      }
    }
    if (!ended && !isLast) { evs.push(E.them()); ended = true; }
    const dur = (80 + R.int(200)) * 1000;
    const pt = { players: L.slice(), field: L.slice(), events: evs, type, t0: ts, t1: ended ? ts + dur : undefined };
    if (!ended) delete pt.t1;
    if (maj) pt.maj = maj;
    if (R() < zoneP) pt.z = true;
    if (R() < marksP) { const id1 = R.pick(L); pt.marks = { [id1]: [R() < .5 ? 'star' : 'skull'] }; }
    ts += dur + 40000;
    if (isLast) { cur = pt; break; }
    points.push(pt);
    if (win) u++; else t++;
    if (half == null && (u >= Math.ceil(cap / 2) || t >= Math.ceil(cap / 2))) half = points.length;
    if (u >= cap || t >= cap) break;
  }
  const g = {
    id, name, date, team, roster: rosterOf(roster, ids), cat: cat === 'M' ? 'M' : 'O', first, ev, day, time, mode, maxp, cap,
    half, ov: null, sel: [], points, cur, tmax,
    tos: [], t0: startTs, tend: null
  };
  if (A) g.A = A;
  if (points.length > 3) { g.tos.push({ team: 'us', pt: 2, h: 1 }); if (tmax >= 2 && points.length > 8) g.tos.push({ team: 'them', pt: 9, h: 2 }); }
  const [uu, tt] = [points.filter(p => p.events[p.events.length - 1].t === 'goal').length, points.filter(p => p.events[p.events.length - 1].t === 'them').length];
  if (finish && !live && uu !== tt) g.tend = ts;
  return g;
}

// Stato come salvato in localStorage['ult-stats2'].
export function makeState({ roster = makeRoster(), games = [], events = [], teams = [], extra = {} } = {}) {
  return Object.assign({ roster, games, events, evId: null, gid: null, tab: 'home', nf: null, teams, tmv: 1, exc: [], dels: [] }, extra);
}

export const gid = k => 'g' + (BASE_TS - k * 86400000);
export const eid = k => 'e' + (BASE_TS - k * 86400000);
export const tid = k => 't' + (BASE_TS - k * 86400000);

// Partita vuota (nessuna meta), con tetto e numero di giocatori personalizzabili: utile per giocare fino a half/tetto in pochi tocchi.
export function emptyGame({ id, name = 'Partita', roster, ids = roster.map(p => p.id), cap = 15, maxp = 7, first = 'O', mode = 'grass', cat = 'O', tmax = 2, startTs = BASE_TS, date = '20/10/2026' }) {
  return { id, name, date, team: null, roster: rosterOf(roster, ids), cat, first, ev: null, day: null, time: null, mode, maxp, cap, half: null, ov: null, sel: [], points: [], cur: null, tmax, tos: [], t0: null, tend: null };
}

// ---- Costruttori ESPLICITI (senza casualità) per i test unitari scritti a mano ----
export function mkPoint(type, events, { players = ['a', 'b', 'c', 'd'], field, t0 = 1000, t1 = 61000, z, maj, marks } = {}) {
  const p = { players: players.slice(), field: (field || players).slice(), events, type, t0 };
  if (t1 != null) p.t1 = t1;
  if (z) p.z = true; if (maj) p.maj = maj; if (marks) p.marks = marks;
  return p;
}
export function mkGame({ id = 'g1', name = 'vs Test', points = [], cur = null, roster, cat = 'O', first = 'O', half = null, cap = 15, maxp = 7, tmax = 2, tos = [], tend = null, ev = null, team = null, mode = 'grass', extra = {}, ...rest } = {}) {
  const ros = roster || ['a', 'b', 'c', 'd'].map((id2, i) => ({ id: id2, name: id2.toUpperCase(), num: i + 1, role: null, line: null, gen: null }));
  return Object.assign({ id, name, date: '20/10/2026', team, roster: ros, cat, first, ev, day: null, time: null, mode, maxp, cap, half, ov: null, sel: [], points, cur, tmax, tos, t0: 1000, tend }, rest, extra);
}
