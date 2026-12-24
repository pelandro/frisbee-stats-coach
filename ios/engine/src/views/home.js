/* Schermata «Partite» su misura: stessi dati e stesse etichette di 08-vista-home.js, calcolati con le sue funzioni. */
import { S, SYS } from '../../../../app/js/00a-stato.js';
import { bilancio, bilTxt, esito, score } from '../../../../app/js/06-regole-partita.js';
import { lineState } from '../../../../app/js/24-regole-mixed.js';
import { livG, seasonNow, tOf } from '../../../../app/js/08-vista-home.js';
import { tmName } from '../../../../app/js/03-stato-dati.js';
import { fmtLabel } from '../../../../app/js/01a-formati.js';
import { dur, nPl } from '../../../../app/js/05-helper-partita.js';
import { cloudShort } from '../../../../app/js/30-icone-navigazione.js';
import { SY } from '../../../../app/js/34b-sync-rete.js';
import { acctOthers } from '../../../../app/js/34d-account-multipli.js';

import { nowOf } from './live.js';

const record = gs => bilTxt(bilancio(gs));

export function gameSummary(g) {
  const [us, them] = score(g);
  const pre = !g.points.length && !g.cur && !g.t0, ls = pre ? lineState(g) : null;
  const status = ls ? (ls.ready ? 'ready' : 'incomplete') : !g.points.length ? 'empty' : !g.tend ? 'live' : { w: 'won', l: 'lost', d: 'drawn' }[esito(g)];
  const statusLabel = ls ? (ls.ready ? 'PRONTA' : ls.have + '/' + ls.need) : { empty: '—', live: 'IN CORSO', won: 'VINTA', lost: 'PERSA', drawn: 'PARI' }[status];
  const ev = g.ev ? S.events.find(e => e.id === g.ev) : null;
  return { id: g.id, name: g.name, mixed: g.cat === 'M', us, them, status, statusLabel,
    meta: [ev && S.evId !== ev.id ? ev.name : '', g.day && S.evId !== g.ev ? 'Day ' + g.day : '',   /* dentro l'evento nome e giornata sono già i titoli */
      g.date || '', tOf(g) ? 'ore ' + tOf(g) : '', tmName(g), fmtLabel(g, true)].filter(Boolean),
    points: nPl(g.points.length, 'meta', 'mete'), duration: g.t0 ? dur(g) : null, startedAt: g.t0 && !g.tend ? g.t0 : null };   /* a partita aperta la durata la fa scorrere iOS */
}

const act = (a, label, extra) => Object.assign({ a, label }, extra || {});
const card = g => Object.assign(gameSummary(g), {
  open: act('opg', 'Apri', { v: g.id }),
  remove: act('delg', 'Elimina partita', { v: g.id, destructive: true }),
  /* il menu ⋯ della PWA: dentro un evento si può togliere la partita dall'evento */
  detach: S.evId && g.ev === S.evId ? act('egx', 'Togli dall’evento', { v: g.id }) : null
});
export const gameCard = id => { const g = S.games.find(x => x.id === id); return g ? card(g) : null; };

/* i colori delle icone degli eventi, nell'ordine della PWA */
const EVENT_COLORS = ['#ff9f0a', '#0a84ff', '#30b46c', '#5e5ce6', '#ff375f', '#14a8b8'];
const eventTag = e => [tmName({ team: e.team }), e.cat === 'M' ? 'Mixed' : e.cat === 'O' ? 'Open' : '', fmtLabel(e, true)].filter(Boolean);

/* la partita in corso, in evidenza in cima alle partite e alla pagina di un evento */
export function pinnedGame() {
  const g = livG()[0];
  return g ? Object.assign(card(g), { open: act('opg', 'Riprendi', { v: g.id }), point: g.points.length + 1, running: !!g.cur, others: livG().length - 1, now: nowOf(g) }) : null;
}

export function home() {
  const noPlayers = S.roster.length ? null : 'Prima aggiungi i giocatori in Squadra';
  const pin = livG()[0], free = S.games.filter(g => g !== pin && (!g.ev || !S.events.some(e => e.id === g.ev)));
  return {
    status: cloudShort().replace(/<[^>]*>/g, '').trim(), statusBad: SYS.cloud === 'err' || SYS.localOk === false,
    account: acctOthers().length ? (SY.owner ? SY.owner.email || 'Account' : 'Dati senza account') : null,
    live: pinnedGame(), season: seasonNow(),
    /* primo avvio: la stessa guida in tre passi della PWA */
    welcome: S.games.length ? null : {
      title: S.roster.length ? 'Tutto pronto' : 'Benvenuto', ready: S.roster.length > 0,
      action: S.roster.length ? act('newg', 'Crea la prima partita', { primary: true }) : act('tab', 'Aggiungi i giocatori', { v: 'team', primary: true })
    },
    create: S.games.length ? act('newg', 'Crea partita', Object.assign({ primary: true }, noPlayers ? { off: true, why: noPlayers } : {})) : null,
    newEvent: act('open', S.games.length || S.events.length ? 'Nuovo evento' : 'Crea un evento (facoltativo)', { v: 'evnew' }),
    events: S.events.map((e, i) => { const gs = S.games.filter(g => g.ev === e.id); return { id: e.id, name: e.name, color: EVENT_COLORS[i % 6], tags: eventTag(e), record: gs.length ? record(gs) : '', games: gs.length, open: act('evo', e.name, { v: e.id }) }; }),
    games: free.map(card),
    importPDF: act('impick', 'Importa backup o PDF'),
    empty: !S.games.length && !S.events.length, players: S.roster.length
  };
}
