// Foto del vetro (Liquid Glass) nelle condizioni che contano su iPhone: contenuto che scorre SOTTO barra e intestazioni, fogli, menu, avvisi, barra ridotta,
// tema chiaro e scuro, Safe Area simulata (tacca/Dynamic Island in alto, indicatore Home in basso) e orientamento orizzontale.
// Uso: FSC_ENGINE=webkit node tools/foto-vetro.mjs <cartella> [LxA=393x852] [light|dark] [safe=1]
//   FSC_ENGINE  webkit (consigliato: stesso motore di Safari) oppure chromium
//   FSC_VETRO   (facoltativo) forza il livello del vetro: css = quello di Safari/iPhone (utile con Chromium, che a differenza di Playwright WebKit su Linux
//               disegna davvero la sfocatura), refract, solid
//   safe=1      sostituisce env(safe-area-inset-*) nei CSS con i valori di un iPhone con Face ID: 34 px in basso (indicatore Home) in verticale, 59 ai lati e 21 in basso
//               in orizzontale. In alto 0: l'app usa apple-mobile-web-app-status-bar-style «default», quindi il contenuto non passa sotto la barra di stato
//               (con «black-translucent» sarebbero 59 px). Variabile FSC_SAFE_TOP per provarlo comunque.
//               Playwright non sa simulare la Safe Area, quindi si riscrivono i fogli serviti (solo in questa prova, i file non cambiano)
// Non fa parte di `npm test`: serve per confronti prima/dopo. Le immagini NON sono un iPhone vero (vedi tests/helpers/motore.mjs).
import fs from 'node:fs';
import { createHarness, shutdown } from '../tests/golden/lib/harness.mjs';
import { ENGINE } from '../tests/helpers/motore.mjs';
import sc from '../tests/golden/scenarios/s3-eventi-squadre-generali.mjs';
import { gid } from '../tests/fixtures/builders.mjs';
const [, , OUT, VP = '393x852', SCHEME = 'light', SAFE = '1'] = process.argv;
const [W, H] = VP.split('x').map(Number), land = W > H;
fs.mkdirSync(OUT, { recursive: true });
// scala: Chromium senza finestra NON disegna backdrop-filter con deviceScaleFactor ≥ 2 (misurato): per vedere la sfocatura si fotografa a scala 1.
// Playwright WebKit su Linux non la disegna mai (nessuna GPU): lì la foto serve per geometria e comportamento, non per il materiale.
const SCALE = +(process.env.FSC_SCALA || (ENGINE === 'chromium' ? 1 : 2));
const h = await createHarness({ target: 'app', seed: sc.seed, viewport: { width: W, height: H }, colorScheme: SCHEME, scale: SCALE });
if (SAFE === '1') {
  const ins = land ? { top: 0, bottom: 21, left: 59, right: 59 } : { top: +(process.env.FSC_SAFE_TOP || 0), bottom: 34, left: 0, right: 0 };
  await h.page.context().route(/\.css(\?|$)/, async route => {
    const r = await route.fetch(); let css = await r.text();
    css = css.replace(/env\(\s*safe-area-inset-(top|bottom|left|right)\s*(,[^)]*)?\)/g, (m, k) => ins[k] + 'px');
    await route.fulfill({ response: r, body: css });
  });
}
if (SAFE === '1' || process.env.FSC_VETRO) { const u = new URL(h.page.url()); if (process.env.FSC_VETRO) u.searchParams.set('vetro', process.env.FSC_VETRO); await h.page.goto(u.toString()); await h.tick(400); }
const go = async (fn, arg) => { await h.page.evaluate(fn, arg); await h.tick(400); };
const home = () => go(() => { S.gid = null; S.tab = 'home'; S.evId = null; UI.P = null; UI.SHEET = null; UI.CFM = null; render(); scrollTo(0, 0); });
const shot = async (n, y) => { if (y != null) { await h.page.evaluate(v => scrollTo(0, v), y); await h.page.waitForTimeout(450); await h.tick(300); await h.page.waitForTimeout(100); } await h.page.screenshot({ path: `${OUT}/${n}.png` }); };
await home(); await shot('01-home');
await shot('02-home-scorsa', 420);   // le schede passano sotto la barra: si vede il vetro sopra contenuto vero
await go(id => { S.gid = id; S.tab = 'game'; render(); scrollTo(0, 0); }, gid(0)); await shot('03-partita');
await shot('04-partita-scorsa', 700);   // intestazione e barra delle azioni sopra il recap
await go(() => { S.tab = 'stats'; UI.LV = 'd'; render(); scrollTo(0, 0); }); await shot('05-statistiche-scorse', 900);
await go(() => { S.tab = 'game'; render(); scrollTo(0, 0); }); await h.act('goal').catch(() => {}); await shot('06-foglio');
await go(() => { UI.P = null; UI.CFM = null; render(); });
await home(); await h.page.evaluate(() => scrollTo(0, 300)); await h.tick(200);
await h.page.evaluate(() => { const b = [...document.querySelectorAll('#app .mre')].find(x => { const r = x.getBoundingClientRect(); return r.top > 120 && r.bottom < innerHeight - 120; }); if (b) b.click(); }); await h.tick(400); await shot('07-menu');
await h.page.evaluate(() => { const b = document.getElementById('ctxb'); if (b) b.click(); }); await h.tick(300);
await home(); await h.page.evaluate(() => { toast('Partita salvata ✓'); }); await h.tick(250); await shot('08-avviso');
await home(); await go(id => { S.gid = id; S.tab = 'game'; render(); }, gid(0)); await h.act('fldm').catch(() => {}); await shot('09-modalita-campo');
await go(() => { UI.SHEET = null; render(); }); await home();
// barra ridotta: scorrimento verso il basso come con il dito (eventi veri di scroll)
for (const y of [200, 500, 800]) { await h.page.evaluate(v => scrollTo(0, v), y); await h.page.waitForTimeout(250); await h.tick(120); }
await h.page.waitForTimeout(300);
await shot('10-barra-ridotta');
console.log(`${ENGINE} vetro=${await h.page.evaluate(() => document.documentElement.dataset.lg)} ${VP} ${SCHEME} safe=${SAFE}: ${fs.readdirSync(OUT).filter(f => f.endsWith('.png')).length} foto, errori pagina: ${h.errors.length}${h.errors.length ? ' → ' + h.errors.slice(0, 2).join(' | ') : ''}`);
await h.close(); await shutdown();
