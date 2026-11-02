// Runner dei test golden master.
//   node tests/golden/run.mjs                       confronta con la baseline (target: app se esiste, altrimenti original)
//   node tests/golden/run.mjs --target=original     esegue sull'originale
//   node tests/golden/run.mjs --update --target=original   rigenera la baseline (SOLO dall'originale)
//   node tests/golden/run.mjs --scenario=s1-base    un solo scenario
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHarness, shutdown } from './lib/harness.mjs';
import { universe } from './lib/actions.mjs';
import { FakeSupabase } from '../helpers/fake-supabase.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const args = Object.fromEntries(process.argv.slice(2).map(a => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const target = args.target || (fs.existsSync(path.join(ROOT, 'app/index.html')) ? 'app' : 'original');
const update = !!args.update, approve = typeof args.approve === 'string' ? args.approve : '';
if (update && target === 'app' && !approve) {
  console.error('Per accettare una differenza VOLUTA nell\'app serve --approve="motivo" (viene registrato in baseline/APPROVAZIONI.md).');
  process.exit(2);
}

// baseline-originale = congelata, generata dall'originale · baseline = quella dell'app (solo differenze approvate)
const BASE = path.join(HERE, target === 'app' ? 'baseline' : 'baseline-originale'), ACT = path.join(HERE, 'actual');
// riepilogo di tutte le righe cambiate, raggruppate (utile per rivedere una modifica voluta)
const SUM = new Map();
function sumAdd(oldT, newT, sc) {
  const cnt = new Map(); oldT.split('\n').forEach(l => cnt.set(l, (cnt.get(l) || 0) + 1)); newT.split('\n').forEach(l => cnt.set(l, (cnt.get(l) || 0) - 1));
  for (const [l, c] of cnt) if (c) { const k = (c > 0 ? '− ' : '+ ') + l; const e = SUM.get(k) || { n: 0, sc: new Set() }; e.n += Math.abs(c); e.sc.add(sc); SUM.set(k, e); }
}
const wr = (f, d) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, d); };

function firstDiff(a, b) {
  const A = a.split('\n'), B = b.split('\n'); let i = 0;
  while (i < A.length && i < B.length && A[i] === B[i]) i++;
  const ctx = (L, n) => L.slice(Math.max(0, i - 2), i + 3).map((x, k) => `${Math.max(0, i - 2) + k + 1 === i + 1 ? '>' : ' '} ${String(Math.max(0, i - 2) + k + 1).padStart(4)} | ${x.length > 220 ? x.slice(0, 220) + '…' : x}`).join('\n');
  return `riga ${i + 1} (atteso ${A.length} righe, ottenuto ${B.length})\n  --- atteso\n${ctx(A)}\n  +++ ottenuto\n${ctx(B)}`;
}

const names = fs.readdirSync(path.join(HERE, 'scenarios')).filter(f => f.endsWith('.mjs')).sort();
const only = args.scenario;
let failed = 0; const acts = {};
console.log(`Target: ${target}${update ? '  (AGGIORNAMENTO BASELINE)' : ''}\n`);

for (const f of names) {
  const sc = (await import(pathToFileURL(path.join(HERE, 'scenarios', f)).href)).default;
  if (only && sc.name !== only) continue;
  if (sc.appOnly && target !== 'app') continue;   // scenari che provano funzioni che l'originale non ha
  const t0 = Date.now();
  const h = await createHarness({ target, seed: sc.seed || null, seedRaw: sc.seedRaw ?? null, seedLegacy: sc.seedLegacy || null, storageFails: !!sc.storageFails, idb: !!sc.idb, syncFake: sc.sync ? new FakeSupabase() : null, shareMode: sc.shareMode || 'none', colorScheme: sc.colorScheme });
  let crash = null;
  try { await sc.run(h); } catch (e) { crash = e; }
  const res = { snaps: h.snaps.map((s, i) => ({ name: String(i + 1).padStart(2, '0') + '_' + s.label, text: s.text })), final: await h.finalState().catch(() => ''), files: [], errors: h.errors, external: h.external };
  try { (await h.files()).forEach((x, i) => res.files.push({ name: String(i + 1).padStart(2, '0') + '_' + x.filename, buf: Buffer.from(x.b64, 'base64') })); } catch (e) {}
  try { const a = await h.acts(); Object.entries(a).forEach(([k, v]) => acts[k] = (acts[k] || 0) + v); } catch (e) {}
  await h.close();

  const dir = path.join(BASE, sc.name), actDir = path.join(ACT, sc.name);
  const problems = [];
  if (crash) problems.push('ERRORE nello scenario: ' + (crash.stack || crash.message).split('\n').slice(0, 4).join('\n'));
  if (res.errors.length) problems.push('Errori nella pagina:\n  ' + res.errors.slice(0, 5).join('\n  '));
  if (res.external.length) problems.push('Richieste di rete esterne: ' + res.external.slice(0, 3).join(', '));

  if (update) {
    if (problems.length) { console.log(`✗ ${sc.name}: non aggiorno la baseline.\n  ${problems.join('\n  ')}`); failed++; continue; }
    const old = new Map(fs.existsSync(dir) ? fs.readdirSync(dir).filter(x => x.endsWith('.html')).map(x => [x, fs.readFileSync(path.join(dir, x), 'utf8')]) : []);
    const changed = res.snaps.filter(s => old.get(s.name + '.html') !== s.text + '\n').map(s => s.name);
    const gone = [...old.keys()].filter(x => !res.snaps.some(s => s.name + '.html' === x)).map(x => x.replace('.html', ''));
    if (approve && (changed.length || gone.length)) {
      fs.appendFileSync(path.join(BASE, 'APPROVAZIONI.md'), `\n## ${new Date().toISOString().slice(0, 10)} · ${sc.name}\n**Motivo:** ${approve}\n- istantanee cambiate o nuove: ${changed.length}/${res.snaps.length}${gone.length ? ` · rimosse: ${gone.length}` : ''}\n- ${changed.slice(0, 40).join(', ')}${changed.length > 40 ? ', …' : ''}\n`);
    }
    fs.rmSync(dir, { recursive: true, force: true });
    res.snaps.forEach(s => wr(path.join(dir, s.name + '.html'), s.text + '\n'));
    wr(path.join(dir, 'final-state.json'), res.final + '\n');
    res.files.forEach(x => wr(path.join(dir, 'files', x.name), x.buf));
    console.log(`✓ ${sc.name}: baseline scritta (${res.snaps.length} istantanee, ${res.files.length} file) in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    continue;
  }
  if (!fs.existsSync(dir)) problems.push('Baseline mancante: eseguire golden:update');
  else {
    fs.rmSync(actDir, { recursive: true, force: true });
    const want = fs.readdirSync(dir).filter(x => x.endsWith('.html')).sort(), got = res.snaps.map(s => s.name + '.html');
    if (JSON.stringify(want) !== JSON.stringify(got)) problems.push(`Elenco istantanee diverso.\n  atteso:   ${want.join(', ')}\n  ottenuto: ${got.join(', ')}`);
    res.snaps.forEach(s => {
      const bf = path.join(dir, s.name + '.html'); if (!fs.existsSync(bf)) return;
      const want = fs.readFileSync(bf, 'utf8'), got = s.text + '\n';
      if (want !== got) { sumAdd(want, got, sc.name); wr(path.join(actDir, s.name + '.html'), got); problems.push(`Istantanea ${s.name} diversa: ` + firstDiff(want, got)); }
    });
    const wf = path.join(dir, 'final-state.json');
    if (fs.existsSync(wf) && fs.readFileSync(wf, 'utf8') !== res.final + '\n') { wr(path.join(actDir, 'final-state.json'), res.final + '\n'); problems.push('Stato finale salvato diverso: ' + firstDiff(fs.readFileSync(wf, 'utf8'), res.final + '\n')); }
    const wantFiles = fs.existsSync(path.join(dir, 'files')) ? fs.readdirSync(path.join(dir, 'files')).sort() : [];
    if (JSON.stringify(wantFiles) !== JSON.stringify(res.files.map(x => x.name).sort())) problems.push(`File generati diversi: atteso [${wantFiles}] ottenuto [${res.files.map(x => x.name)}]`);
    res.files.forEach(x => { const bf = path.join(dir, 'files', x.name); if (fs.existsSync(bf) && !fs.readFileSync(bf).equals(x.buf)) { wr(path.join(actDir, 'files', x.name), x.buf); problems.push(`File ${x.name} diverso dalla baseline (${fs.statSync(bf).size} → ${x.buf.length} byte)`); } });
  }
  if (problems.length) { failed++; console.log(`✗ ${sc.name} (${res.snaps.length} istantanee)\n  ${problems.join('\n  ').replace(/\n/g, '\n  ')}\n`); }
  else console.log(`✓ ${sc.name}: ${res.snaps.length} istantanee, ${res.files.length} file, stato finale — tutto identico (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
}

const U = universe(target), hit = U.filter(a => acts[a]), miss = U.filter(a => !acts[a]);
const pct = Math.round(hit.length / U.length * 100);
console.log(`\nCopertura azioni dell'interfaccia: ${hit.length}/${U.length} (${pct}%)${miss.length ? '\n  non toccate: ' + miss.join(' ') : ''}`);
if (args.coverage) wr(path.join(HERE, 'coverage.json'), JSON.stringify({ target, pct, hit, miss }, null, 1) + '\n');
await shutdown();
if (args.summary && SUM.size) {
  console.log('\nRIEPILOGO delle righe cambiate (− atteso, + ottenuto; n = occorrenze totali):');
  [...SUM].sort((a, b) => b[1].n - a[1].n).slice(0, 60).forEach(([k, v]) => console.log(`  ${String(v.n).padStart(4)}× [${[...v.sc].join(',')}] ${k.length > 230 ? k.slice(0, 230) + '…' : k}`));
  if (SUM.size > 60) console.log(`  … altre ${SUM.size - 60} righe diverse`);
}
if (failed) { console.log(`\n${failed} scenario/i con differenze.`); process.exit(1); }
console.log('\nTutto verde.');
