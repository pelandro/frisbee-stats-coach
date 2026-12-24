/* I grafici e i campi della PWA sono SVG: qui diventano una lista di forme (tracciati M/L/C/Q/Z e testi) che SwiftUI disegna
   con Canvas. Così c'è una sola versione di ogni disegno. Gli stili ripetono le regole CSS usate da quei disegni:
   se la PWA aggiunge una classe che qui manca, il test dei disegni fallisce. */

const white = a => '#ffffff' + Math.round(a * 255).toString(16).padStart(2, '0');
const black = a => '#000000' + Math.round(a * 255).toString(16).padStart(2, '0');
const mid = { anchor: 'middle', middle: true };

/* [classi richieste sull'elemento, etichetta, classi richieste su un antenato, proprietà] — nell'ordine del CSS: l'ultima vince */
export const RULES = [
  [['rg'], null, ['radar'], { fill: null, stroke: 'sep', width: 0.3 }],
  [['rl'], null, ['radar'], Object.assign({ size: 3.6, fill: 'mu' }, mid)],
  [['rnd'], null, ['radar'], Object.assign({ size: 3.4, fill: 'tx', bold: true }, mid)],
  [['rp'], null, ['radar'], { fillOpacity: 0.14, width: 0.8 }],
  [['rp0'], null, ['radar'], { fill: 'dv-1', stroke: 'dv-1' }],
  [['rp1'], null, ['radar'], { fill: 'dv-2', stroke: 'dv-2' }],
  [['rp2'], null, ['radar'], { fill: 'dv-3', stroke: 'dv-3' }],
  [['rp3'], null, ['radar'], { fill: 'dv-4', stroke: 'dv-4' }],
  [['rpa'], null, ['radar'], { fill: null, stroke: 'mu', width: 0.7, dash: [2, 1.6] }],
  [['fa'], null, ['fld'], { fill: 'grass' }],
  [['fa'], null, ['fmt-beach'], { fill: 'sand' }],
  [['fa'], null, ['fmt-indoor'], { fill: 'court' }],
  [['fa'], null, ['hmk'], { fill: 'grass-dim' }],
  [['fgr'], null, [], { fill: white(0.07) }],
  [['fz'], null, [], { fill: white(0.14) }],
  [['fzd'], null, [], { fill: black(0.14) }],
  [['fza'], null, [], { fill: white(0.24) }],
  [['fm'], null, [], { fill: '#ffffff' }],
  [['fm', 'fmo'], null, [], { fill: '#ff9500' }],
  [['fo'], null, [], { fill: null, stroke: white(0.92), width: 0.5 }],
  [['fl'], null, [], { stroke: white(0.9), width: 0.4 }],
  [['fmid'], null, [], { width: 0.3, dash: [1.4, 1.4], opacity: 0.5 }],
  [['fch'], null, [], { fill: null, stroke: white(0.2), width: 0.55, round: true }],
  [['fpc'], null, [], { stroke: black(0.35), width: 1.15, round: true }],
  [['fp'], null, [], { stroke: '#ffffff', width: 0.6, round: true }],
  [['fp', 'fto'], null, [], { stroke: '#ff9500' }],
  [['fp', 'fold'], null, [], { opacity: 0.6, width: 0.45 }],
  [['fp', 'fcur'], null, [], { width: 0.9 }],
  [['fpv'], null, [], { stroke: '#ffe14d', width: 0.5, dash: [1.6, 1.2], round: true, opacity: 0.95 }],
  [['fpa'], null, [], { width: 0.4, opacity: 0.75 }],
  [['fds'], null, [], { fill: '#ffe14d', stroke: '#222222', width: 0.2 }],
  [['fd'], null, [], { fill: '#ffe14d', stroke: '#222222', width: 0.3 }],
  [['fdsh'], null, [], { fill: black(0.28) }],
  [['fdk'], null, [], { fill: '#ffffff', stroke: '#1f2a22', width: 0.3 }],
  [['fdi'], null, [], { fill: null, stroke: '#c9d2cc', width: 0.3 }],
  [['fdr'], null, [], { fill: null, stroke: '#ffe14d', width: 0.5, opacity: 0.8 }],
  [['fs'], null, [], { fill: null, stroke: '#ffe14d', width: 0.4, dash: [1, 0.8] }],
  [[], 'circle', ['fx'], { fill: '#ffe14d59', stroke: '#ffe14d', width: 0.5 }],
  [[], 'path', ['fx'], { fill: null, stroke: '#ffe14d', width: 0.5, round: true }],
  [[], 'circle', ['fx', 'fz'], { fill: '#34c75973', stroke: '#34c759' }],
  [[], 'path', ['fx', 'fz'], { stroke: '#34c759' }],
  [['fzt'], null, [], Object.assign({ fill: '#ffffff', bold: true }, mid)],
  [['fzta'], null, [], { opacity: 0.95 }],
  [['fztd'], null, [], { opacity: 0.6 }],
  [[], 'rect', ['fpl'], { fill: '#111c15db', stroke: white(0.55), width: 0.2 }],
  [[], 'rect', ['fpl', 'fpr'], { fill: '#0c7a55' }],
  [[], 'text', ['fpl'], Object.assign({ fill: '#ffffff', bold: true }, mid)],
  [[], 'circle', ['fbd'], { fill: '#ffffff', stroke: '#1f2a22', width: 0.25 }],
  [[], 'text', ['fbd'], Object.assign({ fill: '#111111', bold: true }, mid)],
  [[], 'circle', ['fbd', 'bt'], { fill: '#ffb340' }],
  [[], 'circle', ['fbd', 'bg'], { fill: '#34d17a' }],
  [[], 'circle', ['fbd', 'bd'], { fill: '#8fd3ff' }],
  [[], 'circle', ['fbd', 'bs'], { fill: '#e8eee9' }],
  [[], 'circle', ['fbd', 'cur'], { stroke: '#ffffff', width: 0.5, r: 2 }],
  [[], 'text', ['fbd', 'cur'], { size: 2.4 }],
  [['hm'], null, [], { fill: 'hc' }],
  [['ht'], null, [], Object.assign({ fill: '#ffffff', size: 1.7, bold: true }, mid)],
  [['fdd'], null, [], { fill: '#ff9500', stroke: '#ffffff', width: 0.35 }],
  [['hpd'], null, [], { fill: 'hc', stroke: '#ffffff', width: 0.3 }],
  [['hpt'], null, [], { fill: 'hc', fillOpacity: 0.55, stroke: white(0.75), width: 0.2 }]
];
/* colore delle mappe di calore per tipo (.hk-… nel CSS) */
const HEAT = { arr: '#ff7ab8', dep: '#ff7ab8', lanci: '#f5f5f7', goal: '#34d17a', ass: '#9be8bd', to: '#ff9500', blk: '#4da3ff', hk: '#ffd60a', eff: '#ffd60a', pull: '#8f8cff' };
/* classi che non cambiano il disegno (animazioni, disposizione) */
export const NEUTRAL = ['chart', 'mt4', 'radar', 'fld', 'fmt-beach', 'fmt-indoor', 'hmk', 'neg', 'pos', 'fx', 'fpl', 'fpr', 'fbd', 'bt', 'bg', 'bd', 'bs', 'cur'];

const classes = n => (n.attrs.class || '').split(/\s+/).filter(Boolean);
const num = (v, d = 0) => { const x = parseFloat(v); return Number.isFinite(x) ? x : d; };
const r2 = v => Math.round(v * 1000) / 1000;

export function color(v) {
  if (v === undefined || v === null) return undefined;
  const s = String(v).trim();
  if (s === 'none' || s === 'transparent') return null;
  if (s === 'currentColor') return 'tx';
  let m = /^var\(--([\w-]+)\)$/.exec(s); if (m) return m[1];
  if (/^#[0-9a-f]{3}$/i.test(s)) return '#' + [...s.slice(1)].map(c => c + c).join('').toLowerCase();
  if (/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(s)) return s.toLowerCase();
  m = /^rgba?\(([^)]*)\)$/.exec(s);
  if (m) { const p = m[1].split(',').map(x => parseFloat(x)); const h = x => Math.round(x).toString(16).padStart(2, '0'); return '#' + h(p[0]) + h(p[1]) + h(p[2]) + (p.length > 3 ? h(p[3] * 255) : ''); }
  return undefined;
}

/* comandi di un tracciato → assoluti M L C Q Z */
export function pathData(d) {
  const tok = String(d || '').match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) || [];
  const out = []; let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0;
  const next = () => parseFloat(tok[i++]);
  while (i < tok.length) {
    if (/^[a-zA-Z]$/.test(tok[i])) cmd = tok[i++];
    const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase();
    const px = () => next() + (rel ? x : 0), py = () => next() + (rel ? y : 0);
    if (C === 'Z') { out.push('Z'); x = sx; y = sy; cmd = ''; continue; }
    if (C === 'M') { const nx = px(), ny = py(); x = sx = nx; y = sy = ny; out.push('M', r2(x), r2(y)); cmd = rel ? 'l' : 'L'; }
    else if (C === 'L') { const nx = px(), ny = py(); x = nx; y = ny; out.push('L', r2(x), r2(y)); }
    else if (C === 'H') { x = px(); out.push('L', r2(x), r2(y)); }
    else if (C === 'V') { y = py(); out.push('L', r2(x), r2(y)); }
    else if (C === 'C') { const a = px(), b = py(), c = px(), e = py(), nx = px(), ny = py(); x = nx; y = ny; out.push('C', r2(a), r2(b), r2(c), r2(e), r2(x), r2(y)); }
    else if (C === 'Q') { const a = px(), b = py(), nx = px(), ny = py(); x = nx; y = ny; out.push('Q', r2(a), r2(b), r2(x), r2(y)); }
    else throw new Error('comando di tracciato non gestito: ' + cmd);
  }
  return out.join(' ');
}
const K = 0.5523;
const circle = (cx, cy, r) => pathData(`M${cx + r} ${cy}C${cx + r} ${cy + r * K} ${cx + r * K} ${cy + r} ${cx} ${cy + r}C${cx - r * K} ${cy + r} ${cx - r} ${cy + r * K} ${cx - r} ${cy}C${cx - r} ${cy - r * K} ${cx - r * K} ${cy - r} ${cx} ${cy - r}C${cx + r * K} ${cy - r} ${cx + r} ${cy - r * K} ${cx + r} ${cy}Z`);
function rect(x, y, w, h, rx) {
  const r = Math.min(rx, w / 2, h / 2);
  if (!(r > 0)) return pathData(`M${x} ${y}H${x + w}V${y + h}H${x}Z`);
  return pathData(`M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`);
}
const points = s => String(s || '').trim().split(/[\s,]+/).map(Number);
const poly = (s, close) => { const p = points(s); let d = ''; for (let i = 0; i + 1 < p.length; i += 2) d += (i ? 'L' : 'M') + p[i] + ' ' + p[i + 1]; return pathData(d + (close ? 'Z' : '')); };

const INHERIT = ['fill', 'stroke', 'width', 'opacity', 'fillOpacity', 'dash', 'round', 'size', 'bold', 'anchor', 'middle'];
const ATTRS = { fill: ['fill', color], stroke: ['stroke', color], 'stroke-width': ['width', num], opacity: ['opacity', num], 'fill-opacity': ['fillOpacity', num], 'font-size': ['size', num], 'font-weight': ['bold', v => v === 'bold' || num(v) >= 600], 'text-anchor': ['anchor', String] };

function styleOf(node, chain, inherited) {
  const s = {};
  for (const k of INHERIT) if (inherited[k] !== undefined) s[k] = inherited[k];
  for (const [attr, [key, parse]] of Object.entries(ATTRS)) if (node.attrs[attr] !== undefined) { const v = parse(node.attrs[attr]); if (v !== undefined) s[key] = v; }
  const own = classes(node), around = new Set(chain.concat(own));
  for (const [cls, tag, ancestors, props] of RULES) {
    if (tag && node.tag !== tag) continue;
    if (cls.length && !cls.every(c => own.includes(c))) continue;
    if (!ancestors.every(c => around.has(c))) continue;
    Object.assign(s, props);
  }
  return s;
}

/* punta di freccia (i marker dell'SVG): lunga 3 volte lo spessore del tratto, come nel browser */
function arrow(x1, y1, x2, y2, sw, fill, opacity) {
  const L = Math.hypot(x2 - x1, y2 - y1); if (L < 1e-6) return null;
  const ux = (x2 - x1) / L, uy = (y2 - y1) / L, size = 3 * sw;
  const tip = [x2 + ux * sw * 0.7, y2 + uy * sw * 0.7], back = [tip[0] - ux * size, tip[1] - uy * size], half = size / 2;
  return { k: 'shape', d: pathData(`M${tip[0]} ${tip[1]}L${back[0] - uy * half} ${back[1] + ux * half}L${back[0] + uy * half} ${back[1] - ux * half}Z`), fill, opacity };
}

export function drawing(svg) {
  const box = points(svg.attrs.viewbox || svg.attrs.viewBox);
  if (box.length !== 4) return null;
  const chain = []; let heat = '#f5f5f7';
  for (let p = svg; p && p.attrs; p = p.parent) { const c = classes(p); chain.push(...c); const k = c.find(x => x.startsWith('hk-')); if (k && HEAT[k.slice(3)]) heat = HEAT[k.slice(3)]; }
  const paint = v => (v === 'hc' ? heat : v);
  const ops = [];
  const walk = (node, around, inherited) => {
    for (const n of node.childNodes) {
      if (n.tag === '#text' || n.tag === 'defs' || n.tag === 'filter' || n.tag === 'title') continue;
      const s = styleOf(n, around, inherited), a = n.attrs, here = around.concat(classes(n));
      if (n.tag === 'g') { walk(n, here, s); continue; }
      if (n.tag === 'text') {
        const t = /rotate\(\s*([-\d.]+)/.exec(a.transform || '');
        ops.push(clean({ k: 'text', x: r2(num(a.x)), y: r2(num(a.y)), s: n.textContent.trim(), size: s.size || 4, bold: s.bold, anchor: s.anchor || 'start', middle: s.middle, fill: s.fill === undefined ? '#000000' : paint(s.fill), opacity: s.opacity, angle: t ? num(t[1]) : undefined }));
        continue;
      }
      let d = null;
      if (n.tag === 'rect') d = rect(num(a.x), num(a.y), num(a.width), num(a.height), num(a.rx));
      else if (n.tag === 'circle') d = circle(num(a.cx), num(a.cy), s.r !== undefined ? s.r : num(a.r));
      else if (n.tag === 'line') d = pathData(`M${num(a.x1)} ${num(a.y1)}L${num(a.x2)} ${num(a.y2)}`);
      else if (n.tag === 'polyline' || n.tag === 'polygon') d = poly(a.points, n.tag === 'polygon');
      else if (n.tag === 'path') d = pathData(a.d);
      else throw new Error('forma SVG non gestita: ' + n.tag);
      let fill = s.fill === undefined ? (n.tag === 'line' ? null : '#000000') : s.fill;
      const op = clean({ k: 'shape', d, fill: paint(fill), stroke: paint(s.stroke), width: s.stroke ? s.width || 1 : undefined, opacity: s.opacity, fillOpacity: s.fillOpacity, dash: s.dash, round: s.round });
      ops.push(op);
      if (n.tag === 'line' && a['marker-end']) { const head = arrow(num(a.x1), num(a.y1), num(a.x2), num(a.y2), s.width || 1, /fao/.test(a['marker-end']) ? '#ff9500' : '#ffffff', s.opacity); if (head) ops.push(clean(head)); }
    }
  };
  walk(svg, chain, styleOf(svg, chain, {}));
  return clean({ t: 'drawing', minX: box[0], minY: box[1], width: box[2], height: box[3], label: svg.attrs['aria-label'] || 'Grafico', tap: svg.attrs['data-a'], ops });
}
const clean = o => { for (const k of Object.keys(o)) if (o[k] === undefined || o[k] === null || o[k] === false) delete o[k]; return o; };
/* anche le mappe di calore del riassunto (data-k="hm"), che non hanno classi perché devono valere pure nel testo copiato */
export const isDrawing = n => n.tag === 'svg' && (/(^|\s)(chart|fld|radar)(\s|$)/.test(n.attrs.class || '') || !!(n.parent && n.parent.attrs && n.parent.attrs['data-k'] === 'hm'));
