/* ---- Registrazione avanzata: schede delle statistiche dei passaggi (dentro la vista «Avanzate») ----
   Solo disegno: i numeri vengono da 27b-avanzata-statistiche.js (formule in docs/STATISTICHE-AVANZATE.md). La scheda compare SOLO se c'è almeno un possesso tracciato:
   le partite registrate in modo semplice non cambiano. Ogni valore ha accanto il suo denominatore («x su N»); senza dati si scrive «–», mai 0 %. */
import {UI} from './00a-stato.js';
import {dec, esc} from './01-util.js';
import {fmt, nm, nPl} from './05-helper-partita.js';
import {bars, LOW, tile, tiles} from './12a-componenti-dati.js';
import {trkAvg, trkBands, trkPct, trkStatAll, TRK_BKMIN} from './27b-avanzata-statistiche.js';
import {anMapsHtml} from './27e-avanzata-vista-analisi.js';

const vPc = (a, b) => { const v = trkPct(a, b); return v == null ? '–' : Math.round(v * 100) + '%'; };   // «–» se il denominatore è 0
const vAv = (s, n, d) => { const v = trkAvg(s, n); return v == null ? '–' : dec(v, d); };
const vM1 = (s, n) => n > 0 ? vAv(s, n, 1) + ' m' : '–';
/* avanzamento TOTALE (le «yards»): somma dei metri guadagnati verso la meta, interi, con il segno meno se negativa */
export const vMt = s => (Math.round(s) < 0 ? '\u2212' : '') + Math.abs(Math.round(s));
/* tipi di lancio nelle statistiche: solo backhand e forehand, tutti gli altri insieme (la registrazione resta dettagliata) */
const VTY = [['bh', 'Backhand', ['bh']], ['fh', 'Forehand', ['fh']], ['ot', 'Altri <small>(hammer, scoober, blade, altro)</small>', ['ha', 'sc', 'bl', 'ot']]];
const vBk = b => b.b == null ? b.a + ' o più passaggi' : b.a === b.b ? nPl(b.a, 'passaggio', 'passaggi') : b.a === 0 ? 'Fino a ' + nPl(b.b, 'passaggio', 'passaggi') : b.a + '–' + b.b + ' passaggi';   /* nome di una fascia adattiva */

/* prima come si muove il disco (quattro numeri), poi quando i passaggi portano al goal, il tipo di lancio e il resto in righe */
export function trkTeamHtml(T) {
  const c = T.cov, tp = T.tp, su = (a, b) => b > 0 ? a + ' su ' + b : 'nessun dato', dr = o => o.durN ? fmt(o.dur / o.durN * 1000) : '–';
  const top = [
    ['Lanci completati', vPc(T.lc, T.lt), su(T.lc, T.lt)],
    ['Passaggi per possesso', vAv(tp.pass, tp.n, 1), tp.n ? tp.pass + ' in ' + nPl(tp.n, 'possesso', 'possessi') : 'nessun dato'],
    ['Avanzamento medio di un lancio', vM1(T.cf, T.cn), 'verso la meta · ' + nPl(T.cn, 'lancio', 'lanci')],
    ['Huck completati', vPc(T.hc, T.hn), su(T.hc, T.hn) + (T.ha ? ' · ' + T.ha + ' assist' : '')]
  ], more = [
    ['Tocchi', T.tc, 'ricezioni + riprese del disco'],
    ['Avanzamento totale', T.cn ? vMt(T.cf) + ' m' : '–', T.cn + ' lanci completati con posizione su ' + T.lc],
    ['Assist secondari', T.ga ? T.sa : '–', 'il passaggio prima dell’assist' + (T.ga ? ', su ' + T.ga + ' goal' : '')],
    ['Durata media dei nostri possessi', dr(tp), tp.durN + ' con i tempi su ' + tp.n],
    ['Durata media dei possessi avversari', dr(T.op), T.op.durN + ' con i tempi su ' + T.op.n]
  ];
  /* ciò che non ha dati (–) non si disegna: una riga sola dice cosa manca */
  const has = x => x[1] !== '–', tl = top.filter(has).map(x => tile(...x)).join(''), rw = more.filter(has).map(([l, v, n]) => `<div class="pcr pci"><span class="pcl">${l} <small class="mu">${n}</small></span><b>${v}</b></div>`).join(''), manca = top.concat(more).filter(x => !has(x)).map(x => x[0].toLowerCase());
  const bk = trkBands(tp.ps), t3 = bars(bk.map(b => ({l: vBk(b), v: vPc(b.g, b.n), s: su(b.g, b.n), f: b.n ? b.g / b.n : 0, k: b.n < LOW ? 'n' : 'g'})));
  const yk = VTY.map(([, l, ks]) => ({l, n: ks.reduce((a, y) => a + (T.ty[y] ? T.ty[y].n : 0), 0), c: ks.reduce((a, y) => a + (T.ty[y] ? T.ty[y].c : 0), 0)})).filter(y => y.n), yn = yk.reduce((a, y) => a + y.n, 0);
  const cov = `Passaggi registrati in <b>${c.pk}</b> ${c.pk === 1 ? 'meta' : 'mete'} su ${c.pt} · <b>${c.tr}</b> ${c.tr === 1 ? 'possesso' : 'possessi'} su ${c.poss}${c.gm > 1 ? ' · ' + c.gk + ' partite su ' + c.gm : ''}`;
  return `<div class="card avst"><div class="mu mb6">${cov}</div>${tl ? tiles(tl) : ''}${manca.length ? `<div class="mu fs12 mt8">Senza dati per ora: ${manca.join(', ')}.</div>` : ''}</div>
  <div class="card avst"><b>Possessi finiti in goal, per numero di passaggi</b>${bk.length ? `<div class="mt8">${t3}</div><div class="mu fs12 mt8">Le fasce dividono i tuoi ${tp.ps.length} possessi in gruppi simili. In grigio quelle con meno di ${LOW} possessi. Sono frequenze osservate, non previsioni.</div>` : `<div class="mu fs12 mt4">Servono almeno ${TRK_BKMIN} possessi chiusi con un numero di passaggi diverso (ora: ${tp.ps.length}).</div>`}</div>${yk.length ? `
  <div class="card avst"><b>Lanci completati, per tipo</b><div class="mt8">${bars(yk.map(y => ({l: y.l, v: vPc(y.c, y.n), s: su(y.c, y.n), f: y.c / y.n})))}</div><div class="mu fs12 mt8">Tipo indicato in ${yn} lanci su ${T.lt}.</div></div>` : ''}${rw ? `<div class="card pcc avst">${rw}</div>` : ''}`;
}

/* tabella dei passaggi per giocatore: ogni colonna si può usare per riordinare (UI.SORTP, stesso gesto della tabella delle avanzate); di base per tocchi. Il valore per ordinare e quello mostrato coincidono: «–» (nessun dato) va sempre in fondo */
const rat = (a, b) => b > 0 ? a / b : null;
/* nome esteso delle colonne abbreviate (tooltip e nome per VoiceOver) */
const PCOLN = { mp: 'Mete con passaggi registrati', tc: 'Ricezioni più riprese del disco', uso: 'Quota dei tocchi della squadra', lt: 'Lanci completati su tentati', cmp: 'Lanci completati', rc: 'Ricezioni', rd: 'Lanci diretti a lui non presi', pre: 'Ricezioni su ricezioni più drop', sa: 'Assist secondari', hn: 'Huck completati su tentati', adv: 'Avanzamento medio dei lanci completati', mtl: 'Metri guadagnati con i lanci', mtr: 'Metri guadagnati con le ricezioni', mtt: 'Metri totali' };
const PCOL = [
  ['name', 'Giocatore', x => nm(x.id), x => `<td class='pname'><button class='stx tdb' data-a='pl' data-v='${esc(x.id)}'>${esc(nm(x.id))}</button></td>`],
  ['mp', 'Mete reg.', x => x.mp, x => x.mp], ['tc', 'Tocchi', x => x.tc, x => x.tc], ['uso', 'Uso', x => rat(x.tc, x.tcT), x => vPc(x.tc, x.tcT)],
  ['lt', 'Lanci', x => x.lt, x => x.lc + '/' + x.lt], ['cmp', 'Compl.', x => rat(x.lc, x.lt), x => vPc(x.lc, x.lt)],
  ['rc', 'Ric.', x => x.rc, x => x.rc], ['rd', 'Drop', x => x.rd, x => x.rd], ['pre', 'Presa', x => rat(x.rc, x.rc + x.rd), x => vPc(x.rc, x.rc + x.rd)],
  ['sa', 'Ass.2', x => x.sa, x => x.sa],
  ['hn', 'Huck', x => x.hn, x => x.hn ? x.hc + '/' + x.hn : '–'], ['adv', 'Avanz.', x => rat(x.cf, x.cn), x => x.cn ? vAv(x.cf, x.cn, 1) : '–'],
  ['mtl', 'm lanci', x => x.cn ? x.cf : null, x => x.cn ? vMt(x.cf) : '–'], ['mtr', 'm ric.', x => x.rn ? x.rf : null, x => x.rn ? vMt(x.rf) : '–'],
  ['mtt', 'm tot.', x => x.cn || x.rn ? x.cf + x.rf : null, x => x.cn || x.rn ? vMt(x.cf + x.rf) : '–']
];
/* keys = le colonne da mostrare (un gruppo della tabella dei giocatori); senza, tutte */
export function trkPlayersHtml(P, keys) {
  const S0 = UI.SORTP || { k: null, d: -1 }, col = PCOL.find(c => c[0] === S0.k), C = PCOL.filter(c => !keys || c[0] === 'name' || keys.includes(c[0]));
  let rows = Object.keys(P).map(id => Object.assign({ id }, P[id])).filter(x => x.mp > 0 || x.lt > 0 || x.rc > 0 || x.pk > 0);
  if (!rows.length) return '';
  if (!col) rows.sort((a, b) => b.tc - a.tc || b.lt - a.lt);
  else rows.sort((a, b) => {
    const u = col[2](a), w = col[2](b);
    if (u == null || w == null) return u == null && w == null ? 0 : u == null ? 1 : -1;   /* senza dato: sempre in fondo, qualunque sia il verso */
    return (typeof u === 'string' ? u.localeCompare(w) : u - w) * S0.d;
  });
  const th = C.map(c => `<th class='thc${S0.k === c[0] ? ' sorted' : ''}'${S0.k === c[0] ? ` aria-sort='${S0.d > 0 ? 'ascending' : 'descending'}'` : ''}><button class='stx tdb' data-a='sort' data-v='p:${c[0]}'${PCOLN[c[0]] ? ` title='${PCOLN[c[0]]}' aria-label='${c[1]}: ${PCOLN[c[0]]}'` : ''}>${c[1]}${S0.k === c[0] ? (S0.d > 0 ? ' ▲' : ' ▼') : ''}</button></th>`).join('');
  const tr = x => '<tr>' + C.map((c, i) => { const v = c[3](x); return i ? `<td${S0.k === c[0] ? " class='sorted'" : ''}>${v}</td>` : v; }).join('') + '</tr>';
  return `<div class='card wrap pw${keys ? ' fit' : ''}' style='padding:6px 10px'><table class='ptab'><tr>${th}</tr>${rows.map(tr).join('')}</table></div>`;
}

/* la spiegazione delle sole colonne che si vedono */
const LEGP = { mp: 'Mete reg. = mete con passaggi registrati in cui era in campo', tc: 'Tocchi = ricezioni + riprese del disco', uso: 'Uso = tocchi / tocchi della squadra in quelle mete (con 7 in campo la media è circa 14%)', lt: 'Lanci = completati/tentati (il passaggio dell\'assist conta)', cmp: 'Compl. = completati / tentati', rc: 'Ric. = ricezioni', rd: 'Drop = lanci diretti a lui non presi', pre: 'Presa = ricezioni / (ricezioni + drop)', sa: 'Ass.2 = assist secondari, il passaggio completato subito prima dell\'assist', hn: 'Huck = completati/tentati (lancio che guadagna almeno la soglia verso la meta)', adv: 'Avanz. = metri guadagnati in media da un lancio completato (un lancio laterale vale 0, uno indietro è negativo)', mtl: 'm lanci / m ric. = metri guadagnati in tutto lanciando / ricevendo (solo lanci con posizione)', mtt: 'm tot. = la somma, l\'equivalente delle «yards»' };
export const trkLegend = keys => Object.keys(LEGP).filter(k => keys.includes(k)).map(k => LEGP[k]).join(' · ') + '. «–» = nessun dato.';

/* b = una partita (anche filtrata) oppure le statistiche generali (b.gm = elenco di partite filtrate); '' se non ci sono possessi tracciati */
export function trkStatsHtml(b) {
  const R = trkStatAll(b.gm || [b]);
  if (!R.T.cov.tr) return '';
  return trkTeamHtml(R.T) + anMapsHtml(b);
}
