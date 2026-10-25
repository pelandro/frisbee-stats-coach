/* ---- Registrazione avanzata: schede delle statistiche dei passaggi (dentro la vista «Avanzate») ----
   Solo disegno: i numeri vengono da 27b-avanzata-statistiche.js (formule in docs/STATISTICHE-AVANZATE.md). La scheda compare SOLO se c'è almeno un possesso tracciato:
   le partite registrate in modo semplice non cambiano. Ogni valore ha accanto il suo denominatore («x su N»); senza dati si scrive «–», mai 0 %. */
import {OPEN} from './26-filtri.js';
import {dec, esc} from './01-util.js';
import {fmt, nm} from './05-helper-partita.js';
import {CHD} from './30-icone-navigazione.js';
import {trkAvg, trkPct, trkStatAll, TRK_BK, TRK_FROM} from './27b-avanzata-statistiche.js';
import {anHtml} from './27e-avanzata-vista-analisi.js';

const vFL = {start: 'Inizio attacco', def: 'Dopo una difesa', opp: 'Dopo un errore avversario', callahan: 'Callahan'};
const vPc = (a, b) => { const v = trkPct(a, b); return v == null ? '–' : Math.round(v * 100) + '%'; };   // «–» se il denominatore è 0
const vAv = (s, n, d) => { const v = trkAvg(s, n); return v == null ? '–' : dec(v, d); };
const vM1 = (s, n) => n > 0 ? vAv(s, n, 1) + ' m' : '–';
const vTr = (l, v, n) => `<tr><td>${l}</td><td><b>${v}</b></td><td class="mu">${n}</td></tr>`;
const vBk = i => TRK_BK[i][1] >= 999 ? TRK_BK[i][0] + '+' : TRK_BK[i][0] + '–' + TRK_BK[i][1];

export function trkTeamHtml(T) {
  const c = T.cov, tp = T.tp, pc = (a, b) => b > 0 ? a + ' su ' + b : 'nessun dato';
  const sem = TRK_FROM.map(f => [f, T.po[f]]).filter(([, o]) => o.n + o.o > 0);
  const recN = T.po.def.n + T.po.opp.n, recG = T.po.def.g + T.po.opp.g;
  const t1 = [
    vTr('Lanci completati', vPc(T.lc, T.lt), pc(T.lc, T.lt)),
    vTr('Precisione del lancio <small>(esclusi i drop)</small>', vPc(T.lc, T.lt - T.ld), pc(T.lc, T.lt - T.ld)),
    vTr('Tocchi', T.tc, 'ricezioni + riprese'),
    vTr('Passaggi per possesso', vAv(tp.pass, tp.n, 1), pc(tp.pass, tp.n).replace(' su ', ' passaggi in ') + (tp.n ? ' possessi' : '')),
    vTr('Possessi chiusi a goal', vPc(tp.g, tp.n), pc(tp.g, tp.n) + ' possessi'),
    vTr('Lunghezza media dei lanci', vM1(T.gd, T.gn), T.gn + ' lanci con posizione su ' + T.lt),
    vTr('Avanzamento medio dei lanci completati', vM1(T.cf, T.cn), T.cn + ' completati con posizione su ' + T.lc),
    vTr('Huck completati', vPc(T.hc, T.hn), pc(T.hc, T.hn) + ' · huck assist ' + T.ha),
    vTr('Durata media dei nostri possessi', tp.durN ? fmt(tp.dur / tp.durN * 1000) : '–', tp.durN + ' possessi con i tempi su ' + tp.n),
    vTr('Durata media dei possessi avversari', T.op.durN ? fmt(T.op.dur / T.op.durN * 1000) : '–', T.op.durN + ' possessi con i tempi su ' + T.op.n)
  ].join('');
  const t2 = sem.map(([f, o]) => vTr(vFL[f], vPc(o.g, o.n), pc(o.g, o.n) + (o.o ? ' · ' + o.o + ' aperti' : ''))).join('') +
    (recN ? vTr('Dopo un recupero <small>(difesa o errore avversario)</small>', vPc(recG, recN), pc(recG, recN)) : '');
  const t3 = tp.bk.map((b, i) => vTr(vBk(i) + ' passaggi', vPc(b.g, b.n), pc(b.g, b.n))).join('');
  const cov = `Passaggi registrati in <b>${c.pk}</b> mete su ${c.pt} · <b>${c.tr}</b> possessi su ${c.poss}${c.gm > 1 ? ' · ' + c.gk + ' partite su ' + c.gm : ''}`;
  return `<div class="card avst"><div class="mu mb6">${cov}</div><div class="wrap"><table class="cmp"><tr><th></th><th>Valore</th><th>Su quanti</th></tr>${t1}</table></div></div>
  <div class="card avst"><b>Possessi chiusi a goal, per come iniziano</b><div class="mu fs12 mb6">Tutte le mete, anche quelle registrate in modo semplice. Un possesso ancora aperto non conta.</div><div class="wrap"><table class="cmp"><tr><th></th><th>A goal</th><th>Su quanti</th></tr>${t2}</table></div></div>
  <div class="card avst"><b>Goal in base ai passaggi del possesso</b><div class="mu fs12 mb6">Frequenze osservate nei possessi registrati: non sono previsioni.</div><div class="wrap"><table class="cmp"><tr><th></th><th>A goal</th><th>Su quanti</th></tr>${t3}</table></div></div>`;
}

export function trkPlayersHtml(P) {
  const rows = Object.keys(P).map(id => Object.assign({ id }, P[id])).filter(x => x.mp > 0 || x.lt > 0 || x.rc > 0 || x.pk > 0).sort((a, b) => b.tc - a.tc || b.lt - a.lt);
  if (!rows.length) return '';
  const th = ['Giocatore', 'Mete reg.', 'Tocchi', 'Uso', 'Lanci', 'Compl.', 'Prec.', 'Ric.', 'Drop', 'Presa', 'Huck', 'Lungh.', 'Avanz.'];
  const td = x => [`<td data-a='pl' data-v='${esc(x.id)}' class='pname'>${esc(nm(x.id))}</td>`, x.mp, x.tc, vPc(x.tc, x.tcT), x.lc + '/' + x.lt, vPc(x.lc, x.lt), vPc(x.lc, x.lt - x.ld), x.rc, x.rd, vPc(x.rc, x.rc + x.rd), x.hn ? x.hc + '/' + x.hn : '–', x.gn ? vAv(x.gd, x.gn, 1) : '–', x.cn ? vAv(x.cf, x.cn, 1) : '–'];
  return `<div class='card wrap pw' style='padding:6px 10px'><table class='ptab'><tr>${th.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(x => '<tr>' + td(x).map((v, i) => i ? `<td>${v}</td>` : v).join('') + '</tr>').join('')}</table></div>`;
}

const LEGP = 'Mete reg. = mete con passaggi registrati in cui era in campo · Tocchi = ricezioni + riprese del disco · Uso = tocchi / tocchi della squadra in quelle mete (con 7 in campo la media è ~14 %) · Lanci = completati/tentati (il passaggio dell\'assist conta) · Compl. = completati / tentati · Prec. = completati / (tentati − drop) · Ric. = ricezioni · Drop = lanci diretti a lui non presi · Presa = ricezioni / (ricezioni + drop) · Huck = completati/tentati (lancio che guadagna almeno la soglia verso la meta) · Lungh. e Avanz. = medie in metri sui soli lanci con posizione. «–» = nessun dato. Formule complete: docs/STATISTICHE-AVANZATE.md';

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
