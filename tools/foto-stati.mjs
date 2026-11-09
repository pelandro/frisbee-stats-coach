// Foto e misure di TUTTI gli stati dell'app: percorre gli scenari golden e a ogni istantanea scatta una foto e misura il layout.
// Uso: node tools/foto-stati.mjs <cartella di uscita> [LxA=390x844] [light|dark] [scenari, es. s1,s11]
// Scrive <cartella>/<scenario>__NN_<passo>.png e <cartella>/misure.json con, per ogni stato: testi tagliati (clip), comandi piccoli (small, sotto 24 px:
// attenzione, non vede le aree di tocco allargate con ::after), comandi sovrapposti fuori dalle barre fisse (ovl), contrasto sotto WCAG AA (contr, fondi pieni),
// elementi oltre il bordo destro (wide), testo sotto 11,5 px (tiny), «NaN/undefined» (bad), pagina più larga dello schermo (docw).
// Non fa parte di `npm test`: serve per gli audit dell'interfaccia (confronto prima/dopo fra due cartelle).
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { createHarness, shutdown } from '../tests/golden/lib/harness.mjs';
import { FakeSupabase } from '../tests/helpers/fake-supabase.mjs';
const [, , OUT, VP = '390x844', SCHEME = 'light', ONLY = ''] = process.argv;
const [W, H] = VP.split('x').map(Number);
fs.mkdirSync(OUT, { recursive: true });
const DIR = 'tests/golden/scenarios';
const probe = () => {
  const out = { clip: [], small: [], ovl: [], contr: [], wide: [], tiny: [], bad: [] };
  const vis = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05; };
  const name = e => (e.dataset && e.dataset.a ? e.dataset.a + ':' : '') + e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + '«' + (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24) + '»';
  const roots = ['app', 'rep', 'nb', 'tabs'].map(id => document.getElementById(id)).filter(Boolean);
  const stickyAnc = e => { for (let x = e; x && x !== document.body; x = x.parentElement) { const p = getComputedStyle(x).position; if (p === 'sticky' || p === 'fixed') return true; } return false; };
  for (const root of roots) for (const e of root.querySelectorAll('*')) {
    if (e.closest('svg') && e.tagName !== 'svg') continue;
    if (!vis(e)) continue;
    const cs = getComputedStyle(e), r = e.getBoundingClientRect();
    const own = [...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim());
    if (own) {
      if ((cs.overflowX === 'hidden' || cs.overflowX === 'clip' || cs.textOverflow === 'ellipsis') && e.scrollWidth > e.clientWidth + 1) out.clip.push(name(e) + ' -' + (e.scrollWidth - e.clientWidth));
      if (cs.webkitLineClamp && cs.webkitLineClamp !== 'none' && e.scrollHeight > e.clientHeight + 2) out.clip.push(name(e) + ' (righe) -' + (e.scrollHeight - e.clientHeight));
      const fs = parseFloat(cs.fontSize); if (fs < 11.5 && e.tagName !== 'svg') out.tiny.push(name(e) + ' ' + fs + 'px');
      if (/(^|[^\w])(NaN|undefined|Infinity)([^\w]|$)|\[object /.test(e.textContent)) out.bad.push(name(e));
    }
    if (r.right > innerWidth + 1 && r.width < innerWidth * 3 && !e.closest('.wrap,.secx,.avy,.chips,.swpa,.swp,.tabs,table,.tw,.lbm+.chips,#rep') ) out.wide.push(name(e) + ' @' + Math.round(r.right));
  }
  // bersagli piccoli (solo comandi visibili nello schermo)
  const ctl = [...document.querySelectorAll('#app [data-a],#rep [data-a],#nb [data-a],#tabs [data-a],#app input,#app select')].filter(e => vis(e) && !e.classList.contains('modal') && !e.classList.contains('prop'));
  for (const e of ctl) { const r = e.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) continue; if (e.classList.contains('stx')) continue; if (r.width < 24 || r.height < 24) out.small.push(name(e) + ' ' + Math.round(r.width) + '×' + Math.round(r.height)); }
  // sovrapposizioni fra comandi, escluse le barre fisse (sopra il contenuto che scorre per scelta)
  const fl = ctl.filter(e => !stickyAnc(e) && !e.closest('.swpa'));
  for (let i = 0; i < fl.length; i++) for (let j = i + 1; j < fl.length; j++) {
    const a = fl[i], b = fl[j]; if (a.contains(b) || b.contains(a)) continue;
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
    const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
    if (w > 3 && h > 3) out.ovl.push(name(a) + ' × ' + name(b) + ' ' + Math.round(w) + '×' + Math.round(h));
  }
  // contrasto (stesso metodo del test di accessibilità: fondi pieni, si saltano quelli sfumati)
  const P = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[, /]+/).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const L = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
  const bgOf = el => { const st = []; for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.backgroundImage !== 'none' && /gradient|url/.test(s.backgroundImage)) return null; const c = P(s.backgroundColor); if (c && c.a > 0) { st.push(c); if (c.a >= 1) break; } } let b = { r: 255, g: 255, b: 255, a: 1 }; if (!st.length || st[st.length - 1].a < 1) b = P(getComputedStyle(document.body).backgroundColor) || b; for (let i = st.length - 1; i >= 0; i--) b = over(st[i], b); return b; };
  const seen = new Set();
  for (const root of roots) { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode; if (!n.nodeValue.trim()) continue; const el = n.parentElement; if (!el || seen.has(el) || el.closest('svg')) continue; seen.add(el); if (!vis(el)) continue;
    let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity; if (op < .6) continue;
    const cs = getComputedStyle(el); let fg = P(cs.color); if (!fg) continue; const bg = bgOf(el); if (!bg) continue; fg = over(Object.assign({}, fg, { a: fg.a * op }), bg);
    const a = L(fg), b = L(bg), ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05), px = parseFloat(cs.fontSize), large = px >= 24 || (px >= 18.66 && +cs.fontWeight >= 700);
    if (ratio < (large ? 3 : 4.5)) out.contr.push(name(el) + ' ' + ratio.toFixed(2)); } }
  out.docw = document.documentElement.scrollWidth - innerWidth;
  for (const k of Object.keys(out)) if (Array.isArray(out[k])) out[k] = [...new Set(out[k])].slice(0, 8);
  return out;
};
const names = fs.readdirSync(DIR).filter(f => f.endsWith('.mjs')).sort().filter(f => !ONLY || ONLY.split(',').some(o => f.startsWith(o + '-') || f === o + '.mjs'));
const all = [];
for (const f of names) {
  const sc = (await import(pathToFileURL(path.resolve(DIR, f)).href)).default;
  const h = await createHarness({ target: 'app', seed: sc.seed || null, seedRaw: sc.seedRaw ?? null, seedLegacy: sc.seedLegacy || null, storageFails: !!sc.storageFails, idb: !!sc.idb, syncFake: sc.sync ? new FakeSupabase() : null, shareMode: sc.shareMode || 'none', colorScheme: SCHEME, viewport: { width: W, height: H }, scale: 1 });
  let n = 0; const snap0 = h.snap;
  h.snap = async label => {
    const r = await snap0(label); n++;
    const id = `${sc.name}__${String(n).padStart(2, '0')}_${label}`;
    try { await h.page.screenshot({ path: path.join(OUT, id + '.png') }); const m = await h.page.evaluate(probe); all.push({ id, ...m }); } catch (e) { all.push({ id, err: e.message.slice(0, 120) }); }
    return r;
  };
  try { await sc.run(h); } catch (e) { all.push({ id: sc.name + '__CRASH', err: e.message.slice(0, 200) }); }
  if (h.errors.length) all.push({ id: sc.name + '__ERRORI', err: h.errors.slice(0, 3).join(' | ') });
  await h.close();
  process.stdout.write(sc.name + ' ');
}
await shutdown();
fs.writeFileSync(path.join(OUT, 'misure.json'), JSON.stringify(all, null, 1));
console.log('\nistantanee:', all.length);
