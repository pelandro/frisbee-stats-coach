/* ---- Registrazione avanzata: stato dell'interfaccia e regole usate da più schermate (nessun disegno, nessun DOM) ----
   La posizione toccata sul campo e il giocatore scelto «a mano» non sono dati: finché non diventano un evento stanno in UI.T e valgono SOLO per lo stato in cui
   sono stati scelti (la meta e il numero di eventi). Se si registra, si annulla o si cambia meta, si buttano: nessuna posizione «vecchia» può finire su un evento nuovo.
     UI.T.x  posizione toccata, in attesa del giocatore o dell'evento · UI.T.s  posizione del disco quando si è scelto a mano chi lo ha · UI.T.h  chi ha il disco, scelto a mano
     UI.T.ch  «scegli chi ha il disco» attivo · UI.T.k  stato a cui si riferiscono · UI.T.o  orientamento del campo sullo schermo (solo visualizzazione) */
import {UI} from './00a-stato.js';
import {trkDisc, trkMode, TRK_RV} from './27a-avanzata-modello.js';

const realId = x => !!x && x !== 'unk' && x !== 'team';
const keyOf = g => g.id + '|' + g.points.length + '|' + g.cur.events.length;
/* si registra in avanzato questa meta, adesso? (partita avanzata, meta iniziata in avanzato e non tornata al semplice) */
export const trkLive = g => !!g && !!g.cur && trkMode(g) === 'a' && g.cur.ra != null && g.cur.rz == null;
/* UI.T pulito se lo stato è cambiato; si chiama prima di leggerlo o di scriverlo */
export function trkPend(g) {
  const T = UI.T, k = trkLive(g) ? keyOf(g) : null;
  if (T.k !== k) { T.x = null; T.s = null; T.h = null; T.ch = false; T.k = k; }
  return T;
}
/* il disco adesso: chi lo ha (dai passaggi o scelto a mano), dove, e se il possesso in corso è tracciato */
export function trkHold(g) {
  const T = trkPend(g), d = trkDisc(g.cur), h = d.us ? (T.h || d.h || null) : null;
  return { us: d.us, tr: !!d.q && d.q.tr, h, man: !!T.h, from: T.h ? (T.s || d.x) : d.x, d };
}
/* chi ha fatto l'assist di un goal segnato da `s`: il portatore del disco, se si sa e il possesso è tracciato; altrimenti null (e si chiede come sempre) */
export function trkAssist(g, s) {
  if (!trkLive(g)) return null;
  const k = trkHold(g);
  return k.us && k.tr && realId(k.h) && k.h !== s ? k.h : null;
}
/* «Turnover» con il disco nostro: se si sa chi lo ha, non si chiede (è lui: si chiede subito il tipo); altrimenti come sempre */
export function trkToP(g) { const h = trkAssist(g, null); return h ? { k: 'to2', p: h, av: 1 } : { k: 'to1' }; }
/* dopo un annulla: `ra` e `rz` non possono stare oltre l'ultimo evento, o i prossimi eventi sembrerebbero registrati nell'altro modo */
export function trkClamp(p) { ['ra', 'rz'].forEach(k => { if (p[k] != null && p[k] > p.events.length) p[k] = p.events.length; }); }
/* un evento è stato tolto o inserito all'indice i: `ra` e `rz` seguono gli eventi (d = -1 tolto, +1 inserito) */
export function trkShift(p, i, d) { ['ra', 'rz'].forEach(k => { if (p[k] != null && i < p[k]) p[k] = Math.max(0, p[k] + d); }); }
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
