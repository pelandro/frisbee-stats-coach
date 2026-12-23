/* Da una schermata della PWA (HTML generato dall'app) a una descrizione in blocchi che SwiftUI disegna con controlli veri.
   Non è una pagina web: non ci sono stili né HTML sul telefono, solo titoli, testi, tasti, campi e tabelle.
   È usata per le schermate che non hanno ancora una vista nativa su misura: così ogni funzione resta raggiungibile
   e le azioni (data-a / data-v) sono per costruzione le stesse della PWA. */
import { parseHtml } from '../minidom.js';
import { drawing, isDrawing } from './drawing.js';

const INLINE = new Set(['#text', 'b', 'span', 'small', 'i', 'strong', 'em', 'br', 'sup', 'sub', 'u', 'a']);
const cls = n => (n.attrs && n.attrs.class ? n.attrs.class.split(/\s+/) : []);
const squash = s => s.replace(/\s+/g, ' ').trim();
/* il testo di un nodo, con uno spazio fra i pezzi che a schermo stanno su righe o colonne diverse */
const textOf = n => (n.tag === '#text' ? n.text : n.tag === 'br' ? '\n' : n.tag === 'svg' ? '' : n.childNodes.map((c, i) => (i && c.tag !== '#text' && n.childNodes[i - 1].tag !== '#text' ? ' ' : '') + textOf(c)).join(''));
const label = n => squash(textOf(n));
const hasControls = n => n.childNodes.some(c => c.tag === 'button' || c.tag === 'input' || c.tag === 'textarea' || c.tag === 'table' || (c.tag !== '#text' && hasControls(c)));

export function action(n) {
  const a = n.attrs, c = cls(n);
  const out = { a: a['data-a'], label: label(n) || a['aria-label'] || '' };
  /* titolo e spiegazione sotto, come nei tasti grandi della PWA */
  const meaningful = node => node.childNodes.filter(x => !(x.tag === '#text' && !x.text.trim()) && x.tag !== 'br' && x.tag !== 'svg');
  let parts = meaningful(n);
  /* le righe d'elenco (icona, `.lic`, freccia) e i titoli che si aprono hanno il testo dentro un contenitore */
  const inner = parts.find(x => x.tag !== '#text' && cls(x).includes('lic')) || (parts.length === 1 && parts[0].tag === 'span' ? parts[0] : null);
  if (inner) parts = meaningful(inner);
  const titled = parts.length > 1 && (
    (parts[0].tag === 'b' && parts.slice(1).every(x => cls(x).includes('mu') || x.tag === 'small' || x.tag === 'span')) ||
    (parts[0].tag === '#text' && parts.slice(1).every(x => x.tag === 'small')));
  if (titled) { out.label = label(parts[0]); out.detail = squash(parts.slice(1).map(textOf).join(' ')); }
  /* la foto del giocatore dentro il tasto */
  const img = n.find(x => x.tag === 'img' && /^data:image\//.test(x.attrs.src || ''))[0];
  if (img) out.image = img.attrs.src;
  /* un tasto che è solo un'icona o un'iniziale prende la sua descrizione */
  if (a['aria-label'] && (out.label.length <= 1 || /^(swpa)$/.test(a.class || ''))) out.label = a['aria-label'];
  if (a.role === 'switch') { out.toggle = true; out.on = a['aria-checked'] === 'true'; out.label = a['aria-label'] || out.label; }
  if (a['data-v'] !== undefined) out.v = a['data-v'];
  if (a['data-i'] !== undefined) out.i = +a['data-i'];
  if (a['data-r'] !== undefined) out.r = a['data-r'];
  if (a['aria-label']) out.hint = a['aria-label'];
  if (c.includes('on') || c.includes('act') || a['aria-pressed'] === 'true') out.on = true;
  if (c.includes('off') || a.disabled !== undefined) { out.off = true; if (a['data-why']) out.why = a['data-why']; }
  if (c.includes('pri')) out.primary = true;
  if (c.includes('dng') || /^(del|delg|evdel|tmdel|acrm|acrmgo|wd_x)$/.test(out.a)) out.destructive = true;
  return out;
}

const groupStyle = n => { const c = cls(n); return c.includes('segc') || c.includes('seg2') ? 'segmented' : c.includes('chips') ? 'chips' : c.includes('grid') || c.includes('fmts') ? 'grid' : c.includes('row') ? 'row' : null; };

function walk(node, out) {
  let inline = [], lastElement = false;
  const flush = () => { const s = squash(inline.join('')); inline = []; if (s) out.push({ t: 'text', s }); };
  for (const n of node.childNodes) {
    if (isDrawing(n)) { flush(); const d = drawing(n); if (d) out.push(d); continue; }
    if (n.tag === 'svg' || n.tag === 'script' || n.tag === 'style' || (n.attrs && n.attrs.hidden !== undefined)) continue;
    if (n.tag === 'div' && n.find(x => x.attrs.id === 'glassr').length && !cls(n).includes('card')) continue;
    /* l'effetto vetro riguarda solo la pagina web: in SwiftUI i materiali sono quelli di iOS */
    if (cls(n).includes('card') && n.find(x => x.attrs.id === 'glassr').length) continue;
    if (INLINE.has(n.tag) && !(n.tag !== '#text' && hasControls(n))) {
      const element = n.tag !== '#text';
      if (element && lastElement) inline.push(' ');          // due pezzi affiancati solo grazie al CSS
      inline.push(n.tag === 'br' ? ' ' : textOf(n));
      lastElement = element;
      continue;
    }
    flush();
    lastElement = false;
    /* riga «titolo, spiegazione, interruttore»: un solo controllo, senza ripetere il titolo */
    if (cls(n).includes('swr')) {
      const b = n.find(x => x.tag === 'button' && x.attrs['data-a'])[0], d = n.find(x => cls(x).includes('mu'))[0];
      if (b) { const item = action(b); if (d) item.detail = label(d); out.push({ t: 'buttons', style: 'stack', items: [item] }); continue; }
    }
    /* riga «voce · valore» */
    if (cls(n).includes('kvr')) {
      const s = n.childNodes.map(label).filter(Boolean).join(': ');
      if (s) out.push({ t: 'text', s });
      continue;
    }
    if (n.tag === 'button') { if (n.attrs['data-a'] && n.attrs['data-a'] !== 'swo') out.push({ t: 'buttons', style: 'stack', items: [action(n)] }); }
    else if (n.tag === 'input' || n.tag === 'textarea' || n.tag === 'select') {
      const a = n.attrs;
      if (a.type === 'file' || a.type === 'hidden') continue;
      out.push({ t: 'field', id: a.id || '', kind: n.tag === 'textarea' ? 'multiline' : a.type || 'text', label: a['aria-label'] || a.placeholder || '', placeholder: a.placeholder || '', value: n.tag === 'textarea' ? textOf(n) : a.value || '' });
    }
    else if (n.tag === 'table') {
      const rows = n.rows.map(r => ({ head: r.cells.some(c => c.tag === 'th') && !r.cells.some(c => c.tag === 'td'),
        cells: r.cells.map(c => { const b = c.find(x => x.tag === 'button' && x.attrs['data-a'])[0] || (c.attrs['data-a'] ? c : null); return b ? { s: label(c), action: action(b) } : { s: label(c) }; }),
        ...(r.attrs['data-a'] ? { action: action(r) } : {}) }));
      if (rows.length) out.push({ t: 'table', rows });
    }
    else if (/^h[1-6]$/.test(n.tag) || cls(n).includes('lt')) {
      const kids = []; walk(n, kids);
      const s = squash(n.childNodes.filter(c => c.tag !== 'button').map(textOf).join(''));
      if (s) out.push({ t: 'heading', s });
      kids.filter(k => k.t === 'buttons').forEach(k => out.push(k));
    }
    else {
      const kids = []; walk(n, kids);
      const style = groupStyle(n);
      if (style && kids.length && kids.every(k => k.t === 'buttons')) out.push({ t: 'buttons', style, items: kids.flatMap(k => k.items) });
      else if (cls(n).includes('card') || cls(n).includes('rc')) { if (kids.length) out.push({ t: 'card', blocks: kids }); }
      else out.push(...kids);
    }
  }
  flush();
  return out;
}

export const blocksOf = html => walk(parseHtml(html), []);

/* schermata intera: la pagina, più il pannello aperto (selettore, conferma, foglio, report) se c'è */
export function screenBlocks(html, { dropHeader = false, dropAccount = false, dropRetry = false } = {}) {
  const root = parseHtml(html);
  /* con iCloud non ci sono account da gestire: via accesso, uscita ed elenco degli account */
  if (dropAccount) {
    for (const n of root.find(n => /^(syin|syout)$/.test(n.attrs['data-a'] || ''))) n.parent.childNodes.splice(n.parent.childNodes.indexOf(n), 1);
    for (const n of root.find(n => n.tag === 'b' && label(n) === 'Account su questo telefono')) { const box = n.parent; if (box.parent) box.parent.childNodes.splice(box.parent.childNodes.indexOf(box), 1); }
  }
  /* senza iCloud non c'è nessun servizio online da riprovare */
  if (dropRetry) for (const n of root.find(n => n.attrs['data-a'] === 'retrydb')) n.parent.childNodes.splice(n.parent.childNodes.indexOf(n), 1);
  /* l'intestazione della partita diventa la barra nativa (punteggio, «Partite», aiuto, modalità campo) */
  if (dropHeader) for (const h of root.find(n => cls(n).includes('hdr'))) h.parent.childNodes.splice(h.parent.childNodes.indexOf(h), 1);
  const modals = root.find(n => cls(n).includes('modal'));
  let modal = null;
  if (modals.length) {
    const m = modals[0], sheet = m.find(n => cls(n).includes('sheet'))[0] || m;
    const title = sheet.find(n => n.tag === 'h3')[0];
    modal = { title: title ? label(title) : '', dismiss: m.attrs['data-a'] || null, blocks: walk(sheet, []).filter(b => !(b.t === 'heading' && title && b.s === label(title))) };
    m.parent.childNodes.splice(m.parent.childNodes.indexOf(m), 1);
  }
  return { blocks: walk(root, []), modal };
}

/* tutte le azioni presenti in una lista di blocchi (serve ai test) */
export function actionsIn(blocks, out = []) {
  for (const b of blocks) {
    if (b.t === 'buttons') out.push(...b.items);
    else if (b.t === 'card') actionsIn(b.blocks, out);
    else if (b.t === 'table') for (const r of b.rows) { if (r.action) out.push(r.action); for (const c of r.cells) if (c.action) out.push(c.action); }
  }
  return out;
}
