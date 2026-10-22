// Prova del Liquid Glass della barra delle schede (Chromium): scelta del livello (refract / css / solid), struttura del filtro SVG,
// ALLINEAMENTO della lente (la mappa deve cadere sul bordo della barra), cambi a caldo (barra che si rimpicciolisce, «riduci trasparenza»),
// nessun url() dentro backdrop-filter nei fogli di stile (WebKit non lo regge: deve partire solo da js/31b-vetro.js su Chromium).
// Safari/WebKit e i telefoni veri NON si possono provare da qui. Uso: node tests/vetro/run.mjs   (APP_ROOT=<cartella con app/> per provare una copia)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from 'playwright';
import { startServer } from '../../tools/serve.mjs';
import { decodePng } from '../visual/png.mjs';

const ROOT = process.env.APP_ROOT ? path.resolve(process.env.APP_ROOT) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const srv = await startServer(0, ROOT), browser = await chromium.launch();
let bad = 0, n = 0;
const ok = (name, cond, detail = '') => { n++; if (cond) console.log(`  ✓ ${name}`); else { bad++; console.log(`  ✗ ${name}${detail ? ' — ' + detail : ''}`); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const URL0 = srv.url + '/app/index.html';

async function open(query = '', { media = [], scheme = 'light', dpr = 1, viewport = { width: 390, height: 844 } } = {}) {
  const ctx = await browser.newContext({ ...devices['iPhone 14'], viewport, deviceScaleFactor: dpr, serviceWorkers: 'block', colorScheme: scheme, reducedMotion: 'no-preference' });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message)); page.on('console', m => m.type() === 'error' && errs.push('console: ' + m.text()));
  await page.addInitScript(() => { window.__csp = 0; document.addEventListener('securitypolicyviolation', () => { window.__csp++; }); });
  const cdp = await ctx.newCDPSession(page);
  if (media.length) await cdp.send('Emulation.setEmulatedMedia', { features: media });
  await page.goto(URL0 + query); await sleep(700);
  return { ctx, page, cdp, errs };
}
const info = page => page.evaluate(() => {
  const te = document.getElementById('tabs'), r = te.getBoundingClientRect(), f = document.getElementById('lg-bar'), img = f && f.querySelector('feImage');
  return { lg: document.documentElement.dataset.lg, rect: [Math.round(r.width), Math.round(r.height)], style: !!document.getElementById('lg-style'), filtro: !!f,
    nDisp: f ? f.querySelectorAll('feDisplacementMap').length : 0, scales: f ? [...f.querySelectorAll('feDisplacementMap')].map(x => +x.getAttribute('scale')) : [],
    img: img ? [+img.getAttribute('width'), +img.getAttribute('height')] : null, href: img ? img.getAttribute('href').length : 0,
    bfBefore: getComputedStyle(te, '::before').backdropFilter, bfTabs: getComputedStyle(te).backdropFilter, csp: window.__csp,
    sombra: (() => { const s = document.getElementById('lg-sombra'); if (!s) return null; const a = s.getBoundingClientRect(), b = te.getBoundingClientRect(); return { vis: getComputedStyle(s).display !== 'none', d: [a.left - b.left, a.top - b.top, a.width - b.width, a.height - b.height].map(v => Math.abs(v)), prima: s.nextElementSibling === te }; })(),
    ombraEsterna: getComputedStyle(te).boxShadow.split(/,(?![^(]*\))/).some(p => !/inset/.test(p) && !/^\s*none\s*$/.test(p)) };
});

console.log('▸ livelli e struttura');
{ const t = await open(); const i = await info(t.page);
  ok('Chromium: il livello è «refract» e la regola con il filtro è presente', i.lg === 'refract' && i.style && i.filtro, JSON.stringify(i));
  ok('il filtro ha 3 passate di spostamento (R, G, B) con scale decrescente (aberrazione cromatica)', i.nDisp === 3 && i.scales[0] > i.scales[1] && i.scales[1] > i.scales[2], JSON.stringify(i.scales));
  ok('la mappa ha la stessa dimensione della barra', i.img && i.img[0] === i.rect[0] && i.img[1] === i.rect[1], JSON.stringify([i.img, i.rect]));
  ok('il fondo della barra è sfocato, saturato e rifratto (backdrop-filter con url) sulla barra stessa, non su ::before (che ha un view-transition-name sopra: non vedrebbe la pagina)', /blur\(.+\) saturate\(.+\) brightness\(.+\) url\(/.test(i.bfTabs) && i.bfBefore === 'none', i.bfTabs + ' | ' + i.bfBefore);
  ok('nel livello refract la barra non ha ombre ESTERNE (spostano la mappa del filtro): l\'ombra la porta #lg-sombra, gemello dietro la barra e identico per posizione e misure', !i.ombraEsterna && i.sombra && i.sombra.vis && i.sombra.prima && i.sombra.d.every(v => v < .6), JSON.stringify({ e: i.ombraEsterna, s: i.sombra }));
  ok('nessun errore e nessuna violazione della Content-Security-Policy', t.errs.length === 0 && i.csp === 0, t.errs.join(' | ') + ' csp=' + i.csp);
  await t.ctx.close(); }
{ const t = await open('?vetro=css'); const i = await info(t.page);
  ok('?vetro=css: livello «css», nessun filtro SVG, nessuna regola con url(), nessuna ombra gemella (l\'ombra sta sulla barra)', i.lg === 'css' && !i.style && !i.filtro && i.sombra === null && i.ombraEsterna, JSON.stringify(i));
  ok('livello css: la sfocatura sta sulla barra (come su iPhone), non su ::before', /blur\(/.test(i.bfTabs) && !/url\(/.test(i.bfTabs) && i.bfBefore === 'none', i.bfTabs + ' | ' + i.bfBefore);
  await t.ctx.close(); }
{ const t = await open('?vetro=solid'); const i = await info(t.page);
  ok('?vetro=solid: livello «solid», barra opaca senza backdrop-filter', i.lg === 'solid' && i.bfTabs === 'none' && i.bfBefore === 'none' && !i.style, JSON.stringify(i)); await t.ctx.close(); }
{ const t = await open('', { media: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] }); const i = await info(t.page);
  ok('«riduci trasparenza»: livello «solid», nessun filtro, nessun lavoro per la GPU', i.lg === 'solid' && !i.style && !i.filtro && i.bfTabs === 'none', JSON.stringify(i));
  await t.ctx.close(); }
{ const t = await open('?vetro=refract', { media: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] }); const i = await info(t.page);
  ok('«riduci trasparenza» vince anche su ?vetro=refract', i.lg === 'solid', JSON.stringify(i)); await t.ctx.close(); }
{ const t = await open(); const a = await info(t.page);
  await t.cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] }); await sleep(500); const b = await info(t.page);
  await t.cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'no-preference' }] }); await sleep(500); const c = await info(t.page);
  ok('cambio a caldo: refract → solid (si attiva «riduci trasparenza») → refract', a.lg === 'refract' && b.lg === 'solid' && !b.style && c.lg === 'refract' && c.style, [a.lg, b.lg, c.lg].join(' → '));
  await t.ctx.close(); }

console.log('▸ aberrazione cromatica spenta e dimensioni che cambiano');
{ const t = await open('?vetro=refract');
  await t.page.evaluate(() => { document.documentElement.style.setProperty('--lg-ca', '0'); window.dispatchEvent(new Event('resize')); }); await sleep(500); let i = await info(t.page);
  ok('con --lg-ca: 0 il filtro usa una sola passata', i.nDisp === 1, JSON.stringify(i));
  const before = await t.page.evaluate(() => document.querySelector('#lg-bar feImage').getAttribute('href').length);
  await t.page.evaluate(() => { document.querySelector('[data-a=tab][data-v=all]').click(); }); await sleep(400);
  await t.page.evaluate(() => { const d = document.createElement('div'); d.style.cssText = 'height:2000px'; document.body.appendChild(d); window.scrollTo(0, 600); }); await sleep(1200);
  i = await info(t.page);
  ok('quando la barra si rimpicciolisce scorrendo, la mappa segue le nuove dimensioni', i.rect[0] < 300 && i.img[0] === i.rect[0] && i.img[1] === i.rect[1], JSON.stringify([i.img, i.rect]));
  ok('...e viene ricalcolata (bitmap diversa)', i.href !== before, `${before} → ${i.href}`);
  ok('...e l\'ombra gemella segue la barra rimpicciolita', i.sombra && i.sombra.d.every(v => v < .6), JSON.stringify(i.sombra));
  await t.ctx.close(); }

console.log('▸ allineamento della lente (scena: nero a sinistra, bianco a destra sotto la barra)');
const RIGHE = [.2, .5, .8, .92];   // altezze della barra in cui si misura (in basso la mappa fuori posto si vedeva di più)
async function passaggio(query, scheme = 'light') {
  const t = await open(query, { scheme });
  await t.page.evaluate(() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;height:160px;z-index:5;background:linear-gradient(90deg,#000 50%,#fff 50%)'; document.body.appendChild(d); }); await sleep(700);
  const r = await t.page.evaluate(() => { const b = document.getElementById('tabs').getBoundingClientRect(); return { top: b.top, h: b.height, left: Math.round(b.left), w: Math.round(b.width) }; });
  const png = decodePng(await t.page.screenshot()); const out = [];
  for (const f of RIGHE) {
    const y = Math.round(r.top + r.h * f), lum = x => { const i = (y * png.width + x) * 4; return (png.data[i] + png.data[i + 1] + png.data[i + 2]) / 3; };
    const a = lum(r.left + Math.round(r.w * .3)), b = lum(r.left + Math.round(r.w * .7)), mid = (a + b) / 2; let cross = -1;
    for (let x = r.left + Math.round(r.w * .3); x < r.left + Math.round(r.w * .7); x++) if (lum(x) >= mid) { cross = x; break; }
    out.push({ f, cross, dark: Math.round(a), bright: Math.round(b) });
  }
  await t.ctx.close(); return out;
}
for (const scheme of ['light', 'dark']) {
  const c = await passaggio('?vetro=css', scheme), r = await passaggio('?vetro=refract', scheme);
  const d = r.map((x, i) => Math.abs(x.cross - c[i].cross));
  ok(`${scheme}: il passaggio nero→bianco con la rifrazione cade dove cade senza, a tutte le altezze della barra (x ${r.map(x => x.cross).join('/')} contro ${c.map(x => x.cross).join('/')})`, d.every(v => v <= 4) && r.every(x => x.cross > 0), JSON.stringify({ css: c, refract: r }));
}
{ const r = await passaggio('?vetro=refract', 'light');
  ok(`chiaro: il passaggio sta al centro della barra (x=${r[1].cross}, atteso ≈195) e il vetro è più chiaro a destra (${r[1].dark} → ${r[1].bright})`, Math.abs(r[1].cross - 195) <= 5 && r[1].bright > r[1].dark + 40, JSON.stringify(r[1])); }

// Zona centrale della barra: lì la lente non sposta nulla, quindi con sfocatura e tinta uguali il livello refract deve dare gli STESSI pixel del livello css.
// (Con la mappa fuori posto — successe con un'ombra esterna sullo stesso elemento — la griglia dietro la barra risultava spostata e sfocata a macchie.)
async function centro(query) {
  const t = await open(query, { dpr: 2 });
  await t.page.evaluate(() => { document.documentElement.style.setProperty('--lg-blur-k', '.32'); document.documentElement.style.setProperty('--lg-tint-k', '.72'); window.dispatchEvent(new Event('resize'));
    const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;height:200px;z-index:5;background:repeating-linear-gradient(90deg,#0c7a55 0 5px,transparent 5px 22px),repeating-linear-gradient(0deg,#e0457b 0 4px,transparent 4px 18px),#fff'; document.body.appendChild(d); }); await sleep(900);
  const r = await t.page.evaluate(() => { const b = document.getElementById('tabs').getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; });
  const png = decodePng(await t.page.screenshot()); await t.ctx.close(); return { png, r };
}
{ const c = await centro('?vetro=css'), f = await centro('?vetro=refract');
  const x0 = Math.round((c.r.x + c.r.w * .14) * 2), x1 = Math.round((c.r.x + c.r.w * .86) * 2), y0 = Math.round((c.r.y + c.r.h * .34) * 2), y1 = Math.round((c.r.y + c.r.h * .66) * 2);
  let sum = 0, cnt = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * c.png.width + x) * 4; for (let k = 0; k < 3; k++) { sum += Math.abs(c.png.data[i + k] - f.png.data[i + k]); cnt++; } }
  const media = sum / cnt;
  ok(`zona centrale: il livello refract coincide con il livello css (scarto medio ${media.toFixed(2)}/255, soglia 3)`, media < 3, media.toFixed(2)); }

// Allineamento VERTICALE: sotto la barra un fondo simmetrico rispetto al suo centro (strisce orizzontali, sfumatura a specchio). Tolti riflessi, bordi e icone,
// con la mappa a posto le righe in alto e in basso della barra sono lo specchio l'una dell'altra; con la mappa spostata in verticale non lo sono più.
async function specchio(query) {
  const t = await open(query, { dpr: 2 });
  await t.page.evaluate(() => {
    const st = document.createElement('style'); st.textContent = '.tabs{background-image:none!important;box-shadow:none!important}.tabs::before,.tabs::after{display:none!important}.tabs>*{visibility:hidden!important}.lg-sombra{display:none!important}'; document.head.appendChild(st);
    const b = document.getElementById('tabs').getBoundingClientRect(), cy = b.top + b.height / 2, d = document.createElement('div');
    d.style.cssText = `position:fixed;left:0;right:0;top:${cy - 60}px;height:120px;z-index:5;background:repeating-linear-gradient(0deg,#0a2a7a 0 3px,#fff 3px 9px),#fff;-webkit-mask:linear-gradient(0deg,#000,#000)`;
    document.body.appendChild(d); window.dispatchEvent(new Event('resize')); }); await sleep(900);
  const r = await t.page.evaluate(() => { const b = document.getElementById('tabs').getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; });
  const png = decodePng(await t.page.screenshot()); await t.ctx.close();
  const x0 = Math.round((r.x + r.w * .3) * 2), x1 = Math.round((r.x + r.w * .7) * 2), y0 = Math.round(r.y * 2), H = Math.round(r.h * 2);
  let sum = 0, cnt = 0;
  for (let k = 3; k < 44; k++) for (let x = x0; x < x1; x += 3) for (let c = 0; c < 3; c++) { const a = ((y0 + k) * png.width + x) * 4 + c, b = ((y0 + H - 1 - k) * png.width + x) * 4 + c; sum += Math.abs(png.data[a] - png.data[b]); cnt++; }
  return sum / cnt;
}
{ const e = await specchio('?vetro=refract'), e0 = await specchio('?vetro=css');
  ok(`allineamento verticale: le righe in alto e in basso della barra sono speculari (scarto ${e.toFixed(2)}/255 con la rifrazione, ${e0.toFixed(2)} senza; soglia: poco più del css)`, e <= e0 + 4, `${e.toFixed(2)} vs ${e0.toFixed(2)}`); }

console.log('▸ file dell\'app');
const css = fs.readdirSync(path.join(ROOT, 'app/css')).filter(f => f.endsWith('.css'));
const urlInBF = css.filter(f => /backdrop-filter\s*:[^;}]*url\s*\(/i.test(fs.readFileSync(path.join(ROOT, 'app/css', f), 'utf8')));
ok('nessun foglio di stile mette un url() dentro backdrop-filter (WebKit lo ignorerebbe e perderebbe anche la sfocatura)', urlInBF.length === 0, urlInBF.join(', '));
const v = fs.readFileSync(path.join(ROOT, 'app/css/15-vetro-liquido.css'), 'utf8');
ok('il foglio del vetro rispetta le tacche (safe area a sinistra e a destra) e ha le variabili di regolazione', /safe-area-inset-left/.test(v) && /safe-area-inset-right/.test(v) && ['--lg-blur-k', '--lg-sat', '--lg-bri', '--lg-tint-k', '--lg-spec', '--lg-refr', '--lg-bezel', '--lg-ca'].every(k => v.includes(k)));
ok('il foglio del vetro gestisce prefers-reduced-transparency e prefers-contrast', /prefers-reduced-transparency/.test(v) && /prefers-contrast/.test(v));

await browser.close(); await new Promise(r => srv.server.close(r));
console.log(bad ? `\n✗ ${bad} controlli falliti su ${n}` : `\n✓ Vetro liquido: ${n} controlli superati`);
process.exit(bad ? 1 : 0);
