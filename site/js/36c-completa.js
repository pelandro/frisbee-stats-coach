import {S, UI} from './00a-stato.js';
import {esc} from './01-util.js';
import {allPts, nm, toOpen} from './05-helper-partita.js';
import {score} from './06-regole-partita.js';
import {toast} from './21-avvisi.js';

const KIND = [['l', 'Errore di lancio'], ['i', 'Intercetto avversario'], ['p', 'Errore di presa'], ['s', 'Stall out']], WHERE = [['c', 'Centro campo'], ['m', 'Zona di meta']];
const open = e => e.t === 'to' && (toOpen(e) || !e.loc);   
export function fillList(id) {
  const g = S.games.find(x => x.id === id), L = [];
  if (g) allPts(g).forEach((p, pi) => p.events.forEach((e, ei) => { if (open(e)) L.push({pi, ei}); }));
  return L;
}
const evAt = (g, x) => { const p = x && allPts(g)[x.pi], e = p && p.events[x.ei]; return e && e.t === 'to' ? e : null; };
export const fillOk = g => !!evAt(g, UI.P.L[UI.P.at]);
export function fillHtml(g) {
  const {L, at} = UI.P, x = L[at], e = evAt(g, x); if (!e) return '';
  const who = e.p === 'team' ? 'non attribuibile' : e.p === 'unk' ? 'non ricordo' : 'di ' + esc(nm(e.p)), [u, t] = score({points: g.points.slice(0, x.pi)});
  const row = (f, T, cur) => `<div class="grid" role="group">${T.map(([v, l]) => `<button data-a="flv" data-v="${f}:${v}" class="${cur === v ? 'on' : ''}" aria-pressed="${cur === v}">${l}</button>`).join('')}</div>`;
  return `<div class="modal" data-a="close"><div class="sheet" data-stop="1" role="dialog" aria-modal="true" aria-labelledby="sht"><div class="tac"><span class="pill pkt to">↻ Turnover · ${at + 1} di ${L.length}</span></div><h3 id="sht">Turnover ${who}</h3><p class="mu sbt">Meta ${x.pi + 1}, sul ${u}–${t}</p>
  ${e.p === 'team' || e.p === 'unk' ? '' : `<b class="lb">Come</b>${row('k', KIND, e.k)}`}<b class="lb">Dove</b>${row('loc', WHERE, e.loc)}
  <div class="row mt12"><button data-a="fln" data-v="p"${at ? '' : ' disabled'}>‹ Precedente</button><button data-a="fln" data-v="n">${at + 1 < L.length ? 'Salta ›' : 'Fine'}</button></div><button class="big mt8" data-a="close">Chiudi</button></div></div>`;
}
export function fillAct(a, v, g) {
  if (a === 'fill') { const L = fillList(g.id); if (L.length) UI.P = {k: 'fil', L, at: 0, ed: L[0]}; return; }
  if (!UI.P || UI.P.k !== 'fil') return;
  const go = d => { const n = UI.P.at + d; if (n >= UI.P.L.length) { const left = fillList(g.id).length; UI.P = null; toast(left ? 'Fatto: ne restano ' + left + ' da completare' : 'Turnover completati ✓'); } else if (n >= 0) { UI.P.at = n; UI.P.ed = UI.P.L[n]; } };
  if (a === 'fln') { go(v === 'p' ? -1 : 1); return; }
  const e = evAt(g, UI.P.L[UI.P.at]), [f, x] = String(v).split(':'), T = f === 'k' ? KIND : f === 'loc' ? WHERE : null;
  if (!e || !T || !T.some(r => r[0] === x)) return;
  const was = open(e);
  if (f === 'k' && e.k !== x) {   
    if ((e.k === 's') !== (x === 's')) { delete e.c; delete e.y; }
    if (e.k) { delete e.f; delete e.r; }
  }
  e[f] = x;
  if (was && !open(e)) go(1);   
}
