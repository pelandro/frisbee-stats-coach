// I testi dentro gli SVG (campo, heat map, radar) usano le unità del disegno (viewBox), non i pixel dello schermo:
// con un corpo da 11px diventavano giganti. Qui si controlla che nessuna regola li porti a un valore da schermo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app/css');
const css = fs.readdirSync(DIR).filter(f => f.endsWith('.css')).map(f => fs.readFileSync(path.join(DIR, f), 'utf8')).join('\n');

test('SVG: i testi del campo, della heat map e del radar restano in unità del disegno', () => {
  for (const [sel, max] of [['.radar .rl', 6], ['svg.fld .fbd.cur text', 4], ['svg.fld .ht', 4]]) {
    const re = new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{[^}]*?font-size:\\s*([^;}]+)');
    const m = re.exec(css);
    assert.ok(m, sel + ': regola non trovata');
    const v = m[1].trim();
    assert.match(v, /^[0-9.]+px$/, sel + ': il corpo non deve essere un token da schermo (' + v + ')');
    assert.ok(parseFloat(v) <= max, sel + ': corpo troppo grande per un SVG (' + v + ')');
  }
});
