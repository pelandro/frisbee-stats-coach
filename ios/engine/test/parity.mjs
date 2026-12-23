// PARITÀ PWA ↔ motore iOS: rigioca sul motore gli scenari golden della PWA e confronta i DATI salvati (final-state.json)
// e i FILE esportati (PDF, backup) con quelli che la PWA produce nel browser (tests/golden/baseline). Byte per byte.
// Gli scenari che interrogano la pagina (h.page, h.has…) provano l'interfaccia web e qui non si possono rigiocare:
// sono elencati come «non applicabili», non come superati.   node test/parity.mjs [nome]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createEngine } from './harness.mjs';

process.env.TZ = 'Europe/Rome';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const GOLD = path.resolve(HERE, '../../../tests/golden');
const only = process.argv[2];
let ok = 0, bad = 0; const skipped = [];

for (const f of fs.readdirSync(path.join(GOLD, 'scenarios')).filter(f => f.endsWith('.mjs')).sort()) {
  const sc = (await import(pathToFileURL(path.join(GOLD, 'scenarios', f)).href)).default;
  if (only && sc.name !== only) continue;
  const src = fs.readFileSync(path.join(GOLD, 'scenarios', f), 'utf8');
  const browserOnly = [...new Set(src.match(/\bh\.(page|has|click|key|contextmenu|harvest|reset|setShare|shares|external|fake|until|evalg|target)\b/g) || [])];
  if (browserOnly.length || sc.idb || sc.sync) { skipped.push(`${sc.name} (${browserOnly.join(', ') || (sc.idb ? 'IndexedDB' : 'sincronizzazione')})`); continue; }
  const dir = path.join(GOLD, 'baseline', sc.name);
  const problems = [];
  const h = await createEngine({ seed: sc.seed || null, seedRaw: sc.seedRaw ?? null, seedLegacy: sc.seedLegacy || null, storageFails: !!sc.storageFails });
  try { await sc.run(h); } catch (e) { problems.push('errore: ' + e.message.split('\n')[0]); }
  if (h.errors.length) problems.push('errori del motore: ' + h.errors.slice(0, 3).join(' | '));
  const want = fs.existsSync(path.join(dir, 'final-state.json')) ? fs.readFileSync(path.join(dir, 'final-state.json'), 'utf8').replace(/\n$/, '') : '';
  const got = h.finalState();
  if (want !== got) {
    const A = want.split('\n'), B = got.split('\n'); let i = 0; while (i < A.length && A[i] === B[i]) i++;
    problems.push(`dati diversi alla riga ${i + 1}: atteso «${(A[i] || '').trim()}», ottenuto «${(B[i] || '').trim()}»`);
  }
  const wantFiles = fs.existsSync(path.join(dir, 'files')) ? fs.readdirSync(path.join(dir, 'files')).sort() : [];
  if (wantFiles.length !== h.files.length) problems.push(`file esportati: attesi ${wantFiles.length}, ottenuti ${h.files.length}`);
  else wantFiles.forEach((name, i) => {
    const w = fs.readFileSync(path.join(dir, 'files', name)), g = h.files[i];
    if (!name.endsWith(g.filename)) problems.push(`nome file: ${name} ≠ ${g.filename}`);
    else if (!w.equals(g.buf)) problems.push(`contenuto diverso: ${name} (${w.length} byte attesi, ${g.buf.length} ottenuti)`);
  });
  if (problems.length) { bad++; console.log(`✗ ${sc.name}\n    ${problems.join('\n    ')}`); }
  else { ok++; console.log(`✓ ${sc.name}: dati identici${wantFiles.length ? ` · ${wantFiles.length} file identici byte per byte` : ''}`); }
}
console.log(`\nParità: ${ok} identici, ${bad} diversi, ${skipped.length} non applicabili\n  ${skipped.join('\n  ')}`);
process.exit(bad ? 1 : 0);
