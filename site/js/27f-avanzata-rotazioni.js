/* ---- Registrazione avanzata: rotazioni (funzioni pure) — partecipazione, mete consecutive, formazioni, gruppi di linea ----
   «Punti ≠ minuti»: si contano MERE, non il tempo in campo; nessun tempo è stimato. Funzionano su qualunque partita (si ricavano dalle mete di sempre: `players` e `type`).
   Il ruolo «attacco / difesa / swing» qui è DERIVATO da come si è giocato (quota di mete in attacco), non è un'impostazione del giocatore; soglie e minimo di casi in docs/STATISTICHE-AVANZATE.md §8. */
export const TRK_RK = {O: 'Attacco', D: 'Difesa', S: 'Swing'};
export const TRK_ROT_MIN = 3;       // meno di 3 mete: «pochi dati», nessun ruolo derivato
export const TRK_ROT_Q = [0.25, 0.75];   // quota di mete in attacco: ≤ 25 % difesa, ≥ 75 % attacco, in mezzo swing
const rAll = g => g.points.concat(g.cur ? [g.cur] : []);

/* la linea a inizio meta: i giocatori della meta, senza chi è entrato dopo per infortunio (e con chi è uscito) */
export function trkStartLine(p) {
  const sub = new Set(), old = new Set();
  p.events.forEach(e => { if (e.t === 'inj') { sub.add(e.i); old.add(e.o); } });
  return p.players.filter(id => !sub.has(id) || old.has(id));
}

/* per giocatore: mete giocate (mp), in attacco (po) e in difesa (pd), mete consecutive più lunghe (max), serie in corso (cur: solo con UNA partita, altrimenti null),
   mete di riposo dall'ultima giocata (rest, solo con UNA partita), ruolo derivato (k: 'O' | 'D' | 'S' | null se pochi dati) */
export function trkRot(games) {
  const R = {}, one = games.length === 1, get = id => R[id] || (R[id] = {id, mp: 0, po: 0, pd: 0, max: 0, cur: one ? 0 : null, rest: one ? 0 : null, k: null});
  games.forEach(g => {
    const pts = rAll(g), run = {};
    pts.forEach(p => {
      const on = new Set(p.players);
      on.forEach(id => { const x = get(id); x.mp++; if (p.type === 'O') x.po++; else x.pd++; run[id] = (run[id] || 0) + 1; if (run[id] > x.max) x.max = run[id]; });
      Object.keys(run).forEach(id => { if (!on.has(id)) run[id] = 0; });
    });
    if (one) Object.keys(R).forEach(id => { R[id].cur = run[id] || 0; let r = 0; for (let i = pts.length - 1; i >= 0 && !pts[i].players.includes(id); i--) r++; R[id].rest = R[id].mp ? r : null; });
  });
  Object.values(R).forEach(x => { if (x.mp >= TRK_ROT_MIN) { const q = x.po / x.mp; x.k = q >= TRK_ROT_Q[1] ? 'O' : q <= TRK_ROT_Q[0] ? 'D' : 'S'; } });
  return R;
}

/* cronologia delle formazioni: per ogni meta, la linea di inizio e chi entra/esce rispetto alla meta PRECEDENTE dello stesso tipo (attacco con attacco, difesa con difesa) */
export function trkForm(g) {
  const last = {}, out = [];
  rAll(g).forEach((p, i) => {
    const L = trkStartLine(p), prev = last[p.type], e = p.events[p.events.length - 1], done = !!e && (e.t === 'goal' || e.t === 'them');
    out.push({i, type: p.type, line: L, ins: prev ? L.filter(id => !prev.includes(id)) : [], outs: prev ? prev.filter(id => !L.includes(id)) : [], res: done ? (e.t === 'goal' ? 'g' : 't') : null, same: !!prev && prev.length === L.length && prev.every(id => L.includes(id))});
    last[p.type] = L;
  });
  return out;
}

/* ---- gruppi di linea, salvati nella squadra (t.lg = [{id, k, name, p:[id…]}]); k = 'O' attacco, 'D' difesa, 'S' swing ---- */
export const trkGrpOf = t => Array.isArray(t && t.lg) ? t.lg : [];
export function trkGrpClean(t) {   /* alla lettura: tiene solo gruppi ben formati; non aggiunge nulla alle squadre che non ne hanno */
  if (t.lg === undefined) return t;
  const ids = new Set(); const l = Array.isArray(t.lg) ? t.lg.filter(x => x && typeof x === 'object' && typeof x.id === 'string' && x.id && Array.isArray(x.p) && !ids.has(x.id) && ids.add(x.id)).slice(0, 40).map(x => ({id: x.id, k: x.k === 'D' || x.k === 'S' ? x.k : 'O', name: String(x.name == null ? '' : x.name).slice(0, 40), p: x.p.filter((v, i) => typeof v === 'string' && v && x.p.indexOf(v) === i).slice(0, 12)})) : [];
  if (l.length) t.lg = l; else delete t.lg;
  return t;
}
export function trkGrpAdd(t, k, ids, now) {
  const kk = k === 'D' || k === 'S' ? k : 'O', cur = trkGrpOf(t), n = cur.filter(x => x.k === kk).length + 1;
  let id = 'l' + (now == null ? Date.now() : now).toString(36), s = 0; while (cur.some(x => x.id === id + (s ? '_' + s : ''))) s++;
  const g = {id: id + (s ? '_' + s : ''), k: kk, name: TRK_RK[kk] + ' ' + n, p: ids.filter((v, i) => ids.indexOf(v) === i).slice(0, 12)};
  if (!g.p.length || cur.length >= 40) return null;
  t.lg = cur.concat([g]); return g;
}
export function trkGrpDel(t, id) { const cur = trkGrpOf(t), x = cur.find(y => y.id === id); if (!x) return null; if (cur.length > 1) t.lg = cur.filter(y => y.id !== id); else delete t.lg; return x; }
/* i giocatori di un gruppo che sono nella partita, nell'ordine del gruppo, al massimo `max` */
export const trkGrpPick = (g, grp, max) => grp.p.filter(id => g.roster.some(r => r.id === id)).slice(0, max || 7);
