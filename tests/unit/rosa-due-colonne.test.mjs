// Squadra: la rosa va su due colonne già dall'iPad in verticale (744 px), non solo da 860 px.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const css = fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app/css/04-schermi-larghi-esiti.css'), 'utf8');
test('rosa su due colonne da 740 px', () => {
  assert.match(css, /@media \(min-width:740px\)\{\s*\.card\.rost\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.doesNotMatch(css, /@media \(min-width:860px\)\{[^@]*\.card\.rost\{display:grid/);
});
