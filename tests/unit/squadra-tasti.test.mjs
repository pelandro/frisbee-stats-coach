// Squadra, Modifica: i tasti di ruolo, linea e genere non devono sparire mentre li si preme.
// Il bug: al tocco l'app dà al tasto premuto la classe `prs` (effetto «vetro premuto», 39-gestori-input.js); la riga di riepilogo sotto il nome usava la stessa classe e in Modifica
// aveva `display:none` → il tasto premuto spariva sotto il dito e il tocco non arrivava. Ora il riepilogo è `prsum`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app');
const css = fs.readdirSync(path.join(APP, 'css')).filter(f => f.endsWith('.css')).sort().map(f => fs.readFileSync(path.join(APP, 'css', f), 'utf8')).join('\n');
const js = fs.readdirSync(path.join(APP, 'js')).filter(f => f.endsWith('.js')).map(f => [f, fs.readFileSync(path.join(APP, 'js', f), 'utf8')]);

test('la classe `prs` (tasto premuto) non ha altri usi: nessun selettore nei CSS la usa se non su un button, nessun markup la scrive', () => {
  const sel = [...css.matchAll(/([^{}]*\.prs\b[^{}]*)\{/g)].map(m => m[1].trim());
  assert.ok(sel.length > 0);
  sel.forEach(s => assert.match(s, /^(?:\.tabs\.tbdrag )?button\.prs(::before)?$/, 'selettore inatteso con .prs: ' + s));
  js.forEach(([f, s]) => { if (f !== '39-gestori-input.js') assert.doesNotMatch(s, /class=["'][^"']*\bprs\b/, f + ': markup con class="prs"'); });
});
test('il riepilogo sotto il nome (Handler · Attacco) è `prsum` e in Modifica si nasconde da solo', () => {
  assert.match(css, /\.pr \.prsum\{/); assert.match(css, /body\.edm \.pr \.prsum\{display:none\}/);
  assert.match(js.find(([f]) => f === '09-vista-squadra.js')[1], /<div class="prsum mu">/);
});
