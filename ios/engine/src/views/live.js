/* Partita dal vivo su misura: ripete la struttura di 11-vista-partita.js usando le sue stesse funzioni per ogni decisione
   (chi può fare cosa, perché un tasto è spento, quali giocatori mostrare). Il test di contratto confronta le azioni. */
import { S, UI } from '../../../../app/js/00a-stato.js';
import { G, byNum, nm, np, sc, locked, poss, evs, typ, fmt, dur, allPts, KL } from '../../../../app/js/05-helper-partita.js';
import { score, selType } from '../../../../app/js/06-regole-partita.js';
import { issues } from '../../../../app/js/36-regole-modifica.js';
import { needN, isMx, lineState, mxOk, genFull, mixCard } from '../../../../app/js/24-regole-mixed.js';
import { pointLine, lastLineOf } from '../../../../app/js/16-aggregati-linee.js';
import { tmoWhy } from '../../../../app/js/29-regole-varie.js';
import { undoShort, evText, tOf } from '../../../../app/js/08-vista-home.js';
import { recapSection } from '../../../../app/js/25-vista-recap.js';
import { tmName } from '../../../../app/js/03-stato-dati.js';
import { fmtLabel } from '../../../../app/js/01a-formati.js';
import { trkMode } from '../../../../app/js/27a-avanzata-modello.js';
import { trkLive } from '../../../../app/js/05a-avanzata-stato.js';
import { cnt } from '../../../../app/js/39-gestori-input.js';
import { trkCard } from '../../../../app/js/33a-avanzata-campo.js';
import { parseHtml } from '../minidom.js';
import { blocksOf } from './document.js';

const plain = html => parseHtml(html).textContent.replace(/\s+/g, ' ').trim();
const btn = (label, a, extra) => Object.assign({ label, a }, extra || {});
const gated = (label, a, why, extra) => btn(label, a, Object.assign(why ? { off: true, why } : {}, extra || {}));
const POINT_EVENTS = ['pull', 'to', 'opp', 'def', 'inj'];

function sections(g, st) {
  const ord = p => (p.role === 'H' ? 0 : p.role === 'C' ? 1 : 2), nu = p => (p.num == null || p.num === '' ? 999 : +p.num);
  const grp = l => g.roster.filter(p => (l === 'N' ? !p.line : p.line === l)).sort((a, b) => ord(a) - ord(b) || nu(a) - nu(b));
  const order = st === 'D' ? ['D', 'O', 'N'] : ['O', 'D', 'N'], names = { O: 'Linea attacco', D: 'Linea difesa', N: 'Senza linea' }, any = g.roster.some(p => p.line);
  const gf = isMx(g) ? genFull(g) : {};
  const tile = p => ({ id: p.id, name: p.name, num: p.num == null || p.num === '' ? null : +p.num, role: p.role || null, played: np(g, p.id), selected: g.sel.includes(p.id), dimmed: !g.sel.includes(p.id) && !!gf[p.gen] });
  if (isMx(g)) {
    const GL = { M: 'uomini', F: 'donne', X: 'senza genere' }, LN = { O: 'Attacco', D: 'Difesa', N: 'Senza linea' };
    return order.flatMap(l => ['M', 'F', 'X'].map(k => [l, k])).map(([l, k]) => ({ title: (any ? LN[l] + ' ' + GL[k] : GL[k][0].toUpperCase() + GL[k].slice(1)) + (any && l === st ? ' · consigliata' : ''), players: grp(l).filter(p => (p.gen || 'X') === k).map(tile) })).filter(s => s.players.length);
  }
  return order.map(l => ({ title: any ? names[l] + (l === st ? ' · consigliata' : '') : '', players: grp(l).map(tile) })).filter(s => s.players.length);
}

function setup(g) {
  const st = selType(g), n = g.points.length, hh = n > 0 && g.half === n, capHit = score(g).some(x => x >= (g.cap || 15));
  const stOk = g.sel.length === needN(g) && st && !capHit && mxOk(g).ok;
  const stL = g.sel.length !== needN(g) ? 'Servono ' + needN(g) + ' giocatori (' + g.sel.length + '/' + needN(g) + ')' : !mxOk(g).ok ? 'Rapporto di genere non valido' : capHit ? 'Punteggio massimo raggiunto' : !st ? 'Scegli se si inizia in attacco o in difesa' : 'Inizia meta';
  const wTyp = n ? 'Il tipo della meta si calcola dal risultato precedente' : null;
  const lp = n ? g.points[n - 1] : null, eqL = (a, b) => a.length === b.length && a.every(id => b.includes(id)), lastL = lp ? pointLine(g, lp) : [];
  const same = eqL(lastL, g.sel), tl = lp && st && lp.type !== st ? lastLineOf(g, st) : null, tlOk = !!tl && !eqL(tl.line, g.sel) && !eqL(tl.line, lastL);
  const quick = [];
  if (tlOk) quick.push(btn('Ultima linea in ' + (st === 'O' ? 'attacco' : 'difesa') + ' · meta ' + (tl.i + 1), 'sellast', { v: String(tl.i) }));
  if (lastL.length && !same) quick.push(btn('Stessa linea della meta ' + n, 'sellast'));
  if (g.sel.length) quick.push(btn('Svuota', 'selclr'));
  const ls = lineState(g);
  return {
    number: n + 1, played: n, capReached: capHit, cap: g.cap || 15,
    note: !n ? null : hh ? 'Half: possesso cambiato' : sc(g.points[n - 1]) ? (g.cont ? 'Avete segnato: il disco resta a terra e lo raccoglie l’avversario (continuous play), si parte in difesa' : 'Avete segnato: tirate voi il pull, si parte in difesa') : (g.cont ? 'Hanno segnato: raccogliete voi il disco a terra (continuous play), si parte in attacco' : 'Hanno segnato: si parte in attacco'),
    types: [gated('Attacco', 'typ', wTyp, { v: 'O', on: st === 'O' }), gated('Difesa', 'typ', wTyp, { v: 'D', on: st === 'D' })],
    half: n && g.half == null ? btn('Segna half (cambio possesso)', 'half') : hh ? btn('Annulla half', 'half') : null,
    ready: !n && !g.t0 ? { ok: ls.ready, title: ls.ready ? 'Partita pronta' : 'Partita creata', detail: ls.ready ? 'Formazione ' + ls.have + '/' + ls.need + ' · si parte in ' + (st === 'O' ? 'attacco' : 'difesa') + '. Tocca «Inizia meta».' : ls.items.length ? ls.items.join(' · ').replace(/^./, c => c.toUpperCase()) + '.' : 'Scegli la linea della prima meta.' } : null,
    selected: g.sel.length, need: needN(g), message: UI.msg || null, quick,
    mixed: isMx(g) ? blocksOf(mixCard(g)) : [],
    sections: sections(g, st),
    start: gated(stL, 'start', stOk ? null : stL, { primary: true })
  };
}

function point(g) {
  const c = g.cur, i = g.points.length, lock = locked(c), hp = poss(c), av = !lock && !hp;   /* disco agli avversari: Goal e Turnover registrano altro, e lo dicono (11, gT) */
  const wP = lock ? 'Prima registra il pull' : null, wDef = wP || (hp ? 'Avete il disco: prima serve un turnover' : null);
  const inj = evs(c, 'inj').map(e => e.o);
  return {
    number: i + 1, type: typ(c), possession: lock ? 'pull' : hp ? 'us' : 'them', turnovers: evs(c, 'to').length,
    advanced: !!trkLive(g), panel: trkLive(g) ? blocksOf(trkCard(g)) : [],
    zone: c.type === 'O' ? 'Difesa avversaria' : 'La nostra difesa', zoneButtons: [btn('Uomo', 'zone', { v: 'm', on: !c.z }), btn('Zona', 'zone', { v: 'z', on: !!c.z })],
    pull: lock ? btn('Registra pull', 'pull', { primary: true }) : null,
    main: [gated(av ? 'Callahan' : 'Goal', 'goal', wP, av ? null : { primary: true }), gated(av ? 'Loro errore' : 'Turnover', 'to', wP), gated('Difesa', 'def', wDef), gated('Meta subita', 'them', wDef)],
    extra: [btn('Infortunio', 'inj'), btn('Questa meta', 'ed', { i })].concat(i ? [btn('Meta precedente', 'ed', { i: i - 1 })] : []),
    events: c.events.map((e, ix) => ({ e, ix })).filter(x => POINT_EVENTS.includes(x.e.t)).map(({ e, ix }) => ({ index: ix, text: plain(evText(e)), edit: e.t === 'opp' ? null : btn('Correggi', 'lve', { i: ix }) })),
    players: byNum(c.players).map(id => { const m = (c.marks || {})[id] || []; return { id, name: nm(id), injured: inj.includes(id), stars: cnt(m, 'star'), skulls: cnt(m, 'skull'), turnovers: c.events.filter(e => e.t === 'to' && e.p === id).length, action: btn(nm(id), 'mk', { v: id, i }) }; }),
    startedAt: c.t0 || null
  };
}

/* ciò che l'intestazione della partita mostra (08, hdr) */
export function gameHeader(g) {
  const [us, them] = score(g);
  const evn = g.ev ? (S.events.find(e => e.id === g.ev) || { name: '' }).name : '';
  return { name: g.name, us, them, info: [evn, tmName(g), g.day ? 'Day ' + g.day : '', tOf(g) ? 'ore ' + tOf(g) : '', isMx(g) ? 'Mixed' : '', fmtLabel(g), trkMode(g) === 'a' ? '🎯 Avanzata' : ''].filter(Boolean), status: g.tend ? 'Terminata' : g.t0 ? 'In corso' : 'Non ancora iniziata' };
}

export function live() {
  const g = S.gid ? G() : null;
  if (!g) return { open: false };
  const [us, them] = score(g);
  const evn = g.ev ? (S.events.find(e => e.id === g.ev) || { name: '' }).name : '';
  const tos = who => g.tos.filter(x => x.team === who).length;
  const undo = undoShort(g);
  const out = {
    open: true, id: g.id, name: g.name,
    info: [evn, tmName(g), g.day ? 'Day ' + g.day : '', tOf(g) ? 'ore ' + tOf(g) : '', isMx(g) ? 'Mixed' : '', fmtLabel(g), trkMode(g) === 'a' ? '🎯 Avanzata' : ''].filter(Boolean),
    us, them, cap: g.cap || 15,
    status: g.tend ? 'Terminata' : g.t0 ? 'In corso' : 'Non ancora iniziata',
    startedAt: g.t0 || null, duration: g.t0 ? dur(g) : null, pointDuration: g.cur ? fmt(Date.now() - g.cur.t0) : null,
    finished: !!g.tend, phase: g.tend ? 'finished' : g.cur ? 'point' : 'setup',
    timeouts: g.tend ? null : {
      buttons: [gated('Timeout noi ' + tos('us') + '/' + g.tmax, 'tmo', tmoWhy(g, 'us', g.points.length) || null, { v: 'us' }), gated('Timeout loro ' + tos('them') + '/' + g.tmax, 'tmo', tmoWhy(g, 'them', g.points.length) || null, { v: 'them' })],
      taken: g.tos.map(x => (x.team === 'us' ? 'noi' : 'loro') + ' (meta ' + (x.pt + 1) + ')'), undo: g.tos.length ? btn('Togli ultimo', 'tmundo') : null
    },
    undo: g.tend || (!g.cur && !g.points.length) ? null : btn(undo ? 'Annulla · ' + undo : 'Annulla', 'undo'),
    setup: null, point: null, recap: [], end: null,
    editLast: !g.cur && g.points.length && !g.tend ? btn('Modifica ultima meta', 'ed', { i: g.points.length - 1 }) : null,
    issues: allPts(g).reduce((n, p) => n + (issues(p).length ? 1 : 0), 0)
  };
  if (!g.tend) {
    if (g.cur) out.point = point(g); else out.setup = setup(g);
    out.recap = blocksOf(recapSection(g));
    out.end = gated('Termina partita', 'endg', us === them ? 'Il pareggio non esiste: serve una squadra in vantaggio' : null);
  }
  return out;
}

/* la partita in corso ridotta a ciò che sta sul blocco schermo (punteggio, meta, disco). null se non ce n'è
   una toccata nelle ultime 8 ore: una partita lasciata aperta da giorni non riappare. */
export function activity(open, others) {
  /* la partita aperta, se è iniziata; altrimenti quella toccata per ultima (non la creata per ultima) */
  const touched = x => Math.max(x.u || 0, x.t0 || 0, (x.cur && x.cur.t0) || 0);
  const started = x => x && !x.tend && (x.t0 || x.cur || x.points.length);
  const g = started(open) ? open : [...others].sort((a, b) => touched(b) - touched(a))[0];
  if (!g || Date.now() - touched(g) > 8 * 3600e3) return null;
  const [us, them] = score(g), c = g.cur;
  const where = !c ? 'Scegli la linea' : locked(c) ? 'Pull' : poss(c) ? 'Disco nostro' : 'Disco avversario';
  return { id: g.id, name: g.name, us, them,
    status: 'Meta ' + (g.points.length + 1) + (c ? ' · ' + (c.type === 'D' ? 'Difesa' : 'Attacco') : ''),
    possession: where, startedAt: g.t0 || null, pointStartedAt: c && c.t0 ? c.t0 : null };
}
