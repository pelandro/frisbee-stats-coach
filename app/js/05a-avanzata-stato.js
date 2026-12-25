/* ---- Registrazione avanzata: stato dell'interfaccia e regole usate da più schermate (nessun disegno, nessun DOM) ----
   La posizione toccata sul campo e il giocatore scelto «a mano» non sono dati: finché non diventano un evento stanno in UI.T e valgono SOLO per lo stato in cui
   sono stati scelti (la meta e il numero di eventi). Se si registra, si annulla o si cambia meta, si buttano: nessuna posizione «vecchia» può finire su un evento nuovo.
     UI.T.x  posizione toccata, in attesa del giocatore o dell'evento · UI.T.s  posizione del disco quando si è scelto a mano chi lo ha · UI.T.h  chi ha il disco, scelto a mano · UI.T.y  tipo di lancio scelto, per il prossimo evento
     UI.T.ch  «scegli chi ha il disco» attivo · UI.T.k  stato a cui si riferiscono · UI.T.o  orientamento del campo sullo schermo (solo visualizzazione) */
import {UI} from './00a-stato.js';
import {fmtStep} from './01a-formati.js';
import {trkDisc, trkFld, trkHuck, trkHuckM, trkMode, trkZona, TRK_RV} from './27a-avanzata-modello.js';

const realId = x => !!x && x !== 'unk' && x !== 'team';
const keyOf = g => g.id + '|' + g.points.length + '|' + g.cur.events.length;
/* si registra in avanzato questa meta, adesso? (partita avanzata, meta iniziata in avanzato e non tornata al semplice) */
export const trkLive = g => !!g && !!g.cur && trkMode(g) === 'a' && g.cur.ra != null && g.cur.rz == null;
/* UI.T pulito se lo stato è cambiato; si chiama prima di leggerlo o di scriverlo */
export function trkPend(g) {
  const T = UI.T, k = trkLive(g) ? keyOf(g) : null;
  if (T.k !== k) { T.x = null; T.s = null; T.h = null; T.y = null; T.ch = false; T.mv = false; T.k = k; }
  trkSideStart(g);
  return T;
}
/* il disco adesso: chi lo ha (dai passaggi o scelto a mano), dove, e se il possesso in corso è tracciato */
export function trkHold(g) {
  const T = trkPend(g), d = trkDisc(g.cur, g), h = d.us ? (T.h || d.h || null) : null;
  return { us: d.us, tr: !!d.q && d.q.tr, h, man: !!T.h, from: T.h ? (T.s || d.x) : d.x, d };
}
/* chi ha fatto l'assist di un goal segnato da `s`: il portatore del disco, se si sa e il possesso è tracciato; altrimenti null (e si chiede come sempre) */
export function trkAssist(g, s) {
  if (!trkLive(g)) return null;
  const k = trkHold(g);
  return k.us && k.tr && realId(k.h) && k.h !== s ? k.h : null;
}
/* cambio campo: a ogni meta si cambia lato (nel continuous play NO: nessuno si sposta e la nostra squadra attacca sempre la stessa end zone, il lato cambia solo all'half), e dopo l'half si riparte nella metà opposta a quella da cui è iniziata la partita (quindi al passaggio dell'half il lato cambia solo se l'half cade dopo un numero DISPARI di mete).
   La prima meta parte dal lato scelto all'inizio (g.sl). Vale per il campo dal vivo; le analisi restano nel riferimento d'attacco. Il lato di ogni meta si ricava dal numero di mete giocate (così regge anche a un ricaricamento o a un annulla); fra una meta e la
   successiva si parte dal lato in cui si sta guardando, così una correzione fatta a mano con «Cambia lato» non si perde. */
const FLIPO = {r: 'l', l: 'r', u: 'd', d: 'u'};
const flipAt = (g, j) => j > 0 && (g.cont && g.mode === 'custom' ? g.half != null && j === g.half : g.half != null && j === g.half ? j % 2 === 1 : true);   /* la meta numero j+1 (j mete già giocate) parte dal lato opposto a quella prima? */
function trkSideBase(g, n, o) { let f = g.sl === 'l' ? 1 : 0; for (let j = 1; j <= n; j++) if (flipAt(g, j)) f++; const v = o === 'u' || o === 'd'; return v ? (f % 2 ? 'd' : 'u') : (f % 2 ? 'l' : 'r'); }   /* g.sl = 'l': nella prima meta si segna a sinistra */
/* da che parte si segna nella prima meta ('l' sinistra, 'r' destra: la scelta di base); il campo dal vivo riparte da lì */
export function trkSideSet(g, v) { if (v === 'l') g.sl = 'l'; else delete g.sl; UI.T.sd = null; }
export function trkSideStart(g) {
  if (!g || !g.cur || trkMode(g) !== 'a') return;
  const T = UI.T, n = g.points.length, k = g.id + ':' + n;
  if (T.sd === k) return;   /* una sola volta per meta (anche se l'inizio meta viene annullato e rifatto) */
  const i = typeof T.sd === 'string' ? T.sd.lastIndexOf(':') : -1, seq = i > 0 && T.sd.slice(0, i) === g.id && +T.sd.slice(i + 1) === n - 1;
  T.sd = k;
  if (seq) { if (flipAt(g, n)) T.o = FLIPO[T.o || 'r']; }
  else T.o = trkSideBase(g, n, T.o);   /* prima volta (o dopo un ricaricamento o un annulla): dal numero di mete giocate */
}
/* nelle analisi il campo sta sempre nel riferimento d'attacco (attacco verso destra o verso l'alto), qualunque sia il lato del campo dal vivo */
export const trkAnOri = o => (o === 'u' || o === 'd' ? 'u' : 'r');
/* sparo automatico: il lancio dell'assist avanza almeno quanto la soglia (35 m di base) fra l'ultima posizione nota del disco e il punto toccato */
export function trkSparo(g) {
  if (!trkLive(g)) return false;
  const T = trkPend(g), f = trkHold(g).from;
  return !!(T.x && f && trkHuck(g, [f[0], f[1], T.x[0], T.x[1]]));
}
/* dove è finito un turnover, dal punto toccato: zona centrale = 'c' (centro campo), qualunque end zone = 'm' (in meta); senza punto null (si chiede come sempre) */
export function trkLoc(g) {
  if (!trkLive(g)) return null;
  const T = trkPend(g);
  return T.x ? (trkZona(g, T.x[0]) === 'mid' ? 'c' : 'm') : null;
}
/* «Turnover» con il disco nostro: se si sa chi lo ha, non si chiede (è lui: si chiede subito il tipo); altrimenti come sempre */
export function trkToP(g) { const h = trkAssist(g, null); return h ? { k: 'to2', p: h, av: 1 } : { k: 'to1' }; }
/* dopo un annulla: `ra` e `rz` non possono stare oltre l'ultimo evento, o i prossimi eventi sembrerebbero registrati nell'altro modo */
/* chiedere o no il tipo di lancio (v '1' / '0') */
export function trkTySet(g, v) { if (v === '1') g.ty = 1; else delete g.ty; }
export function trkClamp(p) { ['ra', 'rz'].forEach(k => { if (p[k] != null && p[k] > p.events.length) p[k] = p.events.length; }); }
/* un evento è stato tolto o inserito all'indice i: `ra` e `rz` seguono gli eventi (d = -1 tolto, +1 inserito) */
export function trkShift(p, i, d) { ['ra', 'rz'].forEach(k => { if (p[k] != null && i < p[k]) p[k] = Math.max(0, p[k] + d); }); }
/* misure del campo e soglia dell'huck (v: 'L-' 'L+' lunghezza, 'W-' 'W+' larghezza, 'Z-' 'Z+' end zone, 'H-' 'H+' soglia huck, 'R' = misure standard). Le posizioni salvate sono PROPORZIONI del campo:
   cambiando le misure le distanze si ricalcolano, i dati non si toccano. Le misure vengono sempre riportate dentro i limiti accettati dal modello (trkFld). */
export const HUCK_LIM = [5, 100];   /* metri */
/* le misure (e la soglia huck) sono già quelle di partenza del formato: «Misure standard» non cambierebbe nulla */
export const trkFldIsStd = g => { const q = {mode: g.mode}, a = trkFld(g), b = trkFld(q); return 'LWZ'.split('').every(k => a[k] === b[k]) && trkHuckM(g) === trkHuckM(q); };
export function trkFldSet(g, v) {
  if (v === 'R') { delete g.fld; delete g.hk; return; }
  const a = v.charAt(0), d = v.charAt(1) === '+' ? 1 : -1, f = trkFld(g), n = { L: f.L, W: f.W, Z: f.Z };
  if (a === 'H') { g.hk = Math.max(HUCK_LIM[0], Math.min(HUCK_LIM[1], trkHuckM(g) + 5 * d)); return; }
  if (!(a in n)) return;
  n[a] = fmtStep(a, n[a], d, n.L);
  n.Z = Math.min(n.Z, Math.floor(n.L / 3));
  g.fld = n;
}
/* cambio di modalità. Dà un breve messaggio per l'utente (testo vuoto = non è cambiato nulla).
   Semplice → avanzata: la meta in corso registra i passaggi dal prossimo possesso (il possesso già iniziato resta non tracciato: i suoi passaggi non esistono).
   Avanzata → semplice: la meta in corso torna a registrare come sempre; i possessi già chiusi restano tracciati. Si cambia modalità una volta per meta; un secondo cambio vale dalla meta dopo. */
export function trkSwitch(g, to) {
  const c = g.cur;
  if (to === 'a') {
    if (trkMode(g) === 'a') return '';
    g.rec = 'a'; if (!g.rv) g.rv = TRK_RV; if (!Number.isInteger(g.sq)) g.sq = 0;
    if (c && c.ra == null) { c.ra = c.events.length; return 'Passaggi registrati dal prossimo possesso'; }
    return c ? 'Dalla prossima meta (in questa hai già tornato al semplice)' : 'Dalla prossima meta';
  }
  if (trkMode(g) !== 'a') return '';
  delete g.rec;
  if (c && c.ra != null && c.rz == null) c.rz = c.events.length;
  return 'Registrazione semplice';
}
