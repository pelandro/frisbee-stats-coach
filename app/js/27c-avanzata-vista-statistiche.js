/* ---- Registrazione avanzata: schede delle statistiche dei passaggi (dentro la vista «Avanzate») ----
   Solo disegno: i numeri vengono da 27b-avanzata-statistiche.js (formule in docs/STATISTICHE-AVANZATE.md). La scheda compare SOLO se c'è almeno un possesso tracciato:
   le partite registrate in modo semplice non cambiano. Ogni valore ha accanto il suo denominatore («x su N»); senza dati si scrive «–», mai 0 %. */
import {UI} from './00a-stato.js';
import {OPEN} from './26-filtri.js';
import {dec, esc} from './01-util.js';
import {fmt, nm} from './05-helper-partita.js';
import {CHD} from './30-icone-navigazione.js';
import {TRK_TIPI, TRK_YL} from './27a-avanzata-modello.js';
import {trkAvg, trkBands, trkPct, trkStatAll, TRK_BKMIN, TRK_FROM} from './27b-avanzata-statistiche.js';
import {anHtml} from './27e-avanzata-vista-analisi.js';

const vFL = {start: 'Inizio attacco', def: 'Dopo una difesa', opp: 'Dopo un errore avversario', callahan: 'Callahan'};
const vPc = (a, b) => { const v = trkPct(a, b); return v == null ? '–' : Math.round(v * 100) + '%'; };   // «–» se il denominatore è 0
const vAv = (s, n, d) => { const v = trkAvg(s, n); return v == null ? '–' : dec(v, d); };
const vM1 = (s, n) => n > 0 ? vAv(s, n, 1) + ' m' : '–';
const vTr = (l, v, n) => `<tr><td>${l}</td><td><b>${v}</b></td><td class="mu">${n}</td></tr>`;
const vBk = b => b.b == null ? 'Da ' + b.a + ' in su' : b.a === b.b ? b.a : b.a === 0 ? 'Fino a ' + b.b : b.a + '–' + b.b;   /* nome di una fascia adattiva */

export function trkTeamHtml(T) {
  const c = T.cov, tp = T.tp, pc = (a, b) => b > 0 ? a + ' su ' + b : 'nessun dato';
  const sem = TRK_FROM.map(f => [f, T.po[f]]).filter(([, o]) => o.n + o.o > 0);
  const recN = T.po.def.n + T.po.opp.n, recG = T.po.def.g + T.po.opp.g;
  const t1 = [
    vTr('Lanci completati', vPc(T.lc, T.lt), pc(T.lc, T.lt)),
    vTr('Tocchi', T.tc, 'ricezioni + riprese'),
    vTr('Passaggi per possesso', vAv(tp.pass, tp.n, 1), pc(tp.pass, tp.n).replace(' su ', ' passaggi in ') + (tp.n ? ' possessi' : '')),
    vTr('Possessi chiusi a goal', vPc(tp.g, tp.n), pc(tp.g, tp.n) + ' possessi'),
    vTr('Lunghezza media dei lanci <small>(distanza in linea retta, in ogni direzione)</small>', vM1(T.gd, T.gn), T.gn + ' lanci con posizione su ' + T.lt),
    vTr('Avanzamento medio dei lanci completati <small>(metri guadagnati verso la meta che attacchiamo)</small>', vM1(T.cf, T.cn), T.cn + ' completati con posizione su ' + T.lc),
    vTr('Huck completati', vPc(T.hc, T.hn), pc(T.hc, T.hn) + ' · huck assist ' + T.ha),
    vTr('Durata media dei nostri possessi', tp.durN ? fmt(tp.dur / tp.durN * 1000) : '–', tp.durN + ' possessi con i tempi su ' + tp.n),
    vTr('Durata media dei possessi avversari', T.op.durN ? fmt(T.op.dur / T.op.durN * 1000) : '–', T.op.durN + ' possessi con i tempi su ' + T.op.n)
  ].join('');
  const t2 = sem.map(([f, o]) => vTr(vFL[f], vPc(o.g, o.n), pc(o.g, o.n) + (o.o ? ' · ' + o.o + ' aperti' : ''))).join('') +
    (recN ? vTr('Dopo un recupero <small>(difesa o errore avversario)</small>', vPc(recG, recN), pc(recG, recN)) : '');
  const bk = trkBands(tp.ps), t3 = bk.map(b => vTr(vBk(b) + ' passaggi', vPc(b.g, b.n), pc(b.g, b.n))).join('');
  const yk = TRK_TIPI.filter(y => T.ty[y] && T.ty[y].n), yn = yk.reduce((a, y) => a + T.ty[y].n, 0), t4 = yk.map(y => vTr(TRK_YL[y], vPc(T.ty[y].c, T.ty[y].n), pc(T.ty[y].c, T.ty[y].n) + ' lanci')).join('');
  const cov = `Passaggi registrati in <b>${c.pk}</b> mete su ${c.pt} · <b>${c.tr}</b> possessi su ${c.poss}${c.gm > 1 ? ' · ' + c.gk + ' partite su ' + c.gm : ''}`;
  return `<div class="card avst"><div class="mu mb6">${cov}</div><div class="wrap"><table class="cmp"><tr><th></th><th>Valore</th><th>Su quanti</th></tr>${t1}</table></div></div>
  <div class="card avst"><b>Possessi chiusi a goal, per come iniziano</b><div class="mu fs12 mb6">Tutte le mete, anche quelle registrate in modo semplice. Un possesso ancora aperto non conta.</div><div class="wrap"><table class="cmp"><tr><th></th><th>A goal</th><th>Su quanti</th></tr>${t2}</table></div></div>
  <div class="card avst"><b>Goal in base ai passaggi del possesso</b>${bk.length ? `<div class="mu fs12 mb6">Le fasce si adattano ai tuoi possessi: ognuna ne contiene circa un quarto (calcolate su ${tp.ps.length} possessi registrati, da ${bk[0].a} a ${tp.ps.reduce((m, x) => Math.max(m, x[0]), 0)} passaggi). Frequenze osservate: non sono previsioni.</div><div class="wrap"><table class="cmp"><tr><th></th><th>A goal</th><th>Su quanti</th></tr>${t3}</table></div>` : `<div class="mu fs12">Servono almeno ${TRK_BKMIN} possessi registrati e chiusi, con un numero di passaggi diverso, per fare le fasce (ora: ${tp.ps.length}).</div>`}</div>${yk.length ? `
  <div class="card avst"><b>Tipo di lancio</b><div class="mu fs12 mb6">Solo i lanci a cui hai indicato il tipo (${yn} su ${T.lt}). Completati su tentati.</div><div class="wrap"><table class="cmp"><tr><th></th><th>Compl.</th><th>Su quanti</th></tr>${t4}</table></div></div>` : ''}`;
}

/* tabella dei passaggi per giocatore: ogni colonna si può usare per riordinare (UI.SORTP, stesso gesto della tabella delle avanzate); di base per tocchi. Il valore per ordinare e quello mostrato coincidono: «–» (nessun dato) va sempre in fondo */
const rat = (a, b) => b > 0 ? a / b : null;
const PCOL = [
  ['name', 'Giocatore', x => nm(x.id), x => `<td data-a='pl' data-v='${esc(x.id)}' class='pname'>${esc(nm(x.id))}</td>`],
  ['mp', 'Mete reg.', x => x.mp, x => x.mp], ['tc', 'Tocchi', x => x.tc, x => x.tc], ['uso', 'Uso', x => rat(x.tc, x.tcT), x => vPc(x.tc, x.tcT)],
  ['lt', 'Lanci', x => x.lt, x => x.lc + '/' + x.lt], ['cmp', 'Compl.', x => rat(x.lc, x.lt), x => vPc(x.lc, x.lt)],
  ['rc', 'Ric.', x => x.rc, x => x.rc], ['rd', 'Drop', x => x.rd, x => x.rd], ['pre', 'Presa', x => rat(x.rc, x.rc + x.rd), x => vPc(x.rc, x.rc + x.rd)],
  ['hn', 'Huck', x => x.hn, x => x.hn ? x.hc + '/' + x.hn : '–'], ['len', 'Lungh.', x => rat(x.gd, x.gn), x => x.gn ? vAv(x.gd, x.gn, 1) : '–'], ['adv', 'Avanz.', x => rat(x.cf, x.cn), x => x.cn ? vAv(x.cf, x.cn, 1) : '–']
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
  const th = PCOL.map(c => `<th data-a='sort' data-v='p:${c[0]}' class='${S0.k === c[0] ? 'sorted' : ''}'>${c[1]}${S0.k === c[0] ? (S0.d > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('');
  const tr = x => '<tr>' + PCOL.map((c, i) => { const v = c[3](x); return i ? `<td${S0.k === c[0] ? " class='sorted'" : ''}>${v}</td>` : v; }).join('') + '</tr>';
  return `<div class='card wrap pw' style='padding:6px 10px'><table class='ptab'><tr>${th}</tr>${rows.map(tr).join('')}</table></div>`;
}

const LEGP = 'Mete reg. = mete con passaggi registrati in cui era in campo · Tocchi = ricezioni + riprese del disco · Uso = tocchi / tocchi della squadra in quelle mete (con 7 in campo la media è ~14 %) · Lanci = completati/tentati (il passaggio dell\'assist conta) · Compl. = completati / tentati · Ric. = ricezioni · Drop = lanci diretti a lui non presi · Presa = ricezioni / (ricezioni + drop) · Huck = completati/tentati (lancio che guadagna almeno la soglia verso la meta) · Lungh. = lunghezza media dei lanci: la distanza in linea retta fra dove parte e dove arriva il lancio, in qualunque direzione (un lancio laterale di 20 m vale 20) · Avanz. = avanzamento medio dei soli lanci completati: i metri guadagnati verso la end zone che attacchiamo (un lancio laterale vale 0, uno indietro è negativo) · le medie sono sui soli lanci con posizione. Tocca il titolo di una colonna per riordinare. «–» = nessun dato. Formule complete: docs/STATISTICHE-AVANZATE.md';

/* la tabella dei passaggi per giocatore: sta subito sotto «Avanzate · giocatori» (vedi advHtml in 27) */
export function trkPlayersSection(b) {
  const R = trkStatAll(b.gm || [b]);
  return R.T.cov.tr ? `<h2 class="advh">🎯 Avanzate · passaggi per giocatore</h2>${trkPlayersHtml(R.P)}` : '';
}

/* b = una partita (anche filtrata) oppure le statistiche generali (b.gm = elenco di partite filtrate); '' se non ci sono possessi tracciati */
export function trkStatsHtml(b) {
  const R = trkStatAll(b.gm || [b]);
  if (!R.T.cov.tr) return '';
  const k = 'legp';
  return `<h2 class="advh">🎯 Avanzate · passaggi</h2>${trkTeamHtml(R.T)}<div class='lgr'><button class='lgb' data-a='open' data-v='${k}' aria-expanded="${!!OPEN[k]}">ⓘ Legenda${CHD}</button></div>${OPEN[k] ? `<div class='legend mu'>${LEGP}</div>` : ''}${anHtml(b)}`;
}
