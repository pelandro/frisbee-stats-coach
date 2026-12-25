/* Generali → Storico → Confronto: due partite o due eventi, con gli stessi otto numeri affiancati. Valgono i filtri attivi (half, attacco/difesa). */
import {S, UI} from './00a-stato.js';
import {dec, esc} from './01-util.js';
import {nPl, pct} from './05-helper-partita.js';
import {score} from './06-regole-partita.js';
import {possNums, teamNums} from './07-statistiche.js';
import {tsg} from './08-vista-home.js';
import {LOW} from './12a-componenti-dati.js';
import {inc} from './16-aggregati-linee.js';
import {fv} from './26-filtri.js';
import {bestOf, bst, cvDen} from './27-statistiche-avanzate.js';

/* le voci fra cui scegliere: prima gli eventi con almeno una partita giocata, poi le partite dalla più recente. id = 'e:…' o 'g:…' */
export function cfItems() {
  const L = inc().filter(g => g.points.length).sort((a, b) => tsg(b) - tsg(a));
  const E = S.events.map(e => ({id: 'e:' + e.id, name: e.name, gs: L.filter(g => g.ev === e.id)})).filter(x => x.gs.length).map(x => Object.assign(x, {sub: nPl(x.gs.length, 'partita', 'partite')}));
  return E.concat(L.map(g => ({id: 'g:' + g.id, name: g.name, gs: [g], sub: [g.date || '', score(g).join('–')].filter(Boolean).join(' · ')})));
}
/* le due scelte: se mancano (o non ci sono più) si parte dalle ultime due partite, la più vecchia a sinistra */
export function cfPick(I) {
  const G = I.filter(x => x.id[0] === 'g'), c = UI.CF || {}, by = id => I.find(x => x.id === id);
  const b = by(c.b) || G.find(x => x.id !== c.a) || I[0], a = by(c.a) || G.find(x => x !== b) || I.find(x => x !== b);
  return [a, b];
}
export function cfNums(gs) {
  const F = gs.map(x => fv(x)), b = {points: [].concat(...F.map(x => x.points)), cur: null, tos: []}, n = teamNums(b), q = possNums(b), m = n.no + n.nd;
  const p = (x, y) => y ? pct(x, y) + ' (' + x + ' su ' + y + ')' : '–', per = x => m ? dec(x / m, 2) + ' (' + x + ' in ' + nPl(m, 'meta', 'mete') + ')' : '–';
  const [u, t] = F.reduce((s, g) => { const [x, y] = score(g); return [s[0] + x, s[1] + y]; }, [0, 0]);
  const q2 = (x, y) => y >= LOW ? x / y : null;
  /* cmp = il valore da confrontare e il verso: sul turnover meno è meglio */
  return {m, cmp: [[m >= LOW ? (u - t) / gs.length : null, 1], [q2(n.hold, n.no), 1], [q2(n.cl, n.no), 1], [q2(n.brk, n.nd), 1], [q2(n.brk, n.bc), 1], [q2(q.go, q.np), 1], [q2(n.tot, m), -1], [q2(n.df, m), 1]], rows: [['Mete segnate–subite', u + '–' + t], ['Hold', p(n.hold, n.no)], ['Hold senza turnover', p(n.cl, n.no)], ['Break', p(n.brk, n.nd)], ['Break chance convertite', p(n.brk, n.bc)], ['Efficienza offensiva', p(q.go, q.np)], ['Turnover per meta', per(n.tot)], ['Difese per meta', per(n.df)]]};
}
export function cfHtml() {
  const I = cfItems(); if (I.length < 2) return '<div class="card"><b>Serve almeno un’altra partita</b><div class="mu mt4">Il confronto mette due partite o due eventi uno accanto all’altro.</div></div>';
  const P = cfPick(I), open = UI.CF && UI.CF.o;
  const side = (k, x, l) => `<button class="cfs${open === k ? ' on' : ''}" data-a="cfo" data-v="${k}" aria-expanded="${open === k}"><small>${l}</small><b>${esc(x.name)}</b><small>${esc(x.sub)}</small></button>`;
  const list = !open ? '' : `<div class="cfl mt8"><div class="mu fs13 mb6">Scegli ${open === 'a' ? 'la prima' : 'la seconda'}: una partita o un evento</div><div class="chips">${I.map(x => { const on = P[open === 'a' ? 0 : 1] === x, other = P[open === 'a' ? 1 : 0] === x; return other ? '' : `<button class="chip${on ? ' on' : ''}" data-a="cfv" data-v="${x.id}" aria-pressed="${on}">${x.id[0] === 'e' ? '🏆 ' : ''}${esc(x.name)} · ${esc(x.sub)}</button>`; }).join('')}</div></div>`;
  const A = cfNums(P[0].gs), B = cfNums(P[1].gs), low = A.m < LOW || B.m < LOW;
  return `<div class="card"><div class="cfr">${side('a', P[0], 'Prima')}${side('b', P[1], 'Seconda')}</div>${list}<div class="wrap mt12"><table class="cmp"><tr><th></th><th>${esc(P[0].name)}</th><th>${esc(P[1].name)}</th></tr>${A.rows.map(([l, v], i) => { const k = bestOf(A.cmp[i][0], B.cmp[i][0], A.cmp[i][1]), c = (s, x) => cvDen(k === s ? bst(x) : x); return `<tr><td>${l}</td><td>${c(0, v)}</td><td>${c(1, B.rows[i][1])}</td></tr>`; }).join('')}</table></div><div class="mu fs12 mt6">In verde il valore migliore, solo con almeno ${LOW} casi per parte: per i turnover è il più basso.</div>${low ? `<div class="mu fs12 mt6"><b>Meno di ${LOW} mete in una delle due colonne</b>: con una meta in più i numeri possono cambiare molto.</div>` : ''}</div>`;
}
export function cfAct(a, v) {
  const c = UI.CF = UI.CF || {};
  if (a === 'cfo') c.o = c.o === v ? null : v === 'b' ? 'b' : 'a';
  else if (a === 'cfv' && c.o) { const [x, y] = cfPick(cfItems()); c.a = x.id; c.b = y.id; c[c.o] = v; c.o = null; }
}
