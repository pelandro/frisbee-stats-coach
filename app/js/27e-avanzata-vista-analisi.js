/* ---- Registrazione avanzata: schede di analisi (heat map, play-by-play, confronto, esportazione) dentro la vista «Avanzate» ----
   Solo disegno: i numeri vengono da 27b e 27d. Ogni scheda si apre con il tasto di sempre (OPEN) e compare solo se c'è almeno un possesso tracciato; le partite semplici non cambiano.
   Le tre cose che non si fanno apposta: nessun indice composto, nessun valore senza il suo campione, nessuna posizione inventata (un evento senza posizione non è sulla mappa e il totale lo dice). */
import {bestOf, bst} from './27-statistiche-avanzate.js';
import {S, UI} from './00a-stato.js';
import {dec, esc} from './01-util.js';
import {KL, nm, nPl} from './05-helper-partita.js';
import {TRK_YL, trkFld} from './27a-avanzata-modello.js';
import {trkAnOri} from './05a-avanzata-stato.js';
import {stats} from './07-statistiche.js';
import {bars} from './12a-componenti-dati.js';
import {OPEN} from './26-filtri.js';
import {CHD} from './30-icone-navigazione.js';
import {trkGeom, trkZoneLabels} from './33a-avanzata-campo.js';
import {trkAny, trkStatAll} from './27b-avanzata-statistiche.js';
import {TRK_EFFMIN, TRK_HF, TRK_HKA, TRK_HKF, TRK_HKD, TRK_HKP, TRK_HKL, trkCmp, trkHeat, trkHkFix, trkHkFor, trkPlay, trkSoft} from './27d-avanzata-analisi.js';
import {TRK_EXP, TRK_EXPL} from './27g-avanzata-esporta.js';

const aHd = (k, t) => `<button class='hdb' data-a='open' data-v='${k}' aria-expanded="${!!OPEN[k]}"><span>${t}</span>${CHD}</button>`;
const aPc = v => v == null ? '–' : Math.round(v * 100) + '%';
const ANCP_N = 4;

/* ---- heat map ---- */
/* la densità è a LIVELLI netti (5 gradini, il più alto è il colore pieno): così si vedono i bordi delle zone dove succedono le cose; sopra ci sono i numeri esatti dei riquadri con almeno 2 eventi.
   Le frecce (lanci, huck) sono arancioni solo per errore di lancio o difesa avversaria, non per un errore di ricezione; i pull sono pallini nel punto preciso. */
export const HM_TH = [0.12, 0.3, 0.5, 0.72, 0.9], HM_OP = [0.34, 0.5, 0.68, 0.85, 1];   /* soglie (rispetto al massimo) e opacità dei 5 livelli */
export function anHeatHtml(gl, P, rows) {
  const A = UI.AN, o = trkAnOri(UI.T.o), who = A.hw && P[A.hw] ? A.hw : null, hk = trkHkFix(A.hk, who), fl = TRK_HKF.includes(hk) && TRK_HF.includes(A.hf) ? A.hf : 'all', h = trkHeat(gl, {k: hk, who, nx: hk === 'eff' ? 8 : 16, ny: hk === 'eff' ? 4 : 8, fl}), G = trkGeom(gl[0], o);   /* l'efficienza usa zone più grandi (8 × 4): servono abbastanza lanci per ogni zona */
  const arrowTo = hk === 'to' && h.arrows.length > 0;   /* turnover con almeno una freccia: si disegnano le frecce (e un pallino dove si sa solo dove è finito il disco), niente zone colorate */
  const arrow = TRK_HKA.includes(hk) || arrowTo, point = TRK_HKP.includes(hk);
  const eff = hk === 'eff', exact = A.hv === 'p' && !arrow && !point && !eff;   /* «Punti»: ogni evento è un pallino nel suo punto esatto, niente sfumatura */
  const FN = 96, FM = 48, hs = arrow || point || exact || eff || !h.n ? null : trkSoft(trkHeat(gl, {k: hk, who, nx: FN, ny: FM}).cells, trkFld(gl[0]).L, trkFld(gl[0]).W, Math.min(2.6, 1.2 + 0.3 * Math.log(Math.max(h.n, 1))));   /* griglia fine (circa 1 m) e macchie strette: 1,9 m con 10 eventi, 2,6 m al massimo (prima 3–6 m); più eventi = macchie un po' più larghe, senza diventare un mosaico */
  let cs = '', nums = '', dots = '', ef = '';
  /* un solo <path> per livello invece di centinaia di <rect> (la pagina resta leggera e fra riquadri vicini non si vedono righe) */
  if (hs) {
    const lv = HM_TH.map(() => '');
    hs.cells.forEach((row, iy) => row.forEach((v, ix) => {
      const r = v / hs.max; let L = -1; HM_TH.forEach((t, k) => { if (r >= t) L = k; }); if (L < 0) return;
      const a = G.P(ix / FN * 1000, iy / FM * 1000), b = G.P((ix + 1) / FN * 1000, (iy + 1) / FM * 1000), x = Math.min(a[0], b[0]) - .05, y = Math.min(a[1], b[1]) - .05, w = Math.abs(b[0] - a[0]) + .1, hh = Math.abs(b[1] - a[1]) + .1;
      lv[L] += `M${G.n1(x)} ${G.n1(y)}h${G.n1(w)}v${G.n1(hh)}h-${G.n1(w)}z`;
    }));
    lv.forEach((d, i) => { if (d) cs += `<path class="hm" fill-opacity="${HM_OP[i]}" d="${d}"/>`; });
  }
  h.dots.forEach(c => { dots += G.dot(c, 'hpd', 1.1); });
  if (exact) h.pts.forEach(c => { dots += G.dot(c, 'hpt', 0.9); });
  const EX = h.cells[0].length, EY = h.cells.length, effMin = who ? 1 : TRK_EFFMIN;   /* squadra: percentuale con almeno 4 lanci nella zona; un giocatore (pochi lanci in tutto): da 1 lancio, con il numero di lanci scritto sotto */
  if (eff) h.cells.forEach((row, iy) => row.forEach((c, ix) => {   /* efficienza: % di lanci riusciti per zona di partenza, solo con campione sufficiente; il colore non è l'unica informazione: c'è sempre il numero */
    if (!c) return;
    const a = G.P(ix / EX * 1000, iy / EY * 1000), b = G.P((ix + 1) / EX * 1000, (iy + 1) / EY * 1000), x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]), w = Math.abs(b[0] - a[0]), hh = Math.abs(b[1] - a[1]), cx = G.n1(x + w / 2), cy = G.n1(y + hh / 2);
    if (c < effMin) { nums += `<text class="ht hen" x="${cx}" y="${cy}">${c}</text>`; return; }
    const p = Math.round(h.ok[iy][ix] / c * 100);
    ef += `<rect class="hef hef${p >= 90 ? 3 : p >= 80 ? 2 : p >= 60 ? 1 : 0}" x="${G.n1(x)}" y="${G.n1(y)}" width="${G.n1(w)}" height="${G.n1(hh)}"/>`;
    nums += who ? `<text class="ht hep" x="${cx}" y="${G.n1(+cy - 1.1)}">${p}%</text><text class="ht hen hec" x="${cx}" y="${G.n1(+cy + 1.6)}">${c} ${c === 1 ? 'lancio' : 'lanci'}</text>` : `<text class="ht hep" x="${cx}" y="${cy}">${p}%</text>`;   /* un giocatore ha pochi lanci: ogni zona ha la percentuale e sotto quanti lanci sono */
  }));
  if (arrowTo) h.lone.forEach(c => { dots += G.dot(c, 'fdd', 1.1); });
  if (!exact && !eff && !arrowTo) h.cells.forEach((row, iy) => row.forEach((c, ix) => {
    if (c < 2) return;
    const a = G.P(ix / 16 * 1000, iy / 8 * 1000), b = G.P((ix + 1) / 16 * 1000, (iy + 1) / 8 * 1000);
    nums += `<text class="ht" x="${G.n1((a[0] + b[0]) / 2)}" y="${G.n1((a[1] + b[1]) / 2)}">${c}</text>`;
  }));
  let ar = '';
  /* errore di lancio = freccia arancione (senza pallino); lancio droppato o intercettato = freccia bianca col pallino arancione dove è finito il disco; riusciti bianchi. Gli errori di lancio stanno sopra. */
  h.arrows.slice().sort((a, b) => a.bad - b.bad).forEach(r => { ar += G.line(r.s[0], r.s[1], r.e[0], r.e[1], r.bad ? 'fp fpa fto' : 'fp fpa', 1) + G.dot(r.s, 'fds', 0.7) + (r.dot ? G.dot(r.e, 'fdd', 1.1) : ''); });
  const kinds = trkHkFor(who).map(k => `<button class="chip hk-${k} ${hk === k ? 'on' : 'alt'}" data-a="an_hk" data-v="${k}" aria-pressed="${hk === k}"><i class="hkd"></i>${TRK_HKL[k]}</button>`).join('');
  const ids = Object.keys(P).filter(id => P[id].mp > 0 || P[id].lt > 0), pl = [`<button class="chip ${who ? 'alt' : 'on'}" data-a="an_hw" data-v="" aria-pressed="${!who}">Squadra</button>`].concat(ids.map(id => `<button class="chip ${who === id ? 'on' : 'alt'}" data-a="an_hw" data-v="${esc(id)}" aria-pressed="${who === id}">${esc(nm(id))}</button>`)).join('');
  const z = h.zones, n = h.n;
  const what = eff ? 'lanci con la partenza' : hk === 'ass' ? 'assist con partenza e arrivo' : arrowTo ? 'turnover con la posizione' : arrow ? (hk === 'hk' ? 'huck con partenza e arrivo' : 'lanci con partenza e arrivo') + (fl === 'ko' ? ' (solo non riusciti)' : fl === 'ok' ? ' (solo riusciti)' : '') : point ? 'pull con posizione' : 'eventi con posizione', sum = `${TRK_HKL[hk]}${who ? ' di ' + nm(who) : ''}: ${n} ${what} su ${h.tot}`;
  const pc = v => Math.round(v / n * 100);
  const zs = !arrow && !point && n ? `End zone dove segniamo ${pc(z.att)}%, zona centrale ${pc(z.mid)}%, end zone che difendiamo ${pc(z.dif)}%` : '';
  const zbar = zs ? `<div class="zb" role="img" aria-label="${esc(zs)}"><i class="zd" style="flex:${z.dif}"></i><i class="zm" style="flex:${z.mid}"></i><i class="za" style="flex:${z.att}"></i></div>
    <div class="zbl"><span>Difendiamo <b>${aPc(z.dif / n)}</b></span><span>Centro <b>${aPc(z.mid / n)}</b></span><span>Segniamo <b>${aPc(z.att / n)}</b></span></div>` : '';
  const lgFail = '<div class="hml"><i class="hla hlb"></i><span class="hlt">errore di lancio</span></div><div class="hml"><i class="hla hld"></i><span class="hlt">lancio droppato o intercettato: il pallino arancione è dove è finito il disco</span></div>';
  const lgEff = '<div class="hefk"><span class="hefi"><i class="hefl hef0"></i>sotto il 60%</span><span class="hefi"><i class="hefl hef1"></i>60–79%</span><span class="hefi"><i class="hefl hef2"></i>80–89%</span><span class="hefi"><i class="hefl hef3"></i>90–100%</span></div><div class="mu fs12">' + (who ? 'Nei riquadri: % di lanci riusciti partiti da quella zona e, sotto, quanti lanci sono: di un giocatore sono pochi, quindi con 1–3 lanci la percentuale dice poco. Non dice dove il lancio arriva.' : 'Nei riquadri: % di lanci riusciti partiti da quella zona. Con meno di ' + TRK_EFFMIN + ' lanci si vede solo il numero (campione troppo piccolo). Non dice dove il lancio arriva.') + '</div>';
  const legend = eff ? (n ? lgEff : '') : hk === 'ass' ? (n ? '<div class="hml"><i class="hla"></i><span class="hlt">assist: dal punto da cui parte il lancio a dove segna chi riceve</span></div>' : '') : arrowTo ? lgFail + (h.lone.length ? '<div class="hml"><i class="hla hld"></i><span class="hlt">pallino arancione senza freccia: si sa solo dove è finito il disco</span></div>' : '') : arrow ? (n ? '<div class="hml"><i class="hla"></i><span class="hlt">lancio riuscito</span></div>' + lgFail : '')
    : point ? (n ? '<div class="hml"><i class="hpdl"></i><span class="hlt">ogni pallino è un pull: il punto preciso dove è finito il disco</span></div>' : '')
    : exact ? (n ? '<div class="hml"><i class="hpt hptl"></i><span class="hlt">ogni pallino è un evento nel suo punto esatto: dove si sovrappongono più pallini il colore è più intenso</span></div>' : '')
    : h.max ? (h.arrows.length ? lgFail : '') + `<div class="hml"><span>meno</span><span class="hms">${HM_OP.map(q => `<i style="opacity:${q}"></i>`).join('')}</span><span>più eventi</span>${h.max >= 2 ? '<span class="mu">Nei riquadri: numero di eventi</span>' : ''}</div>` : '';
  cs = cs ? `<filter id="hmb" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation=".3"/></filter><g filter="url(#hmb)">${cs}</g>` : '';
  /* prima la mappa con ciò che mostra, poi i comandi: cambiando una scelta il risultato resta sotto gli occhi */
  return `<div class="hmk hk-${hk}"><b>${TRK_HKL[hk]}${who ? ' di ' + esc(nm(who)) : ''}</b><div class="mu fs13 mb6">${TRK_HKD[hk]}</div>
  ${G.wrap(cs + ef + nums + dots + ar + trkZoneLabels(G), '', esc(sum) + (zs ? '. ' + esc(zs) : ''))}
  ${legend}${zbar}
  <div class="mu fs13 mt4"><b>${n}</b> ${what} su <b>${h.tot}</b>${n < h.tot ? ' (gli altri non hanno la posizione e non sono sulla mappa)' : ''}. Attacchiamo sempre verso ${o === 'u' ? 'l\'alto' : 'destra'}.</div>
  <div class="mu fs12 mt12">Cosa mostrare</div><div class="chips avy avw hmc">${kinds}</div>
  ${TRK_HKF.includes(hk) ? `<div class="mu fs12 mt6">Quali</div><div class="chips avy avw">${[['all', 'Tutti'], ['ok', 'Riusciti'], ['ko', 'Non riusciti']].map(([v, l]) => `<button class="chip ${fl === v ? 'on' : 'alt'}" data-a="an_hf" data-v="${v}" aria-pressed="${fl === v}">${l}</button>`).join('')}</div>` : ''}
  ${arrow || point || eff ? '' : `<div class="mu fs12 mt6">Come</div><div class="chips avy avw"><button class="chip ${exact ? 'alt' : 'on'}" data-a="an_hv" data-v="z" aria-pressed="${!exact}">Zone</button><button class="chip ${exact ? 'on' : 'alt'}" data-a="an_hv" data-v="p" aria-pressed="${exact}">Punti esatti</button></div>`}
  <div class="mu fs12 mt6">Di chi</div><div class="chips avy avw">${pl}</div></div>`;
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
/* nome corto per i cartellini sul campo: numero maglia o prima parola */
/* nei grafici: solo il numero di maglia (i nomi lunghi non ci stanno); senza numero, il primo nome */
const short = id => { const t = String(nm(id)), m = t.match(/^#?(\d+)\s*(.*)$/); return esc(m ? '#' + m[1] : t.split(' ')[0]); };
const mmss = d => d == null ? '' : Math.floor(d / 60) + ':' + String(d % 60).padStart(2, '0');
export function anPlayHtml(g) {
  const A = UI.AN, pts = g.points.concat(g.cur ? [g.cur] : []);
  if (!pts.length) return '';
  if (A.pi >= pts.length) A.pi = pts.length - 1;
  const list = pts.map((p, i) => { const pl = trkPlay(g, i), r = pl.end === 'goal' ? 'win' : pl.end === 'them' ? 'lose' : 'open'; return `<button class="chip pbm ${A.pi === i ? 'on' : 'alt'}" data-a="an_pp" data-v="${i}" aria-pressed="${A.pi === i}"><i class="pbd ${r}"></i>Meta ${i + 1}${pl.after ? ' · ' + pl.after[0] + '–' + pl.after[1] : ''}${pl.tr ? '' : ' ·'}</button>`; }).join('');
  const m = trkPlay(g, A.pi), N = m.steps.length, st = Math.max(0, Math.min(A.st, N)), G = trkGeom(g, trkAnOri(UI.T.o));
  let s = trkZoneLabels(G), cur = null;
  m.steps.slice(0, st).forEach((x, i) => {
    const isCur = i === st - 1, c = isCur ? ' fcur' : ' fold', num = i + 1;
    if (x.t === 'ps' || (x.t === 'to' && x.k !== 's') || (x.t === 'goal' && x.f)) {
      if (x.s && x.e) s += G.line(x.s[0], x.s[1], x.e[0], x.e[1], (x.t === 'to' && x.err === 't' && x.k !== 'd' && x.k !== 'i' ? 'fp fto' : 'fp') + c, 1);   /* arancione solo per un errore di lancio; drop, intercetto e grande difesa avversaria sono lanci giusti non riusciti: bianchi (il turnover è già il tondo arancione in fondo) */
      if (x.e) { s += G.badge(x.e, num, (x.t === 'goal' ? 'bg' : x.t === 'to' ? 'bt' : '') + (isCur ? ' cur' : '')); if (isCur) cur = x; }
    } else if (x.at) { s += G.badge(x.at, num, (x.t === 'def' || x.t === 'opp' ? 'bd' : x.t === 'goal' ? 'bg' : 'bs') + (isCur ? ' cur' : '')); if (isCur) cur = x; }
  });
  /* cartellini col nome, solo sul passo corrente */
  if (cur) {
    if (cur.t === 'ps' || cur.t === 'to' || cur.t === 'goal') {
      if (cur.s && cur.f && cur.f !== 'unk' && cur.f !== 'team') s += G.pill(cur.s, short(cur.f), 'fpf', 0, -3.4);
      const who = cur.t === 'goal' ? cur.p : cur.r || cur.p;
      if (cur.e && who && who !== 'unk' && who !== 'team') s += G.pill(cur.e, short(who), 'fpr', 0, 3.4);
    } else if (cur.at && cur.p && cur.p !== 'unk') s += G.pill(cur.at, short(cur.p), 'fpr', 0, 3.4);
  }
  let rows = '', lastQ = null;
  m.steps.forEach((x, i) => {
    const key = x.poss < 0 ? 'in' : x.poss;
    if (key !== lastQ) { lastQ = key; rows += `<div class="pbg">${key === 'in' ? 'Inizio meta' : (x.pdi === 'us' ? '🥏 Noi col disco' : '🛡 Disco avversario') + ' · possesso ' + (x.poss + 1)}</div>`; }
    const k = x.t === 'ps' ? 'ps' : x.t === 'to' ? 'to' : x.t === 'goal' ? 'goal' : x.t === 'def' || x.t === 'opp' ? 'def' : x.t === 'them' ? 'them' : 'pull', tm = mmss(x.d);
    rows += `<button class="pt pbr t-${k}${i === st - 1 ? ' pbcur' : ''}${i >= st ? ' pbfut' : ''}" data-a="an_pj" data-v="${i}"${i === st - 1 ? ' aria-current="step"' : ''}><span class="pbn">${i + 1}</span><span class="pbx">${stepText(x)}</span>${tm ? `<span class="pbt mu">${tm}</span>` : ''}</button>`;
  });
  const score = `Prima della meta ${m.before[0]}–${m.before[1]}${m.after ? ' · dopo ' + m.after[0] + '–' + m.after[1] : ' · meta in corso'}`;
  const bt = (v, l, why, dis) => `<button data-a="an_ps" data-v="${v}" aria-label="${why}"${dis ? ' disabled' : ''}>${l}</button>`;
  return `<div class="chips avy avw">${list}</div><div class="pbh"><span class="pill ${m.type === 'O' ? 'us' : 'them'}">${m.type === 'O' ? '🏃 Attacco' : '🛡 Difesa'}</span><span class="mu">${score}${m.tr ? '' : ' · meta registrata in modo semplice: niente posizioni'}</span></div>
  ${G.wrap(s, '', 'Ricostruzione della meta ' + (A.pi + 1) + ': passo ' + st + ' di ' + N)}
  <div class="pbp" role="progressbar" aria-valuemin="0" aria-valuemax="${N}" aria-valuenow="${st}"><i style="width:${N ? Math.round(st / N * 100) : 0}%"></i></div>
  <div class="row mt6 pbc">${bt('r', '⏮', 'Dall\'inizio', st === 0)}${bt('b', '◀', 'Passo indietro', st === 0)}${bt('n', '▶', 'Passo avanti', st >= N)}${bt('e', '⏭', 'Alla fine', st >= N)}<button data-a="an_pl" aria-pressed="${!!A.play}">${A.play ? '⏸ Pausa' : '⏵ Riproduci'}</button></div>
  <div class="mu fs13 mt4">Passo ${st} di ${N}. Tocca un passo dell'elenco per vederlo. Se manca la posizione, il passo non è disegnato.</div><div class="mt6 pbl">${rows}</div>`;
}

/* ---- confronto fra giocatori ---- */
/* un valore del confronto, scritto come nel resto dell'app: frequenze ogni 10 mete, percentuali, metri */
const cmpVal = (r, v) => v == null ? '–' : r.kind === 'pct' ? aPc(v) : r.kind === 'avg' ? dec(v, 1) + ' m' : dec(v * 10, 1);
const viewTog = mode => `<div class="row segc mt8"><button data-a="an_cm" data-v="b" class="${mode === 'b' ? 'on' : ''}" aria-pressed="${mode === 'b'}">Barre</button><button data-a="an_cm" data-v="r" class="${mode === 'r' ? 'on' : ''}" aria-pressed="${mode === 'r'}">Radar</button></div>`;
const viewCur = () => UI.AN.cm === 'r' ? 'r' : 'b';
export function anCompareHtml(rows, P) {
  const A = UI.AN, ids = rows.filter(r => r.pt > 0).map(r => r.id), sel = A.cp.filter(id => ids.includes(id));   /* tutti quelli che hanno giocato: chi non ha passaggi registrati ha comunque goal, assist, difese e turnover */
  const chips = ids.map(id => `<button class="chip ${sel.includes(id) ? 'on' : 'alt'}" data-a="an_cp" data-v="${esc(id)}" aria-pressed="${sel.includes(id)}">${esc(nm(id))}</button>`).join('');
  const hd = `<div class="card"><b>Chi vuoi confrontare?</b><div class="mu mb6">${sel.length > 1 ? sel.length + ' di ' + ANCP_N + ' scelti' : sel.length ? 'Scegline almeno un altro, fino a ' + ANCP_N : 'Scegli da 2 a ' + ANCP_N + ' giocatori'}</div><div class="chips avy avw">${chips}</div></div>`;
  if (sel.length < 2) return hd;
  const R = trkCmp(rows, P, sel), mode = viewCur();
  if (mode === 'r') return `${hd}${viewTog(mode)}<div class="card">${anRadar(R, sel, rows)}</div>`;
  const small = (r, x) => r.kind === 'per' ? 'in ' + nPl(x.den, 'meta', 'mete') : r.kind === 'pct' ? x.num + ' su ' + x.den : 'in ' + nPl(x.den, 'lancio', 'lanci');
  const groups = R.filter(r => ['g', 'a', 'df', 'to'].includes(r.k) || r.vals.some(x => x.v)).map(r => { const mx = Math.max(0, ...r.vals.map(x => x.v || 0));
    return `<div class="bgr"><b class="bgt">${r.label}${r.k === 'to' ? ' <small class="mu">meno è meglio</small>' : ''}</b>${bars(r.vals.map((x, i) => ({l: esc(nm(sel[i])), v: cmpVal(r, x.v), s: x.den > 0 ? small(r, x) : 'nessun dato', f: mx > 0 && x.v != null ? Math.max(0, x.v) / mx : 0})))}</div>`; }).join('');
  return `${hd}${viewTog(mode)}<div class="card">${groups}</div><div class="mu fs12 hint">In ogni gruppo la barra piena è il valore più alto fra i giocatori scelti.</div>`;
}
const ANLOW = 5;   /* sotto questo numero di mete i valori «per meta» sono segnalati come poco affidabili */
function anRadar(R, sel, rows) {
  const axes = R.filter(r => ['g', 'a', 'df', 'to', 'tc', 'cmp'].includes(r.k) && r.vals.some(x => x.v != null)), n = axes.length, cx = 50, cy = 50, rad = 34;
  const pt = (i, f) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * rad * f, cy + Math.sin(a) * rad * f]; };
  const mx = axes.map(r => Math.max(0, ...r.vals.map(x => x.v || 0)));
  let s = [0.5, 1].map(f => `<polygon class="rg" points="${axes.map((_, i) => pt(i, f).map(v => v.toFixed(1)).join(',')).join(' ')}"/>`).join('');
  s += axes.map((r, i) => { const p = pt(i, 1), q = pt(i, 1.2); return `<line class="rg" x1="50" y1="50" x2="${p[0].toFixed(1)}" y2="${p[1].toFixed(1)}"/><text class="rl" x="${q[0].toFixed(1)}" y="${q[1].toFixed(1)}">${esc(r.label.replace(' ogni 10 mete', '').replace('Lanci completati', 'Compl.').replace(/ \(.*\)/, ''))}</text>`; }).join('');
  sel.forEach((id, j) => { s += `<polygon class="rp rp${j}" points="${axes.map((r, i) => pt(i, mx[i] > 0 && r.vals[j].v != null ? r.vals[j].v / mx[i] : 0).map(v => v.toFixed(1)).join(',')).join(' ')}"/>`; });
  /* dato mancante ≠ zero: il punto resta al centro ma l'asse porta «n.d.» (e la nota lo dice), così non si legge come «ha fatto 0» */
  const nd = []; sel.forEach((id, j) => axes.forEach((r, i) => { if (r.vals[j].v == null) { const q = pt(i, 0.3 + j * 0.16); s += `<text class="rnd rk${j}" x="${q[0].toFixed(1)}" y="${q[1].toFixed(1)}">n.d.</text>`; nd.push(nm(id) + ' (' + r.label.replace(/ \(.*\)/, '') + ')'); } }));
  const low = sel.filter(id => ((rows || []).find(x => x.id === id) || {pt: 0}).pt < ANLOW).map(nm);
  const leg = sel.map((id, j) => `<span class="rk rk${j}">■</span> ${esc(nm(id))}`).join(' · ');   /* numero e nome */
  return `<svg class="radar" viewBox="0 0 100 100" role="img" aria-label="Radar di confronto: ogni asse va da 0 al valore massimo fra i giocatori scelti${nd.length ? '. Dove manca il dato l\'asse porta n.d. e non vale zero' : ''}">${s}</svg><div class="mu fs13">${leg}</div><div class="mu fs13 mt4">Ogni asse va da 0 al valore più alto fra i giocatori scelti.${axes.some(r => r.k === 'to') ? ' Sul turnover meno è meglio.' : ''} Valori e casi in «Barre».</div>${nd.length ? `<div class="mu fs13 mt4">n.d. = dato non disponibile (non è zero): ${esc(nd.join(', '))}.</div>` : ''}${low.length ? `<div class="mu fs13 mt4">Pochi dati: ${esc(low.join(', '))} ${low.length === 1 ? 'ha' : 'hanno'} meno di ${ANLOW} mete; i valori possono cambiare molto.</div>` : ''}`;
}

/* ---- radar del singolo giocatore, rispetto ai compagni (scheda del giocatore) ----
   b = la partita (anche filtrata) oppure le statistiche generali (b.gm): i compagni sono i giocatori che hanno giocato almeno una meta lì dentro. Ogni asse va da 0 al valore più alto fra i compagni
   (è una scala, non un voto); la linea tratteggiata è la media degli altri compagni. Si tengono solo le categorie su cui qualcuno ha un dato; con meno di 3 categorie o meno di 2 giocatori non si disegna. */
const RAX = ['g', 'a', 'df', 'to', 'tc', 'cmp', 'adv'], RSH = {g: 'Goal', a: 'Assist', df: 'Difese', to: 'Turnover', tc: 'Tocchi', cmp: 'Compl.', adv: 'Avanz.'};   /* il turnover viene da tutte le partite (anche in semplice); la presa è nel confronto fra giocatori */
const RLB = {g: 'Goal ogni 10 mete', a: 'Assist ogni 10 mete', df: 'Difese ogni 10 mete', to: 'Turnover ogni 10 mete (meno è meglio)', tc: 'Tocchi ogni 10 mete', cmp: 'Lanci completati', adv: 'Avanzamento medio'};
export function anPlayerRadar(id, b) {
  const all = stats(b), every = all.filter(r => r.pt > 0), RN = {H: 'Handler', C: 'Cutter'};
  const roleOf = x => { const z = (b.roster || []).find(q => q.id === x), y = S.roster.find(q => q.id === x); return (z && z.role) || (y && y.role) || null; };   /* H / C, se indicato */
  const mine0 = roleOf(id), same = mine0 ? every.filter(r => roleOf(r.id) === mine0) : [], canRole = same.length >= 2 && same.length < every.length && every.some(r => r.id === id);
  const byRole = canRole && UI.AN.rr === 1, rows = byRole ? same : every, ids = rows.map(r => r.id), me = ids.indexOf(id);
  if (rows.length < 2 || me < 0) return '';
  const P = trkStatAll((b.gm || [b]).filter(g => g.points.length || g.cur)).P;
  const axes = trkCmp(all, P, ids).filter(r => RAX.includes(r.k)).map(r => {
    const vs = r.vals.map(x => x.v), known = vs.filter(v => v != null), mx = Math.max(0, ...known), mine = vs[me], oth = vs.filter((v, i) => i !== me && v != null);
    return {r, mine, mx, avg: oth.length ? oth.reduce((a, c) => a + c, 0) / oth.length : null, rank: mine == null ? null : 1 + known.filter(v => r.k === 'to' ? v < mine : v > mine).length, n: known.length};   /* sul turnover il 1° posto è chi ne fa meno */
  }).filter(a => a.mx > 0);
  if (!axes.length) return '';
  const where = b.gm ? 'nelle partite incluse' : 'in questa partita', mode = axes.length < 3 ? 'b' : viewCur();   /* con meno di tre voci un radar non dice niente: restano le barre */
  const mm = every.find(r => r.id === id) || {pt: 0}, tog = (axes.length < 3 ? '' : viewTog(mode)) + (canRole ? `<div class="row segc mt8"><button data-a="an_rr" data-v="0" class="${byRole ? '' : 'on'}" aria-pressed="${!byRole}">Tutti i compagni</button><button data-a="an_rr" data-v="1" class="${byRole ? 'on' : ''}" aria-pressed="${!!(byRole)}">Solo ${RN[mine0] || mine0}</button></div>` : '');
  const low = mm.pt < ANLOW ? `<div class="mu fs12 mt8">Pochi dati: ${nPl(mm.pt, 'meta', 'mete')} (meno di ${ANLOW}). Con una meta in più i valori possono cambiare molto.</div>` : '';
  const who = `${byRole ? 'dei compagni dello stesso ruolo (' + (RN[mine0] || mine0) + ')' : 'dei compagni'} ${where}`;
  if (mode === 'b') return `<h2>Rispetto ai compagni</h2><div class="card">${tog}<div class="${tog ? 'mt12' : ''}">${bars(axes.map(a => ({l: RLB[a.r.k], v: a.mine == null ? 'n.d.' : cmpVal(a.r, a.mine), s: a.mine == null ? 'nessun dato' : a.rank + '° su ' + a.n + (a.avg == null ? '' : ' · media ' + cmpVal(a.r, a.avg)), f: Math.max(0, a.mine || 0) / a.mx, m: a.avg == null ? null : Math.max(0, a.avg) / a.mx})))}</div><div class="mu fs12 mt8">La tacca è la media ${who}, su ${nPl(rows.length, 'giocatore', 'giocatori')} con almeno una meta. La barra piena è il valore più alto.</div>${low}</div>`;
  const n = axes.length, cx = 50, cy = 50, rad = 32, pt = (i, f) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * rad * f, cy + Math.sin(a) * rad * f]; };
  const poly = (f, cls) => `<polygon class="${cls}" points="${axes.map((a, i) => pt(i, f(a)).map(v => v.toFixed(1)).join(',')).join(' ')}"/>`;
  let s = [0.5, 1].map(f => `<polygon class="rg" points="${axes.map((_, i) => pt(i, f).map(v => v.toFixed(1)).join(',')).join(' ')}"/>`).join('');
  s += axes.map((a, i) => { const p = pt(i, 1), q = pt(i, 1.24); return `<line class="rg" x1="50" y1="50" x2="${p[0].toFixed(1)}" y2="${p[1].toFixed(1)}"/><text class="rl" x="${q[0].toFixed(1)}" y="${q[1].toFixed(1)}">${RSH[a.r.k]}</text>`; }).join('');
  s += poly(a => a.avg == null ? 0 : Math.max(0, a.avg) / a.mx, 'rpa') + poly(a => a.mine == null ? 0 : Math.max(0, a.mine) / a.mx, 'rp rp0');
  /* dato mancante ≠ zero: il punto resta al centro ma l'asse porta «n.d.» (e la nota lo dice) */
  const nd = axes.filter(a => a.mine == null); axes.forEach((a, i) => { if (a.mine == null) { const q = pt(i, 0.3); s += `<text class="rnd rk0" x="${q[0].toFixed(1)}" y="${q[1].toFixed(1)}">n.d.</text>`; } });
  const tr = axes.map(a => `<tr><td>${RLB[a.r.k]}</td><td>${!low && bestOf(a.mine, a.avg, a.r.k === 'to' ? -1 : 1) === 0 ? bst(cmpVal(a.r, a.mine)) : `<b>${cmpVal(a.r, a.mine)}</b>`}</td><td class="mu">${cmpVal(a.r, a.avg)}</td><td class="mu">${a.rank == null ? '–' : a.rank + '° su ' + a.n}</td></tr>`).join('');
  const notes = (nd.length ? `<div class="mu fs13 mt4">n.d. = dato non disponibile (non è zero): ${nd.map(a => RLB[a.r.k].replace(/ \(.*\)/, '')).join(', ')}.</div>` : '') + low;
  return `<h2>Rispetto ai compagni</h2><div class="card">${tog}<div class="mu fs13 mb6 mt8">Il giocatore (pieno) e la media ${who} (tratteggio), su ${nPl(rows.length,'giocatore','giocatori')} con almeno una meta. Ogni asse va da 0 al valore più alto dei compagni.${axes.some(a => a.r.k === 'to') ? ' Sul turnover (quelli fatti dal giocatore) meno è meglio.' : ''}</div>
  <svg class="radar" viewBox="0 0 100 100" role="img" aria-label="Radar del giocatore rispetto ai compagni ${where}">${s}</svg>
  <div class="mu fs13 tc"><span class="rk0">■</span> ${esc(nm(id))} · <span class="rka">┄</span> media dei compagni</div>
  <div class="wrap mt6"><table class="cmp rdt"><tr><th></th><th>Valore</th><th>Compagni</th><th>Posto</th></tr>${tr}</table></div><div class="mu fs12 mt6">${low ? '' : 'In verde dove fa meglio della media dei compagni.'}</div>${notes}</div>`;
}

/* ---- esportazioni: un file per tocco (il foglio di condivisione di iPhone vuole il gesto dell'utente) ---- */
export function anExpHtml() {
  const sp = UI.AN.sp === ',' ? ',' : ';';
  return `<div class="mu mb6">Si esporta ciò che stai guardando (partite, periodo e contesto scelti). Per il backup completo usa Impostazioni.</div>
  <div class="mu">Formato dei numeri:</div><div class="row segc"><button data-a="an_sp" data-v=";" class="${sp === ';' ? 'on' : ''}" aria-pressed="${!!(sp === ';')}">Excel italiano (;)</button><button data-a="an_sp" data-v="," class="${sp === ',' ? 'on' : ''}" aria-pressed="${!!(sp === ',')}">Internazionale (,)</button></div>
  <div class="grid mt8">${TRK_EXP.map(k => `<button data-a="an_ex" data-v="${k}">⬇ ${TRK_EXPL[k]}</button>`).join('')}</div>`;
}
/* i file con i dati delle analisi stanno nella sezione «Esporta» (vedi expCard in 12-vista-statistiche.js); b come per anMapsHtml; '' se non c'è nessun possesso tracciato */
export function anExpSection(b) {
  if (!b || !trkAny(b.gm || [b])) return '';
  return `<div class="mt12"><b>Dati per analisi (Excel, JSON)</b></div>${anExpHtml()}`;
}
/* mappe e sequenze: servono i passaggi registrati */
export function anMapsHtml(b) {
  const gl = (b.gm || [b]).filter(g => g.points.length || g.cur);
  if (!trkAny(gl)) return '';
  const single = !b.gm && S.gid && b.id === S.gid;
  return `<h2>Sul campo</h2>
  <div class="card swc">${aHd('anhm', '🔥 Heat map')}${OPEN.anhm ? `<div class="mt8">${anHeatHtml(gl, trkStatAll(gl).P, stats(b))}</div>` : ''}</div>
  ${single ? `<div class="card swc">${aHd('anpb', '▶ Play-by-play')}${OPEN.anpb ? `<div class="mt8">${anPlayHtml(b)}</div>` : ''}</div>` : ''}`;
}
/* confronto fra giocatori: funziona con ogni partita (i tocchi compaiono solo dove ci sono passaggi registrati) */
export function anCmpHtml(b) {
  const gl = (b.gm || [b]).filter(g => g.points.length || g.cur), rows = stats(b);
  return rows.filter(r => r.pt > 0).length < 2 ? '<div class="card mu">Il confronto compare quando almeno due giocatori hanno giocato una meta.</div>' : anCompareHtml(rows, trkStatAll(gl).P);
}
