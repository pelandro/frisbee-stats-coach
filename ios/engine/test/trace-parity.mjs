// PARITÀ PWA ↔ motore iOS su TUTTI gli scenari golden, registrando i gesti veri.
// 1) lo scenario gira nella PWA in Chromium (banco di prova dei golden master) e si registra, nell'ordine,
//    tutto ciò che arriva all'app: tocchi sui tasti, scrittura nei campi, file scelti, passare del tempo, ricariche.
// 2) la registrazione si rigioca sul motore iOS (senza pagina) partendo dallo stesso archivio.
// 3) si confrontano i DATI salvati e i FILE esportati, byte per byte.
// Serve un browser Playwright (solo Chromium).   node test/trace-parity.mjs [nome]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createEngine, T0 } from './harness.mjs';

process.env.TZ = 'Europe/Rome';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const GOLD = path.resolve(HERE, '../../../tests/golden');
const { createHarness, shutdown } = await import(pathToFileURL(path.join(GOLD, 'lib/harness.mjs')).href);
const { FakeSupabase } = await import(pathToFileURL(path.resolve(GOLD, '../helpers/fake-supabase.mjs')).href);
const only = process.argv[2];

/* scenari che non si possono rigiocare, col motivo (non contano come superati) */
const NOT_REPLAYABLE = {
  's10-memoria-piena': 'sostituisce Storage.setItem dentro la pagina',
  's9-copie-automatiche': 'modifica stato e IndexedDB dentro la pagina (le copie su iOS: prova in engine.test.mjs)',
  's22-chiusura-improvvisa': 'controlla lo stato dentro la pagina (riavvio improvviso: prova in engine.test.mjs)',
  's23-versione-piu-recente': 'controlla lo stato dentro la pagina (versione più recente: prova in engine.test.mjs)',
  's11-sincronizzazione': 'usa più dispositivi insieme (la sincronizzazione del motore è provata in engine.test.mjs)',
  's15-archivio-compresso': 'modifica lo stato direttamente dentro la pagina'
};

/* gira nella pagina: ascolta in «capture», quindi vede lo stato del tasto PRIMA che l'app agisca */
const recorder = () => {
  if (window.__recOn) return; window.__recOn = true;
  const rec = e => window.__rec(Object.assign(e, { now: Date.now() }));   // l'ora dell'app al momento del gesto
  document.addEventListener('click', ev => {
    const t = ev.target;
    if (!t.closest || (t.closest('[data-stop]') && !t.closest('button'))) return;
    const b = t.closest('[data-a]'); if (!b) return;
    const d = b.dataset, o = { k: 'act', a: d.a, v: d.v, i: d.i, r: d.r, off: b.classList.contains('off'), why: d.why };
    if (d.a === 'av_f') { const r = b.getBoundingClientRect(); o.x = (ev.clientX - r.left) / r.width; o.y = (ev.clientY - r.top) / r.height; }
    rec(o);
  }, true);
  const field = k => ev => { const t = ev.target; if (t && t.id && t.type !== 'file') rec({ k, id: t.id, value: t.value, type: t.type }); };
  document.addEventListener('input', field('input'), true);
  document.addEventListener('change', field('change'), true);
  /* posizione e meteo: si registrano le risposte per ridarle identiche al motore */
  const geo = navigator.geolocation && navigator.geolocation.getCurrentPosition.bind(navigator.geolocation);
  if (geo) navigator.geolocation.getCurrentPosition = (ok, ko, o) => geo(p => { rec({ k: 'geo', latitude: p.coords.latitude, longitude: p.coords.longitude }); ok(p); }, e => { rec({ k: 'geo' }); ko(e); }, o);
  const f0 = window.fetch.bind(window);
  window.fetch = async (u, o) => { const r = await f0(u, o); if (String(u).includes('open-meteo')) { const body = await r.clone().text(); await window.__rec({ k: 'net', status: r.status, body }); } return r; };
};

async function record(sc) {
  const trace = [];
  let fake = null;
  if (sc.sync) {
    const real = new FakeSupabase();
    const tracked = new Set(['addUser', 'advance', 'fail', 'revokeAll', 'expireAccess']);
    fake = new Proxy(real, { get(t, p) { const v = t[p]; if (typeof v !== 'function') return v; return (...a) => { if (tracked.has(p)) trace.push({ k: 'fake', method: p, args: a }); return v.apply(t, a); }; }, set(t, p, v) { t[p] = v; return true; } });
  }
  const h = await createHarness({ target: 'app', seed: sc.seed || null, seedRaw: sc.seedRaw ?? null, seedLegacy: sc.seedLegacy || null, storageFails: !!sc.storageFails, idb: !!sc.idb, syncFake: fake, shareMode: sc.shareMode || 'none', colorScheme: sc.colorScheme });
  await h.page.exposeFunction('__rec', e => { trace.push(e); });
  await h.page.addInitScript(`(${recorder})()`);
  await h.page.evaluate(`(${recorder})()`);
  const clock = h.page.clock, runFor = clock.runFor.bind(clock);
  clock.runFor = async ms => { await h.page.evaluate(m => window.__rec({ k: 'tick', ms: m }), ms); return runFor(ms); };
  const fixed = clock.setFixedTime.bind(clock);
  clock.setFixedTime = async t => { await h.page.evaluate(x => window.__rec({ k: 'time', t: x }), +t); return fixed(t); };
  const reload = h.page.reload.bind(h.page);
  h.page.reload = async (...a) => { await h.page.evaluate(() => window.__rec({ k: 'reload', now: Date.now() })); return reload(...a); };
  const reset = h.reset.bind(h); h.reset = async () => { trace.push({ k: 'clear' }); return reset(); };
  const imp = h.importFiles.bind(h); h.importFiles = async list => { trace.push({ k: 'files', list: list.map(f => ({ name: f.name, mimeType: f.mimeType, buffer: Buffer.from(f.buffer) })) }); return imp(list); };
  const share = h.setShare.bind(h); h.setShare = async m => { trace.push({ k: 'share', mode: m }); return share(m); };
  let crash = null;
  try { await sc.run(h); } catch (e) { crash = e.message.split('\n')[0]; }
  const out = { trace, crash, state: await h.page.evaluate(() => localStorage.getItem('ult-stats2') || '').catch(() => ''), files: await h.files() };
  await h.close();
  return out;
}

async function replay(sc, trace) {
  const fake = sc.sync ? new FakeSupabase() : null;
  if (fake) fake.t = T0;
  const net = trace.filter(e => e.k === 'net'), geo = trace.filter(e => e.k === 'geo');
  const onGeo = () => geo.shift() || {};
  const onFetch = async e => {
    if (e.url.includes('open-meteo')) { const r = net.shift(); return r ? { status: r.status, body: r.body } : { status: 0, body: '' }; }
    if (!fake) return { status: 0, body: '' };
    const u = new URL(e.url);
    let body; try { body = e.body ? JSON.parse(e.body) : undefined; } catch (x) {}
    try { const r = await fake.handle(e.method, u.pathname + u.search, { token: (e.headers.Authorization || '').replace(/^Bearer /, ''), body }); return { status: r.status, body: r.json == null ? '' : JSON.stringify(r.json) }; }
    catch (x) { return { status: 0, body: '' }; }
  };
  const opts = { sync: sc.sync ? { url: 'https://fake.supabase.co', key: 'chiave-anon-di-prova' } : null, onFetch, onGeo, storageFails: !!sc.storageFails };
  opts.idb = !!sc.idb;   // come la PWA di riferimento: IndexedDB solo negli scenari che lo chiedono
  let h = await createEngine(Object.assign({ seed: sc.seed || null, seedRaw: sc.seedRaw ?? null, seedLegacy: sc.seedLegacy || null }, opts));
  h.shareMode = sc.shareMode === 'none' || !sc.shareMode ? 'ok' : sc.shareMode;
  const files = [], errors = [];
  const keep = () => { files.push(...h.files.splice(0)); errors.push(...h.errors.splice(0)); };
  let now = T0;
  const reload = async () => { keep(); const old = h; h = await createEngine(Object.assign({ store: old.store, clock: old.clock(), fixed: now }, opts)); h.shareMode = old.shareMode; };
  for (const e of trace) {
    try {
      if (e.now) { now = e.now; h.setTime(now); }
      if (e.k === 'act') {
        if (e.a === 'menu' || e.a === 'swo') continue;          // menu e scorrimento: in iOS sono quelli di sistema
        h.call('act', { a: e.a, v: e.v, i: e.i, r: e.r, x: e.x, y: e.y, off: e.off, why: e.why }); await h.drain();
      } else if (e.k === 'input' || e.k === 'change') { h.call(e.k, { id: e.id, value: e.value, type: e.type }); await h.drain(); }
      else if (e.k === 'tick') await h.tick(e.ms);
      else if (e.k === 'files') { h.call('importFiles', { files: e.list.map(f => ({ name: f.name, mime: f.mimeType, b64: f.buffer.toString('base64') })) }); await h.drain(); }
      else if (e.k === 'reload') await reload();
      else if (e.k === 'time') { now = e.t; h.setTime(e.t); }
      else if (e.k === 'clear') { h.store.clear(); }
      else if (e.k === 'share') h.shareMode = e.mode === 'none' ? 'ok' : e.mode === 'denied' ? 'denied' : e.mode;
      else if (e.k === 'fake') fake[e.method](...e.args);
    } catch (x) { errors.push(`${e.k} ${e.a || e.id || ''}: ${x.message.split('\n')[0]}`); }
  }
  await h.tick(3000);
  keep();
  return { state: h.store.get('ult-stats2') || '', files, errors };
}

let ok = 0, bad = 0; const skipped = [];
for (const f of fs.readdirSync(path.join(GOLD, 'scenarios')).filter(f => f.endsWith('.mjs')).sort()) {
  const sc = (await import(pathToFileURL(path.join(GOLD, 'scenarios', f)).href)).default;
  if (only && sc.name !== only) continue;
  if (NOT_REPLAYABLE[sc.name]) { skipped.push(`${sc.name}: ${NOT_REPLAYABLE[sc.name]}`); continue; }
  const web = await record(sc), ios = await replay(sc, web.trace);
  const problems = [];
  if (web.crash) problems.push('la PWA non ha completato lo scenario: ' + web.crash);
  if (ios.errors.length) problems.push('errori del motore: ' + ios.errors.slice(0, 3).join(' | '));
  if (web.state !== ios.state) {
    let i = 0; while (i < web.state.length && web.state[i] === ios.state[i]) i++;
    problems.push(`dati diversi al carattere ${i} (${web.state.length} ≠ ${ios.state.length}): PWA «${web.state.slice(Math.max(0, i - 40), i + 60)}», iOS «${ios.state.slice(Math.max(0, i - 40), i + 60)}»`);
  }
  if (web.files.length !== ios.files.length) problems.push(`file esportati: PWA ${web.files.length}, iOS ${ios.files.length}`);
  else web.files.forEach((w, i) => { const g = ios.files[i], wb = Buffer.from(w.b64, 'base64'); if (w.filename !== g.filename || !wb.equals(g.buf)) problems.push(`file diverso: ${w.filename} (${wb.length} byte) ≠ ${g.filename} (${g.buf.length} byte)`); });
  const acts = web.trace.filter(e => e.k === 'act').length;
  if (problems.length) { bad++; console.log(`✗ ${sc.name} (${acts} tocchi)\n    ${problems.join('\n    ')}`); }
  else { ok++; console.log(`✓ ${sc.name}: identici (${acts} tocchi${web.files.length ? `, ${web.files.length} file` : ''})`); }
}
await shutdown();
console.log(`\nParità: ${ok} identici, ${bad} diversi, ${skipped.length} non rigiocabili\n  ${skipped.join('\n  ')}`);
process.exit(bad ? 1 : 0);
