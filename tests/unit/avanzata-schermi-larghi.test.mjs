// Registrazione avanzata su tablet e schermi grandi: campo grande a sinistra in orizzontale, una colonna in verticale, pagina più larga oltre i 1100 px.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app/css');
const css = fs.readFileSync(path.join(DIR, '13-avanzata.css'), 'utf8');

test('orizzontale ≥ 900 px: il campo occupa la colonna larga, meta/azioni/giocatori stanno a destra', () => {
  assert.match(css, /@media \(min-width:900px\) and \(orientation:landscape\)\{[^@]*\.live\.av\{grid-template-columns:minmax\(0,1\.9fr\) minmax\(300px,1fr\);grid-template-areas:"f a" "f r" "f t" "f e" "f c"/);
});
test('verticale (tablet in piedi): una colonna come sul telefono, con Goal e Turnover sotto il campo', () => {
  assert.match(css, /@media \(max-width:699px\),\(min-width:700px\) and \(max-width:899px\),\(min-width:900px\) and \(orientation:portrait\)\{\s*\.live\.av \.lvQ\{display:flex/);
  assert.match(css, /\.live\.av\{display:flex;flex-direction:column;align-items:stretch\}/);   // senza stretch le schede si restringono al contenuto
});
test('oltre 1100 px la pagina della registrazione avanzata si allarga fino a 1480 px', () => {
  assert.match(css, /@media \(min-width:1100px\) and \(orientation:landscape\)\{\s*body:has\(\.live\.av\)\{[^}]*1480px/);
});
test('giocatori e comandi del campo più grandi dal tablet in su', () => {
  assert.match(css, /@media \(min-width:700px\)\{\s*\.live\.av \.avp\{[^}]*minmax\(104px,1fr\)/);
  assert.match(css, /\.live\.av \.avp>button\{min-height:56px/);
});
