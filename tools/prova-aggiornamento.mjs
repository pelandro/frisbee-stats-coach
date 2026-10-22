// Prova il PERCORSO REALE di un aggiornamento: PWA installata con la versione di un commit precedente → arriva la versione attuale (app/)
// → dopo la riapertura, anche SENZA RETE, l'app gira, i dati sono identici e la versione mostrata è quella nuova. Non fa parte di `npm test`
// (dipende dalla storia di git): si usa prima di pubblicare un cambiamento grande (es. la conversione in moduli ES, commit classico b33a221).
// Uso: node tools/prova-aggiornamento.mjs --from=<commit>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from 'playwright';
import { startServer } from './serve.mjs';
import { buildDist } from './build-dist.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const from = (process.argv.find(a => a.startsWith('--from=')) || '').slice(7);
if (!from) { console.error('Uso: node tools/prova-aggiornamento.mjs --from=<commit>'); process.exit(2); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fsc-agg-'));
fs.mkdirSync(path.join(tmp, 'vecchia'));
execFileSync('tar', ['-x', '-C', path.join(tmp, 'vecchia')], { input: execFileSync('git', ['archive', '--format=tar', from, 'app'], { cwd: ROOT, maxBuffer: 1 << 28 }) });
const OLD = buildDist({ src: path.join(tmp, 'vecchia/app'), out: path.join(tmp, 'OLD') }), NEW = buildDist({ out: path.join(tmp, 'NEW') });
console.log(`Versione di ${from}: ${OLD.version} → versione attuale: ${NEW.version}\n`);

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 10000) { const t = Date.now(); while (Date.now() - t < ms) { try { const v = await fn(); if (v) return v; } catch (e) { /* riprova */ } await sleep(100); } return false; }
const srv = await startServer(0, OLD.out, { prefix: '/frisbee-stats-coach' }), base = srv.url + '/';
const browser = await chromium.launch(), ctx = await browser.newContext({ ...devices['iPhone 14'], serviceWorkers: 'allow', defaultBrowserType: undefined }), page = await ctx.newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => m.type() === 'error' && errs.push(m.text()));
let bad = 0; const ok = (n, c) => { console.log((c ? '  ✓ ' : '  ✗ ') + n); if (!c) bad++; };
const tab = t => page.evaluate(t => document.querySelector(`[data-a=tab][data-v=${t}]`).click(), t);

await page.goto(base); await page.waitForLoadState('load');
await until(async () => (await page.evaluate(() => caches.keys())).includes('fsc-' + OLD.version));
await tab('team'); await page.fill('#np', 'Giocatore Prova'); await page.fill('#npn', '7'); await page.evaluate(() => document.querySelector('[data-a=add]').click());
const before = await page.evaluate(() => localStorage.getItem('ult-stats2'));
ok('dato creato con la versione vecchia', !!before && before.includes('Giocatore Prova'));

srv.server.setRoot(NEW.out);   // «pubblicazione» della versione nuova
await page.evaluate(async () => { const r = await navigator.serviceWorker.ready; await r.update(); });
ok('la versione nuova si installa e quella vecchia viene eliminata', await until(async () => { const k = await page.evaluate(() => caches.keys()); return k.includes('fsc-' + NEW.version) && !k.includes('fsc-' + OLD.version); }));
srv.server.setOffline(true); await ctx.setOffline(true);   // da qui senza rete
await page.reload(); await page.waitForLoadState('load'); await sleep(500);
ok('dopo la riapertura, senza rete, l\'app è disegnata', await page.evaluate(() => document.getElementById('app').innerHTML.length > 500));
ok('i dati sono intatti (archivio identico)', (await page.evaluate(() => localStorage.getItem('ult-stats2'))) === before);
await tab('team');
ok('il giocatore è nella schermata Squadra', await page.evaluate(() => document.getElementById('app').innerHTML.includes('Giocatore Prova')));
await tab('home');
ok('la navigazione funziona', await page.evaluate(() => !!document.querySelector('#tabs button')));
await tab('set');   // la card Salvataggio sta nella scheda Impostazioni (prima della Fase «Impostazioni» stava in Squadra: con --from di un commit più vecchio la riga manca)
ok('la card Salvataggio mostra la versione nuova', await page.evaluate(v => document.getElementById('app').innerText.includes('Versione dell’app: ' + v), NEW.version.slice(0, 8)));
ok('nessun errore nella pagina', errs.length === 0); if (errs.length) console.log('   ', errs.slice(0, 3));
await browser.close(); await new Promise(r => srv.server.close(r));
console.log(bad ? `\n✗ ${bad} controlli falliti` : '\n✓ Aggiornamento riuscito');
process.exit(bad ? 1 : 0);
