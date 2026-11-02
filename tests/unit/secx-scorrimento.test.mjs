// Barre «Vai a» e sezioni dell'Analisi: scorrono con il dito sugli schermi stretti e restano centrate dove le voci ci stanno tutte.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app/css');
const css = fs.readdirSync(DIR).filter(f => f.endsWith('.css')).sort().map(f => fs.readFileSync(path.join(DIR, f), 'utf8')).join('\n');

test('.secx scorre in orizzontale, non blocca i tocchi e centra le voci con i margini automatici', () => {
  assert.match(css, /\.secx\{[^}]*overflow-x:auto/);
  assert.doesNotMatch(css, /\.secx[^{]*\{[^}]*pointer-events:none/);          // un contenitore che scorre non deve ignorare i tocchi
  assert.match(css, /\.secx>\.chip:first-child\{margin-left:auto\}/);          // i margini automatici centrano se ci stanno e valgono 0 se si scorre
  assert.match(css, /\.secx>\.chip:last-child\{margin-right:auto\}/);
  assert.match(css, /\.secx\{[^}]*mask-image:linear-gradient/);                // i bordi sfumati dicono che c'è altro
});

test('in Modifica il tasto «−» sta a destra, dove compare «Elimina» scorrendo la riga', () => {
  assert.match(css, /\.swp>\.swpc>\.swpm\{[^}]*right:calc\(var\(--cp,14px\) - 34px\)/);
  assert.doesNotMatch(css, /\.swp>\.swpc>\.swpm\{[^}]*left:/);
  assert.match(css, /body\.edm \.swp\.rw>\.swpc\{margin-right:34px\}/);
});
