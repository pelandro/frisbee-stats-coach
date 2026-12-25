import {OPEN, fv, inPer, ctxOk} from './26-filtri.js';
import {S, UI} from './00a-stato.js';
import {dec, esc, fpm} from './01-util.js';
import {allPts, bk, fmt, nPl, pct} from './05-helper-partita.js';
import {score} from './06-regole-partita.js';
import {possNums, scoreParts, stats, teamNums} from './07-statistiche.js';
import {tsg} from './08-vista-home.js';
import {bars, kpi, LOW, lowNote, mete, per, secNav, splitBar, tile, tiles} from './12a-componenti-dati.js';
import {conSection, lineSection} from './16-aggregati-linee.js';
import {empty} from './17-stati-vuoti.js';
import {matchTrend, seasonHtml} from './18-vista-andamento.js';
import {cfHtml} from './19a-confronto.js';
import {catOf} from './24-regole-mixed.js';
import {recapCard, recapOpen} from './25-vista-recap.js';
import {bestOf, bst, cmpHtml, cvDen, genCard, locData, majHtml} from './27-statistiche-avanzate.js';
import {anCmpHtml} from './27e-avanzata-vista-analisi.js';
import {trkStatsHtml} from './27c-avanzata-vista-statistiche.js';
import {trkAny} from './27b-avanzata-statistiche.js';
import {CHD} from './30-icone-navigazione.js';
import {ptable} from './35-vista-tabella-giocatori.js';
import {fillList} from './36c-completa.js';

export {LOW};
export const LV_NAMES = [['r', 'Riepilogo'], ['a', 'Analisi'], ['g', 'Giocatori'], ['m', 'Mete']];
export const curLv = () => LV_NAMES.some(([k]) => k === UI.LV) ? UI.LV : 'r';
const AN_SECS = [['at', 'Attacco'], ['di', 'Difesa'], ['to', 'Turnover'], ['zo', 'Zona'], ['mx', 'Mixed'], ['pa', 'Passaggi']];
export const anSecs = b => AN_SECS.filter(([k]) => k === 'pa' ? trkAny(b.gm || [b]) : k === 'mx' ? b.cat === 'M' : true);
const legend = (k, t) => `<div class="lgr"><button class="lgb" data-a="open" data-v="${k}" aria-expanded="${!!OPEN[k]}">ⓘ Come si leggono${CHD}</button></div>${OPEN[k] ? `<div class="legend mu">${t}</div>` : ''}`;
const sub = (b, f) => teamNums(Object.assign({}, b, {points: b.points.filter(f), cur: null}));
const secOf = (L, cur) => L.some(s => s[0] === cur) ? cur : L[0][0];
const quo = (a, b) => b >= LOW ? a / b : null;   
const share = (a, b) => b ? `${pct(a, b)} (${a} su ${b})` : '–', freq = (x, m) => m ? `${dec(x / m, 2)} (${x} in ${mete(m)})` : '–';   
const vsRow = (l, a, b, va, vb, dir) => { const k = bestOf(va, vb, dir), c = (s, x) => cvDen(k === s ? bst(x) : x); return `<tr><td>${l}</td><td>${c(0, a)}</td><td>${c(1, b)}</td></tr>`; };

export function lvBar(agg) {
  const cur = curLv();
  return `<div class="vbar"><div class="segc" role="tablist" aria-label="Statistiche: cosa guardare">${LV_NAMES.map(([k, l]) => `<button data-a="lv" data-v="${k}" role="tab" aria-selected="${cur === k}" class="${cur === k ? 'on' : ''}">${agg && k === 'm' ? 'Storico' : l}</button>`).join('')}</div></div><span id="lvtop"></span>`;
}

export function refNums(b) {
  const L = S.games.filter(x => x.id !== b.id && x.tend && x.points.length && catOf(x) === catOf(b) && (x.team || null) === (b.team || null) && !(S.exc || []).includes(x.id));
  return L.length < 2 ? null : {k: L.length, n: teamNums({points: [].concat(...L.map(x => fv(x).points)), cur: null, tos: []})};
}
const refText = (r, l, a, d) => r && d >= LOW ? `Media delle altre ${r.k} partite: ${l} ${pct(a, d)}` : '';
function originCard(b, agg) {
  const s = scoreParts(b), no = s.ho + s.ht + s.bs, nd = s.bf + s.bw + s.bn, r = agg ? null : refNums(b);
  if (!no && !nd) return '';
  const att = no ? splitBar({t: 'In attacco', v: pct(s.ho + s.ht, no), s: `hold · ${s.ho + s.ht} su ${no}`, P: [{l: 'Hold senza turnover', n: s.ho, k: 'g'}, {l: 'Hold dopo un turnover', n: s.ht, k: 'h'}, {l: 'Break subiti', n: s.bs, k: 'l'}],
    m: r && r.n.no >= LOW ? r.n.hold / r.n.no : null, mt: r ? refText(r, 'hold', r.n.hold, r.n.no) : ''}) : '';
  const dif = nd ? splitBar({t: 'In difesa', v: pct(s.bf, nd), s: `break · ${s.bf} su ${nd}`, P: [{l: 'Break fatti', n: s.bf, k: 'g'}, {l: 'Disco recuperato, non segnato', n: s.bw, k: 'w'}, {l: 'Disco mai recuperato', n: s.bn, k: 'n'}],
    m: r && r.n.nd >= LOW ? r.n.brk / r.n.nd : null, mt: r ? refText(r, 'break', r.n.brk, r.n.nd) : ''}) : '';
  const head = no && nd ? `<div class="orh"><b>${nPl(s.bf, 'break fatto', 'break fatti')}, ${nPl(s.bs, 'subito', 'subiti')}</b><span class="mu">${s.bf === s.bs ? 'in pari' : 'saldo ' + fpm(s.bf - s.bs)}</span></div>` : '';
  return `<h2 id="orig">${agg ? 'Come nascono le mete' : 'Come è nato il risultato'}</h2><div class="card">${head}<div class="spg">${att}${dif}</div>${lowNote(no, 'in attacco')}${lowNote(nd, 'in difesa')}${legend('lgk', 'Hold = meta segnata partendo in attacco · Break = meta segnata partendo in difesa · Break subito = meta persa partendo in attacco · Disco recuperato, non segnato = abbiamo ripreso il disco almeno una volta, poi hanno segnato loro. Ogni meta sta in una sola voce: hold e break sono i nostri punti, il resto sono i loro.')}</div>`;
}
function turnTypes(n) {
  const R = [['Errore di lancio', n.l], ['Intercetto avversario', n.ix], ['Errore di presa', n.pr], ['Stall out', n.so]].concat(n.d ? [['Grande difesa avversaria', n.d]] : []), k = R.reduce((s, r) => s + r[1], 0);
  return {k, h: k ? bars(R.filter(r => r[1]).sort((x, y) => y[1] - x[1]).map(([l, v]) => ({l, v, s: pct(v, k), f: v / k, k: 'w'}))) : ''};
}
const missNote = (b, k, tot, what) => k < tot ? `<div class="mu fs13 mt8">${k ? `${what} indicat${what === 'Tipo' ? 'o' : 'a'} in ${k} su ${tot}` : `${what} non ancora indicat${what === 'Tipo' ? 'o' : 'a'}`}.${b.gm ? '' : ' Le percentuali contano solo quelli.'}</div>` : '';
const fillBtn = b => { if (b.gm) return ''; const n = fillList(b.id).length; return n ? `<button class="big mt12" data-a="fill">✏ Completa ${nPl(n, 'turnover', 'turnover')}</button>` : ''; };
function turnCard(b, agg) {
  const n = teamNums(b), m = n.no + n.nd, r = agg ? null : refNums(b), rm = r ? r.n.no + r.n.nd : 0, T = turnTypes(n);
  if (!n.tot) return `<h2 id="turn">Turnover</h2><div class="card mu">Nessun turnover registrato in ${mete(m)}.</div>`;
  return `<h2 id="turn">Turnover</h2><div class="card">${tiles(per('Turnover per meta', n.tot, m) + (rm >= LOW ? tile('Nelle altre ' + r.k + ' partite', dec(r.n.tot / rm, 2), 'media per meta') : ''))}${T.h ? `<div class="mt12">${T.h}</div>` : ''}${missNote(b, T.k, n.tot, 'Tipo')}${fillBtn(b)}</div>`;
}
function leadCard(b) {
  const R = stats(b).filter(r => r.pt), row = (k, l, f) => {
    const mx = Math.max(0, ...R.map(r => r[k])); if (!mx) return '';
    const W = R.filter(r => r[k] === mx), one = W.length === 1, names = W.length > 3 ? W.slice(0, 2).map(r => esc(r.name)).join(', ') + ' e altri ' + (W.length - 2) : W.map(r => esc(r.name)).join(', ');
    return `<button class="li" data-a="${one ? 'pl' : 'ldr'}" data-v="${one ? esc(W[0].id) : k}"><span class="lic"><b>${names}</b><span class="mu">${l}</span></span><span class="lir"><b>${f ? f(mx) : mx}</b></span></button>`;
  };
  const h = row('g', 'Goal') + row('a', 'Assist') + row('df', 'Difese') + row('pm', 'Plus/minus (goal + assist + difese − turnover)', fpm);
  return h ? `<h2 id="lead">I migliori</h2><div class="card list ldl">${h}</div>` : '';
}
export function periodRows(a, b) {
  const ma = a.no + a.nd, mb = b.no + b.nd;
  return [vsRow('Hold', share(a.hold, a.no), share(b.hold, b.no), quo(a.hold, a.no), quo(b.hold, b.no), 1), vsRow('Break', share(a.brk, a.nd), share(b.brk, b.nd), quo(a.brk, a.nd), quo(b.brk, b.nd), 1),
    vsRow('Turnover per meta', freq(a.tot, ma), freq(b.tot, mb), quo(a.tot, ma), quo(b.tot, mb), -1)];
}
const lowPeriods = (a, b) => [a.no, a.nd, b.no, b.nd].some(v => v > 0 && v < LOW);
function halves(b) {
  const g = S.games.find(x => x.id === b.id);
  if (!g || UI.PER !== 'all' || !(g.half > 0) || g.half >= g.points.length) return null;
  const part = f => ({points: g.points.filter((p, i) => f(i) && ctxOk(p)), cur: null, tos: []});
  const x = part(i => i < g.half), y = part(i => i >= g.half);
  return x.points.length && y.points.length ? [x, y] : null;
}
const table2 = (h, L) => `<div class="wrap"><table class="cmp"><tr><th></th><th>${h[0]}</th><th>${h[1]}</th></tr>${L.join('')}</table></div>`;
const lowLine = '<div class="mu fs12 mt6">Il migliore è in verde solo con almeno ' + LOW + ' casi per parte.</div>';
function periodCard(b, agg) {
  let P, H, t, id;
  if (!agg) { P = halves(b); H = ['1° half', '2° half']; t = 'I due half'; }
  else {
    const G = (b.gm || []).filter(g => g.points.length).slice().sort((x, y) => tsg(x) - tsg(y)); if (G.length < 2) return '';
    const sum = L => ({points: [].concat(...L.map(g => g.points)), cur: null, tos: []}), last = G[G.length - 1];
    P = [sum(G.slice(0, -1)), sum([last])]; H = [G.length === 2 ? 'Partita precedente' : G.length - 1 + ' partite precedenti', 'Ultima partita']; t = 'Ultima partita e precedenti'; id = last.name;
  }
  if (!P) return '';
  const [x, y] = P, a = teamNums(x), c = teamNums(y), sx = score(x), sy = score(y);
  return `<h2 id="peri">${t}</h2><div class="card">${id ? `<div class="mu mb6">${esc(id)}</div>` : ''}${table2(H, (agg ? [] : [`<tr><td>Mete segnate–subite</td><td>${sx.join('–')}</td><td>${sy.join('–')}</td></tr>`]).concat(periodRows(a, c)))}${lowPeriods(a, c) ? lowLine : ''}</div>`;
}
export function lvSummary(b, agg) {
  if (!b.points.length) return '<div class="card"><div class="mu">Nessuna meta in questa selezione: togli il filtro o registra una meta.</div></div>';
  return originCard(b, agg) + (agg ? seasonHtml() : matchTrend(b)) + turnCard(b, agg) + leadCard(b) + periodCard(b, agg);
}

function secAttack(b) {
  const n = teamNums(b), O = sub(b, p => p.type === 'O'), q = possNums(b);
  return `<div class="card">${tiles(kpi('Hold', n.hold, n.no) + tile('Hold senza turnover', pct(n.cl, n.no), n.no ? `${n.cl} su ${n.no}${n.hold ? ' · ' + pct(n.cl, n.hold) + ' degli hold' : ''}` : 'nessun dato') + kpi('Efficienza offensiva', q.go, q.np, 'possessi') + per('Turnover per meta in attacco', O.tot, O.no))}${lowNote(n.no, 'in attacco')}${legend('lga', 'Hold = mete segnate partendo in attacco · Hold senza turnover (detto anche clean hold) = mete in attacco chiuse in goal senza perdere il disco · Efficienza offensiva = possessi nostri chiusi in goal, in tutte le mete: un possesso comincia con il disco a inizio meta o quando lo recuperiamo, e finisce con un nostro goal o un nostro turnover · Turnover per meta in attacco = solo le mete partite in attacco.')}</div>`;
}
function secDefence(b) {
  const n = teamNums(b), D = sub(b, p => p.type === 'D'), q = possNums(b), rec = n.df + n.oe, ot = n.df - n.tf - n.sd;
  const fun = n.nd ? `<div class="card"><b>Dal pull al break</b><div class="mt8">${bars([{l: 'Mete partite in difesa', v: n.nd, f: 1}, {l: 'Con il disco recuperato', v: n.bcp, s: pct(n.bcp, n.nd), f: n.bcp / n.nd}, {l: 'Break', v: n.brk, s: pct(n.brk, n.nd), f: n.brk / n.nd, k: 'g'}])}</div>${lowNote(n.nd, 'in difesa')}</div>` : '';
  const how = rec ? `<div class="card"><b>Come recuperiamo il disco</b><div class="mt8">${bars([['Errore avversario', n.oe], ['Difesa', ot], ['Difesa in tuffo', n.tf], ['Stall out', n.sd]].filter(r => r[1] > 0).sort((x, y) => y[1] - x[1]).map(([l, v]) => ({l, v, s: pct(v, rec), f: v / rec})))}</div><div class="mu fs12 mt8">Tutte le mete: ${nPl(rec, 'recupero', 'recuperi')}.</div></div>` : '';
  return `${fun}<div class="card">${tiles(per('Break chance per meta', n.bc, n.nd) + kpi('Break chance convertite', n.brk, n.bc) + kpi('Recuperi trasformati in goal', q.recG, q.rec) + per('Difese per meta in difesa', D.df, D.nd) + kpi('Pull dentro', n.pin, n.pl))}${legend('lgd', 'Break = mete segnate partendo in difesa · Break chance = occasioni di break: ogni volta che recuperiamo il disco in una meta partita in difesa (possono essere più di una nella stessa meta) · Recuperi trasformati in goal = di tutti i dischi recuperati, anche nelle mete in attacco, quelli finiti in goal · Pull dentro = pull finiti in campo.')}</div>${how}`;
}
function secTurnover(b) {
  const n = teamNums(b), m = n.no + n.nd, d = locData(b), T = turnTypes(n), O = sub(b, p => p.type === 'O'), D = sub(b, p => p.type === 'D'), H = b.gm ? null : halves(b);
  if (!n.tot) return `<div class="card"><b>Nessun turnover registrato</b><div class="mu mt4">${mete(m)} giocate in questa selezione.</div></div>`;
  let half = '';
  if (H) { const x = teamNums(H[0]), y = teamNums(H[1]), mx = x.no + x.nd, my = y.no + y.nd; half = `<div class="card"><b>Nei due half</b><div class="mt6">${table2(['1° half', '2° half'], [vsRow('Turnover per meta', freq(x.tot, mx), freq(y.tot, my), quo(x.tot, mx), quo(y.tot, my), -1)])}</div></div>`; }
  return `<div class="card">${tiles(per('Nelle mete in attacco', O.tot, O.no) + per('Nelle mete in difesa', D.tot, D.nd))}<div class="mu fs12 mt8">Turnover nostri per meta giocata: ${nPl(n.tot, 'turnover', 'turnover')} in ${mete(m)}.</div></div>
  <div class="pcols two"><div class="card"><b>Come perdiamo il disco</b>${T.h ? `<div class="mt8">${T.h}</div>` : ''}${missNote(b, T.k, n.tot, 'Tipo')}</div>
  <div class="card"><b>Dove perdiamo il disco</b>${d.k ? `<div class="mt8">${bars([['Centro campo', d.c], ['Zona di meta', d.m]].filter(r => r[1]).sort((x, y) => y[1] - x[1]).map(([l, v]) => ({l, v, s: pct(v, d.k), f: v / d.k, k: 'w'})))}</div>` : ''}${missNote(b, d.k, d.t, 'Posizione')}${fillBtn(b)}</div></div>${half}`;
}
function secZone(nc) {
  if (!nc.points.some(p => p.z)) return '<div class="card"><b>Nessuna meta segnata come “Zona”</b><div class="mu mt4">Segna “Zona” nelle mete in cui la usate, voi o loro: il confronto fra uomo e zona compare qui.</div></div>';
  return `<div class="pcols two">${cmpHtml(nc)}</div>`;
}
const secMixed = b => genCard(b) + majHtml(b) || '<div class="card mu">Indica il genere dei giocatori in Squadra: qui compaiono goal, assist, difese e turnover di uomini e donne.</div>';
export function lvAnalysis(b, nc) {
  const L = anSecs(b), cur = secOf(L, UI.LVS);
  return `${secNav('lvs', L, cur, 'Sezione dell’analisi')}<div class="lvb">${cur === 'at' ? secAttack(b) : cur === 'di' ? secDefence(b) : cur === 'to' ? secTurnover(b) : cur === 'zo' ? secZone(nc) : cur === 'mx' ? secMixed(b) : trkStatsHtml(b)}</div>`;
}

function unkNote(b) {
  const n = teamNums(b), L = [['goal', n.gu], ['assist', n.au], ['turnover', n.tu], ['difese', n.dun], ['pull', n.pu]].filter(r => r[1]);
  return L.length ? `<div class="mu fs12 mt8">Non assegnati a un giocatore («non ricordo»): ${L.map(([l, v]) => l + ' ' + v).join(' · ')}.</div>` : '';
}
export function lvPlayers(b, agg) {
  const L = [['ta', 'Tabella'], ['cp', 'Confronto'], ['ln', 'Linee']].concat(agg ? [['co', 'Coppie']] : []), cur = secOf(L, UI.LVG);
  return `${secNav('lvg', L, cur, 'Sezione dei giocatori')}<div class="lvb">${cur === 'ta' ? ptable(b, agg, agg) + unkNote(b) : cur === 'cp' ? anCmpHtml(b) : cur === 'ln' ? lineSection(b) : conSection()}</div>`;
}

const kv = (l, v) => `<div class="pcr pci"><span class="pcl">${l}</span><b>${v}</b></div>`;
export function lvPoints(g) {
  const A = allPts(g).map((p, i) => ({p, i})).filter(x => inPer(g, x.i) && ctxOk(x.p)), F = {all: () => true, f: x => bk(x.p) === 'f', s: x => bk(x.p) === 's'}, cnt = k => A.filter(F[k]).length;
  const cur = F[UI.MF] ? UI.MF : 'all', L = A.filter(F[cur]), o = recapOpen(g, null), n = teamNums(fv(g)), us = g.tos.filter(x => x.team === 'us').length;
  const chip = (k, l) => `<button class="chip ${cur === k ? 'on' : 'alt'} sm" data-a="mf" data-v="${k}" aria-pressed="${cur === k}">${l} · ${cnt(k)}</button>`;
  const list = L.length ? `<div class="recaps">${L.map(x => recapCard(g, x.p, x.i, x.i === o)).join('')}</div>` : `<div class="card mu">${cur === 'f' ? 'Nessun break fatto' : cur === 's' ? 'Nessun break subito' : 'Nessuna meta'} in questa selezione.</div>`;
  return `<div class="chips lvc">${chip('all', 'Tutte')}${chip('f', 'Break fatti')}${chip('s', 'Break subiti')}</div><p class="mu fs13 hint">Tocca una meta per vedere che cosa è successo, dare ⭐ o 💀 a chi era in campo o correggerla.</p>${list}
  <h2 id="tmp">Tempi</h2><div class="card pcc">${kv('Durata media di una meta', n.avg ? fmt(n.avg) : '–')}${kv('Timeout nostri', us + ' su ' + g.tmax)}${kv('Timeout loro', g.tos.length - us + ' su ' + g.tmax)}</div>`;
}

function histGames(b) {
  const G = (b.gm || []).filter(g => g.points.length).slice().sort((x, y) => tsg(x) - tsg(y)).map((g, i) => ({g, i: i + 1})).reverse(), n = teamNums(b), us = b.tos.filter(x => x.team === 'us').length;
  const c = (a, d) => d ? `${pct(a, d)}<small class="cvs">${a} su ${d}</small>` : '–';
  return `<div class="card wrap" style="padding:6px 0"><table class="cmp grp"><tr><th></th><th>Mete</th><th>Hold</th><th>Break</th><th>TO/meta</th></tr>${G.map(({g, i}) => { const x = teamNums(g), m = x.no + x.nd, full = S.games.find(y => y.id === g.id) || g, [u, t] = score(full);
    return `<tr><td class="pname" style="white-space:normal;min-width:84px"><button class="stx tdb" data-a="opg" data-r="s" data-v="${esc(g.id)}">${i}. ${esc(g.name)}<span class="mu" style="display:block;font-size:var(--fs-th);font-weight:500;color:var(--mu)">${[full.date, full.tend ? '' : 'in corso'].filter(Boolean).map(esc).join(' · ')}</span></button></td><td>${u}–${t}</td><td>${c(x.hold, x.no)}</td><td>${c(x.brk, x.nd)}</td><td>${m ? dec(x.tot / m, 2) : '–'}</td></tr>`; }).join('')}</table></div>
  <div class="mu fs12 hint">Tocca una partita per aprirla. TO/meta = turnover nostri per meta giocata.</div>
  <h2 id="tmp">Tempi</h2><div class="card pcc">${kv('Durata media di una meta', n.avg ? fmt(n.avg) : '–')}${kv('Timeout nostri', us)}${kv('Timeout loro', b.tos.length - us)}</div>`;
}
export function lvHistory(b, parts) {
  const L = [['pa', 'Partite'], ['ev', 'Eventi'], ['av', 'Avversari'], ['ve', 'Vento'], ['cf', 'Confronto']].filter(([k]) => k === 'pa' || k === 'cf' || parts[k]), cur = secOf(L, UI.LVM);
  return `${secNav('lvm', L, cur, 'Sezione dello storico')}<div class="lvb">${cur === 'pa' ? histGames(b) : cur === 'cf' ? cfHtml() : parts[cur]}</div>`;
}
