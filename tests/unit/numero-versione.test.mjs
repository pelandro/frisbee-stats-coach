// Numero progressivo delle versioni (tools/build-number.mjs + tools/build-dist.mjs): sale di uno a ogni contenuto nuovo, non cambia ripubblicando lo stesso.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { nextBuild, prevFromLog } from '../../tools/build-number.mjs';
import { buildDist } from '../../tools/build-dist.mjs';

test('la prima volta il numero si ricava dalle pubblicazioni passate: base + quante sono', () => {
  const log = ['Pubblica versione e9fe2b88e502 (dal commit 29681dd, layout worker)', 'Pubblica versione 7b3a6d259dab (dal commit 64ffca8)', 'Configura il ramo', 'Pubblica versione fe758fa0213b (dal commit 091eb06)'];
  assert.deepEqual(prevFromLog(log, 86), { n: 89, v: 'e9fe2b88e502' });   // 3 versioni (la riga «Configura» non conta)
  assert.equal(prevFromLog(['Configura il ramo'], 86), null);
  assert.equal(prevFromLog([], 86), null);
});
test('numero successivo: +1 se il contenuto è nuovo, uguale se è lo stesso già pubblicato, base + 1 se non c\'è nulla', () => {
  assert.equal(nextBuild({ n: 122, v: 'e9fe2b88e502' }, 'aaaaaaaaaaaa', 86), 123);
  assert.equal(nextBuild({ n: 123, v: 'aaaaaaaaaaaa' }, 'aaaaaaaaaaaa', 86), 123);
  assert.equal(nextBuild(null, 'aaaaaaaaaaaa', 86), 87);
});
test('la cartella da pubblicare: build.json c\'è sempre (n = 0 se non si passa il numero), è precaricato e NON cambia il codice della versione', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fsc-num-')), a = buildDist({ out: path.join(tmp, 'A') }), b = buildDist({ out: path.join(tmp, 'B'), build: { n: 123, v: a.version } });
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(tmp, 'A', 'build.json'), 'utf8')), { n: 0, v: a.version });   // senza numero: l'app non mostra niente
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(tmp, 'B', 'build.json'), 'utf8')), { n: 123, v: a.version });
  assert.equal(b.version, a.version); assert.ok(b.assets.includes('build.json')); assert.ok(a.assets.includes('build.json'));
  assert.match(fs.readFileSync(path.join(tmp, 'B', 'sw.js'), 'utf8'), /build\.json/);
  fs.rmSync(tmp, { recursive: true, force: true });
});
test('l\'app mostra «Versione numero (codice)» solo se ha letto il numero, altrimenti il codice', () => {
  const src = fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app/js/34-persistenza-cloud.js'), 'utf8');
  assert.match(src, /Versione \$\{SYS\.BUILD\?esc\(SYS\.BUILD\)\+' \('\+esc\(SYS\.APPVER\)\+'\)':esc\(SYS\.APPVER\)\}/);
});
