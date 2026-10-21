// Test visivo: screenshot delle schermate principali (telefono chiaro/scuro + schermo largo) confrontati con quelli dell'originale.
//   node tests/visual/run.mjs --target=original --update      rigenera i riferimenti (solo dall'originale)
//   node tests/visual/run.mjs [--target=app]                   confronta
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHarness, shutdown } from '../golden/lib/harness.mjs';
import { diffPng } from './png.mjs';
import sc from '../golden/scenarios/s3-eventi-squadre-generali.mjs';
import { gid, eid } from '../fixtures/builders.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const args = Object.fromEntries(process.argv.slice(2).map(a => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const target = args.target || (fs.existsSync(path.join(ROOT, 'app/index.html')) ? 'app' : 'original');
const update = !!args.update;
if (update && target !== 'original') { console.error('I riferimenti si rigenerano solo con --target=original.'); process.exit(2); }

const CONFIGS = [
  { name: 'light', viewport: { width: 390, height: 844 }, colorScheme: 'light', full: true },
  { name: 'dark', viewport: { width: 390, height: 844 }, colorScheme: 'dark', full: false },
  { name: 'wide', viewport: { width: 1024, height: 768 }, colorScheme: 'light', full: false }
];

async function screens(h, shot) {
  await shot('home');
  await h.act('evo', eid(1)); await shot('evento'); await h.act('evx');
  await h.act('menu', gid(7)); await shot('menu-partita'); await h.act('mclose');
  await h.act('tab', 'team'); await shot('squadra'); await h.act('tab', 'home');
  await h.act('newg'); await shot('nuova-partita'); await h.act('nfx');
  await h.act('opg', gid(0)); await shot('partita-in-corso'); await h.act('help'); await shot('aiuto'); await h.act('close');
  await h.act('goal').catch(() => {}); await shot('azione-live'); await h.key('Escape');
  await h.act('back');
  await h.act('opg', gid(7)); await shot('partita-conclusa'); await h.act('tab', 'stats'); await shot('statistiche', true);
  await h.act('view', 'a'); await shot('statistiche-avanzate', true); await h.act('rep'); await shot('report'); await h.act('repx');
  await h.act('pl', 'p2'); await shot('scheda-giocatore'); await h.act('plx');
  await h.act('back'); await h.act('tab', 'all'); await shot('generali', true);
  await h.act('delg', gid(7)).catch(() => {});
}

let failed = 0, total = 0, minor = 0;
for (const cfg of CONFIGS) {
  const h = await createHarness({ target, seed: sc.seed, viewport: cfg.viewport, colorScheme: cfg.colorScheme });
  const dir = path.join(HERE, 'baseline', cfg.name), act = path.join(HERE, 'actual', cfg.name);
  if (update) fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true }); fs.rmSync(act, { recursive: true, force: true });
  let n = 0; const names = [];
  const shot = async (name, full = false) => {
    await h.settle();
    const png = await h.page.screenshot({ fullPage: !!(full && cfg.full), animations: 'disabled', caret: 'initial' });
    const fn = String(++n).padStart(2, '0') + '_' + name + '.png'; names.push(fn); total++;
    const f = path.join(dir, fn);
    if (update) { fs.writeFileSync(f, png); return; }
    if (!fs.existsSync(f)) { failed++; console.log(`✗ [${cfg.name}] ${fn}: riferimento mancante`); return; }
    const ref = fs.readFileSync(f);
    if (ref.equals(png)) return;
    // Tolleranza: la sfocatura del "vetro" non è bit-a-bit ripetibile. Accetto fino allo 0,05% di pixel con scarto > 3/255.
    const d = diffPng(ref, png), limit = Math.ceil(d.pixels * 0.0005);
    if (d.sameSize && d.visible <= limit) { minor++; return; }
    failed++; fs.mkdirSync(act, { recursive: true }); fs.writeFileSync(path.join(act, fn), png);
    console.log(`✗ [${cfg.name}] ${fn}: ${d.sameSize ? `${d.visible} pixel visibilmente diversi (limite ${limit}), scarto max ${d.max}/255` : 'dimensioni diverse'}; vedi tests/visual/actual/`);
  };
  try { await screens(h, shot); } catch (e) { failed++; console.log(`✗ [${cfg.name}] errore: ${e.message.split('\n')[0]}`); }
  if (h.errors.length) { failed++; console.log(`✗ [${cfg.name}] errori nella pagina: ${h.errors.slice(0, 2).join(' | ')}`); }
  if (!update) { const extra = fs.readdirSync(dir).filter(x => !names.includes(x)); if (extra.length) { failed++; console.log(`✗ [${cfg.name}] schermate mancanti: ${extra.join(', ')}`); } }
  await h.close();
  console.log(`${update ? 'scritti' : 'confrontati'} ${n} screenshot [${cfg.name}]`);
}
await shutdown();
if (failed) { console.log(`\n${failed} differenze su ${total} screenshot.`); process.exit(1); }
console.log(update ? '\nRiferimenti visivi aggiornati.' : `\nTutto uguale (${total} screenshot${minor ? `, ${minor} con differenze di sfocatura entro tolleranza` : ''}).`);
