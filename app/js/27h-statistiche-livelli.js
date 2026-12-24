/* ---- Statistiche su tre livelli: Riepilogo · Analisi · Dettagli ----
   Ogni numero ha UNA casa. Riepilogo = tre domande (come abbiamo attaccato, come abbiamo difeso, dove abbiamo perso efficienza) con il confronto uomo/zona in righe che si aprono, cosa è cambiato e l'andamento. Analisi = una sezione alla volta:
   Attacco e Difesa (le percentuali complete e le loro definizioni), Giocatori (confronto, Mixed per genere), Zona (confronto completo), Turnover (tipi, dove, half),
   Passaggi (schede dei passaggi, mappe di calore, play-by-play). Dettagli = tabelle complete (squadra, giocatori, avanzate), linee, cronologia, esportazioni (vedi statsHtml e allHtml).
   I numeri sono quelli del resto dell'app (teamNums, cmpData…): qui si sceglie solo dove mostrarli.
   Regola: nessuna interpretazione. Ogni valore porta il denominatore («x su N», «in N mete»). */
import {OPEN} from './26-filtri.js';
import {UI} from './00a-stato.js';
import {dec} from './01-util.js';
import {isEnd, pct, sc} from './05-helper-partita.js';
import {possNums, teamNums} from './07-statistiche.js';
import {chW, tsg} from './08-vista-home.js';
import {seasonHtml} from './18-vista-andamento.js';
import {cfHtml} from './19a-confronto.js';
import {bestOf, bst, cmpHtml, cvDen, genCard, locData, locHtml} from './27-statistiche-avanzate.js';
import {anCmpHtml} from './27e-avanzata-vista-analisi.js';
import {trkStatsHtml} from './27c-avanzata-vista-statistiche.js';
import {trkAny} from './27b-avanzata-statistiche.js';
import {briefHtml, saidDiff} from './27i-in-breve.js';
import {CHD} from './30-icone-navigazione.js';

export const LOW = 5;   /* sotto questo numero di mete il confronto uomo/zona porta un avviso */
export const LV_NAMES = [['r', 'Riepilogo'], ['a', 'Analisi'], ['d', 'Dettagli']];
export const AN_SECS = [['at', 'Attacco'], ['di', 'Difesa'], ['gi', 'Giocatori'], ['zo', 'Zona'], ['to', 'Turnover'], ['pa', 'Passaggi'], ['cf', 'Confronto']];
/* Passaggi e confronto giocatori esistono solo con possessi registrati in modo avanzato: nelle partite semplici le due voci non compaiono (in Mixed «Giocatori» resta per il confronto uomini/donne) */
const hasTrk = b => trkAny(b.gm || [b]);
export const anSecs = b => { const t = hasTrk(b); return AN_SECS.filter(([k]) => k === 'pa' ? t : k === 'cf' ? !!b.gm && b.gm.filter(g => g.points.length).length > 1 : true); };   /* «Giocatori» c'è sempre: il confronto vale anche per le partite in semplice (goal, assist, difese, turnover) */
const mete = n => n + (n === 1 ? ' meta' : ' mete');
const cell = (a, b) => b ? a + '/' + b + ' (' + pct(a, b) + ')' : '–';
const sign = d => (d > 0 ? '+' : d < 0 ? '−' : '') + dec(Math.abs(d), 2);
/* tessere dei numeri: valore grande e, sotto, «x su N» (o «x in N mete»); niente barre. Le definizioni stanno in una legenda sotto il gruppo */
const tile = (l, v, s) => `<div class="kt"><div class="kl">${l}</div><div class="kv"><b>${v}</b></div><div class="ks">${s}</div></div>`;
const kpi = (l, a, b) => tile(l, b ? Math.round(a / b * 100) + '%' : '–', b ? a + ' su ' + b : 'nessun dato');
const per = (l, a, b) => tile(l, b ? dec(a / b, 2) : '–', b ? a + ' in ' + mete(b) : 'nessun dato');
const tiles = h => `<div class="kts">${h}</div>`;
const legend = (k, t) => `<div class="lgr"><button class="lgb" data-a="open" data-v="${k}" aria-expanded="${!!OPEN[k]}">ⓘ Come si leggono${CHD}</button></div>${OPEN[k] ? `<div class="legend mu">${t}</div>` : ''}`;
/* la prima volta che si entra in una sezione la scheda principale è già aperta (poi la scelta resta quella dell'utente) */
const firstOpen = (k, key) => { if (!UI.LVI[k]) { UI.LVI[k] = 1; OPEN[key] = true; } };
const sub = (nc, f) => teamNums(Object.assign({}, nc, {points: nc.points.filter(f), cur: null}));

/* ---- barra dei livelli e filtro attivo ---- */
export function lvBar() {
  const cur = UI.LV || 'r';
  return `<div class="vbar"><div class="segc" role="tablist" aria-label="Livello di dettaglio">${LV_NAMES.map(([k, l]) => `<button data-a="lv" data-v="${k}" role="tab" aria-selected="${cur === k}" class="${cur === k ? 'on' : ''}">${l}</button>`).join('')}</div></div><span id="lvtop"></span>`;
}
/* ---- andamento di una partita: differenza punti dopo ogni meta, parziali, serie più lunghe ---- */
export function trendData(g) {
  const P = g.points.filter(isEnd); if (P.length < 2) return null;
  let u = 0, t = 0; const D = P.map(p => { if (sc(p)) u++; else t++; return {d: u - t, w: sc(p)}; });
  const run = w => { let best = null, s = -1; D.forEach((x, i) => { if (x.w === w) { if (s < 0) s = i; const len = i - s + 1; if (!best || len > best.len) best = {len, a: s + 1, b: i + 1}; } else s = -1; }); return best; };
  let h = null;
  if (UI.PER === 'all' && g.half != null && g.half > 0 && g.half < P.length) { let u1 = 0, t1 = 0; P.slice(0, g.half).forEach(p => { if (sc(p)) u1++; else t1++; }); h = {u1, t1, u2: u - u1, t2: t - t1}; }
  return {D, u, t, half: h, win: run(true), lose: run(false)};
}
function lvTrend(g) {
  const T = trendData(g); if (!T) return '';
  const N = T.D.length, W = chW(150).W, L0 = 30, R0 = 10, H = 130, X = i => L0 + (i + .5) * (W - L0 - R0) / N;
  const top = Math.max(1, ...T.D.map(x => x.d)), bot = Math.max(1, ...T.D.map(x => -x.d)), Y = v => 12 + (top - v) * (H - 34) / (top + bot);
  const pts = T.D.map((x, i) => X(i) + ',' + Y(x.d)).join(' '), dots = T.D.map((x, i) => `<circle cx="${X(i)}" cy="${Y(x.d)}" r="4" fill="${x.w ? 'var(--ch-pos)' : 'var(--ch-neg)'}" stroke="var(--card)" stroke-width="2"/>`).join('');
  const xl = T.D.map((x, i) => N <= 12 || i % 2 === (N - 1) % 2 ? `<text x="${X(i)}" y="${H - 6}" text-anchor="middle" font-size="10" fill="currentColor" opacity=".6">${i + 1}</text>` : '').join('');
  const yl = [top, 0, -bot].map(v => `<text x="${L0 - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="10" fill="currentColor" opacity=".6">${v > 0 ? '+' + v : v < 0 ? '−' + (-v) : 0}</text>`).join('');
  const hx = T.half ? L0 + (T.half.u1 + T.half.t1) * (W - L0 - R0) / N : null;
  const hl = hx == null ? '' : `<line x1="${hx}" x2="${hx}" y1="8" y2="${H - 20}" stroke="currentColor" stroke-dasharray="3 4" opacity=".35"/>`;
  const ser = [T.win && T.win.len >= 2 ? `${T.win.len} mete segnate di fila (dalla ${T.win.a}ª alla ${T.win.b}ª)` : '', T.lose && T.lose.len >= 2 ? `${T.lose.len} subite di fila (dalla ${T.lose.a}ª alla ${T.lose.b}ª)` : ''].filter(Boolean);
  return `<h2>Andamento della partita</h2><div class="card"><b>Differenza punti dopo ogni meta</b><svg class="chart mt4" role="img" aria-label="Differenza punti dopo ogni meta. ${saidDiff(T.D.map(x => x.d))}." viewBox="0 0 ${W} ${H}"><line x1="${L0}" x2="${W - R0}" y1="${Y(0)}" y2="${Y(0)}" stroke="currentColor" opacity=".3"/>${hl}<polyline points="${pts}" fill="none" stroke="var(--ac)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>${dots}${xl}${yl}</svg>
  <div class="mu fs13 mt6">Noi ${T.u} · Loro ${T.t} dopo ${mete(N)}${T.half ? ` · 1° half ${T.half.u1}–${T.half.t1} · 2° half ${T.half.u2}–${T.half.t2}` : ''}${ser.length ? '<br>Serie più lunghe: ' + ser.join(' · ') : ''}</div><div class="mu fs12 mt4">Sopra lo zero siamo in vantaggio · verde = meta segnata, rosso = subita${T.half ? ' · tratteggio = half' : ''}.</div></div>`;
}

/* ---- uomo / zona ---- */
export function zoneSplit(nc) {
  return {any: nc.points.some(p => p.z), ao: sub(nc, p => p.type === 'O' && !p.z), az: sub(nc, p => p.type === 'O' && p.z), dm: sub(nc, p => p.type === 'D' && !p.z), dz: sub(nc, p => p.type === 'D' && p.z)};
}
const tpm = (x, m) => m ? dec(x / m, 2) + ' (' + x + ' in ' + mete(m) + ')' : '–';   /* cvDen lo scrive «0,50» con «1 in 2 mete» sotto, in piccolo */
/* va, vb = i valori da confrontare, dir = il verso (−1: meglio il più basso): il migliore è in verde */
const zrow = (l, a, b, va, vb, dir) => { const k = bestOf(va, vb, dir), c = (s, x) => cvDen(k === s ? bst(x) : x); return `<tr><td>${l}</td><td>${c(0, a)}</td><td>${c(1, b)}</td></tr>`; };
const quo = (a, b) => b ? a / b : null;
/* kind 'a' = il nostro attacco contro la difesa avversaria a uomo o a zona · 'd' = la nostra difesa a uomo o a zona. Ritorna la tabella e se uno dei due campioni è piccolo */
function zoneTable(Z, kind) {
  const att = kind === 'a', x = att ? Z.ao : Z.dm, y = att ? Z.az : Z.dz, nx = att ? x.no : x.nd, ny = att ? y.no : y.nd;
  if (!ny) return null;
  const rows = [zrow(att ? 'Mete in attacco' : 'Mete in difesa', nx, ny),
    att ? zrow('Turnover nostri per meta', tpm(x.tot, nx), tpm(y.tot, ny), quo(x.tot, nx), quo(y.tot, ny), -1) : zrow('Turnover avversari causati per meta', tpm(x.df + x.oe, nx), tpm(y.df + y.oe, ny), quo(x.df + x.oe, nx), quo(y.df + y.oe, ny), 1),
    att ? zrow('Hold', cell(x.hold, x.no), cell(y.hold, y.no), quo(x.hold, x.no), quo(y.hold, y.no), 1) : zrow('Break', cell(x.brk, x.nd), cell(y.brk, y.nd), quo(x.brk, x.nd), quo(y.brk, y.nd), 1)].join('');
  return {low: nx < LOW || ny < LOW, h: `<b>${att ? 'Il nostro attacco' : 'La nostra difesa'}</b><div class="wrap mt6 mb12"><table class="cmp"><tr><th></th><th>${att ? 'Vs uomo' : 'A uomo'}</th><th>${att ? 'Vs zona' : 'A zona'}</th></tr>${rows}</table></div>`};
}

/* ---- cosa è cambiato: due periodi a confronto (1° e 2° half; oppure ultima partita e quelle prima) ----
   Per ogni misura: i due valori, ognuno con il suo «x su N», e la differenza. Ordine: dalla variazione relativa più grande.
   La freccia dice se il numero sale o scende; il colore e la parola dicono se è meglio o peggio (meno turnover = meglio). */
const chPair = (a, b) => ({a, b, ma: a.no + a.nd, mb: b.no + b.nd});
export function changeRows(P) {
  const R = [], pc = (x, y) => y ? x / y : null, ok = (u, v) => u != null && v != null,
    /* la differenza è fra i numeri che si leggono (75% e 71% → 4 punti), non fra quelli con i decimali nascosti */
    seen = (x, unit) => unit === 'pp' ? Math.round(x * 100) : Math.round(x * 100) / 100,
    add = (t, ua, ub, fa, fb, unit, dir) => { if (!ok(ua, ub)) return; const m = Math.max(Math.abs(ua), Math.abs(ub)), d = Math.round((seen(ub, unit) - seen(ua, unit)) * 100) / 100; R.push({t, ua, ub, fa, fb, unit, d, ok: d ? (d > 0) === (dir > 0) : null, rel: m ? Math.abs(ub - ua) / m : 0}); };
  const A = P.a, B = P.b;
  add('Hold', pc(A.hold, A.no), pc(B.hold, B.no), A.hold + ' su ' + A.no, B.hold + ' su ' + B.no, 'pp', 1);
  add('Break', pc(A.brk, A.nd), pc(B.brk, B.nd), A.brk + ' su ' + A.nd, B.brk + ' su ' + B.nd, 'pp', 1);
  add('Turnover per meta', pc(A.tot, P.ma), pc(B.tot, P.mb), A.tot + ' in ' + mete(P.ma), B.tot + ' in ' + mete(P.mb), 'n', -1);
  return R.sort((x, y) => y.rel - x.rel);
}
function changesHtml(b, agg) {
  let P = null, la = '', lb = '';
  if (!agg) {
    if (UI.PER !== 'all' || b.half == null || b.half < 1 || b.half >= b.points.length) return '';
    const nn = pts => teamNums(Object.assign({}, b, {points: pts, cur: null}));
    P = chPair(nn(b.points.slice(0, b.half)), nn(b.points.slice(b.half))); la = '1° half'; lb = '2° half';
  } else {
    const G = (b.gm || []).filter(g => g.points.length).slice().sort((x, y) => tsg(x) - tsg(y));
    if (G.length < 2) return '';
    const nn = L => teamNums({points: [].concat(...L.map(g => g.points)), cur: null, tos: []});
    P = chPair(nn(G.slice(0, -1)), nn(G.slice(-1))); la = G.length === 2 ? 'Partita prima' : G.length - 1 + ' partite prima'; lb = 'Ultima partita';
  }
  if (!P.ma || !P.mb) return '';
  const R = changeRows(P); if (!R.length) return '';
  const v = (r, x) => r.unit === 'pp' ? Math.round(x * 100) + '%' : dec(x, 2), dd = r => r.unit === 'pp' ? (r.d > 0 ? '+' : r.d < 0 ? '−' : '') + Math.abs(r.d) + ' punti' : sign(r.d);
  const arrow = r => r.d > 0 ? '▲' : r.d < 0 ? '▼' : '=', how = r => r.ok == null ? '' : r.ok ? 'meglio' : 'peggio';
  const col = (l, x, f) => `<span><small>${l}</small><b>${x}</b><em>${f}</em></span>`;
  return `<h2>Cosa è cambiato</h2><div class="card">${R.map(r => `<div class="chg${r.ok == null ? '' : r.ok ? ' ok' : ' ko'}"><div class="chh"><b>${r.t}</b><b class="chd">${arrow(r)} ${dd(r)}${how(r) ? ' · ' + how(r) : ''}</b></div><div class="cdv">${col(la, v(r, r.ua), r.fa)}<i>→</i>${col(lb, v(r, r.ub), r.fb)}</div></div>`).join('')}<div class="mu fs12 mt8">${la}: ${mete(P.ma)} · ${lb}: ${mete(P.mb)}.</div></div>`;
}

/* ---- Riepilogo ---- */
/* b = partita (o somma di più partite) già filtrata · nc = come b ma senza il filtro uomo/zona (per il confronto) · agg = true per le statistiche generali */
/* Riepilogo = tre domande. Ogni numero ha il suo «x su N»; i confronti uomo/zona e le definizioni stanno in righe che si aprono. Le statistiche dei giocatori sono in Analisi → Giocatori e in Dettagli. */
const expand = (k, label, html) => html ? `<div class="lgr"><button class="lgb" data-a="open" data-v="${k}" aria-expanded="${!!OPEN[k]}">${label}${CHD}</button></div>${OPEN[k] ? `<div class="mt6">${html}</div>` : ''}` : '';
const lowNote = (x, where) => x > 0 && x < LOW ? `<div class="mu fs12 hint mt8"><b>Pochi dati: ${mete(x)} ${where}</b> (meno di ${LOW}). Con una meta in più i numeri possono cambiare molto.</div>` : '';
/* dove si perde il disco (centro campo / in meta), sempre visibile nel Riepilogo: tre tessere con il numero e la quota sui turnover */
function locBlock(b) {
  const d = locData(b);
  if (!d.k) return '<div class="mu fs13">Indica centro campo o meta quando registri un turnover per vedere dove si perde il disco.</div>';
  const tl = (l, v) => `<div class="kt"><div class="kl">${l}</div><div class="kv"><b>${v}</b></div><div class="ks">${Math.round(v / d.t * 100)}% dei turnover</div></div>`;
  return `<div class="kts k3 mt4">${tl('Centro campo', d.c)}${tl('Zona di meta', d.m)}${tl('Non indicato', d.n)}</div>`;
}
function zoneBlock(Z, kind, key) {
  const t = zoneTable(Z, kind);
  return t ? expand(key, kind === 'a' ? 'Contro uomo e contro zona' : 'A uomo e a zona', t.h + (t.low ? `<div class="mu fs12"><b>Meno di ${LOW} mete in una delle due colonne</b>: con una meta in più i numeri possono cambiare molto.</div>` : '')) : '';
}
export function lvSummary(b, nc, agg) {
  const n = teamNums(b), m = n.no + n.nd;
  if (!m) return `<div class="card"><div class="mu">Nessuna meta in questa selezione: togli il filtro o registra una meta.</div></div>`;
  const q = possNums(b), Z = zoneSplit(nc);
  const att = `<section class="rsq"><h2 id="rsa">Come abbiamo attaccato?</h2><div class="card">${tiles(kpi('Hold', n.hold, n.no) + kpi('Clean hold', n.cl, n.hold) + kpi('Efficienza offensiva', q.go, q.np))}<div class="mu fs12 mt8">${mete(n.no)} in attacco · ${q.np} ${q.np === 1 ? 'possesso nostro' : 'possessi nostri'}, ${q.go} chiusi in goal.</div>${lowNote(n.no, 'in attacco')}${zoneBlock(Z, 'a', 'rsA')}${legend('lgk', 'Hold = mete segnate partendo in attacco · Clean hold = hold chiusi senza turnover · Efficienza offensiva = possessi nostri chiusi in goal sul totale dei possessi (un possesso comincia con il disco a inizio meta in attacco o quando lo recuperiamo, e finisce con un nostro goal o un nostro turnover): è il rovescio dei turnover per possesso.')}</div></section>`;
  const def = `<section class="rsq"><h2 id="rsd">Come abbiamo difeso?</h2><div class="card">${tiles(kpi('Break', n.brk, n.nd) + kpi('Break chance convertite', n.brk, n.bc) + kpi('Recuperi trasformati in goal', q.recG, q.rec))}<div class="mu fs12 mt8">${mete(n.nd)} in difesa · ${q.rec} ${q.rec === 1 ? 'recupero' : 'recuperi'} del disco (${q.recDf} per difesa, ${q.recOe} per errore avversario). Difese ${n.df}.</div>${lowNote(n.nd, 'in difesa')}${zoneBlock(Z, 'd', 'rsD')}${legend('lgd', 'Break = mete segnate partendo in difesa · Break chance convertite = occasioni di break (dischi recuperati in una meta partita in difesa) trasformate in goal · Recuperi trasformati in goal = di tutti i dischi recuperati (anche dopo un nostro turnover in una meta partita in attacco), quelli che sono finiti in goal.')}</div></section>`;
  const lose = `<h2 id="rsl">Dove abbiamo perso efficienza?</h2><div class="card">${tiles(tile('Possessi non convertiti', q.np ? q.np - q.go : '–', q.np ? 'su ' + q.np + ' possessi nostri' : 'nessun dato') + tile('Mete con recupero non segnate', n.bcp ? n.bcp - n.brk : '–', n.bcp ? 'su ' + n.bcp + ' mete in difesa con un recupero' : 'nessun dato'))}${n.tot ? `<b style="display:block;margin:12px 0 4px">Turnover per tipo</b><div class="wrap"><table class="cmp"><tr><th></th><th>Turnover</th><th>Sul totale (${n.tot})</th></tr>${turnRows(n)}</table></div>` : '<div class="mu fs13 mt8">Nessun turnover registrato.</div>'}${n.tot ? `<b style="display:block;margin:12px 0 4px">Dove perdiamo il disco</b>${locBlock(b)}` : ''}${legend('lgl', 'Possessi non convertiti = possessi nostri finiti in turnover · Mete con recupero non segnate = mete partite in difesa in cui abbiamo recuperato il disco almeno una volta ma non abbiamo segnato (si contano mete, non singole occasioni) · Per tipo: errore di lancio, intercetto avversario, errore di presa, stall out.')}</div>`;
  return `${briefHtml(b, agg)}<div class="rsg">${att}${def}</div>${lose}`
    + changesHtml(b, agg)
    + (agg ? seasonHtml() : lvTrend(b))
    + `<div class="grid g1 mt8"><button data-a="lv" data-v="a">Apri l’Analisi</button></div>`;
}

/* ---- Analisi: una sezione alla volta ---- */
const turnRows = (n) => {
  const R = [['Lancio', n.l], ['Intercetto', n.ix], ['Presa', n.pr], ['Stall out', n.so]], rest = n.tot - R.reduce((s, r) => s + r[1], 0);
  if (rest > 0) R.push(['Altro / non indicato', rest]);
  return R.map(r => `<tr><td>${r[0]}</td><td><b>${r[1]}</b></td><td>${pct(r[1], n.tot)}</td></tr>`).join('');
};
function secAttack(b) {
  const n = teamNums(b), O = sub(b, p => p.type === 'O');
  return `<div class="card">${tiles(kpi('Hold', n.hold, n.no) + kpi('Clean hold sugli hold', n.cl, n.hold) + kpi('Clean hold sulle mete in attacco', n.cl, n.no) + per('Turnover per meta in attacco', O.tot, O.no))}${legend('lga', 'Hold = mete segnate partendo in attacco · Clean hold sugli hold = hold chiusi senza turnover · Clean hold sulle mete in attacco = mete in attacco chiuse in goal senza turnover (stessi goal, denominatore diverso) · Turnover per meta in attacco = solo le mete partite in attacco (nel Riepilogo: tutte le mete). Il confronto con la difesa a zona è nella sezione Zona.')}</div>`;
}
function secDefence(b) {
  const n = teamNums(b), D = sub(b, p => p.type === 'D');
  return `<div class="card">${tiles(kpi('Break', n.brk, n.nd) + kpi('Break chance convertite', n.brk, n.bc) + kpi('Break chance convertite per meta', n.brk, n.bcp) + per('Break chance per meta', n.bc, n.nd) + kpi('Pull dentro', n.pin, n.pl) + per('Difese per meta in difesa', D.df, D.nd))}<div class="mu fs13 mt8">Difese ${n.df} (tuffo ${n.tf} · stall out ${n.sd}) · errori avversari ${n.oe}</div>${legend('lgd', 'Break = mete segnate partendo in difesa · Break chance convertite = occasioni di break trasformate in goal · per meta = mete segnate su mete con almeno una break chance (più occasioni nella stessa meta contano una) · Break chance per meta = occasioni avute nelle mete partite in difesa · Pull dentro = pull finiti in campo · Difese per meta in difesa = solo le mete partite in difesa (nel Riepilogo: tutte le mete).')}</div>`;
}
function secPlayers(b) {
  firstOpen('gi', 'ancp');
  return `${anCmpHtml(b)}${genCard(b)}<div class="grid g1 mt8"><button data-a="lv" data-v="d">Tabella completa per giocatore: Dettagli</button></div>`;
}
function secZone(nc) {
  const Z = zoneSplit(nc);
  if (!Z.any) return `<div class="card"><b>Nessuna meta segnata come “Zona”</b><div class="mu mt4">Segna “Zona” nelle mete in cui la usi: il confronto compare qui.</div></div>`;
  return `${[Z.ao.no, Z.az.no, Z.dm.nd, Z.dz.nd].some(v => v > 0 && v < LOW) ? `<div class="mu fs13 hint"><b>Meno di ${LOW} mete in un confronto</b>: con una meta in più i numeri possono cambiare molto.</div>` : ''}${cmpHtml(nc)}`;
}
function secTurnover(b) {
  const n = teamNums(b), m = n.no + n.nd, lk = locData(b).k;
  if (!n.tot) return `<div class="card"><b>Nessun turnover registrato</b><div class="mu mt4">${mete(m)} giocate in questa selezione.</div></div>`;
  let half = '';
  if (UI.PER === 'all' && b.half != null && b.half > 0 && b.half < b.points.length) {
    const h1 = teamNums(Object.assign({}, b, {points: b.points.slice(0, b.half), cur: null})), h2 = teamNums(Object.assign({}, b, {points: b.points.slice(b.half), cur: null})), m1 = h1.no + h1.nd, m2 = h2.no + h2.nd;
    half = `<div class="card"><b>Nei due half</b><div class="wrap mt6"><table class="cmp"><tr><th></th><th>1° half</th><th>2° half</th></tr>${zrow('Turnover per meta', tpm(h1.tot, m1), tpm(h2.tot, m2), quo(h1.tot, m1), quo(h2.tot, m2), -1)}</table></div>${m1 < LOW || m2 < LOW ? `<div class="mu fs12 mt4"><b>Meno di ${LOW} mete in un half</b></div>` : ''}</div>`;
  }
  return `<div class="card">${tiles(per('Turnover per meta', n.tot, m))}<b style="display:block;margin:12px 0 4px">Per tipo</b><div class="wrap"><table class="cmp"><tr><th></th><th>Turnover</th><th>Sul totale (${n.tot})</th></tr>${turnRows(n)}</table></div></div>${lk ? locHtml(b) : '<p class="mu fs13 hint">Per vedere dove perdete il disco, indica centro campo o meta quando registri un turnover.</p>'}${half}`;
}
function secPasses(b) {
  firstOpen('pa', 'anhm');
  return trkStatsHtml(b);
}
export function lvAnalysis(b, nc) {
  const secs = anSecs(b), cur = secs.some(s => s[0] === UI.LVS) ? UI.LVS : 'at';
  const chips = `<nav class="secx lvc" role="tablist" aria-label="Sezione dell’analisi">${secs.map(([k, l]) => `<button class="chip${cur === k ? ' on' : ' alt'} sm" role="tab" aria-selected="${cur === k}" data-a="lvs" data-v="${k}">${l}</button>`).join('')}</nav>`;
  const body = cur === 'at' ? secAttack(b) : cur === 'di' ? secDefence(b) : cur === 'gi' ? secPlayers(b) : cur === 'zo' ? secZone(nc) : cur === 'to' ? secTurnover(b) : cur === 'cf' ? cfHtml() : secPasses(b);
  return `${chips}<div class="lvb">${body}</div>`;
}
