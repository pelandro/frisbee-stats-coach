/* ---- Registrazione avanzata: schede di analisi (heat map, play-by-play, confronto, esportazione) dentro la vista «Avanzate» ----
   Solo disegno: i numeri vengono da 27b e 27d. Ogni scheda si apre con il tasto di sempre (OPEN) e compare solo se c'è almeno un possesso tracciato; le partite semplici non cambiano.
   Le tre cose che non si fanno apposta: nessun indice composto, nessun valore senza il suo campione, nessuna posizione inventata (un evento senza posizione non è sulla mappa e il totale lo dice). */
import {S, UI} from './00a-stato.js';
import {dec, esc} from './01-util.js';
import {KL, nm} from './05-helper-partita.js';
import {TRK_YL} from './27a-avanzata-modello.js';
import {trkAnOri} from './05a-avanzata-stato.js';
import {stats} from './07-statistiche.js';
import {OPEN} from './26-filtri.js';
import {CHD} from './30-icone-navigazione.js';
import {trkGeom} from './33a-avanzata-campo.js';
import {trkStatAll} from './27b-avanzata-statistiche.js';
import {TRK_HKD, TRK_HKL, trkCmp, trkHeat, trkHkFix, trkHkFor, trkPlay} from './27d-avanzata-analisi.js';
import {TRK_EXP, TRK_EXPL} from './27g-avanzata-esporta.js';

const aHd = (k, t) => `<button class='hdb' data-a='open' data-v='${k}' aria-expanded="${!!OPEN[k]}"><span>${t}</span>${CHD}</button>`;
const aPc = v => v == null ? '–' : Math.round(v * 100) + '%';
const ANCP_N = 4;

/* ---- heat map ---- */
export function anHeatHtml(gl, P, rows) {
  const A = UI.AN, o = trkAnOri(UI.T.o), who = A.hw && P[A.hw] ? A.hw : null, hk = trkHkFix(A.hk, who), h = trkHeat(gl, {k: hk, who, nx: 16, ny: 8}), G = trkGeom(gl[0], o);
  let cs = '';
  h.cells.forEach((row, iy) => row.forEach((c, ix) => {
    if (!c) return;
    const a = G.P(ix / 16 * 1000, iy / 8 * 1000), b = G.P((ix + 1) / 16 * 1000, (iy + 1) / 8 * 1000), x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]), w = Math.abs(b[0] - a[0]), hh = Math.abs(b[1] - a[1]);
    cs += `<rect class="hm" x="${G.n1(x)}" y="${G.n1(y)}" width="${G.n1(w)}" height="${G.n1(hh)}" fill-opacity="${(0.18 + 0.72 * c / h.max).toFixed(2)}"/><text class="ht" x="${G.n1(x + w / 2)}" y="${G.n1(y + hh / 2)}">${c}</text>`;
  }));
  h.arrows.forEach(r => { cs += G.line(r.s[0], r.s[1], r.e[0], r.e[1], r.ok ? 'fp fpa' : 'fp fpa fto', 1) + G.dot(r.s, 'fds', 0.7); });
  const kinds = trkHkFor(who).map(k => `<button class="chip ${hk === k ? 'on' : 'alt'}" data-a="an_hk" data-v="${k}" aria-pressed="${hk === k}">${TRK_HKL[k]}</button>`).join('');
  const ids = Object.keys(P).filter(id => P[id].mp > 0 || P[id].lt > 0), pl = [`<button class="chip ${who ? 'alt' : 'on'}" data-a="an_hw" data-v="" aria-pressed="${!who}">Squadra</button>`].concat(ids.map(id => `<button class="chip ${who === id ? 'on' : 'alt'}" data-a="an_hw" data-v="${esc(id)}" aria-pressed="${who === id}">${esc(nm(id))}</button>`)).join('');
  const arrow = hk === 'lanci', z = h.zones, zs = !arrow && h.n ? `End zone che attacchiamo <b>${aPc(z.att / h.n)}</b> · zona centrale <b>${aPc(z.mid / h.n)}</b> · end zone che difendiamo <b>${aPc(z.dif / h.n)}</b>` : '';
  const what = arrow ? 'lanci con partenza e arrivo' : 'eventi con posizione', sum = `${TRK_HKL[hk]}${who ? ' di ' + nm(who) : ''}: ${h.n} ${what} su ${h.tot}`;
  return `<div class="mu mb6">${TRK_HKD[hk]}</div><div class="mu fs12">Cosa mostrare</div><div class="chips avy avw">${kinds}</div><div class="mu fs12 mt6">Di chi</div><div class="chips avy avw">${pl}</div>
  ${G.wrap(cs, '', esc(sum) + (h.n && zs ? '. ' + zs.replace(/<[^>]+>/g, '') : ''))}
  <div class="mu fs13"><b>${h.n}</b> ${what} su <b>${h.tot}</b>${h.n < h.tot ? ' (gli altri non hanno la posizione e non sono sulla mappa)' : ''}${arrow ? '' : h.max ? ' · più scuro = più eventi, al massimo ' + h.max + ' in un riquadro' : ''}. Attacchiamo sempre verso ${o === 'u' ? 'l\'alto' : 'destra'}.</div>${zs ? `<div class="mu fs13 mt4">${zs}</div>` : ''}`;
}

/* ---- play-by-play ---- */
function stepText(s) {
  const n = id => esc(nm(id)), tr = s.tr ? '' : ' <span class="mu">(non registrato passo per passo)</span>';
  if (s.t === 'pull') return 'Pull di ' + n(s.p);
  if (s.t === 'def') return 'Difesa di ' + n(s.p) + (s.k === 't' ? ' in tuffo' : s.k === 's' ? ' (stall out)' : '');
  if (s.t === 'opp') return 'Errore avversario';
  if (s.t === 'them') return 'Meta subita';
  if (s.t === 'ps') return (s.f ? n(s.f) : 'Chi lancia?') + ' → ' + n(s.r) + (s.y ? ' · ' + esc(TRK_YL[s.y] || s.y).toLowerCase() : '');
  if (s.t === 'goal') return s.f ? '🎯 Goal di ' + n(s.p) + ' (assist ' + n(s.f) + ')' : '🎯 Goal di ' + n(s.p) + (s.at ? ' (Callahan)' : '');
  if (s.t === 'to') return '↻ ' + (s.k === 's' ? n(s.p) + ' – ' + KL.s : s.err === 'r' ? n(s.r) + ' – ' + KL.p + (s.f ? ' (lancio di ' + n(s.f) + ')' : '') : n(s.f || s.p) + ' – ' + (KL[s.k] || 'turnover')) + tr;
  return '';
}
export function anPlayHtml(g) {
  const A = UI.AN, pts = g.points.concat(g.cur ? [g.cur] : []);
  if (!pts.length) return '';
  if (A.pi >= pts.length) A.pi = pts.length - 1;
  const list = pts.map((p, i) => { const pl = trkPlay(g, i); return `<button class="chip ${A.pi === i ? 'on' : 'alt'}" data-a="an_pp" data-v="${i}" aria-pressed="${A.pi === i}">Meta ${i + 1}${pl.after ? ' · ' + pl.after[0] + '–' + pl.after[1] : ''}${pl.tr ? '' : ' ·'}</button>`; }).join('');
  const m = trkPlay(g, A.pi), N = m.steps.length, st = Math.max(0, Math.min(A.st, N)), G = trkGeom(g, trkAnOri(UI.T.o));
  let s = '';
  m.steps.slice(0, st).forEach((x, i) => {
    const cur = i === st - 1, c = cur ? ' fcur' : '';
    if (x.t === 'ps' || (x.t === 'to' && x.k !== 's') || (x.t === 'goal' && x.f)) {
      if (x.s && x.e) s += G.line(x.s[0], x.s[1], x.e[0], x.e[1], (x.t === 'to' ? 'fp fto' : 'fp') + c, 1);
      if (x.e) s += G.dot(x.e, x.t === 'goal' ? 'fg' : x.t === 'to' ? 'frx' : 'fd', cur ? 1.6 : 1.1);
    } else if (x.at) s += G.dot(x.at, x.t === 'def' ? 'fdf' : x.t === 'goal' ? 'fg' : x.t === 'opp' ? 'fdf' : 'fs', cur ? 1.8 : 1.2);
  });
  const rows = m.steps.map((x, i) => `<div class="pt${i === st - 1 ? ' pbcur' : ''}${i >= st ? ' pbfut' : ''}">${i + 1}. ${stepText(x)}</div>`).join('');
  const score = `Prima della meta ${m.before[0]}–${m.before[1]}${m.after ? ' · dopo ' + m.after[0] + '–' + m.after[1] : ' · meta in corso'}`;
  const bt = (v, l, why, dis) => `<button data-a="an_ps" data-v="${v}" aria-label="${why}"${dis ? ' disabled' : ''}>${l}</button>`;
  return `<div class="chips avy">${list}</div><div class="mu mt6">${m.type === 'O' ? '🏃 Attacco' : '🛡 Difesa'} · ${score}${m.tr ? '' : ' · meta registrata in modo semplice: niente posizioni'}</div>
  ${G.wrap(s, '', 'Ricostruzione della meta ' + (A.pi + 1) + ': passo ' + st + ' di ' + N)}
  <div class="row mt6">${bt('r', '⏮', 'Dall\'inizio', st === 0)}${bt('b', '◀', 'Passo indietro', st === 0)}${bt('n', '▶', 'Passo avanti', st >= N)}${bt('e', '⏭', 'Alla fine', st >= N)}<button data-a="an_pl" aria-pressed="${!!A.play}">${A.play ? '⏸ Pausa' : '⏵ Riproduci'}</button></div>
  <div class="mu fs13 mt4">Passo ${st} di ${N}. Si muove solo il disco lungo le traiettorie registrate; dove la posizione manca il passo c'è ma non si disegna nulla.</div><div class="mt6">${rows}</div>`;
}

/* ---- confronto fra giocatori ---- */
export function anCompareHtml(rows, P) {
  const A = UI.AN, ids = Object.keys(P).filter(id => P[id].mp > 0), sel = A.cp.filter(id => ids.includes(id));
  const chips = ids.map(id => `<button class="chip ${sel.includes(id) ? 'on' : 'alt'}" data-a="an_cp" data-v="${esc(id)}" aria-pressed="${sel.includes(id)}">${esc(nm(id))}</button>`).join('');
  const hd = `<div class="mu mb6">Scegli da 2 a ${ANCP_N} giocatori. Ogni valore mostra i casi su cui si basa; non c'è nessun punteggio complessivo.</div><div class="chips avy avw">${chips}</div>`;
  if (sel.length < 2) return hd + `<p class="mu mt8">Scegli almeno 2 giocatori.</p>`;
  const R = trkCmp(rows, P, sel), mode = A.cm === 'r' ? 'r' : 'b';
  const tog = `<div class="row segc mt8"><button data-a="an_cm" data-v="b" class="${mode === 'b' ? 'on' : ''}">Barre</button><button data-a="an_cm" data-v="r" class="${mode === 'r' ? 'on' : ''}">Radar</button></div>`;
  const fmtv = (r, x) => x.v == null ? '–' : r.kind === 'pct' ? aPc(x.v) : r.kind === 'avg' ? dec(x.v, 1) + ' m' : dec(x.v, 2);
  const small = (r, x) => r.kind === 'per' ? x.den + (x.den === 1 ? ' meta' : ' mete') : x.den + (r.k === 'adv' ? (x.den === 1 ? ' lancio completato con posizione' : ' lanci completati con posizione') : r.k === 'ric' ? (x.den === 1 ? ' lancio diretto a lui' : ' lanci diretti a lui') : (x.den === 1 ? ' lancio' : ' lanci')) + (x.den > 0 && x.den < 5 ? ' · pochi dati' : '');
  if (mode === 'r') return hd + tog + anRadar(R, sel);
  const bars = R.map(r => { const mx = Math.max(0, ...r.vals.map(x => x.v || 0));
    return `<div class="card"><b>${r.label}</b>${r.vals.map((x, i) => `<div class="kpi"><div class="kl">${esc(nm(sel[i]))}<small>${small(r, x)}</small></div><div class="kv"><b>${fmtv(r, x)}</b><span>${x.den > 0 ? (r.kind === 'pct' ? x.num + ' su ' + x.den : '') : ''}</span></div><div class="bar"><i style="width:${mx > 0 && x.v != null ? Math.round(x.v / mx * 100) : 0}%"></i></div></div>`).join('')}</div>`; }).join('');
  return hd + tog + `<div class="mu fs13 mt6">Le barre sono in proporzione al valore più alto fra i giocatori scelti, per ogni riga.</div>${bars}`;
}
function anRadar(R, sel) {
  const axes = R.filter(r => ['g', 'a', 'df', 'tc', 'cmp', 'ric'].includes(r.k)), n = axes.length, cx = 50, cy = 50, rad = 34;
  const pt = (i, f) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * rad * f, cy + Math.sin(a) * rad * f]; };
  const mx = axes.map(r => Math.max(0, ...r.vals.map(x => x.v || 0)));
  let s = [0.5, 1].map(f => `<polygon class="rg" points="${axes.map((_, i) => pt(i, f).map(v => v.toFixed(1)).join(',')).join(' ')}"/>`).join('');
  s += axes.map((r, i) => { const p = pt(i, 1), q = pt(i, 1.2); return `<line class="rg" x1="50" y1="50" x2="${p[0].toFixed(1)}" y2="${p[1].toFixed(1)}"/><text class="rl" x="${q[0].toFixed(1)}" y="${q[1].toFixed(1)}">${esc(r.label.replace(' per meta', '/m').replace('Lanci completati', 'Compl.').replace(/ \(.*\)/, '').replace('Tocchi/m', 'Tocchi/m'))}</text>`; }).join('');
  sel.forEach((id, j) => { s += `<polygon class="rp rp${j}" points="${axes.map((r, i) => pt(i, mx[i] > 0 && r.vals[j].v != null ? r.vals[j].v / mx[i] : 0).map(v => v.toFixed(1)).join(',')).join(' ')}"/>`; });
  const leg = sel.map((id, j) => `<span class="rk rk${j}">■</span> ${esc(nm(id))}`).join(' · ');
  return `<svg class="radar" viewBox="0 0 100 100" role="img" aria-label="Radar di confronto: ogni asse va da 0 al valore massimo fra i giocatori scelti">${s}</svg><div class="mu fs13">${leg}</div><div class="mu fs13 mt4">Ogni asse va da 0 al valore più alto fra i giocatori scelti (non è un punteggio). Valori e campione in «Barre».</div>`;
}

/* ---- esportazioni: un file per tocco (il foglio di condivisione di iPhone vuole il gesto dell'utente) ---- */
export function anExpHtml() {
  const sp = UI.AN.sp === ',' ? ',' : ';';
  return `<div class="mu mb6">Si esporta ciò che stai guardando (partite, periodo e contesto scelti). Per ripristinare i dati usa il backup in Impostazioni.</div>
  <div class="mu">Formato dei numeri:</div><div class="row segc"><button data-a="an_sp" data-v=";" class="${sp === ';' ? 'on' : ''}">Excel italiano (;)</button><button data-a="an_sp" data-v="," class="${sp === ',' ? 'on' : ''}">Internazionale (,)</button></div>
  <div class="grid mt8">${TRK_EXP.map(k => `<button data-a="an_ex" data-v="${k}">⬇ ${TRK_EXPL[k]}</button>`).join('')}</div>`;
}
/* b = una partita (anche filtrata) oppure le statistiche generali (b.gm); '' se non c'è nessun possesso tracciato */
export function anHtml(b) {
  const gl = (b.gm || [b]).filter(g => g.points.length || g.cur), R = trkStatAll(gl);
  if (!R.T.cov.tr) return '';
  const rows = stats(b), single = !b.gm && S.gid && b.id === S.gid;
  return `<h2 class="advh">🗺 Avanzate · analisi sul campo</h2>
  <div class="card swc">${aHd('anhm', '🔥 Heat map')}${OPEN.anhm ? `<div class="mt8">${anHeatHtml(gl, R.P, rows)}</div>` : ''}</div>
  <div class="card swc">${aHd('anpb', '▶ Play-by-play')}${OPEN.anpb ? `<div class="mt8">${single ? anPlayHtml(b) : '<p class="mu">Il play-by-play si vede dalla singola partita.</p>'}</div>` : ''}</div>
  <div class="card swc">${aHd('ancp', '⚖ Confronto giocatori')}${OPEN.ancp ? `<div class="mt8">${anCompareHtml(rows, R.P)}</div>` : ''}</div>
  <div class="card swc">${aHd('anex', '📤 Esporta dati')}${OPEN.anex ? `<div class="mt8">${anExpHtml()}</div>` : ''}</div>`;
}
