/* Partita dal vivo su misura: ripete la struttura di 11-vista-partita.js usando le sue stesse funzioni per ogni decisione
   (chi può fare cosa, perché un tasto è spento, quali giocatori mostrare). Il test di contratto confronta le azioni. */
import { S, UI } from '../../../../app/js/00a-stato.js';
import { G, byNum, nm, np, sc, locked, poss, evs, typ, fmt, dur, allPts, KL } from '../../../../app/js/05-helper-partita.js';
import { canUndo, endWhy, halfAt, score, selType } from '../../../../app/js/06-regole-partita.js';
import { issues } from '../../../../app/js/36-regole-modifica.js';
import { needN, isMx, lineState, genFull, mixCard, mixLine, startWhy } from '../../../../app/js/24-regole-mixed.js';
import { pointLine, lastLineOf } from '../../../../app/js/16-aggregati-linee.js';
import { fresh, lineGroups, lineGuide, nowHint, objInfo, quickNums } from '../../../../app/js/28-vista-linea.js';
import { canSaveLine, linesFor } from '../../../../app/js/28a-linee-salvate.js';
import { TMC_MAX, TMC_MIN, tmcNow } from '../../../../app/js/28b-conto-timeout.js';
import { OPEN } from '../../../../app/js/26-filtri.js';
import { goalShort, undoShort, evText, tOf } from '../../../../app/js/08-vista-home.js';
import { recapSection } from '../../../../app/js/25-vista-recap.js';
import { tmName } from '../../../../app/js/03-stato-dati.js';
import { FMT_LIM, fmtLabel, TMO_MAX } from '../../../../app/js/01a-formati.js';
import { trkMode } from '../../../../app/js/27a-avanzata-modello.js';
import { trkLive } from '../../../../app/js/05a-avanzata-stato.js';
import { cnt } from '../../../../app/js/39-gestori-input.js';
import { trkCard } from '../../../../app/js/33a-avanzata-campo.js';
import { parseHtml } from '../minidom.js';
import { blocksOf } from './document.js';

const plain = html => parseHtml(html).textContent.replace(/\s+/g, ' ').trim();
const btn = (label, a, extra) => Object.assign({ label, a }, extra || {});
const gated = (label, a, why, extra) => btn(label, a, Object.assign(why ? { off: true, why } : {}, extra || {}));
/* «−» e «+» di un numero, spenti al minimo e al massimo come sul sito (stepBtns in app/js/01-util.js) */
const stepKeys = (label, a, cur, lo, hi, less = 'meno', more = 'più', names = ['less', 'more']) => ({ [names[0]]: btn(label + ': ' + less, a, Object.assign({ v: '-' }, cur <= lo ? { off: true } : {})), [names[1]]: btn(label + ': ' + more, a, Object.assign({ v: '+' }, cur >= hi ? { off: true } : {})) });
/* un numero che si cambia con − e +: lo stesso comando delle altre schermate */
const stepper = (label, value, a, cur, lo, hi) => ({ label, value: String(value), ...stepKeys(label, a, cur, lo, hi, 'meno', 'più', ['minus', 'plus']) });
const POINT_EVENTS = ['pull', 'to', 'opp', 'def', 'inj'];

function sections(g, st) {
  const gf = isMx(g) ? genFull(g) : {};
  const tile = p => { const f = fresh(g, p.id); return { id: p.id, name: p.name, num: p.num == null || p.num === '' ? null : +p.num, role: p.role || null, played: np(g, p.id), fresh: f ? f.t : null, tired: !!(f && f.hot), selected: g.sel.includes(p.id), dimmed: !g.sel.includes(p.id) && !!gf[p.gen] }; };
  return lineGroups(g, st).map(x => ({ title: x.title, line: x.line, players: x.players.map(tile) }));
}

/* righe chiuse che dicono già l'essenziale: numeri della partita e punteggio a cui si gioca (28, quickRow e objRow) */
function quick(g) { const q = quickNums(g); return q && { summary: q.sum, open: !!OPEN.qn, toggle: btn('Numeri della partita', 'open', { v: 'qn' }), rows: !OPEN.qn ? [] : q.rows.map(([label, value, note, k]) => ({ label, value: String(value), note, kind: k ? k.slice(2) : null })) }; }
/* il conto dopo un timeout: gli estremi in millisecondi; il tempo lo fa scorrere iOS */
function countdown(g) {
  const c = tmcNow(g); if (!c) return null;
  return { label: c.who, start: c.start, end: c.end, ...stepKeys('Durata del timeout, ora ' + fmt(c.len * 1000), 'tmcd', c.len, TMC_MIN, TMC_MAX, 'meno 15 secondi', 'più 15 secondi'), close: btn('Chiudi il conto alla rovescia', 'tmcx') };
}
function target(g) {
  const o = objInfo(g), step = (label, value, cur, a) => stepper(label, value, a, cur, o.next, FMT_LIM.cap[1]);
  return { summary: o.sum, open: !!OPEN.ob, toggle: btn('Punteggio a cui si gioca', 'open', { v: 'ob' }),
    steps: !OPEN.ob ? [] : [step('Si gioca a', o.cap, o.cap, 'gtcap')].concat(o.canHalf ? [step(o.half ? 'Half a' : 'Half', o.half || 'non previsto', halfAt(g), 'ghcap')] : []),
    caps: !OPEN.ob ? [] : (o.tc ? [gated('Time cap: a ' + o.next, 'gtcap', o.why, { v: 't' })] : []).concat(o.hc ? [gated('Half cap: a ' + o.next, 'ghcap', o.why, { v: 't' })] : []),
    note: 'Il time cap porta l’obiettivo al punteggio più alto + 1. Se il tuo torneo usa un’altra regola, correggilo con − e +.' };
}

function setup(g) {
  const st = selType(g), n = g.points.length, hh = n > 0 && g.half === n, capHit = score(g).some(x => x >= (g.cap || 15));
  const why = startWhy(g), gd = lineGuide(g, st);
  const lp = n ? g.points[n - 1] : null, eqL = (a, b) => a.length === b.length && a.every(id => b.includes(id)), lastL = lp ? pointLine(g, lp) : [];
  const same = eqL(lastL, g.sel), tl = lp && st && lp.type !== st ? lastLineOf(g, st) : null, tlOk = !!tl && !eqL(tl.line, g.sel) && !eqL(tl.line, lastL);
  const quick = linesFor(g).map(l => btn(l.name, 'lnuse', { v: l.id, on: l.on }));
  if (tlOk) quick.push(btn('Ultima linea in ' + (st === 'O' ? 'attacco' : 'difesa') + ' · meta ' + (tl.i + 1), 'sellast', { v: String(tl.i) }));
  if (lastL.length && !same) quick.push(btn('Stessa linea della meta ' + n, 'sellast'));
  if (g.sel.length) quick.push(btn('Svuota', 'selclr'));
  if (canSaveLine(g)) quick.push(btn('Salva linea', 'lnsave'));
  const ls = lineState(g), ml = mixLine(g);
  return {
    number: n + 1, played: n, capReached: capHit, cap: g.cap || 15,
    title: n ? 'Meta ' + (n + 1) + ' · ' + (st === 'D' ? 'Difesa' : 'Attacco') : null,
    note: !n ? null : hh ? 'Half: possesso cambiato' : ml ? null : sc(lp) ? (g.cont ? 'Avete segnato: il disco resta a terra, lo raccoglie l’avversario' : 'Avete segnato: tirate voi il pull') : (g.cont ? 'Hanno segnato: raccogliete voi il disco a terra' : 'Hanno segnato: tirano loro il pull'),
    ratio: ml ? { majority: ml.maj + ' (ABBA)', parts: [{ label: 'Uomini ' + ml.m + '/' + ml.wm, ok: ml.m === ml.wm }, { label: 'Donne ' + ml.f + '/' + ml.wf, ok: ml.f === ml.wf }] } : null,
    types: n ? [] : [btn('Attacco', 'typ', { v: 'O', on: st === 'O' }), btn('Difesa', 'typ', { v: 'D', on: st === 'D' })],
    half: n && g.half == null ? btn('Segna half', 'half') : hh ? btn('Annulla half', 'half') : null,
    ready: !n && !g.t0 ? { ok: ls.ready, title: ls.ready ? 'Partita pronta' : 'Partita creata', detail: ls.ready ? 'Formazione ' + ls.have + '/' + ls.need + ' · si parte in ' + (st === 'O' ? 'attacco' : 'difesa') + '. Tocca «Inizia meta».' : ls.items.length ? ls.items.join(' · ').replace(/^./, c => c.toUpperCase()) + '.' : 'Scegli la linea della prima meta.' } : null,
    selected: g.sel.length, need: needN(g), message: UI.msg || null, quick,
    mixed: isMx(g) && !ml ? blocksOf(mixCard(g)) : [],
    sections: sections(g, st),
    /* la guida sopra il tasto: la stessa della PWA (28, lineGuide) */
    guide: { type: gd.type, slots: gd.slots.map(x => ({ label: x.t, n: x.n, of: x.of })), names: gd.names,
      groups: gd.slots.every(x => x.n === x.of) ? [] : gd.groups.map(x => ({ label: x.t, kind: x.k, n: x.n, of: x.of, show: btn('Vai a ' + x.t, 'go', { v: 'ls' + x.go }) })) },
    start: gated(why || 'Inizia meta', 'start', why || null, { primary: true })
  };
}

function point(g) {
  const c = g.cur, i = g.points.length, lock = locked(c), hp = poss(c), av = !lock && !hp;   /* disco agli avversari: Goal e Turnover registrano altro, e lo dicono (11, gT) */
  const wP = lock ? 'Prima registra il pull' : null, wDef = wP || (hp ? 'Avete il disco: prima serve un turnover' : null);
  const inj = evs(c, 'inj').map(e => e.o);
  return {
    number: i + 1, type: typ(c), possession: lock ? 'pull' : hp ? 'us' : 'them', turnovers: evs(c, 'to').length, hint: nowHint(c),
    advanced: !!trkLive(g), panel: trkLive(g) ? blocksOf(trkCard(g)) : [],
    zone: c.type === 'O' ? 'Difesa avversaria' : 'La nostra difesa', zoneButtons: [btn('Uomo', 'zone', { v: 'm', on: !c.z }), btn('Zona', 'zone', { v: 'z', on: !!c.z })],
    pull: lock ? btn('Registra pull', 'pull', { primary: true }) : null, skip: lock ? btn('Salta', 'pskip') : null,
    main: [gated(av ? 'Callahan' : 'Goal', 'goal', wP, av ? null : { primary: true }), gated(av ? 'Loro errore' : 'Turnover', 'to', wP), gated('Difesa', 'def', wDef), gated('Meta subita', 'them', wDef)],
    extra: [btn('Infortunio', 'inj'), btn('Meta ' + (i + 1), 'ed', { i })].concat(i ? [btn('Meta ' + i, 'ed', { i: i - 1 })] : []),
    events: c.events.map((e, ix) => ({ e, ix })).filter(x => POINT_EVENTS.includes(x.e.t)).map(({ e, ix }) => ({ index: ix, text: plain(evText(e)), edit: e.t === 'opp' ? null : btn('Correggi', 'lve', { i: ix }) })),
    players: byNum(c.players).map(id => { const m = (c.marks || {})[id] || []; return { id, name: nm(id), injured: inj.includes(id), stars: cnt(m, 'star'), skulls: cnt(m, 'skull'), turnovers: c.events.filter(e => e.t === 'to' && e.p === id).length, action: btn(nm(id), 'mk', { v: id, i }) }; }),
    startedAt: c.t0 || null
  };
}

/* ciò che l'intestazione della partita mostra (08, hdr) */
export function gameHeader(g) {
  const [us, them] = score(g);
  const evn = g.ev ? (S.events.find(e => e.id === g.ev) || { name: '' }).name : '';
  return { name: g.name, us, them, info: [evn, tmName(g), g.day ? 'Giorno ' + g.day : '', tOf(g) ? 'ore ' + tOf(g) : '', isMx(g) ? 'Mixed' : '', fmtLabel(g), trkMode(g) === 'a' ? '🎯 Avanzata' : ''].filter(Boolean), status: g.tend ? 'Terminata' : g.t0 ? 'In corso' : 'Non ancora iniziata' };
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
    info: [evn, tmName(g), g.day ? 'Giorno ' + g.day : '', tOf(g) ? 'ore ' + tOf(g) : '', isMx(g) ? 'Mixed' : '', fmtLabel(g), trkMode(g) === 'a' ? '🎯 Avanzata' : ''].filter(Boolean),
    us, them, cap: g.cap || 15,
    status: g.tend ? 'Terminata' : g.t0 ? 'In corso' : 'Non ancora iniziata',
    startedAt: g.t0 || null, duration: g.t0 ? dur(g) : null, pointDuration: g.cur ? fmt(Date.now() - g.cur.t0) : null,
    finished: !!g.tend, phase: g.tend ? 'finished' : g.cur ? 'point' : 'setup',
    timeouts: g.tend ? null : {
      buttons: [btn('Timeout noi ' + tos('us') + '/' + g.tmax, 'tmo', { v: 'us' }), btn('Timeout loro ' + tos('them') + '/' + g.tmax, 'tmo', { v: 'them' })],
      taken: g.tos.map(x => (x.team === 'us' ? 'noi' : 'loro') + ' (meta ' + (x.pt + 1) + ')'), undo: g.tos.length ? btn('Togli ultimo', 'tmundo') : null,
      countdown: countdown(g),
      limit: stepper('Timeout per squadra', g.tmax, 'gtmax', g.tmax, 0, TMO_MAX)
    },
    undo: g.tend || !canUndo(g) ? null : btn(undo ? 'Annulla · ' + undo : 'Annulla', 'undo'),
    quick: g.tend ? null : quick(g), target: g.tend ? null : target(g),
    setup: null, point: null, recap: [], end: null,
    editLast: !g.cur && g.points.length && !g.tend ? btn('Modifica ultima meta', 'ed', { i: g.points.length - 1 }) : null,
    issues: allPts(g).reduce((n, p) => n + (issues(p).length ? 1 : 0), 0)
  };
  if (!g.tend) {
    if (g.cur) out.point = point(g); else out.setup = setup(g);
    out.recap = blocksOf(recapSection(g));
    out.end = gated('Termina partita', 'endg', endWhy(g) || null);
  }
  return out;
}

/* la partita in corso ridotta a ciò che sta sul blocco schermo (punteggio, meta, disco). null se non ce n'è
   una toccata nelle ultime 8 ore: una partita lasciata aperta da giorni non riappare. */
export const nowOf = g => activity(g, []);
export function activity(open, others) {
  /* la partita aperta, se è iniziata; altrimenti quella toccata per ultima (non la creata per ultima) */
  const touched = x => Math.max(x.u || 0, x.t0 || 0, (x.cur && x.cur.t0) || 0);
  const started = x => x && !x.tend && (x.t0 || x.cur || x.points.length);
  const g = started(open) ? open : [...others].sort((a, b) => touched(b) - touched(a))[0];
  if (!g || Date.now() - touched(g) > 8 * 3600e3) return null;
  const [us, them] = score(g), c = g.cur;
  const where = !c ? 'Scegli la linea' : locked(c) ? 'Pull' : poss(c) ? 'Disco nostro' : 'Disco avversario';
  const tmo = tmcNow(g), lg = g.points[g.points.length - 1];
  return { id: g.id, name: g.name, us, them,
    status: 'Meta ' + (g.points.length + 1) + (c ? ' · ' + (c.type === 'D' ? 'Difesa' : 'Attacco') : ''),
    possession: where, startedAt: g.t0 || null, pointStartedAt: c && c.t0 ? c.t0 : null,
    side: !c ? 'line' : locked(c) ? 'pull' : poss(c) ? 'us' : 'them', attack: c ? c.type !== 'D' : null, cap: g.cap || 15,
    timeoutEnd: tmo && tmo.end > Date.now() ? tmo.end : null, last: lg ? evs(lg, 'goal').map(goalShort)[0] || 'Meta subita' : null };
}
