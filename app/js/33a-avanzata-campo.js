/* ---- Registrazione avanzata: campo interattivo (SVG) e scheda «Passaggi» della meta in corso ----
   Solo disegno: le azioni (av_*) stanno in 33b-avanzata-azioni.js, lo stato in 05a-avanzata-stato.js, i dati in 27a-avanzata-modello.js.
   Il campo è disegnato in METRI (unità del viewBox = metri veri, dalle misure della partita), così un tocco si converte in coordinate senza deformazioni.
   Colori e tratti sono classi CSS (css/13-avanzata.css): niente colori nel codice, tema chiaro e scuro dal CSS. */
import {esc, offA} from './01-util.js';
import {byNum, locked, nm} from './05-helper-partita.js';
import {trkHold, trkPend} from './05a-avanzata-stato.js';
import {TRK_MAX, TRK_TIPI, TRK_YL, trkFld, trkHuckM, trkMode, trkScr, trkThrows, trkZona} from './27a-avanzata-modello.js';

const n1 = v => String(Math.round(v * 10) / 10);
/* il campo disegnato in metri, per qualunque orientamento: funzioni per i punti (P), le forme e il contenitore SVG; usato dal campo dal vivo e dalle analisi (heatmap, play-by-play) */
export function trkGeom(g, o) {
  const f = trkFld(g), hz = o === 'r' || o === 'l', vw = hz ? f.L : f.W, vh = hz ? f.W : f.L, z = f.Z / f.L * TRK_MAX;
  const P = (x, y) => { const s = trkScr(o, x, y); return [s[0] * vw, s[1] * vh]; };
  const box = (x0, x1, cls) => { const a = P(x0, 0), b = P(x1, TRK_MAX); return `<rect class="${cls}" x="${n1(Math.min(a[0], b[0]))}" y="${n1(Math.min(a[1], b[1]))}" width="${n1(Math.abs(b[0] - a[0]))}" height="${n1(Math.abs(b[1] - a[1]))}"/>`; };
  /* una freccia ha sotto un bordo scuro (si legge sia sull'erba chiara sia su quella scura) */
  const line = (x0, y0, x1, y1, cls, mk) => { const a = P(x0, y0), b = P(x1, y1), d = `x1="${n1(a[0])}" y1="${n1(a[1])}" x2="${n1(b[0])}" y2="${n1(b[1])}"`; return (mk && /\bfp\b/.test(cls) ? `<line class="fpc" ${d}/>` : '') + `<line class="${cls}" ${d}${mk ? ` marker-end="url(#${/\bfto\b/.test(cls) ? 'fao' : 'fah'})"` : ''}/>`; };
  const dot = (p, cls, r) => { const a = P(p[0], p[1]); return `<circle class="${cls}" cx="${n1(a[0])}" cy="${n1(a[1])}" r="${r}"/>`; };
  /* il disco: cerchio bianco con anello, e un'ombra */
  const disc = (p, r) => { const a = P(p[0], p[1]), x = n1(a[0]), y = n1(a[1]); return `<circle class="fdsh" cx="${x}" cy="${n1(a[1] + r * 0.28)}" r="${r}"/><circle class="fdk" cx="${x}" cy="${y}" r="${r}"/><circle class="fdi" cx="${x}" cy="${y}" r="${n1(r * 0.55)}"/>`; };
  /* mirino: il punto toccato sul campo */
  const cross = (p, cls, r) => { const a = P(p[0], p[1]), x = a[0], y = a[1], k = r * 1.7; return `<g class="${cls}"><circle cx="${n1(x)}" cy="${n1(y)}" r="${r}"/><path d="M${n1(x - k)} ${n1(y)}H${n1(x + k)}M${n1(x)} ${n1(y - k)}V${n1(y + k)}"/></g>`; };
  /* cartellino con un nome corto, accanto a un punto (offset in metri sullo schermo) */
  const pill = (p, txt, cls, dx, dy) => { const a = P(p[0], p[1]), fs = 2.5, w = Math.max(5, txt.length * fs * 0.6 + 2.2), x = Math.max(w / 2 + .3, Math.min(vw - w / 2 - .3, a[0] + (dx || 0))), y = Math.max(2.2, Math.min(vh - 2.2, a[1] + (dy || 0))); return `<g class="fpl ${cls || ''}"><rect x="${n1(x - w / 2)}" y="${n1(y - 1.6)}" width="${n1(w)}" height="3.2" rx="1.6"/><text x="${n1(x)}" y="${n1(y)}" font-size="${fs}">${txt}</text></g>`; };
  /* numero in un tondo, su un punto (i passi del play-by-play) */
  const badge = (p, txt, cls) => { const a = P(p[0], p[1]); return `<g class="fbd ${cls || ''}"><circle cx="${n1(a[0])}" cy="${n1(a[1])}" r="1.5"/><text x="${n1(a[0])}" y="${n1(a[1])}" font-size="1.9">${txt}</text></g>`; };
  /* erba a fasce, end zone, linee di meta, linea di metà campo tratteggiata, frecce lievi nel verso dell'attacco e bordo */
  const nS = Math.max(2, Math.round((f.L - 2 * f.Z) / 10)), sw = (TRK_MAX - 2 * z) / nS;
  let stripes = ''; for (let i = 1; i < nS; i += 2) stripes += box(z + i * sw, z + (i + 1) * sw, 'fgr');
  const kx = 2 / f.L * TRK_MAX, ky = 2 / f.W * TRK_MAX, chev = [0.36, 0.5, 0.64].map(t => { const x = z + (TRK_MAX - 2 * z) * t, a = P(x - kx, 500 - ky), b = P(x, 500), c = P(x - kx, 500 + ky); return `<polyline class="fch" points="${n1(a[0])},${n1(a[1])} ${n1(b[0])},${n1(b[1])} ${n1(c[0])},${n1(c[1])}"/>`; }).join('');
  const base = stripes + box(0, z, 'fz fzd') + box(TRK_MAX - z, TRK_MAX, 'fz fza') + line(z, 0, z, TRK_MAX, 'fl') + line(TRK_MAX - z, 0, TRK_MAX - z, TRK_MAX, 'fl') + line(500, 0, 500, TRK_MAX, 'fl fmid') + chev + `<rect class="fo" x=".3" y=".3" width="${n1(vw - .6)}" height="${n1(vh - .6)}" rx="1.2"/>`;
  const w = 'min(100%,' + n1(60 * vw / vh) + 'vh)';   /* mai più alto del 60% dello schermo */
  const fc = g && (g.mode === 'beach' || g.mode === 'indoor') ? ' fmt-' + g.mode : '';   /* colore del campo per formato (css/13): beach sabbia, indoor blu; grass e personalizzata restano verdi */
  const wrap = (inner, attrs, aria) => `<svg class="fld${fc}"${attrs} viewBox="0 0 ${n1(vw)} ${n1(vh)}" style="width:${w};aspect-ratio:${n1(vw)}/${n1(vh)}" role="img" aria-label="${aria}"><defs><marker id="fah" viewBox="0 0 6 6" refX="4.6" refY="3" markerWidth="3" markerHeight="3" orient="auto-start-reverse"><path class="fm" d="M0 0L6 3L0 6z"/></marker><marker id="fao" viewBox="0 0 6 6" refX="4.6" refY="3" markerWidth="3" markerHeight="3" orient="auto-start-reverse"><path class="fm fmo" d="M0 0L6 3L0 6z"/></marker></defs><rect class="fa" x="0" y="0" width="${n1(vw)}" height="${n1(vh)}"/>${base}${inner}</svg>`;
  return { f, hz, vw, vh, z, P, box, line, dot, disc, cross, pill, badge, base, wrap, n1 };
}
/* scritte nelle end zone: dove segniamo e dove difendiamo (il lato cambia a ogni meta). Niente scritte se la end zone è troppo stretta per leggerle */
const ZLAB = {r: 'a destra', l: 'a sinistra', u: 'in alto', d: 'in basso'};
export function trkZoneLabels(G) {
  const f = G.f, size = Math.min(3.2, f.W * 0.9 / (10 * 0.62), f.Z / 1.3);
  if (f.Z <= 0 || size < 1.8) return '';
  const lab = (x, cls, txt) => { const a = G.P(x, 500), r = G.hz ? ` transform="rotate(-90 ${G.n1(a[0])} ${G.n1(a[1])})"` : ''; return `<text class="fzt ${cls}" x="${G.n1(a[0])}" y="${G.n1(a[1])}" font-size="${Math.round(size * 10) / 10}"${r}>${txt}</text>`; };
  return lab(TRK_MAX - G.z / 2, 'fzta', 'SEGNIAMO') + lab(G.z / 2, 'fztd', 'DIFENDIAMO');
}
export function trkSvg(g, c) {
  const T = trkPend(g), o = T.o || 'r', G = trkGeom(g, o), k = trkHold(g), q = k.d.q, Q = q ? trkThrows(c, g).filter(t => t.tr && t.kind === 'ps' && t.c) : [];
  let s = trkZoneLabels(G);
  /* i passaggi del possesso in corso (solo quelli con posizioni) */
  if (q) Q.filter(t => t.ei >= q.a).forEach(t => { s += G.line(t.c[0], t.c[1], t.c[2], t.c[3], 'fp', 1); });
  if (k.us && k.from && k.h && T.x) s += G.line(k.from[0], k.from[1], T.x[0], T.x[1], 'fpv', 0);   /* il passaggio che si sta per registrare: dal disco al mirino */
  if (k.us && k.from && (!T.x || k.h)) s += G.dot(k.from, 'fdr', 2.8) + G.disc(k.from, 1.5);   /* il disco è qui (anello pulsante + disco: si vede anche su un telefono) */
  if (T.s) s += G.dot(T.s, 'fs', 1.3);
  if (T.x) s += G.cross(T.x, trkZona(g, T.x[0]) === 'att' ? 'fx fz' : 'fx', 1.5);   /* verde: il punto è nella end zone che attacchiamo (sarà una meta) */
  return G.wrap(s, ' data-a="av_f"', 'Campo di gioco: tocca il punto in cui si trova il disco. Segniamo nella end zone ' + ZLAB[o] + ', difendiamo quella opposta');
}

/* la scheda sotto la scheda «Meta»: stato del disco, campo, giocatori in campo, comandi del campo */
export function trkCard(g) {
  const c = g.cur, T = trkPend(g), k = trkHold(g), lock = locked(c);
  const ok = k.us && k.tr;
  const st = lock ? 'Pull da fare: tocca il campo dove arriva (facoltativo), poi «Registra pull»'
    : !k.us ? 'Disco avversario: se lo recuperate, tocca il campo dove succede (facoltativo), poi «Difesa» o «Turnover»'
    : !k.tr ? 'Possesso già iniziato prima di passare alla registrazione avanzata: i passaggi di questo possesso non si registrano. Dal prossimo sì.'
    : ok && !T.ch && T.x && trkZona(g, T.x[0]) === 'att' ? '🎯 End zone avversaria: tocca chi ha segnato'
    : ok && T.ch ? '✎ Tocca chi ha il disco adesso. Se hai perso dei passaggi, restano non registrati: non vengono inventati'
    : ok && T.mv ? '✥ Tocca sul campo dove si trova ora il disco'
    : k.h ? (T.x ? 'Il passaggio parte dal disco e arriva al mirino: tocca chi riceve' : 'Tocca il punto sul campo (facoltativo) e chi riceve il disco')
    : ok && k.d.ez && !k.h && !T.x && !T.ch ? 'Disco recuperato dentro la end zone che attacchiamo: si riparte dalla linea di meta (non si passa da dentro). Tocca chi lo ha preso'
    : ok && k.from && !T.x && !T.ch ? 'Il disco è nel punto giallo (dove è stato difeso): tocca chi lo ha preso, il primo passaggio parte da lì. Se è altrove usa «Sposta disco»'
    : 'Chi ha il disco? Tocca il punto sul campo (facoltativo) e il giocatore';
  const hold = ok && k.h, wH = 'Ha già il disco';
  const yr = g.ty === 1 && ok ? `<div class="chips avy" role="group" aria-label="Tipo di lancio (facoltativo)">${TRK_TIPI.map(t => `<button class="chip ${T.y === t ? 'on' : 'alt'}" data-a="av_y" data-v="${t}" aria-pressed="${T.y === t}">${TRK_YL[t]}</button>`).join('')}</div>` : '';
  const pl = ok ? `<div class="avp">${byNum(c.field).map(id => `<button data-a="av_p" data-v="${id}"${hold && id === k.h ? offA(wH, 'on') : ''}>${hold && id === k.h ? '🥏 ' : ''}${esc(nm(id))}</button>`).join('')}${hold ? '<button data-a="av_p" data-v="unk" class="alt">Non ricordo</button>' : ''}</div>` : '';
  const vert = T.o === 'u' || T.o === 'd', ib = (a, ic, lb, on, sh) => `<button class="ib${on ? ' on' : ''}" data-a="${a}" title="${lb}" aria-label="${lb}"${on ? ' aria-pressed="true"' : ''}><span class="ibi">${ic}</span><span class="ibl">${sh}</span></button>`;
  const ch = `<div class="avc2" role="group" aria-label="Comandi del campo">${ok && ((!k.h && k.from) || k.man) ? ib('av_mv', '✥', 'Sposta il disco', T.mv, 'Sposta disco') : ''}${ok && k.h ? ib('av_ch', '✎', T.ch ? 'Tocca chi ha il disco' : 'Chi ha il disco?', T.ch, 'Chi ha il disco') : ''}${T.x ? ib('av_cx', '⌖', 'Togli punto', false, 'Togli punto') : ''}${ib('av_fl', '⇄', 'Cambia lato', false, 'Cambia lato')}${ib('av_vh', '⟳', vert ? 'Orizzontale' : 'Verticale', false, vert ? 'Orizzontale' : 'Verticale')}</div>`;
  return `<div class="card avc"><div class="pch"><b>🎯 Passaggi</b><span class="pill ${k.us ? 'us' : 'them'}">${lock ? '🥏 Pull' : k.us ? (k.h ? '🥏 ' + esc(nm(k.h)) : '🥏 Disco nostro') : 'Disco avversario'}</span></div><div class="mu mt4 avs">${st}</div>${trkSvg(g, c)}${yr}${pl}${ch}</div>`;
}

/* misure del campo (sempre) e, per le partite con registrazione avanzata, soglia huck e le altre scelte, dentro «Modifica dati partita» */
export function trkFldHtml(g) {
  const adv = trkMode(g) === 'a' || g.points.concat(g.cur ? [g.cur] : []).some(p => p.ra != null);
  const f = trkFld(g), row = (l, k, v, u) => `<div class='row' style='align-items:center;margin-top:6px'><span class="fx2">${l}</span><button data-a='av_fld' data-v='${k}-' class="stb" aria-label="${l}: meno">−</button><b style='flex:none;min-width:64px;text-align:center'>${v} ${u}</b><button data-a='av_fld' data-v='${k}+' class="stb" aria-label="${l}: più">+</button></div>`;
  if (!adv) return `<b class="lb">Campo</b>${row('Lunghezza', 'L', f.L, 'm')}${row('Larghezza', 'W', f.W, 'm')}${row('Profondità mete', 'Z', f.Z, 'm')}<div class='mu fs13 mt4'>Le misure servono alla registrazione avanzata (distanze, huck, mappe): se ti serve, ora sono già quelle del tuo campo.</div><button data-a='av_fld' data-v='R' class='mt8'>Misure standard</button>`;
  return `<b class="lb">Campo (registrazione avanzata)</b>${row('Lunghezza', 'L', f.L, 'm')}${row('Larghezza', 'W', f.W, 'm')}${row('End zone', 'Z', f.Z, 'm')}${row('Soglia huck', 'H', trkHuckM(g), 'm')}<b class="lb">Prima meta: segniamo nella end zone</b><div class='row segc'><button data-a='av_sl' data-v='l' class='${g.sl === 'l' ? 'on' : ''}' aria-pressed='${!!(g.sl === 'l')}'>⬅ A sinistra</button><button data-a='av_sl' data-v='r' class='${g.sl === 'l' ? '' : 'on'}'>A destra ➡</button></div><b class="lb">Tipo di lancio</b><div class='row segc'><button data-a='av_ty' data-v='0' class='${g.ty === 1 ? '' : 'on'}'>Non registrarlo</button><button data-a='av_ty' data-v='1' class='${g.ty === 1 ? 'on' : ''}' aria-pressed='${!!(g.ty === 1)}'>Chiedilo a ogni lancio</button></div><div class='mu fs13 mt4'>${f.prov ? '<b>Misure del beach provvisorie</b>: non sono verificate sul regolamento, imposta quelle del tuo campo. ' : ''}Un huck è un lancio che guadagna almeno la soglia verso la meta. Le posizioni sono salvate in proporzione al campo: se cambi le misure, le distanze si ricalcolano.</div><button data-a='av_fld' data-v='R' class='mt8'>Misure standard</button>`;
}
