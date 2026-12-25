// Test della PWA sulla versione PUBBLICABILE (dist/), servita sotto un sottopercorso come su GitHub Pages:
// manifest e icone · installabilità · precache completa · uso con la rete SPENTA · dati che sopravvivono · aggiornamento del service worker.
// Uso: node tests/pwa/run.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from 'playwright';
import { startServer } from '../../tools/serve.mjs';
import { buildDist } from '../../tools/build-dist.mjs';
import { decodePng } from '../visual/png.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fsc-pwa-'));
let bad = 0, n = 0;
const ok = (name, cond, detail = '') => { n++; if (cond) console.log(`  ✓ ${name}`); else { bad++; console.log(`  ✗ ${name}${detail ? ' — ' + detail : ''}`); } };
const safe = async (name, fn) => { try { ok(name, await fn()); } catch (e) { ok(name, false, e.message.split('\n')[0]); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 8000) { const t = Date.now(); while (Date.now() - t < ms) { try { const v = await fn(); if (v) return v; } catch (e) {} await sleep(100); } return false; }

// Versione A = app attuale. Versione B = stessa app con un file ritoccato (per provare l'aggiornamento).
const A = buildDist({ out: path.join(tmp, 'A'), build: { n: 123, v: 'prova' } });   // con il numero progressivo, come nella pubblicazione vera
fs.cpSync(path.join(ROOT, 'app'), path.join(tmp, 'srcB'), { recursive: true });
// la versione B deve differire nel CODICE: i commenti non arrivano alla copia pubblicata (tools/strip-comments.mjs), quindi un commento non farebbe cambiare versione
fs.appendFileSync(path.join(tmp, 'srcB/js/40-avvio.js'), "\nglobalThis.__prova = 'versione B (prova di aggiornamento)';\n");
const B = buildDist({ src: path.join(tmp, 'srcB'), out: path.join(tmp, 'B') });
const PREFIX = '/frisbee-stats-coach';
const srv = await startServer(0, A.out, { prefix: PREFIX });
const base = srv.url + '/', browser = await chromium.launch();
console.log(`Versione A ${A.version} (${A.files} file) · versione B ${B.version}\n`);

async function profile(label, ctxOpts, { canonicalIndex = false } = {}) {
  console.log(`▸ ${label}`);
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  // il dato è nell'archivio del browser: l'app a moduli non ha nomi globali, e qui si prova il sito esattamente come viene pubblicato
  const olga = () => page.evaluate(() => (JSON.parse(localStorage.getItem('ult-stats2') || '{}').roster || []).some(p => p.name === 'Offline Olga'));
  const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => m.type() === 'error' && errs.push(m.text()));
  const failed = []; page.on('requestfailed', r => failed.push(r.url()));
  // Rete spenta DAVVERO: setOffline di Playwright non ferma le richieste fatte dal service worker, quindi il server stesso fa cadere le connessioni.
  const offline = async v => { srv.server.setOffline(v); await ctx.setOffline(v); };
  srv.server.setRoot(A.out); srv.server.setOffline(false); srv.server.setCanonicalIndex(canonicalIndex);

  // ---- manifest e icone
  const mRes = await page.request.get(base + 'manifest.webmanifest');
  const man = await mRes.json();
  ok('manifest raggiungibile e valido', mRes.ok() && man.name === 'Ultimate Stats' && man.display === 'standalone' && man.lang === 'it');
  const scope = new URL(man.scope, base + 'manifest.webmanifest').href, start = new URL(man.start_url, base + 'manifest.webmanifest').href;
  ok('start_url dentro lo scope, sotto il sottopercorso', start.startsWith(scope) && scope === base, `${start} / ${scope}`);
  const sizes = {};
  for (const ic of man.icons) { const r = await page.request.get(new URL(ic.src, base + 'manifest.webmanifest').href); const png = decodePng(await r.body()); sizes[ic.src + '|' + ic.purpose] = `${png.width}x${png.height}`; ok(`icona ${ic.src} (${ic.purpose}) è un PNG ${ic.sizes}`, r.ok() && `${png.width}x${png.height}` === ic.sizes); }
  ok('c\'è un\'icona "maskable" e una "any" da 512', man.icons.some(i => i.purpose === 'maskable' && i.sizes === '512x512') && man.icons.some(i => i.purpose === 'any' && i.sizes === '512x512'));
  const html = await (await page.request.get(base)).text();
  const apple = (html.match(/rel="apple-touch-icon" href="([^"]+)"/) || [])[1];
  const ap = apple && decodePng(await (await page.request.get(base + apple)).body());
  ok('apple-touch-icon 180×180', ap && ap.width === 180 && ap.height === 180);
  ok('meta iOS e viewport-fit=cover presenti', ['apple-mobile-web-app-capable', 'apple-mobile-web-app-title', 'viewport-fit=cover', 'rel="manifest"', 'theme-color'].every(k => html.includes(k)));

  // ---- service worker e precache
  await page.goto(base); await page.waitForLoadState('load');
  const scopeSW = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
  ok('service worker registrato con lo scope giusto', scopeSW === base, scopeSW);
  const cacheName = 'fsc-' + A.version;
  ok('precache completata con la versione A', await until(async () => (await page.evaluate(() => caches.keys())).includes(cacheName)));
  const cached = await page.evaluate(async n => (await (await caches.open(n)).keys()).map(r => r.url), cacheName);
  const want = A.assets.map(a => new URL(a, base).href);
  const missing = want.filter(u => !cached.includes(u));
  ok(`tutti i ${want.length} file dell'app sono nella cache`, !missing.length, missing.slice(0, 3).join(', '));
  const extra = fs.readdirSync(A.out, { recursive: true }).map(f => f.split(path.sep).join('/')).filter(f => fs.statSync(path.join(A.out, f)).isFile() && !A.assets.includes(f));
  ok('l\'unico file fuori dal precache è la configurazione dell\'hosting (sw.js, _headers, robots.txt, index.html, .nojekyll)', extra.every(f => ['sw.js', '_headers', '.nojekyll', 'robots.txt', 'index.html'].includes(f)), extra.join(', '));
  ok('il service worker controlla la pagina', await until(() => page.evaluate(() => !!navigator.serviceWorker.controller)) || await (async () => { await page.reload(); return until(() => page.evaluate(() => !!navigator.serviceWorker.controller)); })());

  // ---- installabilità (Chromium)
  try { const cdp = await ctx.newCDPSession(page); const r = await cdp.send('Page.getInstallabilityErrors'); ok('Chromium considera la PWA installabile', !r.installabilityErrors.length, JSON.stringify(r.installabilityErrors)); }
  catch (e) { console.log('  · installabilità: controllo CDP non disponibile su questo profilo'); }

  // ---- senza rete
  await offline(true);
  const filled = async () => (await page.locator('#app').innerHTML()).length > 500;
  await safe('OFFLINE: l\'app si apre', async () => { await page.reload(); await page.waitForLoadState('load'); return await filled() && await page.locator('#tabs button').count() === 4; });   // Partite, Generali, Squadra, Impostazioni
  await safe('OFFLINE: si apre anche con l\'indirizzo di avvio (?source=pwa)', async () => { await page.goto(base + '?source=pwa'); return filled(); });
  await safe('OFFLINE: si apre anche /index.html', async () => { await page.goto(base + 'index.html'); return filled(); });
  // usa l'app senza rete: aggiunge un giocatore, ricarica, il dato c'è ancora
  await safe('la card Salvataggio (scheda Impostazioni) mostra la versione installata (' + A.version.slice(0, 8) + ')', async () => {
    await page.evaluate(() => document.querySelector('[data-a=tab][data-v=set]').click());
    return page.evaluate(v => document.getElementById('app').innerText.includes('Versione dell’app: 123 · ' + v), A.version.slice(0, 8));
  });
  await safe('con la configurazione di produzione la card offre «Accedi per sincronizzare» (e non fa richieste al servizio finché non si accede)', async () => {
    const reqs = []; page.on('request', r => { if (/supabase\.co/.test(r.url())) reqs.push(r.url()); });
    const has = await page.evaluate(() => document.getElementById('app').innerText.includes('Accedi per sincronizzare') && !!document.querySelector('[data-a=syin]'));
    await new Promise(r => setTimeout(r, 400)); return has && reqs.length === 0;
  });
  await safe('OFFLINE: si può aggiungere un giocatore', async () => {
    await page.evaluate(() => document.querySelector('[data-a=tab][data-v=team]').click());
    await page.fill('#np', 'Offline Olga'); await page.fill('#npn', '9'); await page.evaluate(() => document.querySelector('[data-a=add]').click());
    return olga();
  });
  await safe('OFFLINE: il dato resta dopo la riapertura', async () => { await page.reload(); await page.waitForLoadState('load'); return olga(); });
  // partita in modalità AVANZATA registrata senza rete: i passaggi con posizione si salvano, restano dopo la riapertura, le analisi e l'esportazione sono disponibili
  const frame = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));   // l'app ridisegna al fotogramma dopo il tocco
  const click = async sel => { await page.evaluate(q => { const e = document.querySelector(q); if (!e) throw new Error('manca ' + q); e.click(); }, sel); await frame(); };
  const adv = () => page.evaluate(() => { const s = JSON.parse(localStorage.getItem('ult-stats2') || '{}'), g = (s.games || []).find(x => x.name === 'vs Offline'); if (!g) return null; const ps = [].concat(...g.points.concat(g.cur ? [g.cur] : []).map(p => p.events)).filter(e => e.t === 'ps'); return { rec: g.rec, ps: ps.length, pos: ps.filter(e => e.c).length }; });
  await safe('OFFLINE: si registra una partita in modalità AVANZATA (passaggio con posizione) e resta dopo la riapertura', async () => {
    await click('[data-a=tab][data-v=team]'); await page.fill('#np', 'Offline Bruno'); await page.fill('#npn', '10'); await click('[data-a=add]');
    await click('[data-a=tab][data-v=home]'); await click('[data-a=newg]'); await page.fill('#nn', 'vs Offline'); await click('[data-a=nfm][data-v=grass]'); await click('[data-a=nff][data-v=O]'); await click('[data-a=nfr][data-v=a]');
    const ids = await page.evaluate(() => [...document.querySelectorAll('[data-a=nfs]')].map(b => b.dataset.v)); if (ids.length < 2) return false;   // i giocatori sono già tutti scelti
    await click('[data-a=nfc]'); await sleep(700);   // la schermata nuova arriva con una transizione
    for (const i of ids.slice(0, 2)) await click(`[data-a=tog][data-v="${i}"]`);
    await click('[data-a=start]'); await sleep(300);
    await click(`[data-a=av_p][data-v="${ids[0]}"]`);
    await page.evaluate(() => { const s = document.querySelector('svg.fld'), r = s.getBoundingClientRect(); s.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + .4 * r.width, clientY: r.top + .5 * r.height })); }); await frame();
    await click(`[data-a=av_p][data-v="${ids[1]}"]`); await sleep(300);
    const a = await adv(); return !!a && a.rec === 'a' && a.ps === 1 && a.pos === 1;
  });
  await safe('OFFLINE: la partita avanzata resta dopo la riapertura e le analisi con l\'esportazione si aprono', async () => {
    await page.reload(); await page.waitForLoadState('load'); const a = await adv(); if (!a || a.ps !== 1 || a.pos !== 1) return false;
    const gid = await page.evaluate(() => JSON.parse(localStorage.getItem('ult-stats2')).games.find(x => x.name === 'vs Offline').id);
    if (await page.evaluate(q => !!document.querySelector(q), `[data-a=opg][data-v="${gid}"]`)) { await click(`[data-a=opg][data-v="${gid}"]`); await sleep(700); }   // la partita in corso si riapre da sola
    await click('[data-a=tab][data-v=stats]'); await click('[data-a=lv][data-v=a]'); await click('[data-a=lvs][data-v=pa]'); const pa = await page.evaluate(() => /Passaggi registrati in/.test(document.getElementById('app').innerText)); await click('[data-a=lv][data-v=r]');
    return pa && await page.evaluate(() => /Dati per analisi/.test(document.getElementById('app').innerText));
  });
  await safe('DUE SCHEDE: quella rimasta indietro non cancella ciò che si è scritto nell\'altra', async () => {
    const other = await ctx.newPage(); other.on('pageerror', e => errs.push(e.message)); await other.goto(base); await other.waitForLoadState('load');
    const add = async (p, name) => { await p.evaluate(() => { const b = document.querySelector('[data-a=back]'); if (b) b.click(); }); await sleep(700); await p.evaluate(() => document.querySelector('[data-a=tab][data-v=team]').click()); await sleep(600); await p.fill('#np', name); await p.evaluate(() => document.querySelector('[data-a=add]').click()); await sleep(200); };
    await add(other, 'Seconda Sara'); await add(page, 'Prima Pia');
    const has = await page.evaluate(() => JSON.parse(localStorage.getItem('ult-stats2')).roster.map(x => x.name));
    await other.evaluate(() => document.activeElement.blur()); await sleep(800);   // finché si scrive in un campo la pagina non si ridisegna
    const seen = await other.evaluate(() => [...document.querySelectorAll('#app input')].map(i => i.value).join(' '));   // in Squadra i nomi sono campi
    await other.close(); return has.includes('Seconda Sara') && has.includes('Prima Pia') && /Prima Pia/.test(seen);
  });
  ok('nessun errore nella pagina e nessuna richiesta fallita (offline)', !errs.length && !failed.length, [...errs, ...failed].slice(0, 2).join(' | '));

  // ---- aggiornamento: nuova versione pubblicata → arriva senza perdere i dati
  await offline(false);
  srv.server.setRoot(B.out);
  await safe('AGGIORNAMENTO: la nuova versione B si installa e quella vecchia viene eliminata', async () => {
    await page.goto(base); await page.evaluate(async () => { const r = await navigator.serviceWorker.ready; await r.update(); });
    return until(async () => { const k = await page.evaluate(() => caches.keys()); return k.includes('fsc-' + B.version) && !k.includes(cacheName); });
  });
  await offline(true);
  await safe('AGGIORNAMENTO: dopo la riapertura (anche offline) l\'app è la versione B', async () => { await page.reload(); await page.waitForLoadState('load'); return (await page.evaluate(async () => (await (await fetch('js/40-avvio.js')).text()))).includes('versione B'); });
  await safe('AGGIORNAMENTO: i dati dell\'utente sono intatti', () => olga());
  await ctx.close();
  console.log('');
}

await profile('iPhone (WebKit non disponibile qui: profilo Chromium con schermo e agente da iPhone)', { ...devices['iPhone 14'], serviceWorkers: 'allow', defaultBrowserType: undefined });
await profile('Android (profilo Pixel 7, Chromium)', { ...devices['Pixel 7'], serviceWorkers: 'allow' });
await profile('Server stile Cloudflare (/index.html viene reindirizzato a /)', { ...devices['iPhone 14'], serviceWorkers: 'allow', defaultBrowserType: undefined }, { canonicalIndex: true });

await browser.close(); await new Promise(r => srv.server.close(r)); fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `✗ ${bad} controlli falliti su ${n}` : `✓ PWA: ${n} controlli superati`);
process.exit(bad ? 1 : 0);
