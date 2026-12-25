/* ---- Registrazione avanzata: statistiche dai passaggi (funzioni pure: nessun accesso a S, UI o DOM) ----
   Formule, denominatori ed esempi: docs/STATISTICHE-AVANZATE.md. Regole che valgono per TUTTO questo file:
   1. Si contano solo i lanci dei possessi TRACCIATI (trkPoss: il possesso è iniziato dopo `ra` e finito prima di `rz`): lì ogni passaggio è stato registrato, quindi i denominatori sono giusti.
   2. Nessun dato è inventato: un lanciatore o ricevitore «non ricordo» conta per la squadra ma non per nessun giocatore; una posizione mancante esclude il lancio dalle statistiche
      di distanza (non lo conta come lancio a distanza zero) e il numero di lanci con posizione è sempre mostrato accanto.
   3. Ogni rapporto ha un denominatore esplicito e vale null (non 0) se il denominatore è 0: «nessun dato» non è «0 %».
   4. Si contano i numeri GREZZI (additivi): più partite si sommano con trkStatMerge; i rapporti si calcolano alla fine con trkPct/trkAvg.
   5. I turnover, i goal e gli assist di sempre restano quelli delle statistiche di sempre (07-statistiche.js): qui non si ricontano come «nuove» statistiche.
   Contatori per giocatore P[id] e per squadra T (stessi nomi dove hanno senso):
     mp mete giocate con almeno un possesso tracciato · tcT tocchi della squadra in quelle mete (denominatore dell'uso) · tc tocchi = rc + pk
     rc ricezioni completate · pk riprese (ha preso il disco e lanciato/tenuto senza averlo ricevuto: inizio attacco, recupero, Callahan) · rd drop (lanci a lui non presi) · ri lanci incompleti diretti a lui, non drop
     lt lanci tentati · lc completati · li incompleti non per drop · ld incompleti per drop del ricevitore
     gn lanci con posizione · cn completati con posizione · cf Σ avanzamento (m, verso la meta che attacchiamo)
     hn huck tentati · hc huck completati · ha huck assist · rn ricezioni con posizione · rf Σ avanzamento ricevuto (m)
     ga goal con assist registrati (solo squadra) · sa assist secondari: il passaggio completato subito prima dell'assist (lo lancia lui, lo riceve chi poi fa l'assist); solo goal con la catena registrata, mai inventato */
import {unaVolta} from './01-util.js';
import {trkCover, trkDur, trkFwd, trkHuck, trkPoss, trkThrows, TRK_TIPI} from './27a-avanzata-modello.js';

const sReal = x => !!x && x !== 'unk' && x !== 'team';
const SNP = ['mp', 'tcT', 'tc', 'rc', 'pk', 'rd', 'ri', 'lt', 'lc', 'li', 'ld', 'gn', 'cn', 'cf', 'hn', 'hc', 'ha', 'rn', 'rf', 'sa'];
const SNT = ['tc', 'lt', 'lc', 'li', 'ld', 'gn', 'cn', 'cf', 'hn', 'hc', 'ha', 'sa', 'ga', 'unk'];   // unk = lanci con lanciatore non attribuibile ('non ricordo' o mancante)
/* fasce ADATTIVE dei passaggi per possesso: si calcolano sui possessi registrati (quartili), così hanno senso sia per chi fa possessi da 3 passaggi sia da 15.
   ps = elenco [passaggi, 1 se chiuso a goal] dei possessi tracciati chiusi; con meno di TRK_BKMIN possessi non si fanno fasce (il campione è troppo piccolo).
   Ogni fascia {a, b, n, g}: da a a b passaggi (b = null: da a in su), n possessi, g chiusi a goal. Le fasce vuote o doppie (stessi valori ai bordi) si fondono. */
export const TRK_BKMIN = 8;
export function trkBands(ps) {
  const n = ps.length; if (n < TRK_BKMIN) return [];
  const v = ps.map(x => x[0]).sort((x, y) => x - y), top = v[n - 1], out = [];
  let lo = v[0];
  [1, 2, 3].map(i => v[Math.ceil(n * i / 4) - 1]).concat([top]).forEach(c => { if (c < lo) return; out.push({ a: lo, b: c, n: 0, g: 0 }); lo = c + 1; });
  if (out.length < 2) return [];   /* tutti i possessi hanno lo stesso numero di passaggi: nessuna fascia da mostrare */
  out[out.length - 1].b = null;    /* l'ultima fascia è aperta: «da a in su» */
  ps.forEach(x => { const f = out.find(o => x[0] >= o.a && (o.b == null || x[0] <= o.b)); if (f) { f.n++; f.g += x[1]; } });
  return out;
}
const sZero = names => { const o = {}; names.forEach(k => { o[k] = 0; }); return o; };
const sNewT = () => Object.assign(sZero(SNT), {
  tp: { n: 0, g: 0, t: 0, pass: 0, dur: 0, durN: 0, ps: [] },                                                                     // possessi TRACCIATI chiusi: n, a goal, a turnover, Σ passaggi completati, durata (se nota), ps = [passaggi, a goal] di ciascuno (per le fasce adattive)
  ty: {},                                                                                                                         // lanci per tipo (se registrato): {bh: {n tentati, c completati}, …}
  op: { n: 0, dur: 0, durN: 0 },                                                                                                   // possessi AVVERSARI chiusi, durata dove si conoscono i tempi (mai stimata)
  cov: { pt: 0, pk: 0, poss: 0, tr: 0, gm: 0, gk: 0 }                                                                              // mete totali · mete con possessi tracciati · nostri possessi · tracciati · partite · partite con almeno un possesso tracciato
});

/* statistiche di UNA partita (anche filtrata con fv()): conta solo ciò che è registrato passo per passo; i possessi (origine ed esito) valgono per ogni partita */
export const trkStatG = g => unaVolta('trk', g, trkStatDi);
function trkStatDi(g) {
  const P = {}, T = sNewT(), pl = id => P[id] || (P[id] = sZero(SNP)), pts = g.points.concat(g.cur ? [g.cur] : []);
  const cov = trkCover(pts); T.cov.pt += cov.pt; T.cov.pk += cov.pk; T.cov.poss += cov.poss; T.cov.tr += cov.tr; T.cov.gm++; if (cov.tr) T.cov.gk++;
  pts.forEach(p => {
    const Q = trkPoss(p), Th = trkThrows(p, g).filter(t => t.tr);
    Q.forEach(q => {
      if (q.di !== 'us' && q.b != null) { T.op.n++; const d = trkDur(q); if (d != null) { T.op.dur += d; T.op.durN++; } }
    });
    // possessi tracciati chiusi: passaggi, esito, durata
    Q.forEach(q => {
      if (q.di !== 'us' || !q.tr || q.b == null) return;
      const k = T.tp;
      k.n++; k.pass += q.n; if (q.end === 'goal') k.g++; else k.t++;
      k.ps.push([q.n, q.end === 'goal' ? 1 : 0]);
      const d = trkDur(q); if (d != null) { k.dur += d; k.durN++; }
    });
    // tocchi: ogni ricezione completata e ogni ripresa (primo lancio o stallo di un possesso; il Callahan è una ripresa di chi segna)
    let tcP = 0;
    const touch = (id, kind) => { T.tc++; tcP++; if (sReal(id)) { const x = pl(id); x.tc++; x[kind]++; } };
    const seen = new Set();
    Th.forEach(t => {
      if (!seen.has(t.q)) { seen.add(t.q); touch(t.f, 'pk'); }
      if (t.kind === 'stall') return;
      if (t.ok) touch(t.r, 'rc');
    });
    Q.forEach(q => { if (q.di === 'us' && q.tr && q.from === 'callahan' && q.b != null && !seen.has(Q.indexOf(q))) { const e = p.events[q.b]; if (e && e.t === 'goal') touch(e.s, 'pk'); } });
    // lanci
    Th.forEach((t, i) => {
      if (t.kind === 'stall') return;
      const f = sReal(t.f) ? pl(t.f) : null, r = sReal(t.r) ? pl(t.r) : null, sets = [T]; if (f) sets.push(f);
      sets.forEach(x => { x.lt++; if (t.ok) x.lc++; else if (t.err === 'r') x.ld++; else x.li++; });
      if (!f) T.unk++;
      if (t.kind === 'goal') T.ga++;   /* goal con assist nei possessi registrati: il denominatore degli assist secondari */
      const b = i ? Th[i - 1] : null;   /* assist secondario: il lancio subito prima dell'assist, nello stesso possesso, preso da chi fa l'assist */
      if (t.kind === 'goal' && b && b.q === t.q && b.kind === 'ps' && sReal(b.f) && sReal(t.f) && b.r === t.f && b.f !== t.f) { T.sa++; pl(b.f).sa++; }
      if (t.y && TRK_TIPI.includes(t.y)) { const y = T.ty[t.y] || (T.ty[t.y] = { n: 0, c: 0 }); y.n++; if (t.ok) y.c++; }
      if (!t.ok && r) { if (t.err === 'r') r.rd++; else r.ri++; }
      if (t.c) {
        const a = trkFwd(g, t.c), hk = trkHuck(g, t.c);
        sets.forEach(x => { x.gn++; if (hk) { x.hn++; if (t.ok) x.hc++; } if (t.ok) { x.cn++; x.cf += a; if (hk && t.kind === 'goal') x.ha++; } });
        if (t.ok && r) { r.rn++; r.rf += a; }
      }
    });
    if (Q.some(q => q.di === 'us' && q.tr)) p.players.forEach(id => { const x = pl(id); x.mp++; x.tcT += tcP; });   // mete con registrazione in cui il giocatore era in campo
  });
  return { P, T };
}

/* somma i contatori di più risultati (partite) */
export function trkStatMerge(list) {
  const out = { P: {}, T: sNewT() };
  const add = (a, b) => { Object.keys(b).forEach(k => { if (typeof b[k] === 'number') a[k] = (a[k] || 0) + b[k]; }); };
  list.forEach(r => {
    add(out.T, r.T); add(out.T.cov, r.T.cov); add(out.T.tp, r.T.tp); add(out.T.op, r.T.op);
    out.T.tp.ps = out.T.tp.ps.concat(r.T.tp.ps);
    Object.keys(r.T.ty).forEach(y => { const o = out.T.ty[y] || (out.T.ty[y] = { n: 0, c: 0 }); add(o, r.T.ty[y]); });
    Object.keys(r.P).forEach(id => { const x = out.P[id] || (out.P[id] = sZero(SNP)); add(x, r.P[id]); });
  });
  return out;
}
export const trkStatAll = games => trkStatMerge(games.map(trkStatG));
/* c'è almeno un nostro possesso registrato passo per passo? Come trkStatAll(…).T.cov.tr > 0, ma senza calcolare tutto: si ferma alla prima partita che ne ha uno */
export const trkAny = games => games.some(g => trkCover(g.points.concat(g.cur ? [g.cur] : [])).tr > 0);

/* rapporti: sempre con denominatore esplicito; null se il denominatore è 0 (mai 0 % per «nessun dato») */
export const trkPct = (a, b) => b > 0 ? a / b : null;      // frazione 0…1
export const trkAvg = (s, n) => n > 0 ? s / n : null;      // media di una somma su n casi
