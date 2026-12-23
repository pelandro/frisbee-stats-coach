/* Schermata «Partite» su misura: stessi dati e stesse etichette di 08-vista-home.js, calcolati con le sue funzioni. */
import { S, SYS } from '../../../../app/js/00a-stato.js';
import { score } from '../../../../app/js/06-regole-partita.js';
import { lineState } from '../../../../app/js/24-regole-mixed.js';
import { livG, tOf } from '../../../../app/js/08-vista-home.js';
import { tmName } from '../../../../app/js/03-stato-dati.js';
import { fmtLabel } from '../../../../app/js/01a-formati.js';
import { dur } from '../../../../app/js/05-helper-partita.js';
import { cloudShort } from '../../../../app/js/30-icone-navigazione.js';
import { SY } from '../../../../app/js/34b-sync-rete.js';
import { acctOthers } from '../../../../app/js/34d-account-multipli.js';

const record = gs => { let w = 0, l = 0; for (const g of gs) { if (!g.points.length || !g.tend) continue; const [u, t] = score(g); if (u > t) w++; else if (u < t) l++; } return w + ' ' + (w === 1 ? 'vinta' : 'vinte') + ' · ' + l + ' ' + (l === 1 ? 'persa' : 'perse'); };

export function gameSummary(g) {
  const [us, them] = score(g);
  const pre = !g.points.length && !g.cur && !g.t0, ls = pre ? lineState(g) : null;
  const status = ls ? (ls.ready ? 'ready' : 'incomplete') : !g.points.length ? 'empty' : !g.tend ? 'live' : us > them ? 'won' : 'lost';
  const statusLabel = ls ? (ls.ready ? 'PRONTA' : ls.have + '/' + ls.need) : { empty: '—', live: 'IN CORSO', won: 'VINTA', lost: 'PERSA' }[status];
  const ev = g.ev ? S.events.find(e => e.id === g.ev) : null;
  return { id: g.id, name: g.name, mixed: g.cat === 'M', us, them, status, statusLabel,
    meta: [ev ? ev.name : '', g.day ? 'Day ' + g.day : '', g.date || '', tOf(g) ? 'ore ' + tOf(g) : '', tmName(g), fmtLabel(g, true)].filter(Boolean) };
}

export function home() {
  const pinned = livG()[0] || null;
  const noPlayers = S.roster.length ? null : 'Prima aggiungi i giocatori in Squadra';
  const act = (a, label, extra) => Object.assign({ a, label }, extra || {});
  const card = g => Object.assign(gameSummary(g), {
    open: act('opg', 'Apri', { v: g.id }),
    remove: act('delg', 'Elimina partita', { v: g.id, destructive: true })
  });
  const free = S.games.filter(g => !g.ev || !S.events.some(e => e.id === g.ev));
  return {
    status: cloudShort().replace(/<[^>]*>/g, '').trim(), statusBad: SYS.cloud === 'err' || SYS.localOk === false,
    account: acctOthers().length ? (SY.owner ? SY.owner.email || 'Account' : 'Dati senza account') : null,
    live: pinned ? Object.assign(gameSummary(pinned), { open: act('opg', 'Riprendi', { v: pinned.id }), duration: pinned.t0 ? dur(pinned) : null, point: pinned.points.length + 1, running: !!pinned.cur, others: livG().length - 1 }) : null,
    /* primo avvio: la stessa guida in tre passi della PWA */
    welcome: S.games.length ? null : {
      title: S.roster.length ? 'Tutto pronto' : 'Benvenuto',
      action: S.roster.length ? act('newg', 'Crea la prima partita', { primary: true }) : act('tab', 'Aggiungi i giocatori', { v: 'team', primary: true })
    },
    create: S.games.length ? act('newg', 'Crea partita', Object.assign({ primary: true }, noPlayers ? { off: true, why: noPlayers } : {})) : null,
    newEvent: act('open', S.games.length || S.events.length ? 'Nuovo evento' : 'Crea un evento (facoltativo)', { v: 'evnew' }),
    events: S.events.map(e => { const gs = S.games.filter(g => g.ev === e.id); return { id: e.id, name: e.name, record: record(gs), games: gs.length, open: act('evo', e.name, { v: e.id }) }; }),
    games: free.map(card),
    importPDF: act('impick', 'Importa PDF'),
    empty: !S.games.length && !S.events.length, players: S.roster.length
  };
}
