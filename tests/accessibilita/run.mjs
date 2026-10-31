// Accessibilità (solo app): contrasto del testo (WCAG AA: 4,5 per il testo normale, 3 per quello grande) nelle schermate principali in chiaro e in scuro,
// nessun testo che esce dallo schermo con «Molto grande», e la «Modalità campo» raggiungibile dalla partita (☀).
// Misura i colori calcolati dal browser (Chromium): non sostituisce la prova con VoiceOver e il sole su un iPhone vero.   Uso: node tests/accessibilita/run.mjs
import { createHarness, shutdown } from '../golden/lib/harness.mjs';
import { makeRoster, makeState, genGame, gid, tid, BASE_TS } from '../fixtures/builders.mjs';
import { toAvanzata } from '../fixtures/avanzata.mjs';
let bad = 0, n = 0;
const ok = (name, cond, detail = '') => { n++; if (cond) console.log(`  ✓ ${name}`); else { bad++; console.log(`  ✗ ${name}${detail ? ' — ' + detail : ''}`); } };
const roster = makeRoster(12, { gender: false });
const team = { id: tid(1), name: 'Open A', cat: 'O', mode: 'grass', mem: roster.map(p => p.id), nums: {}, ov: {} };
const g0 = Object.assign(genGame({ id: gid(1), name: 'vs Torino', roster, date: '18/10/2026', startTs: BASE_TS - 86400000, seed: 12, nPoints: 18, team: tid(1) }), { u: 1 });
const g = toAvanzata(g0, { seed: 3, full: true });
// elementi con sfondo sfumato (banner, pulsanti pieni) non si misurano: il colore di sfondo non è uno solo
const fn = () => {
  const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[, /]+/).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
  const bgOf = el => { const st = []; for (let e = el; e; e = e.parentElement) { if (getComputedStyle(e).backgroundImage !== 'none' && /gradient/.test(getComputedStyle(e).backgroundImage)) return null; const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0) { st.push(c); if (c.a >= 1) break; } } let b = { r: 255, g: 255, b: 255, a: 1 }; const root = parse(getComputedStyle(document.body).backgroundColor); if (root && root.a > 0) b = over(root, b); for (let i = st.length - 1; i >= 0; i--) b = over(st[i], b); return b; };
  const out = [];
  const w = document.createTreeWalker(document.getElementById('app'), NodeFilter.SHOW_TEXT);
  const seen = new Set();
  while (w.nextNode()) { const n = w.currentNode, t = n.textContent.trim(); if (!t) continue; const el = n.parentElement; if (!el || seen.has(el)) continue; seen.add(el);
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue; const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) continue;
    let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity; if (op < .6) continue;   // elementi spenti (disabilitati)
    let fg = parse(cs.color); if (!fg) continue; const bg = bgOf(el); if (!bg) continue; fg = over(Object.assign({}, fg, { a: fg.a * op }), bg);
    const L1 = lum(fg), L2 = lum(bg), ratio = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
    const px = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700, large = px >= 24 || (px >= 18.66 && bold), need = large ? 3 : 4.5;
    if (ratio < need) out.push({ t: t.slice(0, 28), r: +ratio.toFixed(2), need, px: Math.round(px), cls: (el.className || el.tagName).toString().slice(0, 30) });
  }
  return out;
};

const screens = {
  'Partite': async h => { await h.act('tab', 'home'); },
  'Partita in corso': async h => { await h.act('opg', gid(1)); await h.act('tab', 'game'); },
  'Riepilogo': async h => { await h.act('opg', gid(1)); await h.act('tab', 'stats'); await h.act('lv', 'r'); },
  'Dettagli': async h => { await h.act('opg', gid(1)); await h.act('tab', 'stats'); await h.act('lv', 'd'); await h.act('view', 't'); },
  'Squadra': async h => { await h.act('tab', 'team'); },
  'Impostazioni': async h => { await h.act('tab', 'set'); }
};
const home = h => h.page.evaluate(() => { S.gid = null; S.tab = 'home'; UI.PLY = null; UI.SHEET = null; render(); });
for (const scheme of ['light', 'dark']) {
  console.log(`▸ Contrasto del testo, tema ${scheme === 'light' ? 'chiaro' : 'scuro'}`);
  const h = await createHarness({ target: 'app', seed: makeState({ roster, games: [g], teams: [team], extra: { ru: 1 } }), viewport: { width: 390, height: 844 }, colorScheme: scheme, scale: 1 });
  for (const [k, f] of Object.entries(screens)) {
    await home(h); await f(h); await h.tick(400);
    const r = await h.page.evaluate(fn), agg = {}; r.forEach(x => { agg[x.t + '|' + x.cls] = x; });
    ok(`${k}: nessun testo sotto soglia`, !Object.keys(agg).length, Object.values(agg).slice(0, 4).map(x => `${x.r}<${x.need} «${x.t}»`).join('; '));
  }
  await h.close();
}
console.log('▸ Testo «Molto grande»: niente esce dallo schermo');
{
  const h = await createHarness({ target: 'app', seed: makeState({ roster, games: [g], teams: [team], extra: { ru: 1, tz: 2 } }), viewport: { width: 390, height: 844 }, colorScheme: 'light', scale: 1 });
  ok('l\'attributo data-tz="2" è sull\'elemento radice', await h.page.evaluate(() => document.documentElement.getAttribute('data-tz') === '2'));
  for (const [k, f] of Object.entries(screens)) {
    await home(h); await f(h); await h.tick(400);
    const w = await h.page.evaluate(() => { const bad = []; document.querySelectorAll('#app *').forEach(e => { if (e.closest('.wrap,.secx,.avy,.chips,.tabs,.swpa')) return; const r = e.getBoundingClientRect(); if (r.width > 0 && r.right > innerWidth + 1) bad.push((e.className || e.tagName).toString().slice(0, 24)); }); return bad.slice(0, 4); });
    ok(`${k}: niente fuori dal bordo destro`, !w.length, w.join(', '));
  }
  await h.close();
}
console.log('▸ Modalità campo dalla partita');
{
  const h = await createHarness({ target: 'app', seed: makeState({ roster, games: [g], teams: [team], extra: { ru: 1 } }), viewport: { width: 390, height: 844 }, colorScheme: 'light', scale: 1 });
  await h.act('opg', gid(1)); await h.act('tab', 'game'); await h.tick(300);
  ok('il tasto ☀ c\'è nell\'intestazione della partita, con il nome per VoiceOver', await h.page.evaluate(() => { const b = document.querySelector('.hdr [data-a="fldm"]'); return !!b && /Modalità campo/.test(b.getAttribute('aria-label') || ''); }));
  await h.act('fldm'); await h.tick(200);
  ok('si apre il foglio con i due interruttori e la dimensione del testo', await h.page.evaluate(() => { const t = document.querySelector('.sheet') && document.querySelector('.sheet').innerText; return !!t && /Trasparenze e animazioni ridotte/.test(t) && /Contrasto alto/.test(t) && /Dimensione del testo/.test(t); }));
  await h.act('fld', 'hc:1'); await h.act('fld', 'tz:1'); await h.tick(200);
  ok('contrasto alto e testo grande si applicano subito', await h.page.evaluate(() => document.documentElement.getAttribute('data-hc') === '1' && document.documentElement.getAttribute('data-tz') === '1'));
  await h.act('shx'); await h.tick(400);
  ok('il foglio si chiude e la partita è dov\'era', await h.page.evaluate(() => !document.querySelector('.sheet') && !!document.querySelector('.hdr')));
  await h.act('fldm'); await h.act('fld', 'hc:0'); await h.act('fld', 'tz:0'); await h.tick(200);
  ok('si torna alle impostazioni di prima', await h.page.evaluate(() => !document.documentElement.hasAttribute('data-hc') && !document.documentElement.hasAttribute('data-tz')));
  await h.close();
}
console.log('▸ Tasto «Indietro» sempre visibile');
{
  const h = await createHarness({ target: 'app', seed: makeState({ roster, games: [g], teams: [team], extra: { ru: 1 } }), viewport: { width: 390, height: 844 }, colorScheme: 'light', scale: 1 });
  const vis = sel => h.page.evaluate(s => [...document.querySelectorAll(s)].some(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.top < 80 && r.bottom <= innerHeight; }), sel);
  const scrolled = async () => { await h.page.evaluate(() => window.scrollTo(0, 1200)); await h.tick(400); return await h.page.evaluate(() => scrollY); };
  await h.act('tab', 'team'); await h.act('pl', roster[0].id); await h.tick(300);
  ok('scheda del giocatore: il tasto ‹ resta in alto anche dopo aver scorso', (await scrolled()) > 300 && await vis('[data-a=plx]'));
  await h.act('plx'); await h.act('tab', 'home'); await h.page.evaluate(id => { S.gid = id; S.tab = 'stats'; UI.LV = 'd'; render(); }, gid(1)); await h.tick(300);
  ok('statistiche della partita: il tasto ‹ resta in alto anche dopo aver scorso', (await scrolled()) > 300 && await vis('.hdr [data-a=back]'));
  await h.page.evaluate(id => { S.tab = 'game'; render(); }, gid(1)); await h.tick(300);
  ok('partita: il tasto ‹ resta in alto', await vis('.hdr [data-a=back]'));
  await h.page.evaluate(() => { S.gid = null; S.tab = 'home'; render(); }); await h.act('newg'); await h.tick(300); await scrolled();
  ok('nuova partita: il tasto «Annulla» resta in alto anche dopo aver scorso', await vis('[data-a=nfx]'));
  await h.close();
}
await shutdown();
console.log(bad ? `\n✗ ${bad} controllo/i su ${n} falliti` : `\n✓ Accessibilità: ${n} controlli superati`);
process.exit(bad ? 1 : 0);
