// Generatore SINTETICO di partite registrate in modo avanzato (nessun dato reale).
// Parte da una partita normale (genGame) e «registra» ogni possesso passaggio per passaggio: gli eventi di prima restano gli stessi (stessi giocatori, stessi esiti),
// in più ci sono i passaggi `ps`, le coordinate, gli id e i tempi. Così la STESSA partita esiste nei due modi e si possono confrontare le statistiche.
import { rng } from './builders.mjs';

const clamp = v => Math.max(0, Math.min(1000, Math.round(v)));
const real = x => !!x && x !== 'unk' && x !== 'team';
const enc = a => a.map(v => v.toString(36).padStart(2, '0')).join('');   // coordinate → testo base 36 (scritto qui di nuovo, apposta: il test confronta con la funzione dell'app)

// from: indice della prima meta registrata in avanzato (le precedenti restano semplici: partita con cambio di modalità)
// full: scrive sempre partenza e arrivo (4 numeri); di norma, come l'app, scrive il solo arrivo quando la partenza è l'arrivo dell'evento prima
export function toAvanzata(g0, { seed = 1, from = 0, fld = { L: 100, W: 37, Z: 18 }, kmin = 0, kspan = 6, full = false } = {}) {
  const g = JSON.parse(JSON.stringify(g0)), R = rng(seed), zE = fld.Z / fld.L * 1000;
  let sq = 0;
  g.rec = 'a'; g.rv = 1;
  const stamp = (e, d) => { e.q = ++sq; e.d = d; return e; };
  const expand = p => {
    const L = p.field.slice(), out = []; let d = 0, pos = null, have = p.type === 'O', der = false;   // der: la posizione del disco è nota dall'evento prima (l'arrivo si può scrivere da solo)
    const tick = () => { d += 2 + R.int(6); return d; };   // secondi
    const cOf = end => { const c = der && !full ? enc(end) : enc([pos[0], pos[1], end[0], end[1]]); pos = end; der = true; return c; };
    const other = (...no) => R.pick(L.filter(x => !no.includes(x)));
    p.ra = 0;
    if (have) pos = [60 + R.int(160), 200 + R.int(600)];
    // k passaggi completati, l'ultimo dei quali finisce a `need` (chi poi lancia o segna); se k = 0 è `need` stesso a riprendere il disco
    const run = need => {
      const k = kmin + R.int(kspan);   // passaggi del possesso (kmin/kspan: i test usano pochi passaggi, la misura dello spazio ne usa di realistici)
      if (k === 0) return 0;
      let h = other(need);
      for (let j = 0; j < k; j++) {
        const last = j === k - 1, r = last ? need : other(h, need);
        const x1 = Math.min(clamp(pos[0] + (-80 + R.int(330))), Math.round(1000 - zE) - 10), y1 = clamp(pos[1] + (-250 + R.int(500)));   // un passaggio completato non arriva mai nella end zone che attacchiamo (sarebbe una meta)
        out.push(stamp(Object.assign({ t: 'ps' }, j === 0 ? { f: h } : {}, { r, c: cOf([x1, y1]) }), tick()));   // il lanciatore si salva solo al primo lancio del possesso
        h = r;
      }
      return k;
    };
    p.events.forEach(e0 => {
      const e = Object.assign({}, e0);
      if (e.t === 'pull') { e.c = enc([700 + R.int(250), 150 + R.int(700)]); out.push(stamp(e, tick())); }
      else if (e.t === 'goal') {
        if (have) {
          const a = real(e.a) ? e.a : (e.a === 'unk' ? R.pick(L) : null);
          run(a); const x1 = clamp(1000 - zE + 10 + R.int(Math.max(1, zE - 20))), y1 = 100 + R.int(800);
          e.c = cOf([x1, y1]);
        } else e.c = enc([clamp(1000 - zE + 10 + R.int(Math.max(1, zE - 20))), 100 + R.int(800)]);   // Callahan: dove si prende il disco
        out.push(stamp(e, tick())); have = false;
      } else if (e.t === 'to') {
        if (e.k === 'p') { const f = other(e.p); if (!run(f)) e.f = f; }   // drop: chi lancia si ricava dal passaggio precedente; senza passaggi prima va scritto
        else run(e.p);
        if (e.k === 's') e.c = enc([pos[0], pos[1]]);
        else e.c = cOf([clamp(pos[0] + (-100 + R.int(400))), clamp(pos[1] + (-300 + R.int(600)))]);
        out.push(stamp(e, tick())); have = false;
      } else if (e.t === 'def' || e.t === 'opp') {
        pos = [250 + R.int(650), 100 + R.int(800)]; e.c = enc(pos); have = true; der = true;
        out.push(stamp(e, tick()));
      } else out.push(e.t === 'them' || e.t === 'inj' ? stamp(e, tick()) : e);
    });
    p.events = out;
  };
  g.points.concat(g.cur ? [g.cur] : []).forEach((p, i) => { if (i >= from) expand(p); });
  g.sq = sq;
  return g;
}

// Toglie da una partita avanzata tutto ciò che è «avanzato» e lascia la partita come l'avrebbe registrata la modalità semplice.
export function toSemplice(g0) {
  const g = JSON.parse(JSON.stringify(g0));
  delete g.rec; delete g.rv; delete g.sq; delete g.fld; delete g.hk;
  g.points.concat(g.cur ? [g.cur] : []).forEach(p => {
    delete p.ra;
    // NON si toglie 'i': nell'evento `inj` è il giocatore che entra
    p.events = p.events.filter(e => e.t !== 'ps').map(e => { const x = Object.assign({}, e); ['q', 'd', 'c', 'f', 'r', 'y', 'ic'].forEach(k => delete x[k]); return x; });
  });
  return g;
}
