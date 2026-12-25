/* Immagine da mandare in chat: risultato, quattro numeri e i migliori tre. Il PDF resta per tutto il resto.
   cardData() sono i dati; nel browser la disegna un canvas, nell'app iPhone la disegna SwiftUI dagli stessi dati. */
import {S, SYS} from './00a-stato.js';
import {saveFile} from './00-piattaforma-file.js';
import {fpm} from './01-util.js';
import {pct} from './05-helper-partita.js';
import {esito, score} from './06-regole-partita.js';
import {stats, teamNums} from './07-statistiche.js';

export function cardData(g) {
  const [us, them] = score(g), n = teamNums(g), ev = g.ev ? S.events.find(e => e.id === g.ev) : null;
  const top = stats(g).filter(r => r.pt).sort((a, b) => b.pm - a.pm || b.ga - a.ga || b.df - a.df || a.name.localeCompare(b.name)).slice(0, 3);
  return {name: g.name, info: [ev ? ev.name : '', g.day ? 'Giorno ' + g.day : '', g.date || ''].filter(Boolean).join(' · '),
    result: g.tend ? {w: 'VITTORIA', l: 'SCONFITTA', d: 'PAREGGIO'}[esito(g)] : 'IN CORSO', kind: g.tend ? esito(g) : 'live', us, them,
    tiles: [['Hold', pct(n.hold, n.no), n.no ? n.hold + ' su ' + n.no : '–'], ['Break', pct(n.brk, n.nd), n.nd ? n.brk + ' su ' + n.nd : '–'], ['Turnover', String(n.tot), 'lancio ' + n.l + ' · presa ' + n.pr], ['Difese', String(n.df), 'errori loro ' + n.oe]].map(([label, value, note]) => ({label, value, note: note === '–' ? '' : note})),
    top: top.map(r => ({name: r.name, note: r.g + ' goal · ' + r.a + ' assist · ' + r.df + ' difese · ' + r.to + ' TO', value: fpm(r.pm)}))};
}
const IMG_C = {w: ['#17845b', '#0e6545'], l: ['#d0362a', '#8f1f16'], d: ['#4a5a6a', '#33404d'], live: ['#0a63c9', '#0a4796']};
/* testo su una riga: se non ci sta si rimpicciolisce un poco, poi si taglia con … */
function fitText(c, t, x, y, w, size, weight) {
  let s = size; const f = () => { c.font = `${weight} ${s}px "Plus Jakarta Sans",-apple-system,system-ui,sans-serif`; };
  for (f(); s > size * .7 && c.measureText(t).width > w; f()) s -= 2;
  if (c.measureText(t).width > w) { while (t.length > 1 && c.measureText(t + '…').width > w) t = t.slice(0, -1); t = t.trim() + '…'; }
  c.fillText(t, x, y);
}
export function cardDraw(d, cv) {
  const W = 1080, H = 1350, P = 64, c = cv.getContext('2d'); cv.width = W; cv.height = H;
  const [c1, c2] = IMG_C[d.kind] || IMG_C.live, gr = c.createLinearGradient(0, 0, W, 620); gr.addColorStop(0, c1); gr.addColorStop(1, c2);
  const box = (x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); c.fill(); };
  c.fillStyle = '#f2f4f3'; c.fillRect(0, 0, W, H); c.fillStyle = gr; c.fillRect(0, 0, W, 560);
  c.textAlign = 'center'; c.fillStyle = '#fff'; fitText(c, d.result, W / 2, 104, W - 2 * P, 38, 800); fitText(c, d.name, W / 2, 178, W - 2 * P, 56, 700);
  fitText(c, d.us + ' – ' + d.them, W / 2, 400, W - 2 * P, 210, 800); fitText(c, d.info, W / 2, 494, W - 2 * P, 34, 500);
  c.textAlign = 'left'; const w = (W - 2 * P - 24) / 2;
  d.tiles.forEach((t, i) => { const x = P + (i % 2) * (w + 24), y = 520 + (i >> 1) * 194; c.fillStyle = '#fff'; box(x, y, w, 170, 32); c.fillStyle = '#5d6b65'; fitText(c, t.label, x + 30, y + 48, w - 60, 30, 600); c.fillStyle = '#101614'; fitText(c, t.value, x + 30, y + 108, w - 60, 58, 800); c.fillStyle = '#5d6b65'; fitText(c, t.note, x + 30, y + 146, w - 60, 26, 500); });
  if (d.top.length) { c.fillStyle = '#101614'; fitText(c, 'Migliori per plus/minus', P, 964, W - 2 * P, 36, 700);
    d.top.forEach((t, i) => { const y = 990 + i * 100; c.fillStyle = '#fff'; box(P, y, W - 2 * P, 88, 26); c.fillStyle = '#101614'; fitText(c, t.name, P + 28, y + 40, W - 2 * P - 190, 32, 700); c.fillStyle = '#5d6b65'; fitText(c, t.note, P + 28, y + 72, W - 2 * P - 190, 24, 500); c.textAlign = 'right'; c.fillStyle = '#0c7a55'; fitText(c, t.value, W - P - 28, y + 58, 130, 44, 800); c.textAlign = 'left'; }); }
  c.textAlign = 'center'; c.fillStyle = '#5d6b65'; fitText(c, 'Ultimate Stats', W / 2, 1326, W - 2 * P, 24, 600);
}
/* va chiamata dentro il tocco, senza attese prima di saveFile (iOS rifiuta la condivisione fuori dal gesto): per questo toDataURL e non toBlob */
export function shareCard(g) {
  const d = cardData(g), name = 'ultimate-' + (String(g.name).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'partita') + '.png';
  if (SYS.NATIVE) return saveFile(name, new Blob([JSON.stringify(d)], {type: 'application/x-ultimate-card'}));
  const cv = document.createElement('canvas'); cardDraw(d, cv);
  const s = atob(cv.toDataURL('image/png').split(',')[1]), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return saveFile(name, new Blob([u], {type: 'image/png'}));
}
