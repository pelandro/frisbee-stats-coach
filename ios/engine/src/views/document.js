/* Da una schermata della PWA (HTML generato dall'app) a una descrizione in blocchi che SwiftUI disegna con controlli veri.
   Non è una pagina web: non ci sono stili né HTML sul telefono, solo componenti con un nome (piastrelle, recap di una meta,
   riga di un giocatore, sezione che si apre…). Ogni componente della PWA si riconosce dalla sua classe; ciò che non ha un
   componente suo diventa titoli, testi, tasti, campi e tabelle, così nessuna funzione resta fuori.
   Le azioni (data-a / data-v) sono per costruzione le stesse della PWA. */
import { parseHtml } from '../minidom.js';
import { drawing, isDrawing } from './drawing.js';

const INLINE = new Set(['#text', 'b', 'span', 'small', 'i', 'strong', 'em', 'br', 'sup', 'sub', 'u', 'a']);
const cls = n => (n.attrs && n.attrs.class ? n.attrs.class.split(/\s+/) : []);
const has = (n, c) => cls(n).includes(c);
const squash = s => s.replace(/\s+/g, ' ').trim();
/* il testo di un nodo, con uno spazio fra i pezzi che a schermo stanno su righe o colonne diverse. Un pezzo facoltativo che non c'è vale testo vuoto: non deve far cadere tutta la schermata */
const textOf = n => (!n ? '' : n.tag === '#text' ? n.text : n.tag === 'br' ? '\n' : n.tag === 'svg' ? '' : n.childNodes.map((c, i) => (i && c.tag !== '#text' && n.childNodes[i - 1].tag !== '#text' ? ' ' : '') + textOf(c)).join(''));
const label = n => squash(textOf(n));
const CONTROLS = new Set(['button', 'input', 'textarea', 'table', 'select']);
const hasControls = n => n.childNodes.some(c => CONTROLS.has(c.tag) || (c.tag !== '#text' && hasControls(c)));
const solid = n => n.childNodes.filter(x => !(x.tag === '#text' && !x.text.trim()));       // figli che si vedono
const kid = (n, c) => n.find(x => has(x, c))[0] || null;
const put = (o, extra) => { for (const [k, v] of Object.entries(extra)) if (v !== undefined && v !== null && v !== false && v !== '') o[k] = v; return o; };

/* ---- icone: gli SVG della PWA riconosciuti dal disegno, con il nome che hanno in 30-icone-navigazione.js ---- */
const signature = svg => svg.find(() => true).map(n => Object.values(n.attrs).join(',')).join(';');
const ICONS = new Map();
const NAMES = ['target', 'turn', 'shield', 'run', 'med', 'xc', 'disc', 'undo', 'pen', 'save', 'down', 'up', 'eye', 'copy', 'chart', 'trend', 'leaf', 'sun', 'pause', 'sync', 'hash', 'x', 'check', 'info', 'people', 'cloud', 'bolt', 'spark', 'timer', 'zone', 'hist', 'warn', 'dots', 'trash', 'open', 'unlink', 'sliders', 'camera', 'pin', 'wind', 'person', 'map', 'flame', 'globe'];
/* le funzioni della PWA che disegnano le icone (le passa il ponte: qui non si carica l'app) */
export function registerIcons({ svgI, trophy, empty }) {
  const add = (html, name) => { const s = parseHtml(html).find(n => n.tag === 'svg')[0]; if (s) ICONS.set(signature(s), name); };
  for (const k of NAMES) add(svgI(k), k);
  add(trophy, 'trophy');
  for (const k of ['disc', 'chart', 'team', 'trophy']) add(empty(k, '', ''), k === 'team' ? 'people' : k);
}
const iconOf = n => { const s = n.tag === 'svg' ? n : n.find(x => x.tag === 'svg')[0]; return s ? ICONS.get(signature(s)) : undefined; };

/* ---- testo con pezzi in grassetto o colorati ---- */
const COLORS = { winT: 'win', losT: 'loss', livT: 'live', mu: 'mu', rd: 'loss', ac: 'win', rk0: 'dv-1', rk1: 'dv-2', rk2: 'dv-3', rk3: 'dv-4' };
function pieces(n, style, out) {
  if (n.tag === '#text') { out.push(Object.assign({ s: n.text.replace(/\s+/g, ' ') }, style)); return out; }
  if (n.tag === 'br') { out.push(Object.assign({ s: '\n' }, style)); return out; }
  if (n.tag === 'svg') return out;
  const here = Object.assign({}, style), c = cls(n), color = /(?:^|;)\s*color:var\(--(\w+)\)/.exec(n.attrs.style || '');
  if (n.tag === 'b' || n.tag === 'strong' || /font-weight:[6-9]00/.test(n.attrs.style || '')) here.b = true;
  if (c.includes('mu') || n.tag === 'small') here.c = 'mu';
  if (c.includes('red')) here.c = 'loss';
  if (color && COLORS[color[1]]) here.c = COLORS[color[1]];
  const key = /(?:^|;)\s*--c:var\(--(ch-\w+)\)/.exec(n.attrs.style || ''); if (key) out.push({ s: '● ', c: key[1] });   /* la legenda di un grafico: il pallino col colore della linea */
  const series = c.find(x => /^rk\d$/.test(x)); if (series) here.c = COLORS[series];   /* il colore della serie nel radar */
  n.childNodes.forEach((x, i) => { if (i && x.tag !== '#text' && n.childNodes[i - 1].tag !== '#text') out.push(Object.assign({ s: ' ' }, here)); pieces(x, here, out); });
  return out;
}
/* { s, runs? }: i pezzi solo se ce n'è uno diverso dal resto. `skip` = stile che è già di tutto il blocco */
function rich(nodes, skip) {
  const raw = []; let prev = null;
  for (const n of nodes) { if (prev && prev.tag !== '#text' && n.tag !== '#text') raw.push({ s: ' ' }); pieces(n, {}, raw); prev = n; }
  const runs = [];
  for (const p of raw) {
    let s = p.s.replace(/[^\S\n]+/g, ' ');
    if (s === '\n' && runs.length) runs[runs.length - 1].s = runs[runs.length - 1].s.replace(/ $/, '');
    if ((!runs.length || /\s$/.test(runs[runs.length - 1].s)) && /^\s/.test(s)) s = s.slice(1);
    if (!s) continue;
    const c = p.c === skip ? undefined : p.c, last = runs[runs.length - 1];
    if (last && !!last.b === !!p.b && last.c === c) last.s += s; else runs.push(put({ s }, { b: p.b, c }));
  }
  while (runs.length) { const last = runs[runs.length - 1]; last.s = last.s.replace(/\s+$/, ''); if (last.s) break; runs.pop(); }
  const s = runs.map(r => r.s).join('');
  return runs.some(r => r.b || r.c) ? { s, runs } : { s };
}

/* ---- tasti ---- */
const DANGER = /^(del|delg|evdel|tmdel|acrm|acrmgo|wd_x|epdel|edel|gtdel|tmrm)$/;
export function action(n) {
  const a = n.attrs, c = cls(n);
  const out = { a: a['data-a'], label: label(n) || a['aria-label'] || '' };
  /* titolo e spiegazione sotto, come nei tasti grandi della PWA */
  const meaningful = node => node.childNodes.filter(x => !(x.tag === '#text' && !x.text.trim()) && x.tag !== 'br' && x.tag !== 'svg');
  let parts = meaningful(n);
  /* le righe d'elenco (icona, `.lic`, freccia) e i titoli che si aprono hanno il testo dentro un contenitore */
  const inner = parts.find(x => x.tag !== '#text' && has(x, 'lic')) || (parts.length === 1 && parts[0].tag === 'span' ? parts[0] : null);
  if (inner) parts = meaningful(inner);
  const titled = parts.length > 1 && (
    ((parts[0].tag === 'b' || has(inner || n, 'fl2')) && parts.slice(1).every(x => has(x, 'mu') || x.tag === 'small' || x.tag === 'span')) ||
    (parts[0].tag === '#text' && parts.slice(1).every(x => x.tag === 'small' || has(x, 'fs12') || has(x, 'mu'))));
  if (titled) { out.label = label(parts[0]); out.detail = squash(parts.slice(1).map(textOf).join(' ')); }
  /* occhiello, nome, dati («Prima» · «vs Torino» · «18/10/2026»): il confronto */
  if (parts.length === 3 && parts[0].tag === 'small' && parts[1].tag === 'b') { out.label = label(parts[0]) + ': ' + label(parts[1]); out.detail = label(parts[2]); }
  /* la foto del giocatore dentro il tasto */
  const img = n.find(x => x.tag === 'img' && /^data:image\//.test(x.attrs.src || ''))[0];
  if (img) out.image = img.attrs.src;
  /* un tasto che è solo un'icona o un'iniziale prende la sua descrizione */
  if (a['aria-label'] && (out.label.length <= 1 || c.includes('swpa'))) { if (out.label.length === 1) out.glyph = out.label; out.label = a['aria-label']; }
  if (a.role === 'switch') { out.toggle = true; out.on = a['aria-checked'] === 'true'; out.label = a['aria-label'] || out.label; }
  if (a['data-v'] !== undefined) out.v = a['data-v'];
  if (a['data-i'] !== undefined) out.i = +a['data-i'];
  if (a['data-r'] !== undefined) out.r = a['data-r'];
  if (a['aria-label']) out.hint = a['aria-label'];
  if (c.includes('on') || c.includes('act') || a['aria-pressed'] === 'true') out.on = true;
  if (c.includes('off') || a.disabled !== undefined) { out.off = true; if (a['data-why']) out.why = a['data-why']; }
  if (c.includes('pri') || (c.includes('cfa') && !c.includes('dng'))) out.primary = true;
  if (c.includes('dng') || c.includes('red') || DANGER.test(out.a)) out.destructive = true;
  /* l'aspetto: grande, piccolo, solo testo, secondario, piccolo con icona sopra */
  const look = c.includes('ib') ? 'tool' : c.includes('stick') ? 'stick' : c.includes('lnk') ? 'link' : c.includes('big') ? 'big' : c.includes('xs') || c.includes('sm') ? 'small' : c.includes('alt') ? 'alt' : null;
  const dot = c.find(x => x.startsWith('hk-')) || (c.includes('pbm') && kid(n, 'pbd') ? 'hk-' + cls(kid(n, 'pbd')).find(x => x !== 'pbd') : null);   /* mappe del campo · esito della meta */
  return put(out, { look, icon: iconOf(n), dot: dot ? dot.slice(3) : null, state: c.includes('pbcur') ? 'now' : c.includes('pbfut') ? 'next' : c.includes('dim') ? 'dim' : null });
}
const buttonsIn = n => n.find(x => x.tag === 'button' && x.attrs['data-a'] && x.attrs['data-a'] !== 'swo');
const one = i => ({ t: 'buttons', style: 'stack', items: [i] });

const groupStyle = n => {
  const c = cls(n);
  if (c.includes('vbar')) return 'levels';
  if (c.includes('segc') || c.includes('seg2') || c.includes('seg')) return 'segmented';
  if (c.includes('secx')) return 'nav';
  if (c.includes('chips')) return 'chips';
  if (c.includes('avc2')) return 'tools';
  if (c.includes('grid') || c.includes('fmts') || c.includes('avp') || c.includes('cfr')) return 'grid';
  if (c.includes('row') || c.includes('lvX')) return 'row';
  return null;
};

/* ---- piccoli componenti ---- */
const tile = n => { const v = kid(n, 'kv'), s = kid(n, 'ks'); return put({ label: label(kid(n, 'kl') || n), value: v ? label(v) : '' }, { sub: s ? label(s) : null, on: has(n, 'hl') }); };
const miniTile = n => { const k = solid(n); return put({ label: k[0] ? label(k[0]) : '', value: k[1] ? label(k[1]) : '' }, { sub: k.slice(2).map(label).join(' '), kind: (cls(n).find(x => /^c-/.test(x)) || '').slice(2) || null }); };
const minis = n => n.children.filter(x => x.tag === 'div').map(miniTile);
const game = (n, ctx) => (ctx.games ? ctx.games(n.attrs['data-v']) : null);
/* «Titolo · 3» → titolo e valore */
const cutValue = s => { const m = /^(.*) · ([^·]+)$/.exec(s); return m ? [m[1], m[2]] : [s, '']; };
const isMinus = b => /^[−-]$/.test(label(b)), isPlus = b => label(b) === '+';

/* barre: colore (`sg-…`), lunghezza e tacca di riferimento (0…1) */
const tint = n => (cls(n).find(c => c.startsWith('sg-')) || 'sg-d').slice(3);
const pctOf = (n, prop) => { const m = n && new RegExp('(?:^|;)\\s*' + prop + ':([\\d.]+)%').exec(n.attrs.style || ''); return m ? Math.round(m[1] * 10) / 1000 : null; };
const markOf = n => pctOf(n.children.find(x => x.tag === 'u'), 'left');

/* titolo cliccabile con dentro il resto (filtri, altre impostazioni, legende, sezioni) */
function disclosure(button, blocks, style, extra) {
  const i = action(button);
  return put({ t: 'section', style, title: i.label, open: button.attrs['aria-expanded'] === 'true', action: i, blocks }, Object.assign({ detail: i.detail }, extra));
}
/* una riga con testo a sinistra e tasti a destra (eventi, partite da aggiungere) */
function entry(n) {
  const main = [], actions = [];
  let detail = null;
  const visit = x => {
    for (const c of x.childNodes) {
      if (c.tag === 'button') { if (c.attrs['data-a']) actions.push(action(c)); }
      else if (c.tag === 'div' && has(c, 'mu') && !hasControls(c)) detail = label(c);
      else if (c.tag !== '#text' && (hasControls(c) || (c.tag === 'span' && c.find(d => d.tag === 'div').length))) visit(c);
      else main.push(c);
    }
  };
  visit(n);
  return put(Object.assign({ t: 'entry' }, rich(main)), { detail, actions: actions.length ? actions : null });
}

/* riconoscitori: dalla classe al componente. Restituiscono true se hanno gestito il nodo */
const MAKERS = {
  /* i titoli grandi: dentro può esserci un tasto («Modifica», «Chiudi») */
  lt(n, out) { const b = buttonsIn(n)[0]; out.push(put({ t: 'heading', level: 1, s: squash(n.childNodes.filter(c => c.tag !== 'button').map(textOf).join('')) }, { action: b ? action(b) : null })); },
  back(n, out) { out.push({ t: 'back', action: Object.assign(action(n), { label: label(n).replace(/^‹\s*/, '') }) }); },
  h2r(n, out) { const h = n.find(x => x.tag === 'h2')[0], b = buttonsIn(n)[0]; out.push(put({ t: 'heading', level: 2, s: label(h || n) }, { action: b ? action(b) : null })); },
  kts(n, out) { out.push(put({ t: 'tiles', style: 'big', items: n.children.filter(x => has(x, 'kt')).map(tile) }, { columns: has(n, 'k3') ? 3 : null })); },
  mini(n, out) { out.push({ t: 'tiles', style: 'mini', items: minis(n) }); },
  /* titolo di un riquadro con il suo riassunto a destra («3 break fatti, 2 subiti» · «saldo +1») */
  orh(n, out) { const b = n.find(x => x.tag === 'b')[0], m = kid(n, 'mu'); out.push(put({ t: 'heading', level: 3, s: label(b || n) }, { trailing: m ? label(m) : null })); },
  /* un totale diviso nelle sue parti (12a, splitBar) */
  spl(n, out) {
    const v = kid(n, 'spv'), b = v.find(x => x.tag === 'b')[0], sm = v.find(x => x.tag === 'small')[0], bar = kid(n, 'spb'), note = kid(n, 'spm');
    out.push(put({ t: 'split', title: label(kid(n, 'spt')), value: label(b), sub: sm ? label(sm) : '', label: bar.attrs['aria-label'] || '',
      parts: n.find(x => has(x, 'spr')).map(r => ({ label: label(r.find(x => x.tag === 'span')[0]), value: +label(r.find(x => x.tag === 'b')[0]), kind: tint(r.children[0]) })) },
    { mark: markOf(bar), note: note ? label(note) : null }));
  },
  /* confronto fra voci: ogni riga ha nome, numero e barra che parte dallo stesso punto (12a, bars) */
  brr(n, out) {
    const name = kid(n, 'brn'), v = kid(n, 'brv'), sm = v.find(x => x.tag === 'small')[0], t = kid(n, 'brt'), fill = t.children.find(x => x.tag === 'i');
    out.push({ t: 'bars', items: [put({ label: label(name), value: label(v.find(x => x.tag === 'b')[0]), frac: pctOf(fill, 'width') || 0, kind: tint(fill) }, { sub: sm ? label(sm) : null, mark: markOf(t) })] });
  },
  /* un gruppo di barre con il suo titolo (confronto fra giocatori: una voce per volta) */
  bgr(n, out, ctx) {
    const h = kid(n, 'bgt'), sm = h.find(x => x.tag === 'small')[0];
    if (out.length) out.push({ t: 'divider' });
    out.push(put({ t: 'heading', level: 3, s: squash(h.childNodes.filter(c => c !== sm).map(textOf).join('')) }, { detail: sm ? label(sm) : null }));
    walk({ childNodes: n.childNodes.filter(c => c !== h) }, out, ctx);
  },
  /* il conto del plus/minus: Goal + Assist + Difese − Turnover = +/− (12a, equation) */
  eqn(n, out) {
    let sign = null; const items = [];
    for (const c of n.children) {
      if (c.tag === 'i') { sign = label(c); continue; }
      items.push(put({ value: label(c.find(x => x.tag === 'b')[0]), label: label(c.find(x => x.tag === 'small')[0]) }, { sign, total: has(c, 'eqt') })); sign = null;
    }
    out.push({ t: 'equation', items });
  },
  banner(n, out) { out.push({ t: 'banner', title: label(kid(n, 'bt')), score: label(kid(n, 'bs')), info: label(kid(n, 'bi')), won: /vittoria/i.test(label(kid(n, 'bt'))), drawn: /pareggio/i.test(label(kid(n, 'bt'))) || undefined }); },
  /* una meta della cronologia: chiusa è una riga, aperta ha gli eventi e chi era in campo (25, recapCard) */
  rc(n, out) {
    const head = kid(n, 'rch'), edit = kid(n, 'rce'), chips = kid(n, 'chips'), rev = kid(n, 'rev'), score = kid(n, 'rsc'), rcm = kid(n, 'rcm'), open = head.attrs['aria-expanded'] === 'true';
    const extra = n.children.filter(x => x.tag === 'div' && has(x, 'mu') && has(x, 'mt6')).map(label).join(' · '), info = label(kid(rcm, 'mu')), tag = label(kid(n, 'rtag')), sc = score ? textOf(score).replace(/\s+/g, '') : null;
    const toggle = action(head); toggle.label = ['Meta ' + label(kid(n, 'rcb')), tag, kid(rcm, 'red') ? 'da controllare' : '', info, sc].filter(Boolean).join(', '); delete toggle.icon; delete toggle.detail;
    out.push({ t: 'recaps', items: [put({ number: label(kid(n, 'rcb')), tag, tone: has(n, 'win') ? 'win' : has(n, 'loss') ? 'loss' : 'live', strong: has(n, 'brk'), open, toggle,
      info, events: rev ? rev.children.map(label) : [], chips: chips ? buttonsIn(chips).map(action) : [] },
    { score: sc, warning: !!kid(rcm, 'red'), extra, edit: edit ? action(edit) : null })] });
  },
  stpr(n, out) { const b = n.find(x => x.tag === 'b')[0], bs = buttonsIn(n), [l, v] = cutValue(label(b)); out.push({ t: 'stepper', label: l, value: v, minus: action(bs[0]), plus: action(bs[1]) }); },
  swr(n, out) {
    const b = buttonsIn(n)[0], d = kid(n, 'mu'); if (!b) return false;
    const item = action(b); if (d) item.detail = label(d); out.push(one(item));
  },
  kvr(n, out) { const k = solid(n); out.push({ t: 'kv', items: [{ label: label(k[0]), text: k.slice(1).map(label).join(' ') }] }); },
  pcr(n, out) {
    const l = kid(n, 'pcl'), v = n.children.filter(x => x.tag === 'b').pop(), d = l.find(x => x.tag === 'small')[0];
    out.push({ t: 'kv', items: [put({ label: squash(l.childNodes.filter(c => c !== d).map(textOf).join('')), text: label(v) }, { detail: d ? label(d) : null })] });
  },
  pcs(n, out) { out.push({ t: 'divider' }); },
  li(n, out) {
    const i = action(n), ico = kid(n, 'ico'), col = ico && /background:(#[0-9a-f]{6})/i.exec(ico.attrs.style || ''), tail = kid(n, 'lir'), sub = kid(n, 'gmt');
    if (sub) i.detail = sub.find(x => has(x, 'gmi')).map(label).join(' · ');
    out.push({ t: 'list', items: [put({ action: i, title: i.label }, { icon: ico ? iconOf(ico) : null, color: col ? col[1] : null, detail: i.detail, trailing: tail ? label(tail) : null })] });
  },
  pte(n, out) { out.push(entry(n)); },
  pl(n, out) { out.push(entry(n)); },
  pt(n, out) { if (n.tag === 'button') return false; out.push(entry(n)); },
  gc(n, out, ctx) { const g = game(n, ctx); if (!g) return false; out.push({ t: 'game', game: g }); },
  pinw(n, out, ctx) { const g = ctx.pinned && ctx.pinned(); if (!g) return false; out.push({ t: 'pinned', game: g }); },
  pr(n, out) {
    const open = kid(n, 'prop'), photo = kid(n, 'pav2'), num = kid(n, 'pnum'), name = kid(n, 'pnm'), sum = kid(n, 'prsum');
    out.push(put({ t: 'player', name: name ? name.attrs.value || '' : '', open: open ? action(open) : null, photo: photo ? action(photo) : null, initial: photo ? label(photo) : '',
      num: num ? field(num) : null, field: name ? field(name) : null, duplicate: !!(num && has(num, 'dup')),
      groups: n.find(x => has(x, 'seg2')).map(s => put({ items: buttonsIn(s).map(action) }, { own: has(s, 'ovr') })) }, { summary: sum ? label(sum) : null }));
  },
  /* riga con un'azione che compare scorrendo di lato: si attacca alla riga stessa */
  swp(n, out, ctx) {
    const kids = []; walk(kid(n, 'swpc') || n, kids, ctx);
    const b = n.children.find(x => has(x, 'swpa'));
    if (b) { const remove = action(b); remove.icon = remove.icon || iconOf(b); const row = kids.find(k => ['player', 'entry', 'game'].includes(k.t)); if (row) { if (row.t !== 'game') row.remove = remove; } else kids.push(one(remove)); }
    out.push(...kids);
  },
  emp(n, out) {
    const title = n.children.find(x => x.tag === 'b'), text = n.children.find(x => x.tag === 'div' && has(x, 'mu'));
    out.push(put({ t: 'empty', title: title ? label(title) : '', text: text ? label(text) : '', items: n.children.filter(x => x.tag === 'button').map(action), card: has(n, 'card') },
      { icon: iconOf(n), steps: n.find(x => has(x, 'obs')).map(s => put({ n: label(s.children[0]), title: label(s.find(x => x.tag === 'b')[0]), text: label(kid(s, 'mu')) }, { done: has(s, 'ok') })) }));
  },
  pch(n, out) {
    const pill = kid(n, 'pill'), b = n.children.find(x => x.tag === 'b'), right = n.children.find(x => x !== b && x !== pill && x.tag !== '#text');
    const btn = buttonsIn(n)[0];
    out.push(put({ t: 'heading', level: 3, s: label(b || n) }, { pill: pill ? put({ s: label(pill) }, { tone: has(pill, 'us') ? 'us' : has(pill, 'them') ? 'them' : null }) : null, action: btn ? action(btn) : null, trailing: !pill && !btn && right ? label(right) : null }));
  },
  pbh(n, out) { const pill = kid(n, 'pill'), m = kid(n, 'mu'); out.push(put({ t: 'heading', level: 3, s: '' }, { pill: pill ? put({ s: label(pill) }, { tone: has(pill, 'us') ? 'us' : 'them' }) : null, trailing: m ? label(m) : null })); },
  pbp(n, out) { const m = +n.attrs['aria-valuemax'] || 1; out.push({ t: 'progress', value: Math.min(1, (+n.attrs['aria-valuenow'] || 0) / m) }); },
  pbl(n, out) {
    const groups = [];
    for (const c of n.children) {
      if (has(c, 'pbg')) groups.push({ title: label(c), items: [] });
      else if (c.tag === 'button') {
        if (!groups.length) groups.push({ title: '', items: [] });
        const kind = cls(c).find(x => x.startsWith('t-')), i = action(c);
        i.label = label(kid(c, 'pbx'));
        groups[groups.length - 1].items.push(put({ n: label(kid(c, 'pbn')), time: label(kid(c, 'pbt')), action: i }, { kind: kind ? kind.slice(2) : null }));
      }
    }
    out.push({ t: 'steps', groups });
  },
  zb(n, out) { out.push({ t: 'zones', label: n.attrs['aria-label'] || '', items: n.children.map(i => ({ label: '', value: '', kind: cls(i)[0] || '', weight: +((/flex:([\d.]+)/.exec(i.attrs.style || '') || [])[1] || 0) })) }); },
  zbl(n, out) {
    const z = out[out.length - 1]; if (!z || z.t !== 'zones') return false;
    n.children.forEach((s, i) => { const b = s.find(x => x.tag === 'b')[0]; if (z.items[i]) { z.items[i].value = b ? label(b) : ''; z.items[i].label = squash(s.childNodes.filter(c => c !== b).map(textOf).join('')); } });
  },
  hml(n, out) { const k = n.children, sw = kid(n, 'hms'); out.push(put({ t: 'scale', from: label(k[0]), to: label(k[2] || k[0]), steps: sw ? sw.children.map(i => +((/opacity:([\d.]+)/.exec(i.attrs.style || '') || [])[1] || 1)) : [] }, { note: k[3] ? label(k[3]) : null, dot: heatOf(n) })); },
  hefk(n, out) { out.push({ t: 'legend', items: n.children.map(s => ({ label: label(s), color: (cls(s.children[0] || s).find(c => /^hef\d$/.test(c)) || '') })) }); },
  hs(n, out) { const b = n.find(x => x.tag === 'b')[0], p = n.find(x => x.tag === 'p')[0]; out.push(put(Object.assign({ t: 'help', title: b ? label(b) : '' }, { text: p ? label(p) : '' }), { icon: iconOf(n) })); },
  hero(n, out) {
    const p = kid(n, 'pav'), m = kid(n, 'mu'), x = kid(n, 'pimx'), num = kid(n, 'pn') || kid(n, 'pnb');
    out.push(put({ t: 'hero', name: label(kid(n, 'hn')), sub: m ? label(m) : '', number: num ? label(num) : '' }, { photo: p ? action(p) : null, remove: x ? action(x) : null }));
  },
  zrow(n, out) { const k = solid(n), s = kid(n, 'seg'); out.push({ t: 'heading', level: 4, s: label(k[0]) }, { t: 'buttons', style: 'segmented', items: buttonsIn(s || n).map(action) }); },
  pbg(n, out) { out.push({ t: 'heading', level: 4, s: label(n) }); },
  evsum(n, out) { const m = kid(n, 'mu'); out.push(put(Object.assign({ t: 'text', tone: 'body' }, rich(n.childNodes.filter(c => c !== m)))  , {})); if (m) out.push({ t: 'text', tone: 'mu', s: label(m) }); },
  cst(n, out) { out.push(Object.assign({ t: 'text', tone: has(n, 'bad') ? 'loss' : 'status' }, rich(n.childNodes))); },
  /* lo stato dei salvataggi: icona, che cosa è al sicuro, che cosa succede adesso (ok · wait · warn) */
  svs(n, out) { const x = kid(n, 'svx'); out.push(put({ t: 'help', title: label(x.find(y => y.tag === 'b')[0]), text: label(kid(x, 'mu')) }, { icon: iconOf(n), tone: cls(n).find(c => /^(ok|wait|warn)$/.test(c)) })); },
  ver() {},   /* la versione la scrive l'app, in fondo alla schermata */
  rlab() {},
  hdr(n, out, ctx) { walk(n, out, ctx); }
};
const heatOf = n => { for (let p = n; p; p = p.parent) if (p.attrs) { const c = cls(p).find(x => x.startsWith('hk-')); if (c) return c.slice(3); } return null; };

const field = n => { const a = n.attrs; return put({ t: 'field', id: a.id || '', kind: n.tag === 'textarea' ? 'multiline' : a.type || 'text', label: a['aria-label'] || a.placeholder || '', placeholder: a.placeholder || '', value: n.tag === 'textarea' ? textOf(n) : a.value || '' }, { bad: has(n, 'dup') }); };

function table(n) {
  const c = cls(n), rows = n.rows.map(r => ({
    head: r.cells.some(x => x.tag === 'th') && !r.cells.some(x => x.tag === 'td'),
    cells: r.cells.map(x => {
      const b = x.find(y => y.tag === 'button' && y.attrs['data-a'])[0] || (x.attrs['data-a'] ? x : null), src = b || x;
      const sub = src.childNodes.find(y => y.tag === 'span' && (has(y, 'mu') || has(y, 'slg')) && !has(y, 'slg')) || src.childNodes.find(y => y.tag === 'small' || (y.tag === 'div' && !has(y, 'pname')));
      const main = sub && src.childNodes.length > 1 ? squash(src.childNodes.filter(y => y !== sub).map(textOf).join('')) : label(x);
      return put({ s: main }, { sub: sub && src.childNodes.length > 1 ? label(sub) : null, action: b ? action(b) : null, bold: x.find(y => y.tag === 'b').length > 0, best: has(x, 'best') || x.find(y => has(y, 'bst')).length > 0, sorted: has(x, 'sorted'), mu: has(x, 'mu'), span: x.attrs.colspan ? +x.attrs.colspan : null });
    }),
    ...(r.attrs['data-a'] ? { action: action(r) } : {})
  }));
  return rows.length ? { t: 'table', style: c.includes('ptab') ? 'players' : c.includes('grp') ? 'groups' : 'compare', rows } : null;
}

const SMALL = /^(mu|fs12|fs13|legend|hint|tmnote|wlow|sbt|cm)$/;
const isLabel = n => has(n, 'lb') || has(n, 'lbm');
/* il riquadro di avviso */
const cardTone = n => { const c = cls(n); return c.includes('crit') ? 'loss' : c.includes('ok') ? 'win' : c.includes('warn') || c.includes('warnc') ? 'warn' : null; };

function walk(node, out, ctx = {}) {
  let inline = [];
  const small = ctx.tone;
  const flush = () => {
    const nodes = inline; inline = [];
    if (!nodes.some(n => n.tag !== '#text' || n.text.trim())) return;
    const t = rich(nodes, small);
    if (!t.s) return;
    /* una riga tutta in grassetto è un titoletto */
    if (t.runs && t.runs.length === 1 && t.runs[0].b && !t.runs[0].c && !small) { out.push({ t: 'heading', level: 3, s: t.s }); return; }
    out.push(Object.assign({ t: 'text' }, t, small ? { tone: small } : {}));
  };
  const kids = node.childNodes;
  for (let at = 0; at < kids.length; at++) {
    const n = kids[at];
    if (isDrawing(n)) { flush(); const d = drawing(n); if (d) out.push(d); continue; }
    if (n.tag === 'svg' || n.tag === 'script' || n.tag === 'style' || (n.attrs && n.attrs.hidden !== undefined)) continue;
    if (n.tag === '#text') { inline.push(n); continue; }
    if (n.tag === 'div' && n.find(x => x.attrs.id === 'glassr').length && !has(n, 'card')) continue;
    /* l'effetto vetro riguarda solo la pagina web: in SwiftUI i materiali sono quelli di iOS */
    if (has(n, 'card') && n.find(x => x.attrs.id === 'glassr').length) { const h = out[out.length - 1]; if (h && h.t === 'heading') out.pop(); continue; }
    if (isLabel(n) && !hasControls(n)) {
      flush();
      const sub = n.find(x => x.tag === 'small')[0];
      out.push(put({ t: 'heading', level: 4, s: squash(n.childNodes.filter(c => c !== sub).map(textOf).join('')) }, { detail: sub ? label(sub) : null }));
      continue;
    }
    const maker = cls(n).find(c => Object.prototype.hasOwnProperty.call(MAKERS, c) && !(c === 'pr' && !kid(n, 'pnm')) && !(c === 'mini' && !n.children.some(x => x.tag === 'div')));
    if (maker) { flush(); if (MAKERS[maker](n, out, ctx) !== false) continue; }
    if (INLINE.has(n.tag) && !hasControls(n)) { inline.push(n); continue; }
    flush();
    if (n.tag === 'button') {
      if (!n.attrs['data-a'] || n.attrs['data-a'] === 'swo') continue;
      const c = cls(n);
      if (c.includes('hdb') || c.includes('lgb')) {
        /* dentro il titolo che si apre va tutto ciò che lo segue nello stesso riquadro */
        const rest = []; walk({ childNodes: kids.slice(at + 1) }, rest, ctx);
        out.push(disclosure(n, rest, c.includes('lgb') ? 'legend' : 'plain'));
        return out;
      }
      out.push(one(action(n)));
    }
    else if (n.tag === 'input' || n.tag === 'textarea' || n.tag === 'select') { if (!['file', 'hidden'].includes(n.attrs.type)) out.push(field(n)); }
    else if (n.tag === 'table') { const t = table(n); if (t) out.push(t); }
    else if (/^h[1-6]$/.test(n.tag)) {
      const b = buttonsIn(n)[0];
      const s = squash(n.childNodes.filter(c => c.tag !== 'button').map(textOf).join(''));
      const list = buttonsIn(n).filter(x => x.attrs['data-a'] !== 'edm').map(action);   /* qui «Elimina» si vede sempre: il tasto che la fa comparire non serve */
      if (s) out.push(put({ t: 'heading', level: n.tag === 'h3' ? 1 : 2, s }, { id: n.attrs.id, action: list[0] }));
      list.slice(s ? 1 : 0).forEach(i => out.push(one(i)));
    }
    else {
      const c = cls(n), style = groupStyle(n);
      /* righe «voce − valore +» */
      const bs = n.children.filter(x => x.tag === 'button');
      if (c.includes('row') && bs.length === 2 && isMinus(bs[0]) && isPlus(bs[1])) {
        const value = n.children[n.children.indexOf(bs[0]) + 1], first = n.children[0];
        const sub = first.find(x => has(x, 'mu'))[0];
        out.push(put({ t: 'stepper', label: squash(first.childNodes.filter(x => x !== sub).map(textOf).join('')), value: value === bs[1] ? '' : label(value), minus: action(bs[0]), plus: action(bs[1]) }, { detail: sub ? label(sub) : null }));
        continue;
      }
      const tone = c.includes('red') ? 'loss' : c.some(x => SMALL.test(x)) || /color:var\(--mu\)/.test(n.attrs.style || '') ? 'mu' : ctx.tone;
      const inner = []; walk(n, inner, Object.assign({}, ctx, { tone }));
      const onlyButtons = inner.length && inner.every(k => k.t === 'buttons');
      if (style && onlyButtons) out.push({ t: 'buttons', style, items: inner.flatMap(k => k.items) });
      else if (style === 'row' && inner.some(k => k.t === 'field') && inner.every(k => k.t === 'field' || k.t === 'buttons')) out.push({ t: 'row', blocks: inner });
      /* giocatore da controllare più volte (ruolo, linea, genere) */
      else if (c.includes('prc') && onlyButtons) out.push({ t: 'groups', groups: inner.map(k => ({ items: k.items })) });
      else if (c.includes('card') && inner.length && inner[0].t === 'section' && inner[0].style === 'plain') {
        /* un riquadro che si apre toccando il titolo: il resto del riquadro è il suo contenuto */
        const s = inner.shift(); s.style = 'card'; s.blocks.push(...inner); out.push(s);
      }
      else if (c.includes('card')) { if (inner.length) out.push(put({ t: 'card', blocks: inner }, { tone: cardTone(n) })); }
      else if (c.includes('nfrdy')) { if (inner.length) out.push(put({ t: 'card', blocks: inner }, { tone: cardTone(n) || 'plain' })); }
      else out.push(...inner);
    }
  }
  flush();
  return out;
}

/* pezzi uguali e vicini diventano un gruppo solo (righe di un elenco, voci e valori, tessere delle linee) */
function group(blocks) {
  const out = [];
  blocks.forEach((b, i) => {
    /* i selettori di data e ora di iOS hanno già il loro nome accanto */
    if (b.t === 'text' && blocks[i + 1] && ['date', 'time'].includes(blocks[i + 1].kind)) return;
    if (b.blocks) b.blocks = group(b.blocks);
    const last = out[out.length - 1], next = blocks[i + 1];
    /* due o tre scelte di cui una accesa sono sempre un selettore, anche se nella PWA la riga non ne ha la classe */
    if (b.t === 'buttons' && b.style === 'row' && b.items.length > 1 && b.items.length < 4 && b.items.every(x => x.a === b.items[0].a && !x.look) && b.items.some(x => x.on)) b.style = 'segmented';
    /* una parola grigia sopra dei comandi è la loro etichetta */
    if (b.t === 'text' && next && (next.t === 'field' || (next.t === 'buttons' && ['segmented', 'chips', 'grid'].includes(next.style))) && b.s.length <= 40 && !b.s.endsWith('.')) { const { tone, runs, ...rest } = b; if (tone === 'mu' || (runs && runs.length === 1)) b = Object.assign(rest, { t: 'heading', level: 4 }); }
    if (last && last.t === b.t && ['list', 'kv', 'bars', 'recaps'].includes(b.t)) last.items.push(...b.items);
    else if (last && b.t === 'buttons' && last.t === 'buttons' && b.style === 'stack' && last.style === 'stack' && b.items[0].toggle && last.items[0].toggle) last.items.push(...b.items);
    else out.push(b);
  });
  return out;
}
const blocksFrom = (root, ctx) => group(walk(root, [], ctx || {}));
export const blocksOf = (html, ctx) => blocksFrom(parseHtml(html), ctx);

const drop = n => n.parent.childNodes.splice(n.parent.childNodes.indexOf(n), 1);

/* schermata intera: la pagina, più il pannello aperto (selettore, conferma, foglio, report) se c'è */
export function screenBlocks(html, { dropHeader = false, dropAccount = false, games = null, pinned = null } = {}) {
  const root = parseHtml(html), ctx = { games, pinned };
  /* con iCloud non ci sono account da gestire: via accesso, uscita ed elenco degli account */
  if (dropAccount) {
    for (const n of root.find(n => /^(syin|syout)$/.test(n.attrs['data-a'] || ''))) drop(n);
    for (const n of root.find(n => n.tag === 'b' && label(n) === 'Account su questo dispositivo')) { const box = n.parent; if (box.parent) drop(box); }
  }
  /* l'intestazione della partita diventa la barra nativa (punteggio, «Partite», aiuto, modalità campo) */
  if (dropHeader) for (const h of root.find(n => has(n, 'hdr'))) drop(h);
  const modals = root.find(n => has(n, 'modal'));
  let modal = null;
  if (modals.length) {
    const m = modals[0], sheet = m.find(n => has(n, 'sheet'))[0] || m;
    const title = sheet.find(n => n.tag === 'h3')[0], tag = sheet.find(n => has(n, 'pkt'))[0], warn = sheet.find(n => has(n, 'cw'))[0];
    modal = { title: title ? label(title) : '', kind: has(sheet, 'cfm') ? 'confirm' : has(sheet, 'hlp') ? 'help' : 'sheet', dismiss: m.attrs['data-a'] || null };
    if (title) drop(title);
    if (tag) { modal.tag = { text: label(tag), kind: cls(tag).find(x => /^(goal|to|def|inj)$/.test(x)) || '' }; drop(tag.parent); }
    if (warn) warn.attrs.class += ' red';
    modal.blocks = blocksFrom(sheet, ctx);
    drop(m);
  }
  return { blocks: blocksFrom(root, ctx), modal };
}

/* tutte le azioni presenti in una lista di blocchi (serve ai test) */
export function actionsIn(x, out = []) {
  if (Array.isArray(x)) x.forEach(v => actionsIn(v, out));
  else if (x && typeof x === 'object') { if (typeof x.a === 'string' && typeof x.label === 'string') out.push(x); else Object.values(x).forEach(v => actionsIn(v, out)); }
  return out;
}
