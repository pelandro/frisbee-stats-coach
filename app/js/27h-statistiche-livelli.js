/* ---- Statistiche su tre livelli: Riepilogo · Analisi · Dettagli ----
   Riepilogo = 6 numeri chiave, l'andamento e le segnalazioni (+ il confronto uomo/zona quando c'è); Analisi = una sezione alla volta (attacco, difesa, giocatori, zona,
   turnover, passaggi); Dettagli = la pagina completa di sempre (tabelle, filtri, cronologia, esportazioni: vedi statsHtml e allHtml).
   I numeri sono quelli del resto dell'app (teamNums, cmpData…): qui si sceglie solo cosa mostrare per primo.
   Regola: nessuna interpretazione. Ogni indicazione porta i numeri e il denominatore («x su N»); la numerosità del campione è sempre scritta («x su N», «in N mete»). */
import {UI} from './00a-stato.js';
import {dec} from './01-util.js';
import {isEnd, pct, sc} from './05-helper-partita.js';
import {teamNums} from './07-statistiche.js';
import {chW, tsg} from './08-vista-home.js';
import {seasonHtml} from './18-vista-andamento.js';
import {cmpHtml, genCard, locData, locHtml} from './27-statistiche-avanzate.js';
import {trkStatsHtml} from './27c-avanzata-vista-statistiche.js';
import {ptable} from './35-vista-tabella-giocatori.js';

export const LOW = 5;   /* sotto questo numero di mete il confronto uomo/zona porta un avviso */
export const LV_NAMES = [['r', 'Riepilogo'], ['a', 'Analisi'], ['d', 'Dettagli']];
export const AN_SECS = [['at', 'Attacco'], ['di', 'Difesa'], ['gi', 'Giocatori'], ['zo', 'Zona'], ['to', 'Turnover'], ['pa', 'Passaggi']];
const LV_CTX = {ao: 'attacco vs uomo', az: 'attacco vs zona', do: 'noi a uomo', dz: 'noi a zona'};
const NOTE = {r: 'Pochi numeri chiave, l’andamento e i punti da guardare', a: 'Una sezione alla volta: attacco, difesa, giocatori, zona, turnover, passaggi', d: 'Tabelle complete, filtri, cronologia ed esportazioni'};
const mete = n => n + (n === 1 ? ' meta' : ' mete');
const cell = (a, b) => b ? a + '/' + b + ' (' + pct(a, b) + ')' : '–';
const sign = d => (d > 0 ? '+' : d < 0 ? '−' : '') + dec(Math.abs(d), 2);
/* riga con barra: x su N */
const kpi = (l, s, a, b) => { const p = b ? Math.round(a / b * 100) : null;
  return `<div class="kpi"><div class="kl">${l}<small>${s}</small></div><div class="kv"><b>${p == null ? '–' : p + '%'}</b><span>${b ? a + ' su ' + b : 'nessun dato'}</span></div><div class="bar"><i style="width:${p || 0}%"></i></div></div>`; };
/* riga senza barra: x per meta */
const per = (l, s, a, b) => `<div class="kpi"><div class="kl">${l}<small>${s}</small></div><div class="kv"><b>${b ? dec(a / b, 2) : '–'}</b><span>${b ? a + ' in ' + mete(b) : 'nessun dato'}</span></div></div>`;
const sub = (nc, f) => teamNums(Object.assign({}, nc, {points: nc.points.filter(f), cur: null}));

/* ---- barra dei livelli e filtro attivo ---- */
export function lvBar() {
  const cur = UI.LV || 'r';
  return `<div class="vbar"><div class="segc" role="tablist" aria-label="Livello di dettaglio">${LV_NAMES.map(([k, l]) => `<button data-a="lv" data-v="${k}" role="tab" aria-selected="${cur === k}" class="${cur === k ? 'on' : ''}">${l}</button>`).join('')}</div></div><div class="mu vbn">${NOTE[cur]}</div><span id="lvtop"></span>`;
}
/* i filtri (periodo, contesto) restano attivi anche fuori da Dettagli: lo si dice, con il modo di toglierli */
export function lvFilterNote() {
  if (UI.PER === 'all' && UI.CTX === 'all') return '';
  const lab = [UI.PER === 'h1' ? '1° half' : UI.PER === 'h2' ? '2° half' : '', LV_CTX[UI.CTX] || ''].filter(Boolean).join(' · ');
  return `<div class="card warnc" role="status"><b>Filtro attivo: ${lab}</b><div class="mu mt4">I numeri qui sotto contano solo queste mete.</div><button class="big mt8" data-a="fclr">Togli il filtro</button></div>`;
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
  return `<h2>Andamento della partita</h2><div class="card"><b>Differenza punti dopo ogni meta</b><svg class="chart mt4" viewBox="0 0 ${W} ${H}"><line x1="${L0}" x2="${W - R0}" y1="${Y(0)}" y2="${Y(0)}" stroke="currentColor" opacity=".3"/>${hl}<polyline points="${pts}" fill="none" stroke="var(--ac)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>${dots}${xl}${yl}</svg>
  <div class="mu fs13 mt6">Noi ${T.u} · Loro ${T.t} dopo ${mete(N)}${T.half ? ` · 1° half ${T.half.u1}–${T.half.t1} · 2° half ${T.half.u2}–${T.half.t2}` : ''}${ser.length ? '<br>Serie più lunghe: ' + ser.join(' · ') : ''}</div><div class="mu fs12 mt4">Sopra lo zero stiamo vincendo. Verde = meta segnata, rosso = subita${T.half ? '; la linea tratteggiata è l’half' : ''}.</div></div>`;
}

/* ---- uomo / zona ---- */
export function zoneSplit(nc) {
  return {any: nc.points.some(p => p.z), ao: sub(nc, p => p.type === 'O' && !p.z), az: sub(nc, p => p.type === 'O' && p.z), dm: sub(nc, p => p.type === 'D' && !p.z), dz: sub(nc, p => p.type === 'D' && p.z)};
}
const tpm = (x, m) => m ? dec(x / m, 2) + ' <span class="mu">(' + x + ' in ' + mete(m) + ')</span>' : '–';
const zrow = (l, a, b) => `<tr><td>${l}</td><td>${a}</td><td>${b}</td></tr>`;
/* kind 'a' = il nostro attacco contro la difesa avversaria a uomo o a zona · 'd' = la nostra difesa a uomo o a zona */
function zoneBlock(Z, kind) {
  const att = kind === 'a', x = att ? Z.ao : Z.dm, y = att ? Z.az : Z.dz, nx = att ? x.no : x.nd, ny = att ? y.no : y.nd;
  if (!ny) return '';
  const rows = [zrow(att ? 'Mete in attacco' : 'Mete in difesa', nx, ny),
    zrow('Turnover nostri per meta', tpm(x.tot, nx), tpm(y.tot, ny)),
    att ? zrow('Hold', cell(x.hold, x.no), cell(y.hold, y.no)) : zrow('Break', cell(x.brk, x.nd), cell(y.brk, y.nd))].join('');
  const diff = nx && ny ? `Turnover per meta: ${att ? 'contro zona' : 'a zona'} ${dec(y.tot / ny, 2)}, ${att ? 'contro uomo' : 'a uomo'} ${dec(x.tot / nx, 2)} (${sign(y.tot / ny - x.tot / nx)} ${att ? 'contro zona' : 'a zona'}).` : '';
  const warn = nx < LOW || ny < LOW ? `<div class="mu fs12 mt4"><b>Meno di ${LOW} mete in una delle due colonne</b>: con una meta in più i numeri possono cambiare molto.</div>` : '';
  return `<div class="card"><b>${att ? 'Il nostro attacco: contro uomo e contro zona' : 'La nostra difesa: a uomo e a zona'}</b><div class="wrap mt6"><table class="cmp"><tr><th></th><th>${att ? 'Vs uomo' : 'Noi a uomo'}</th><th>${att ? 'Vs zona' : 'Noi a zona'}</th></tr>${rows}</table></div>${diff ? `<div class="mt6">${diff}</div>` : ''}${warn}</div>`;
}
const zoneHint = '<p class="mu fs13 hint">Per confrontare uomo e zona, scegli “Zona” nelle mete in cui viene usata.</p>';

/* ---- segnalazioni: confronti fra numeri della stessa partita, con denominatori; nessun giudizio ---- */
export function critList(b, n) {
  const out = [], m = n.no + n.nd;
  const R = [['Hold', n.hold, n.no, 'at'], ['Break', n.brk, n.nd, 'di'], ['Clean hold', n.cl, n.hold, 'at']].filter(r => r[2] > 0);
  if (R.length > 1 && Math.min(...R.map(r => r[1] / r[2])) < Math.max(...R.map(r => r[1] / r[2]))) {   /* a pari valore non c'è un «più basso» */
    const w = R.reduce((a, r) => r[1] / r[2] < a[1] / a[2] ? r : a);
    out.push({k: 'rate', t: 'Il valore più basso tra hold, break e clean hold', v: w[0] + ' ' + w[1] + ' su ' + w[2] + ' (' + pct(w[1], w[2]) + ')', o: R.filter(r => r !== w).map(r => r[0] + ' ' + r[1] + ' su ' + r[2] + ' (' + pct(r[1], r[2]) + ')').join(' · '), n: w[2], go: w[3]});
  }
  const T = [['Lancio', n.l], ['Intercetto', n.ix], ['Presa', n.pr], ['Stall out', n.so]].filter(r => r[1] > 0);
  if (n.tot > 0 && T.length) {
    const mx = Math.max(...T.map(r => r[1])), top = T.filter(r => r[1] === mx);
    out.push({k: 'to', t: top.length > 1 ? 'I tipi di turnover più frequenti' : 'Il tipo di turnover più frequente', v: top.map(r => r[0]).join(' e ') + (top.length > 1 ? ', ciascuno ' : ' ') + mx + ' su ' + n.tot + ' turnover (' + pct(mx, n.tot) + ')', o: T.filter(r => !top.includes(r)).map(r => r[0] + ' ' + r[1]).join(' · '), n: n.tot, go: 'to'});
  }
  const L = locData(b);
  if (L.k > 0) out.push({k: 'loc', t: 'Dove si perde il disco', v: 'In meta ' + L.m + ' · centro campo ' + L.c + ' su ' + L.k + ' turnover con posizione (' + pct(L.m, L.k) + ' in meta)', o: L.n ? L.n + ' turnover senza posizione indicata' : '', n: L.k, go: 'to'});
  return out.length && m ? out : [];
}
function critHtml(b, n) {
  const L = critList(b, n);
  if (!L.length) return `<h2>Da guardare</h2><div class="card"><div class="mu">Servono più mete per confrontare i numeri.</div></div>`;
  return `<h2>Da guardare</h2><div class="card">${L.map(c => `<div class="crit"><div><b>${c.t}</b><div>${c.v}</div>${c.o ? `<div class="mu fs13">${c.o}</div>` : ''}</div><button class="chip alt sm" data-a="lvgo" data-v="${c.go}">Vedi</button></div>`).join('')}<div class="mu fs12 mt8">Sono confronti fra i numeri di questa selezione, senza giudizi.</div></div>`;
}

/* ---- cosa è cambiato: due periodi a confronto (1° e 2° half; oppure ultima partita e quelle prima) ----
   Per ogni misura: i due valori, ognuno con il suo «x su N», e la differenza. Ordine: dalla variazione relativa più grande. Niente soglie né giudizi. */
const chPair = (a, b) => ({a, b, ma: a.no + a.nd, mb: b.no + b.nd});
export function changeRows(P) {
  const R = [], pc = (x, y) => y ? x / y : null, ok = (u, v) => u != null && v != null;
  const add = (t, ua, ub, fa, fb, unit) => { if (!ok(ua, ub)) return; const m = Math.max(Math.abs(ua), Math.abs(ub)); R.push({t, ua, ub, fa, fb, unit, d: ub - ua, rel: m ? Math.abs(ub - ua) / m : 0}); };
  const A = P.a, B = P.b;
  add('Hold', pc(A.hold, A.no), pc(B.hold, B.no), A.hold + ' su ' + A.no, B.hold + ' su ' + B.no, 'pp');
  add('Break', pc(A.brk, A.nd), pc(B.brk, B.nd), A.brk + ' su ' + A.nd, B.brk + ' su ' + B.nd, 'pp');
  add('Turnover per meta', pc(A.tot, P.ma), pc(B.tot, P.mb), A.tot + ' in ' + mete(P.ma), B.tot + ' in ' + mete(P.mb), 'n');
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
  const v = (r, x) => r.unit === 'pp' ? Math.round(x * 100) + '%' : dec(x, 2), dd = r => r.unit === 'pp' ? (r.d > 0 ? '+' : r.d < 0 ? '−' : '') + Math.abs(Math.round(r.d * 100)) + ' punti' : sign(r.d);
  const arrow = r => r.d > 0 ? '▲' : r.d < 0 ? '▼' : '=';
  return `<h2>Cosa è cambiato</h2><div class="card">${R.map(r => `<div class="crit"><div><b>${r.t}</b><div>${la} ${v(r, r.ua)} <span class="mu">(${r.fa})</span> → ${lb} ${v(r, r.ub)} <span class="mu">(${r.fb})</span></div></div><div><b>${arrow(r)} ${dd(r)}</b></div></div>`).join('')}<div class="mu fs12 mt8">${la}: ${mete(P.ma)} · ${lb}: ${mete(P.mb)}. In ordine di variazione; le differenze con poche mete cambiano molto con una meta in più.</div></div>`;
}

/* ---- Riepilogo ---- */
/* b = partita (o somma di più partite) già filtrata · nc = come b ma senza il filtro uomo/zona (per il confronto) · agg = true per le statistiche generali */
export function lvSummary(b, nc, agg) {
  const n = teamNums(b), m = n.no + n.nd;
  if (!m) return `<div class="card"><div class="mu">Nessuna meta in questa selezione: tocca “Togli il filtro” o registra una meta.</div></div>`;
  const kpis = kpi('Hold', 'mete segnate partendo in attacco', n.hold, n.no) + kpi('Break', 'mete segnate partendo in difesa', n.brk, n.nd) + kpi('Clean hold', 'hold senza turnover', n.cl, n.hold)
    + kpi('Break chance convertite', 'occasioni di break trasformate in goal', n.brk, n.bc) + per('Turnover per meta', 'nostri, su tutte le mete', n.tot, m) + per('Difese per meta', 'nostre, su tutte le mete', n.df, m);
  const Z = zoneSplit(nc), zb = zoneBlock(Z, 'a') + zoneBlock(Z, 'd');
  return `<h2 id="rsh">Numeri chiave</h2><div class="card">${kpis}<div class="mu fs12 mt8">${mete(m)} ${m === 1 ? 'giocata' : 'giocate'} (${n.no} in attacco · ${n.nd} in difesa).</div></div>`
    + (agg ? seasonHtml() : lvTrend(b))
    + changesHtml(b, agg)
    + (Z.any && zb ? `<h2>Contro zona o contro uomo?</h2>${zb}` : '')
    + critHtml(b, n) + (Z.any && zb ? '' : zoneHint)
    + `<div class="grid g1 mt8"><button data-a="lv" data-v="a">Apri l’Analisi</button></div>`;
}

/* ---- Analisi: una sezione alla volta ---- */
const turnRows = (n) => {
  const R = [['Lancio', n.l], ['Intercetto', n.ix], ['Presa', n.pr], ['Stall out', n.so]], rest = n.tot - R.reduce((s, r) => s + r[1], 0);
  if (rest > 0) R.push(['Altro / non indicato', rest]);
  return R.map(r => `<tr><td>${r[0]}</td><td><b>${r[1]}</b></td><td>${pct(r[1], n.tot)}</td></tr>`).join('');
};
function secAttack(b, nc) {
  const n = teamNums(b), O = sub(b, p => p.type === 'O'), Z = zoneSplit(nc);
  return `<div class="card">${kpi('Hold', 'mete segnate partendo in attacco', n.hold, n.no)}${kpi('Clean hold sugli hold', 'hold senza turnover', n.cl, n.hold)}${kpi('Clean hold sulle mete in attacco', 'mete in attacco chiuse in goal senza turnover', n.cl, n.no)}${per('Turnover per meta in attacco', 'solo nelle mete partite in attacco', O.tot, O.no)}</div>${zoneBlock(Z, 'a') || (Z.any ? '' : zoneHint)}`;
}
function secDefence(b, nc) {
  const n = teamNums(b), D = sub(b, p => p.type === 'D'), Z = zoneSplit(nc);
  return `<div class="card">${kpi('Break', 'mete segnate partendo in difesa', n.brk, n.nd)}${kpi('Break chance convertite', 'occasioni di break trasformate in goal', n.brk, n.bc)}${per('Break chance per meta', 'occasioni avute nelle mete partite in difesa', n.bc, n.nd)}${kpi('Pull dentro', 'pull finiti in campo', n.pin, n.pl)}${per('Difese per meta in difesa', 'solo nelle mete partite in difesa', D.df, D.nd)}<div class="mu fs13 mt8">Difese: ${n.df} (tuffo ${n.tf} · stall out ${n.sd}) · errori avversari ${n.oe}</div></div>${zoneBlock(Z, 'd') || (Z.any ? '' : zoneHint)}`;
}
function secPlayers(b) {
  return `${ptable(b, false, false, false)}${genCard(b)}<p class="mu fs13 hint">Le colonne avanzate e la tabella dei passaggi per giocatore sono in Dettagli.</p>`;
}
function secZone(nc) {
  const Z = zoneSplit(nc);
  if (!Z.any) return `<div class="card"><b>Nessuna meta segnata come “Zona”</b><div class="mu mt4">Per confrontare uomo e zona, scegli “Zona” nelle mete in cui viene usata: il confronto compare qui da solo.</div></div>`;
  return `<div class="mu fs13 hint">Mete: attacco vs uomo ${Z.ao.no} · vs zona ${Z.az.no} · noi a uomo ${Z.dm.nd} · noi a zona ${Z.dz.nd}</div>${zoneBlock(Z, 'a')}${zoneBlock(Z, 'd')}<h2>Confronto completo</h2>${cmpHtml(nc)}`;
}
function secTurnover(b) {
  const n = teamNums(b), m = n.no + n.nd, lh = locData(b).k ? locHtml(b) : '';
  if (!n.tot) return `<div class="card"><b>Nessun turnover registrato</b><div class="mu mt4">${mete(m)} giocate in questa selezione.</div></div>`;
  let half = '';
  if (UI.PER === 'all' && b.half != null && b.half > 0 && b.half < b.points.length) {
    const h1 = teamNums(Object.assign({}, b, {points: b.points.slice(0, b.half), cur: null})), h2 = teamNums(Object.assign({}, b, {points: b.points.slice(b.half), cur: null})), m1 = h1.no + h1.nd, m2 = h2.no + h2.nd;
    half = `<div class="card"><b>Nei due half</b><div class="wrap mt6"><table class="cmp"><tr><th></th><th>1° half</th><th>2° half</th></tr>${zrow('Turnover per meta', tpm(h1.tot, m1), tpm(h2.tot, m2))}</table></div>${m1 < LOW || m2 < LOW ? `<div class="mu fs12 mt4"><b>Meno di ${LOW} mete in un half</b></div>` : ''}</div>`;
  }
  return `<div class="card">${per('Turnover per meta', 'nostri, su tutte le mete', n.tot, m)}<b style="display:block;margin:10px 0 4px">Per tipo</b><div class="wrap"><table class="cmp"><tr><th></th><th>Turnover</th><th>Sul totale (${n.tot})</th></tr>${turnRows(n)}</table></div></div>${lh}${half}${zoneSplit(b).any ? `<p class="mu fs13 hint">Il confronto fra uomo e zona è nella sezione Zona.</p>` : ''}`;
}
function secPasses(b) {
  const h = trkStatsHtml(b);
  return h || `<div class="card"><b>Nessun passaggio registrato</b><div class="mu mt4">Scegli la registrazione Avanzata quando crei la partita: qui compariranno i lanci, le mappe e le sequenze.</div></div>`;
}
export function lvAnalysis(b, nc) {
  const cur = AN_SECS.some(s => s[0] === UI.LVS) ? UI.LVS : 'at';
  const chips = `<div class="chips lvc" role="tablist" aria-label="Sezione dell’analisi">${AN_SECS.map(([k, l]) => `<button class="chip${cur === k ? ' on' : ''}" role="tab" aria-selected="${cur === k}" data-a="lvs" data-v="${k}">${l}</button>`).join('')}</div>`;
  const body = cur === 'at' ? secAttack(b, nc) : cur === 'di' ? secDefence(b, nc) : cur === 'gi' ? secPlayers(b) : cur === 'zo' ? secZone(nc) : cur === 'to' ? secTurnover(b) : secPasses(b);
  return `${chips}<div class="lvb">${body}</div>`;
}
