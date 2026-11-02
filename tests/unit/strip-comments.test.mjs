// tools/strip-comments.mjs: i commenti escono dalla copia da pubblicare e NIENTE altro cambia (casi limite del JavaScript e del CSS).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripJs, stripCss } from '../../tools/strip-comments.mjs';
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app');

test('JS: commenti di riga, di blocco e a fine riga escono; il codice resta', () => {
  assert.equal(stripJs('// titolo\nconst a = 1; // nota\n/* blocco\n su due righe */\nconst b = 2;\n'), 'const a = 1;\nconst b = 2;\n');
  assert.equal(stripJs('const f = (a /* x */, b) => a + b;\n'), 'const f = (a, b) => a + b;\n');
});
test('JS: «//» e «/*» dentro stringhe, template ed espressioni regolari NON sono commenti', () => {
  const src = "const u = 'http://x.it/*non*/'; const t = `a // b /* c */ ${1}`; const r = /\\/\\*x*\\//; const s = \"//\";\n";
  assert.equal(stripJs(src), src);
});
test('JS: tra due elementi senza spazio si mette uno spazio; il punto e virgola automatico non cambia', () => {
  assert.equal(stripJs('let x = a/**/+/**/b;\n'), 'let x = a + b;\n');
  // un blocco su più righe dopo «return» vale come a capo: deve restare un a capo (return; poi il valore)
  const out = stripJs('function f(){ return /* a\n b */ 5 }\n');
  assert.match(out, /return\s*\n\s*5/);
  assert.equal(stripJs('function f(){ return /* a */ 5 }\n'), 'function f(){ return 5 }\n');
});
test('JS: un commento da solo su una riga porta via la riga; dentro un template la riga resta', () => {
  assert.equal(stripJs('const a = `riga1\n// non è un commento\nriga3`;\n// vero\nlet b;\n'), 'const a = `riga1\n// non è un commento\nriga3`;\nlet b;\n');
});
test('CSS: commenti fuori, stringhe e url(...) intatti', () => {
  assert.equal(stripCss('/* intro */\na{color:red} /* nota */\nb{content:"/* no */"}\n'), 'a{color:red} \nb{content:"/* no */"}\n');
  assert.equal(stripCss('a{background:url(data:image/svg+xml;utf8,<svg/>) /* x */}\nb{background:url(x/*y*/z.png)}\n'), 'a{background:url(data:image/svg+xml;utf8,<svg/>)}\nb{background:url(x/*y*/z.png)}\n');
  assert.equal(stripCss('a{padding:1px/**/2px}\n'), 'a{padding:1px 2px}\n');
});
test('tutti i file di app/js e app/css: si tolgono i commenti senza errori e il risultato è più corto', () => {
  let js = 0, css = 0;
  for (const f of fs.readdirSync(path.join(APP, 'js')).filter(x => x.endsWith('.js'))) { const t = fs.readFileSync(path.join(APP, 'js', f), 'utf8'); const o = stripJs(t); assert.ok(o.length <= t.length, f); js += t.length - o.length; }
  for (const f of fs.readdirSync(path.join(APP, 'css')).filter(x => x.endsWith('.css'))) { const t = fs.readFileSync(path.join(APP, 'css', f), 'utf8'); const o = stripCss(t); assert.ok(o.length <= t.length, f); css += t.length - o.length; }
  assert.ok(js > 50000 && css > 10000, `risparmio JS ${js} · CSS ${css}`);
});
