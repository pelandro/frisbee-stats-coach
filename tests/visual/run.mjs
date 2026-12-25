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
import { FakeSupabase } from '../helpers/fake-supabase.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const args = Object.fromEntries(process.argv.slice(2).map(a => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const target = args.target || (fs.existsSync(path.join(ROOT, 'app/index.html')) ? 'app' : 'original');
const update = !!args.update, approve = typeof args.approve === 'string' ? args.approve : '';
if (update && target === 'app' && !approve) { console.error('Per accettare una differenza VOLUTA nell\'app serve --approve="motivo" (viene registrato in baseline/APPROVAZIONI.md).'); process.exit(2); }
const BASEDIR = target === 'app' ? 'baseline' : 'baseline-originale';   // baseline-originale = congelata, dall'originale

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
  await h.act('opg', gid(0)); await shot('partita-in-corso'); await h.act('help'); await shot('aiuto'); await h.act('close'); await h.tick(600);
  await h.act('def'); await shot('azione-live'); await h.key('Escape');
  await h.act('back');
  await h.act('opg', gid(7)); await shot('partita-conclusa'); await h.act('tab', 'stats'); await shot('statistiche-riepilogo', true); await h.act('rep'); await shot('report'); await h.act('repx'); await h.act('lv', 'a'); await shot('statistiche-analisi', true); await h.act('lv', 'm'); await shot('statistiche-mete', true);
  await h.act('lv', 'g'); await shot('statistiche-giocatori', true);
  await h.act('pl', 'p2'); await shot('scheda-giocatore'); await h.act('plx');
  await h.act('back'); await h.act('tab', 'all'); await shot('generali', true);
  await h.act('tab', 'team'); await shot('squadra-completa', true);   // nell'originale include le card «Aspetto» e «Salvataggio»; nell'app stanno in Impostazioni (schermata 24)
}

let failed = 0, total = 0, minor = 0; const changedShots = [];
for (const cfg of CONFIGS) {
  let h = await createHarness({ target, seed: sc.seed, viewport: cfg.viewport, colorScheme: cfg.colorScheme });
  const dir = path.join(HERE, BASEDIR, cfg.name), act = path.join(HERE, 'actual', cfg.name);
  fs.mkdirSync(dir, { recursive: true }); fs.rmSync(act, { recursive: true, force: true });
  let n = 0; const names = [];
  const shot = async (name, full = false) => {
    await h.settle();
    // nelle pagine intere le schede fuori schermo (content-visibility:auto, per alleggerire l'app) non si disegnerebbero: negli screenshot si mostrano sempre
    await h.page.evaluate(() => { if (!document.getElementById('__cv')) { const st = document.createElement('style'); st.id = '__cv'; st.textContent = '.rc,.advwrap .card{content-visibility:visible!important}'; document.head.appendChild(st); } });
    const png = await h.page.screenshot({ fullPage: !!(full && cfg.full), animations: 'disabled', caret: 'initial' });
    const fn = String(++n).padStart(2, '0') + '_' + name + '.png'; names.push(fn); total++;
    const f = path.join(dir, fn);
    if (update) { const prev = fs.existsSync(f) ? fs.readFileSync(f) : null; if (!prev || (!prev.equals(png) && diffPng(prev, png).visible > Math.ceil(diffPng(prev, png).pixels * 0.0005))) changedShots.push(`[${cfg.name}] ${fn}`); if (!prev || !prev.equals(png)) fs.writeFileSync(f, png); return; }
    if (!fs.existsSync(f)) { failed++; console.log(`✗ [${cfg.name}] ${fn}: riferimento mancante`); return; }
    const ref = fs.readFileSync(f);
    if (ref.equals(png)) return;
    // Tolleranza: la sfocatura del "vetro" non è bit-a-bit ripetibile. Accetto fino allo 0,05% di pixel con scarto > 3/255.
    // foto a pagina intera: la barra di vetro (in fondo alla PRIMA schermata) non si confronta; è provata dai test della barra e del vetro. Le foto della sola schermata la confrontano come sempre.
    const d = diffPng(ref, png, 3, full && cfg.full ? [0, cfg.viewport.height - 110, cfg.viewport.width, cfg.viewport.height] : null), limit = Math.ceil(d.pixels * 0.0005);
    if (d.sameSize && d.visible <= limit) { minor++; return; }
    failed++; fs.mkdirSync(act, { recursive: true }); fs.writeFileSync(path.join(act, fn), png);
    console.log(`✗ [${cfg.name}] ${fn}: ${d.sameSize ? `${d.visible} pixel visibilmente diversi (limite ${limit}), scarto max ${d.max}/255` : 'dimensioni diverse'}; vedi tests/visual/actual/`);
  };
  try { await screens(h, shot); } catch (e) { failed++; console.log(`✗ [${cfg.name}] errore: ${e.message.split('\n')[0]}`); }
  // Schermate che esistono solo nell'app (Fase 3): non hanno un corrispondente nell'originale
  if (target === 'app') {
    try {
      if (h.errors.length) { failed++; console.log(`✗ [${cfg.name}] errori nella pagina: ${h.errors.slice(0, 2).join(' | ')}`); }
      await h.close();
      h = await createHarness({ target, seedRaw: '{"roster":[{"id":"p1","name":"Anna"', viewport: cfg.viewport, colorScheme: cfg.colorScheme });
      await shot('dati-non-leggibili');
      await h.close();
      h = await createHarness({ target, seed: sc.seed, idb: true, viewport: cfg.viewport, colorScheme: cfg.colorScheme });   // con IndexedDB: ci sono le copie automatiche
      await h.page.evaluate(async () => { await ARCH.boot; await archIdle(); });
      await h.act('tab', 'set'); await h.act('snaplist'); await shot('copie-automatiche');
      await h.act('snapq', 'current'); await shot('ripristina-copia');   // copie con gli stessi dati compaiono una volta sola: qui c'è solo l'ultimo salvataggio
      await h.importFile('backup.json', Buffer.from(await h.page.evaluate(() => JSON.stringify(backupBuild()))), 'application/json'); await shot('importa-backup');
      await h.close();
      const fake = new FakeSupabase(), email = 'anna@esempio.it';   // sincronizzazione online con il servizio finto
      h = await createHarness({ target, seed: sc.seed, syncFake: fake, viewport: cfg.viewport, colorScheme: cfg.colorScheme });
      fake.addUser(email, 'una-password-lunga');
      await h.act('tab', 'set'); await h.act('syin'); await h.set('#syem', email); await h.set('#sypwd', 'sbagliata'); await shot('accesso');
      await h.act('sypw'); await h.until('!SYUI.busy'); await shot('accesso-errore');
      await h.set('#sypwd', 'una-password-lunga'); await h.act('sypw'); await h.until("SHEET && SHEET.k === 'sylink'"); await shot('collegamento-scelta');   // il telefono ha dati, online è vuoto: niente parte prima della scelta
      await h.act('sylink'); await h.until("cloud==='ok'"); await shot('card-collegato', true);
      await h.page.evaluate(() => { SY.ask = { local: { games: 9, roster: 10 }, remote: { games: 12, roster: 11 }, own: false, owner: 'marco@esempio.it', email: 'anna@esempio.it' }; SHEET = { k: 'sylink', lock: 1 }; render(); }); await h.tick(60); await shot('primo-collegamento');
      await h.close();
      h = await createHarness({ target, seed: sc.seed, viewport: cfg.viewport, colorScheme: cfg.colorScheme });   // l'ultima: così la numerazione delle altre non cambia
      await h.act('tab', 'set'); await shot('impostazioni', true);
      await h.act('fld', 'hc:1'); await shot('campo-alto-contrasto', true); await h.act('tab', 'home'); await shot('home-alto-contrasto'); await h.act('tab', 'set'); await h.act('fld', 'hc:0'); await h.act('fld', 'fx:1'); await shot('campo-ridotto', true); await h.act('fld', 'fx:0');
      // il vetro sollevato mentre si trascina il dito sulla barra (da Impostazioni verso Generali); la schermata 25
      const ctr = i => h.page.evaluate(i => { const r = document.querySelectorAll('#tabs .tb>button')[i].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, i);
      const [da, a] = [await ctr(3), await ctr(1)];
      await h.page.mouse.move(da.x, da.y); await h.page.mouse.down(); await h.page.mouse.move(a.x, a.y, { steps: 8 }); await new Promise(r => setTimeout(r, 700));   // la molla del vetro corre in tempo reale
      await shot('barra-trascinamento'); await h.page.mouse.up();
      // registrazione avanzata (solo app): modulo, campo con i passaggi, campo verticale, scelta del tipo di assist, misure del campo
      await h.close();
      h = await createHarness({ target, seed: sc.seed, viewport: cfg.viewport, colorScheme: cfg.colorScheme });
      const I = await h.ids();
      await h.act('newg'); await h.set('#nn', 'vs Avanzata'); await h.regole(); await h.act('nfm', 'grass'); await h.act('nff', 'O'); await h.act('nfr', 'a'); await shot('avanzata-nuova-partita', true);
      await h.act('nfc'); await h.tick(15000); for (const i of I.slice(0, 7)) await h.act('tog', i); await h.act('start'); await h.tick(5000);
      await shot('avanzata-inizio');
      await h.field(.12, .5); await h.act('av_p', I[0]); await h.field(.30, .35); await h.act('av_p', I[1]); await h.field(.5, .6); await h.act('av_p', I[2]); await h.field(.62, .3); await h.act('av_p', I[3]); await h.field(.8, .45);
      await shot('avanzata-passaggi');
      await h.act('av_vh'); await shot('avanzata-verticale'); await h.act('av_vh');
      await h.act('tab', 'stats'); await h.act('lv', 'a'); await h.act('lvs', 'pa'); await shot('avanzata-analisi-passaggi', true); await h.act('lv', 'm'); await h.act('open', 'meta'); await shot('avanzata-dati-partita', true);
      await h.act('lv', 'g'); await h.act('tbc', 't'); await shot('avanzata-statistiche', true);
      await h.act('lv', 'a'); await h.act('lvs', 'pa'); await h.act('open', 'anpb'); await h.act('an_ps', 'e'); await shot('avanzata-analisi', true); await h.act('lv', 'g'); await h.act('lvg', 'cp'); await h.act('an_cp', I[0]); await h.act('an_cp', I[1]); await shot('avanzata-confronto', true); await h.act('tab', 'game');
      await h.act('goal'); await h.act('pick', I[4]); await shot('avanzata-tipo-assist');
    } catch (e) { failed++; console.log(`✗ [${cfg.name}] errore: ${e.message.split('\n')[0]}`); }
  }
  if (h.errors.length) { failed++; console.log(`✗ [${cfg.name}] errori nella pagina: ${h.errors.slice(0, 2).join(' | ')}`); }
  if (!update) { const extra = fs.readdirSync(dir).filter(x => !names.includes(x)); if (extra.length) { failed++; console.log(`✗ [${cfg.name}] schermate mancanti: ${extra.join(', ')}`); } }
  await h.close();
  console.log(`${update ? 'scritti' : 'confrontati'} ${n} screenshot [${cfg.name}]`);
}
await shutdown();
if (failed) { console.log(`\n${failed} differenze su ${total} screenshot.`); process.exit(1); }
if (update && approve && changedShots.length) fs.appendFileSync(path.join(HERE, BASEDIR, 'APPROVAZIONI.md'), `\n## ${new Date().toISOString().slice(0, 10)} · screenshot\n**Motivo:** ${approve}\n- immagini cambiate o nuove: ${changedShots.length}/${total}\n- ${changedShots.join(', ')}\n`);
console.log(update ? '\nRiferimenti visivi aggiornati.' : `\nTutto uguale (${total} screenshot${minor ? `, ${minor} con differenze di sfocatura entro tolleranza` : ''}).`);
