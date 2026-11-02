/* ---- Registrazione avanzata: schede delle statistiche dei passaggi (dentro la vista «Avanzate») ----
   Solo disegno: i numeri vengono da 27b-avanzata-statistiche.js (formule in docs/STATISTICHE-AVANZATE.md). La scheda compare SOLO se c'è almeno un possesso tracciato:
   le partite registrate in modo semplice non cambiano. Ogni valore ha accanto il suo denominatore («x su N»); senza dati si scrive «–», mai 0 %. */
import {UI} from './00a-stato.js';
import {OPEN} from './26-filtri.js';
import {dec, esc} from './01-util.js';
import {fmt, nm} from './05-helper-partita.js';
import {CHD} from './30-icone-navigazione.js';
import {trkAvg, trkBands, trkPct, trkStatAll, TRK_BKMIN} from './27b-avanzata-statistiche.js';
import {anMapsHtml} from './27e-avanzata-vista-analisi.js';

const vPc = (a, b) => { const v = trkPct(a, b); return v == null ? '–' : Math.round(v * 100) + '%'; };   // «–» se il denominatore è 0
const vAv = (s, n, d) => { const v = trkAvg(s, n); return v == null ? '–' : dec(v, d); };
const vM1 = (s, n) => n > 0 ? vAv(s, n, 1) + ' m' : '–';
/* avanzamento TOTALE (le «yards»): somma dei metri guadagnati verso la meta, interi, con il segno meno se negativa */
export const vMt = s => (Math.round(s) < 0 ? '\u2212' : '') + Math.abs(Math.round(s));
const vTr = (l, v, n) => `<tr><td>${l}</td><td><b>${v}</b></td><td class="mu">${n}</td></tr>`;
const vTile = (l, v, n) => `<div class="kt"><div class="kl">${l}</div><div class="kv"><b>${v}</b></div><div class="ks">${n}</div></div>`;   /* i numeri di squadra in tessere (come Riepilogo e Analisi) */
/* tipi di lancio nelle statistiche: solo backhand e forehand, tutti gli altri insieme (la registrazione resta dettagliata) */
const VTY = [['bh', 'Backhand', ['bh']], ['fh', 'Forehand', ['fh']], ['ot', 'Altri <small>(hammer, scoober, blade, altro)</small>', ['ha', 'sc', 'bl', 'ot']]];
const vBk = b => b.b == null ? 'Da ' + b.a + ' in su' : b.a === b.b ? b.a : b.a === 0 ? 'Fino a ' + b.b : b.a + '–' + b.b;   /* nome di una fascia adattiva */

export function trkTeamHtml(T) {
  const c = T.cov, tp = T.tp, pc = (a, b) => b > 0 ? a + ' su ' + b : 'nessun dato';
  const T1 = [
    ['Lanci completati', vPc(T.lc, T.lt), pc(T.lc, T.lt)],
    ['Tocchi', T.tc, 'ricezioni + riprese'],
    ['Passaggi per possesso', vAv(tp.pass, tp.n, 1), pc(tp.pass, tp.n).replace(' su ', ' passaggi in ') + (tp.n ? ' possessi' : '')],
    ['Avanzamento medio dei lanci completati <small>(metri guadagnati verso la meta)</small>', vM1(T.cf, T.cn), T.cn + ' completati con posizione su ' + T.lc],
    ['Avanzamento totale <small>(metri guadagnati verso la meta con i lanci completati)</small>', T.cn ? vMt(T.cf) + ' m' : '–', T.cn + ' lanci completati con posizione su ' + T.lc],
    ['Huck completati', vPc(T.hc, T.hn), pc(T.hc, T.hn) + ' · huck assist ' + T.ha],
    ['Assist secondari <small>(il passaggio prima dell\'assist)</small>', T.ga ? T.sa : '–', T.ga ? 'su ' + T.ga + ' goal con assist registrati' : ''],
    ['Durata media dei nostri possessi', tp.durN ? fmt(tp.dur / tp.durN * 1000) : '–', tp.durN + ' possessi con i tempi su ' + tp.n],
    ['Durata media dei possessi avversari', T.op.durN ? fmt(T.op.dur / T.op.durN * 1000) : '–', T.op.durN + ' possessi con i tempi su ' + T.op.n]
  ];
  /* le tessere senza dato (–) non si disegnano: una riga sola dice cosa manca */
  const t1 = T1.filter(x => x[1] !== '–').map(x => vTile(...x)).join(''), manca = T1.filter(x => x[1] === '–').map(x => x[0].replace(/<small>[\s\S]*?<\/small>/g, '').trim().toLowerCase());
  const bk = trkBands(tp.ps), t3 = bk.map(b => vTr(vBk(b) + ' passaggi', vPc(b.g, b.n), pc(b.g, b.n))).join('');
  const yk = VTY.map(([, l, ks]) => ({l, n: ks.reduce((a, y) => a + (T.ty[y] ? T.ty[y].n : 0), 0), c: ks.reduce((a, y) => a + (T.ty[y] ? T.ty[y].c : 0), 0)})).filter(y => y.n), yn = yk.reduce((a, y) => a + y.n, 0), t4 = yk.map(y => vTr(y.l, vPc(y.c, y.n), pc(y.c, y.n) + ' lanci')).join('');
  const cov = `Passaggi registrati in <b>${c.pk}</b> mete su ${c.pt} · <b>${c.tr}</b> possessi su ${c.poss}${c.gm > 1 ? ' · ' + c.gk + ' partite su ' + c.gm : ''}`;
  return `<div class="card avst"><div class="mu mb6">${cov}</div>${t1 ? `<div class="kts">${t1}</div>` : ''}${manca.length ? `<div class="mu fs13${t1 ? ' mt8' : ''}">Senza dati per ora: ${manca.join(', ')}.</div>` : ''}</div>
  <div class="card avst"><b>Goal in base ai passaggi del possesso</b>${bk.length ? `<div class="mu fs12 mb6">Fasce adattate ai tuoi possessi (circa un quarto ciascuna, su ${tp.ps.length} possessi da ${bk[0].a} a ${tp.ps.reduce((m, x) => Math.max(m, x[0]), 0)} passaggi). Sono frequenze osservate, non previsioni.</div><div class="wrap"><table class="cmp"><tr><th></th><th>A goal</th><th>Su quanti</th></tr>${t3}</table></div>` : `<div class="mu fs12">Per le fasce servono almeno ${TRK_BKMIN} possessi chiusi con un numero di passaggi diverso (ora: ${tp.ps.length}).</div>`}</div>${yk.length ? `
  <div class="card avst"><b>Tipo di lancio</b><div class="mu fs12 mb6">Solo i lanci con il tipo indicato (${yn} su ${T.lt}).</div><div class="wrap"><table class="cmp"><tr><th></th><th>Compl.</th><th>Su quanti</th></tr>${t4}</table></div></div>` : ''}`;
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
export function trkPlayersHtml(P) {
  const S0 = UI.SORTP || { k: null, d: -1 }, col = PCOL.find(c => c[0] === S0.k);
  let rows = Object.keys(P).map(id => Object.assign({ id }, P[id])).filter(x => x.mp > 0 || x.lt > 0 || x.rc > 0 || x.pk > 0);
  if (!rows.length) return '';
  if (!col) rows.sort((a, b) => b.tc - a.tc || b.lt - a.lt);
  else rows.sort((a, b) => {
    const u = col[2](a), w = col[2](b);
    if (u == null || w == null) return u == null && w == null ? 0 : u == null ? 1 : -1;   /* senza dato: sempre in fondo, qualunque sia il verso */
    return (typeof u === 'string' ? u.localeCompare(w) : u - w) * S0.d;
  });
  const th = PCOL.map(c => `<th class='thc${S0.k === c[0] ? ' sorted' : ''}'${S0.k === c[0] ? ` aria-sort='${S0.d > 0 ? 'ascending' : 'descending'}'` : ''}><button class='stx tdb' data-a='sort' data-v='p:${c[0]}'${PCOLN[c[0]] ? ` title='${PCOLN[c[0]]}' aria-label='${c[1]}: ${PCOLN[c[0]]}'` : ''}>${c[1]}${S0.k === c[0] ? (S0.d > 0 ? ' ▲' : ' ▼') : ''}</button></th>`).join('');
  const tr = x => '<tr>' + PCOL.map((c, i) => { const v = c[3](x); return i ? `<td${S0.k === c[0] ? " class='sorted'" : ''}>${v}</td>` : v; }).join('') + '</tr>';
  return `<div class='card wrap pw' style='padding:6px 10px'><table class='ptab'><tr>${th}</tr>${rows.map(tr).join('')}</table></div>`;
}

const LEGP = 'Mete reg. = mete con passaggi registrati in cui era in campo · Tocchi = ricezioni + riprese del disco · Uso = tocchi / tocchi della squadra in quelle mete (con 7 in campo la media è ~14 %) · Lanci = completati/tentati (il passaggio dell\'assist conta) · Compl. = completati / tentati · Ric. = ricezioni · Drop = lanci diretti a lui non presi · Presa = ricezioni / (ricezioni + drop) · Ass.2 = assist secondari: il passaggio completato subito prima dell\'assist (lo lancia lui, lo prende chi poi fa l\'assist) · Huck = completati/tentati (lancio che guadagna almeno la soglia verso la meta) · Avanz. = avanzamento medio dei soli lanci completati con posizione: i metri guadagnati verso la end zone che attacchiamo (un lancio laterale vale 0, uno indietro è negativo) · m lanci = avanzamento TOTALE dei suoi lanci completati, m ric. = avanzamento totale delle sue ricezioni (i metri guadagnati dal disco quando lo prende), m tot. = la somma, l\'equivalente delle «yards» (solo lanci con posizione). Tocca il titolo di una colonna per riordinare. «–» = nessun dato. Formule complete: docs/STATISTICHE-AVANZATE.md';

/* la tabella dei passaggi per giocatore: sta subito sotto «Avanzate · giocatori» (vedi advHtml in 27); la legenda, che spiega proprio le sue colonne, le sta subito dopo */
export function trkPlayersSection(b) {
  const R = trkStatAll(b.gm || [b]);
  if (!R.T.cov.tr) return '';
  const k = 'legp', tab = trkPlayersHtml(R.P);
  return `<h2 class="advh" id="advtop">🎯 Avanzate · passaggi per giocatore</h2>${tab}${tab ? `<div class='lgr'><button class='lgb' data-a='open' data-v='${k}' aria-expanded="${!!OPEN[k]}">ⓘ Legenda${CHD}</button></div>${OPEN[k] ? `<div class='legend mu'>${LEGP}</div>` : ''}` : ''}`;
}

/* b = una partita (anche filtrata) oppure le statistiche generali (b.gm = elenco di partite filtrate); '' se non ci sono possessi tracciati */
export function trkStatsHtml(b) {
  const R = trkStatAll(b.gm || [b]);
  if (!R.T.cov.tr) return '';
  return `<h2 class="advh">🎯 Passaggi di squadra</h2>${trkTeamHtml(R.T)}${anMapsHtml(b)}`;
}
