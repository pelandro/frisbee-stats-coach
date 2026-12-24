/* «In breve»: poche frasi in cima al Riepilogo, solo fatti presi dagli stessi conteggi delle tabelle. Niente giudizi né consigli.
   Ogni frase ha un numero minimo di casi: sotto, non compare. Se le frasi sono meno di due la scheda non c'è.
   Qui stanno anche i testi che descrivono i grafici a chi usa VoiceOver. */
import {UI} from './00a-stato.js';
import {isEnd, nPl, sc} from './05-helper-partita.js';
import {esc} from './01-util.js';
import {stats, teamNums} from './07-statistiche.js';

const BRV_MIN = {to: 5, brk: 2, nd: 5, no: 5, run: 3, goals: 5, who: 3};
const BRV_TO = {l: ['è un errore di lancio', 'sono errori di lancio'], p: ['è un errore di presa', 'sono errori di presa'], i: ['è un intercetto', 'sono intercetti'], s: ['è uno stall out', 'sono stall out']};
/* la serie più lunga di mete vinte (w = true) o perse di fila: {len, a, b} con i numeri delle mete */
export function longestRun(P, w) {
  let best = null, s = -1;
  P.forEach((p, i) => { if (sc(p) === w) { if (s < 0) s = i; const len = i - s + 1; if (!best || len > best.len) best = {len, a: s + 1, b: i + 1}; } else s = -1; });
  return best;
}
/* b = partita (o somma di partite) già filtrata · agg = statistiche generali */
export function briefFacts(b, agg) {
  const n = teamNums(b), P = b.points.filter(isEnd), out = [], all = UI.PER === 'all' && UI.CTX === 'all';
  if (n.nd >= BRV_MIN.nd) {
    let when = '';
    if (!agg && all && n.brk >= BRV_MIN.brk && b.half > 0 && b.half < P.length) {
      const h1 = P.slice(0, b.half).filter(p => p.type === 'D' && sc(p)).length;
      if (h1 === n.brk) when = ', tutti nel 1° half'; else if (!h1) when = ', tutti nel 2° half';
    }
    out.push(n.brk ? `In difesa: ${n.brk} break in ${nPl(n.nd, 'meta', 'mete')}${when}.` : `In difesa: nessun break in ${nPl(n.nd, 'meta', 'mete')}.`);
  }
  if (n.no >= BRV_MIN.no) out.push(`In attacco: ${n.hold} hold in ${nPl(n.no, 'meta', 'mete')}${n.hold ? `, ${n.cl} senza turnover` : ''}.`);
  if (n.tot >= BRV_MIN.to) {
    const [k, v] = [['l', n.l], ['p', n.pr], ['i', n.ix], ['s', n.so]].sort((x, y) => y[1] - x[1])[0];
    if (v * 2 >= n.tot) out.push(`${v} turnover su ${n.tot} ${BRV_TO[k][v === 1 ? 0 : 1]}.`);
  }
  if (!agg && all) {
    const u = longestRun(P, true), t = longestRun(P, false), r = !t || (u && u.len >= t.len) ? u : t;
    if (r && r.len >= BRV_MIN.run) out.push(`${r === u ? 'Serie più lunga: ' : 'Serie più lunga subita: '}${r.len} mete di fila, dalla ${r.a}ª alla ${r.b}ª.`);
  }
  const G = P.filter(sc).length;
  if (G >= BRV_MIN.goals && out.length < 4) {
    const L = stats(b).map(r => [r, r.ga - r.cal]).sort((x, y) => y[1] - x[1]);   /* il Callahan vale goal e assist, ma la meta è una */
    if (L[0] && L[0][1] >= BRV_MIN.who && (!L[1] || L[1][1] < L[0][1])) out.push(`${esc(L[0][0].name)}: goal o assist in ${L[0][1]} delle ${G} mete segnate.`);
  }
  return out.slice(0, 4);
}
export function briefHtml(b, agg) {
  const F = briefFacts(b, agg);
  return F.length < 2 ? '' : `<div class="card brv"><b>In breve</b>${F.map(f => `<div class="brl">${f}</div>`).join('')}</div>`;
}

/* ---- i grafici a parole (VoiceOver) ---- */
/* D = differenza punti dopo ogni meta */
export const saidDiff = D => D.map((d, i) => `meta ${i + 1}: ${d > 0 ? '+' + d : d < 0 ? 'meno ' + -d : 'pari'}`).join(', ');
export const saidList = (L, v) => L.map((x, i) => `${i + 1}: ${v(x)}`).join(', ');
export const saidNum = d => d > 0 ? '+' + d : d < 0 ? 'meno ' + -d : '0';
