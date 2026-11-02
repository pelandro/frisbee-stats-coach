// Toglie i commenti da JavaScript e CSS per la copia da pubblicare (dist/). Il codice sorgente in app/ non cambia.
// Sicurezza: per il JavaScript la sequenza di elementi (token) e la presenza di un a capo fra due elementi consecutivi
// (conta per il punto e virgola automatico: `return /*↵*/ x`) devono restare IDENTICHE; se non lo sono, si lancia un errore.
// Per il CSS si rispettano stringhe e url(...) e si provano i casi limite in tests/unit/strip-comments.test.mjs.
import * as espree from 'espree';

const OPT = { ecmaVersion: 'latest', sourceType: 'module', comment: true, range: true, tokens: true };
const isWs = c => c === undefined || /\s/.test(c);

/** Intervalli da togliere: righe intere se il commento sta da solo, altrimenti il commento (con gli spazi che lo precedono se è a fine riga). */
function cutRanges(text, comments) {
  const cuts = [];
  for (const c of comments) {
    const s = c.start, e = c.end;
    const ls = text.lastIndexOf('\n', s - 1) + 1, le0 = text.indexOf('\n', e), le = le0 < 0 ? text.length : le0;
    const before = text.slice(ls, s), after = text.slice(e, le);
    if (/^[ \t]*$/.test(before) && /^[ \t\r]*$/.test(after)) { cuts.push([ls, le0 < 0 ? text.length : le0 + 1, '']); continue; }   // commento solo sulla riga: via la riga intera
    if (c.line && /^[ \t\r]*$/.test(after)) { cuts.push([s - (before.length - before.replace(/[ \t]+$/, '').length), e, '']); continue; }   // a fine riga dopo il codice: via anche gli spazi prima
    if (c.text.includes('\n')) { cuts.push([s, e, '\n']); continue; }   // un blocco su più righe vale come a capo
    const pw = isWs(text[s - 1]), nw = isWs(text[e]);   // dentro una riga: uno spazio solo se serve a tenere separati i due lati
    if (pw && nw) cuts.push([s, /[ \t]/.test(text[e] || '') ? e + 1 : e, '']);
    else if (pw && /[,;)\]}]/.test(text[e] || '')) cuts.push([s - 1, e, '']);
    else cuts.push([s, e, pw || nw ? '' : ' ']);
  }
  return cuts;
}
function apply(text, cuts) {
  let out = '', pos = 0;
  for (const [s, e, r] of cuts.sort((a, b) => a[0] - b[0])) { out += text.slice(pos, s) + r; pos = e; }
  return out + text.slice(pos);
}

export function stripJs(text) {
  const ast = espree.parse(text, OPT);
  const comments = ast.comments.map(c => ({ start: c.range[0], end: c.range[1], line: c.type === 'Line', text: text.slice(c.range[0], c.range[1]) }));
  const out = apply(text, cutRanges(text, comments));
  const after = espree.parse(out, OPT);
  const sig = (src, toks) => toks.map((t, i) => t.type + '\u0001' + t.value + '\u0001' + (i ? +/\n/.test(src.slice(toks[i - 1].range[1], t.range[0])) : 0)).join('\u0002');
  if (sig(text, ast.tokens) !== sig(out, after.tokens)) throw new Error('strip-comments: il JavaScript senza commenti non coincide con l\'originale');
  return out;
}

export function stripCss(text) {
  const comments = []; let i = 0; const n = text.length;
  while (i < n) {
    const c = text[i];
    if (c === '"' || c === "'") { i++; while (i < n && text[i] !== c) { if (text[i] === '\\') i++; i++; } i++; }
    else if (c === '/' && text[i + 1] === '*') { const e = text.indexOf('*/', i + 2), end = e < 0 ? n : e + 2; comments.push({ start: i, end, line: false, text: text.slice(i, end) }); i = end; }
    else if ((c === 'u' || c === 'U') && /^url\(\s*[^"'\s)]/i.test(text.slice(i, i + 12)) && !/[\w-]/.test(text[i - 1] || ' ')) { const e = text.indexOf(')', i); i = e < 0 ? n : e + 1; }   // url(senza apici): dentro può esserci «/*»
    else i++;
  }
  return apply(text, cutRanges(text, comments));
}
