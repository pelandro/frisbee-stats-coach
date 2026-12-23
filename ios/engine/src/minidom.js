/* Lettore di HTML ridottissimo, solo per il report che l'app stessa genera (20-report.js, ben formato e con il testo già «escapato»):
   serve a 22-esporta-pdf.js, che nel browser usa DOMParser. Non è un lettore di HTML generico. */
const VOID = new Set(['br', 'hr', 'img', 'input', 'meta', 'link']);
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };
const unescapeHtml = s => s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => {
  if (e[0] !== '#') return ENT[e] !== undefined ? ENT[e] : m;
  const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  return n >= 0 && n <= 0x10FFFF ? String.fromCodePoint(n) : m;
});

class Node {
  constructor(tag, attrs, text) { this.tag = tag; this.attrs = attrs || {}; this.text = text; this.childNodes = []; this.parent = null; }
  append(n) { n.parent = this; this.childNodes.push(n); }
  get tagName() { return this.tag.toUpperCase(); }
  get children() { return this.childNodes.filter(n => n.tag !== '#text'); }
  getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; }
  get textContent() { return this.tag === '#text' ? this.text : this.childNodes.map(n => n.textContent).join(''); }
  find(pred, out = []) { for (const c of this.children) { if (pred(c)) out.push(c); c.find(pred, out); } return out; }
  querySelectorAll(sel) { const t = sel.toLowerCase(); return this.find(n => n.tag === t); }
  replaceWith(s) { const t = new Node('#text', null, String(s)); t.parent = this.parent; const a = this.parent.childNodes; a[a.indexOf(this)] = t; }
  getElementById(id) { return this.find(n => n.attrs.id === id)[0] || null; }
  get rows() { return this.find(n => n.tag === 'tr'); }
  get cells() { return this.children.filter(n => n.tag === 'td' || n.tag === 'th'); }
}

export function parseHtml(html) {
  const root = new Node('#root');
  let cur = root;
  const re = /<!--[\s\S]*?-->|<\/([a-zA-Z][\w:-]*)\s*>|<([a-zA-Z][\w:-]*)((?:\s+[^\s"'>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*(\/?)>|([^<]+|<)/g;
  let m;
  while ((m = re.exec(html))) {
    if (m[1]) { const t = m[1].toLowerCase(); let n = cur; while (n !== root && n.tag !== t) n = n.parent; if (n !== root) cur = n.parent; }
    else if (m[2]) {
      const attrs = {}, ar = /([^\s"'>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
      let a; while ((a = ar.exec(m[3] || ''))) attrs[a[1].toLowerCase()] = unescapeHtml(a[2] ?? a[3] ?? a[4] ?? '');
      const node = new Node(m[2].toLowerCase(), attrs);
      cur.append(node);
      if (!m[4] && !VOID.has(node.tag)) cur = node;
    } else if (m[5]) cur.append(new Node('#text', null, unescapeHtml(m[5])));
  }
  return root;
}
export class DOMParserShim { parseFromString(s) { return parseHtml(String(s)); } }
