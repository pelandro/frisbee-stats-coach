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
     gn lanci con posizione · gd Σ lunghezza (m) · cn completati con posizione · cd Σ lunghezza (m) · cf Σ avanzamento (m, verso la meta che attacchiamo)
     hn huck tentati · hc huck completati · ha huck assist · rn ricezioni con posizione · rf Σ avanzamento ricevuto (m) */
import {trkCover, trkDur, trkFwd, trkDist, trkHuck, trkPoss, trkThrows} from './27a-avanzata-modello.js';

const sReal = x => !!x && x !== 'unk' && x !== 'team';
const SNP = ['mp', 'tcT', 'tc', 'rc', 'pk', 'rd', 'ri', 'lt', 'lc', 'li', 'ld', 'gn', 'gd', 'cn', 'cd', 'cf', 'hn', 'hc', 'ha', 'rn', 'rf'];
const SNT = ['tc', 'lt', 'lc', 'li', 'ld', 'gn', 'gd', 'cn', 'cd', 'cf', 'hn', 'hc', 'ha', 'unk'];   // unk = lanci con lanciatore non attribuibile ('non ricordo' o mancante)
export const TRK_FROM = ['start', 'def', 'opp', 'callahan'];   // come inizia un nostro possesso: inizio attacco, dopo difesa, dopo errore avversario, Callahan
export const TRK_BK = [[0, 2], [3, 5], [6, 9], [10, 999]];     // fasce di passaggi completati per possesso: 0–2, 3–5, 6–9, 10+
const sZero = names => { const o = {}; names.forEach(k => { o[k] = 0; }); return o; };
const sNewT = () => Object.assign(sZero(SNT), {
  po: { start: { n: 0, g: 0, o: 0 }, def: { n: 0, g: 0, o: 0 }, opp: { n: 0, g: 0, o: 0 }, callahan: { n: 0, g: 0, o: 0 } },   // TUTTI i nostri possessi (anche delle mete non tracciate): n chiusi, g chiusi a goal, o ancora aperti
  tp: { n: 0, g: 0, t: 0, pass: 0, dur: 0, durN: 0, bk: TRK_BK.map(() => ({ n: 0, g: 0 })) },                                   // possessi TRACCIATI chiusi: n, a goal, a turnover, Σ passaggi completati, durata (se nota)
  op: { n: 0, dur: 0, durN: 0 },                                                                                                   // possessi AVVERSARI chiusi, durata dove si conoscono i tempi (mai stimata)
  cov: { pt: 0, pk: 0, poss: 0, tr: 0, gm: 0, gk: 0 }                                                                              // mete totali · mete con possessi tracciati · nostri possessi · tracciati · partite · partite con almeno un possesso tracciato
});

/* statistiche di UNA partita (anche filtrata con fv()): conta solo ciò che è registrato passo per passo; i possessi (origine ed esito) valgono per ogni partita */
export function trkStatG(g) {
  const P = {}, T = sNewT(), pl = id => P[id] || (P[id] = sZero(SNP)), pts = g.points.concat(g.cur ? [g.cur] : []);
  const cov = trkCover(pts); T.cov.pt += cov.pt; T.cov.pk += cov.pk; T.cov.poss += cov.poss; T.cov.tr += cov.tr; T.cov.gm++; if (cov.tr) T.cov.gk++;
  pts.forEach(p => {
    const Q = trkPoss(p), Th = trkThrows(p).filter(t => t.tr);
    Q.forEach(q => {
      if (q.di === 'us') { const o = T.po[q.from]; if (o) { if (q.b == null) o.o++; else { o.n++; if (q.end === 'goal') o.g++; } } }
      else if (q.b != null) { T.op.n++; const d = trkDur(q); if (d != null) { T.op.dur += d; T.op.durN++; } }
    });
    // possessi tracciati chiusi: passaggi, esito, durata
    Q.forEach(q => {
      if (q.di !== 'us' || !q.tr || q.b == null) return;
      const k = T.tp, i = TRK_BK.findIndex(b => q.n >= b[0] && q.n <= b[1]);
      k.n++; k.pass += q.n; if (q.end === 'goal') k.g++; else k.t++;
      if (i >= 0) { k.bk[i].n++; if (q.end === 'goal') k.bk[i].g++; }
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
    Th.forEach(t => {
      if (t.kind === 'stall') return;
      const f = sReal(t.f) ? pl(t.f) : null, r = sReal(t.r) ? pl(t.r) : null, sets = [T]; if (f) sets.push(f);
      sets.forEach(x => { x.lt++; if (t.ok) x.lc++; else if (t.err === 'r') x.ld++; else x.li++; });
      if (!f) T.unk++;
      if (!t.ok && r) { if (t.err === 'r') r.rd++; else r.ri++; }
      if (t.c) {
        const d = trkDist(g, t.c), a = trkFwd(g, t.c), hk = trkHuck(g, t.c);
        sets.forEach(x => { x.gn++; x.gd += d; if (hk) { x.hn++; if (t.ok) x.hc++; } if (t.ok) { x.cn++; x.cd += d; x.cf += a; if (hk && t.kind === 'goal') x.ha++; } });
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
    TRK_FROM.forEach(f => add(out.T.po[f], r.T.po[f]));
    r.T.tp.bk.forEach((b, i) => add(out.T.tp.bk[i], b));
    Object.keys(r.P).forEach(id => { const x = out.P[id] || (out.P[id] = sZero(SNP)); add(x, r.P[id]); });
  });
  return out;
}
export const trkStatAll = games => trkStatMerge(games.map(trkStatG));

/* rapporti: sempre con denominatore esplicito; null se il denominatore è 0 (mai 0 % per «nessun dato») */
export const trkPct = (a, b) => b > 0 ? a / b : null;      // frazione 0…1
export const trkAvg = (s, n) => n > 0 ? s / n : null;      // media di una somma su n casi
