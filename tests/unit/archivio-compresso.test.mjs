// Archivio compresso (js/02c-archivio-compresso.js + 02a-archivio-base.js): il compressore (andata e ritorno su ogni tipo di testo, dati rovinati),
// il formato dell'archivio (in chiaro sotto soglia, partite concluse compresse sopra), riavvio, cache, dati rovinati, spazio. Solo dati SINTETICI.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadApp } from './helpers/load-original.mjs';
import { makeRoster, genGame, BASE_TS } from '../fixtures/builders.mjs';
import { toAvanzata } from '../fixtures/avanzata.mjs';

const APP = process.env.APP_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app');
const Z = await import(pathToFileURL(path.join(APP, 'js/02c-archivio-compresso.js')).href);
const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const J = x => JSON.parse(JSON.stringify(x));
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const rt = s => { const z = Z.zEnc(s); assert.equal(typeof z, 'string'); assert.equal(Z.zDec(z), s, 'andata e ritorno: ' + JSON.stringify(s).slice(0, 50)); return z; };

// ---- il compressore ----
test('compressore: andata e ritorno su testi di ogni genere (vuoto, un carattere, ripetizioni, accenti, emoji, virgolette, a capo, tutti i byte)', () => {
  ['', 'a', 'aa', 'aaa', 'aaaa', 'abababababab', 'abcabcabcabcabc', 'è', 'più è già', '🥏🥏🥏 disco', 'D\'Angelo "Dani" & Co', 'riga1\nriga2\r\n\t', 'x'.repeat(70000), '\u0000\u0001\u007f￿', '{"t":"ps","r":"p1"}'.repeat(500)].forEach(rt);
  let all = ''; for (let i = 0; i < 256; i++) all += String.fromCharCode(i); rt(all + all);
});

test('compressore: 1500 testi casuali (alfabeti piccoli e grandi, lunghezze fino a 4000: il codice supera 9, 10, 11 e 12 bit) tornano identici', () => {
  for (let i = 0; i < 1500; i++) {
    const n = Math.floor(rnd() * (i % 10 === 0 ? 4000 : 300)), al = [2, 3, 10, 95, 220][i % 5]; let s = '';
    for (let k = 0; k < n; k++) s += String.fromCharCode(rnd() < 0.08 ? 0x400 + Math.floor(rnd() * 400) : 32 + Math.floor(rnd() * al));
    rt(s);
  }
});

test('compressore: l\'uscita usa solo caratteri validi (32…32799), è sempre uguale per lo stesso testo e comprime davvero un JSON ripetitivo', () => {
  const s = JSON.stringify(Array.from({ length: 300 }, (_, i) => ({ t: 'ps', r: 'p' + (i % 14), c: 'ab' + i.toString(36), q: i, d: i * 3 })));
  const z = Z.zEnc(s); assert.equal(Z.zEnc(s), z);
  for (let i = 0; i < z.length; i++) { const c = z.charCodeAt(i); assert.ok(c >= 32 && c < 32800, 'carattere ' + c); }
  assert.ok(s.length / z.length > 4, 'rapporto ' + (s.length / z.length).toFixed(1));
  assert.equal(Z.zEnc('x'.repeat(Z.ZMAXIN + 1)), null);                                                         // troppo lungo: non si comprime (chi chiama tiene il testo in chiaro)
});

test('compressore: il risultato è, carattere per carattere, quello del formato di sempre (riscritto qui in modo semplice): gli archivi già salvati restano uguali', () => {
  const ref = s => { const b = new TextEncoder().encode(s), codes = [], d = new Map(); let next = 257, w = b[0];
    for (let k = 1; k < b.length; k++) { const key = w + ',' + b[k]; if (d.has(key)) w = d.get(key); else { codes.push(w); d.set(key, next++); w = b[k]; } }
    if (b.length) codes.push(w); codes.push(256);
    const bit = codes.map((c, n) => c.toString(2).padStart(Math.max(9, (256 + n).toString(2).length), '0')).join('');
    return bit.match(/.{1,15}/g).map(x => String.fromCharCode(32 + parseInt(x.padEnd(15, '0'), 2))).join(''); };
  for (let i = 0; i < 400; i++) { const n = i < 40 ? i : Math.floor(rnd() * (i % 20 === 0 ? 30000 : 600)), al = [2, 4, 12, 95, 60000][i % 5]; let s = ''; for (let k = 0; k < n; k++) s += String.fromCharCode(32 + Math.floor(rnd() * al) % 55000); assert.equal(Z.zEnc(s), ref(s), 'testo ' + i); }
  const g = genGame({ id: 'g1', name: 'vs Prova', roster: makeRoster(20), seed: 5, nPoints: 27 }), j = JSON.stringify(toAvanzata(g, { seed: 2, full: true })); assert.equal(Z.zEnc(j), ref(j));
});

test('compressore: testi rovinati (a caso, troncati, con un carattere cambiato, di tipo sbagliato) non lanciano mai eccezioni e non restituiscono mai il testo vero', () => {
  const s = JSON.stringify(Array.from({ length: 80 }, (_, i) => ({ t: 'ps', r: 'p' + (i % 9), c: 'cd' + i }))), z = Z.zEnc(s);
  for (const bad of [undefined, null, 12, {}, [], '', ' ', 'x', '\u0000\u0001', 'é'.repeat(50)]) assert.doesNotThrow(() => Z.zDec(bad));
  assert.equal(Z.zDec(''), null); assert.equal(Z.zDec(5), null);
  for (let i = 0; i < 400; i++) {
    let g = ''; const n = Math.floor(rnd() * 300); for (let k = 0; k < n; k++) g += String.fromCharCode(Math.floor(rnd() * 65536)); assert.doesNotThrow(() => Z.zDec(g));
    const cut = z.slice(0, Math.floor(rnd() * z.length)); assert.notEqual(Z.zDec(cut), s);                         // troncato: mai il testo intero
    const k = Math.floor(rnd() * z.length), t = z.slice(0, k) + String.fromCharCode(32 + ((z.charCodeAt(k) - 32 + 1 + Math.floor(rnd() * 32000)) % 32768)) + z.slice(k + 1);
    assert.doesNotThrow(() => Z.zDec(t)); assert.notEqual(Z.zDec(t), s);                                             // un carattere cambiato: o nulla o un testo diverso
  }
  for (const bad of ['\uFFFF', '\u0001', '\n', '\ud800', '\u8001']) { const k = Math.floor(z.length / 2); assert.equal(Z.zDec(z.slice(0, k) + (bad === '\u8001' ? String.fromCharCode(32800) : bad) + z.slice(k + 1)), null, 'carattere fuori intervallo ' + bad.charCodeAt(0)); }   // fuori da 32…32799: rifiutato, non «interpretato»
  // una «bomba»: pochi caratteri che chiedono moltissima uscita non superano il tetto
  const bomb = Z.zEnc('a'.repeat(3e6)); assert.ok(bomb.length < 3000); assert.equal(Z.zDec(bomb).length, 3e6);
});

test('compressore: formato scritto a mano (indipendente dall\'implementazione) e tetto sull\'uscita: un flusso che «esplode» non produce più di ZMAXIN byte', () => {
  // un flusso costruito qui con le regole del formato: codici a 9 bit (poi di più), impacchettati a 15 bit per carattere, caratteri = 32 + valore
  const pack = codes => { let acc = 0n, nb = 0n, out = ''; codes.forEach((c, n) => { const m = 256 + n, w = BigInt(m < 512 ? 9 : m.toString(2).length); acc = (acc << w) | BigInt(c); nb += w; while (nb >= 15n) { nb -= 15n; out += String.fromCharCode(32 + Number(acc >> nb)); acc &= (1n << nb) - 1n; } }); if (nb > 0n) out += String.fromCharCode(32 + Number(acc << (15n - nb))); return out; };
  const A = 97;   // «a»
  assert.equal(Z.zDec(pack([A, 256])), 'a'); assert.equal(Z.zDec(pack([A, A, 256])), 'aa'); assert.equal(Z.zDec(pack([256])), '');
  assert.equal(Z.zDec(pack([A, 257, 258, 259, 256])), 'a' + 'aa' + 'aaa' + 'aaaa');                             // la frase «appena creata» (257 = aa) in sequenza
  assert.equal(Z.zEnc('aaaaaaaaaa'), pack([A, 257, 258, 259, 256]) === Z.zEnc('aaaaaaaaaa') ? Z.zEnc('aaaaaaaaaa') : null);   // e il compressore scrive esattamente quel flusso (a + aa + aaa + aaaa = 10)
  assert.equal(Z.zDec(pack([A, 258, 256])), null);                                                               // codice mai definito
  assert.equal(Z.zDec(pack([257, 256])), null);                                                                  // frase prima di averne create
  assert.equal(Z.zDec(pack([A, 257])), null);                                                                    // manca la fine
  const k = 3000, bomb = pack([A, ...Array.from({ length: k }, (_, i) => 257 + i), 256]);                         // ~4,5 milioni di byte di uscita da 3000 codici
  assert.equal(Z.zDec(bomb), null);
  const ok = pack([A, ...Array.from({ length: 2500 }, (_, i) => 257 + i), 256]); assert.equal(Z.zDec(ok).length, 1 + (2 + 2501) * 2500 / 2);   // appena sotto il tetto: si legge
  const edge = 'a'.repeat(Z.ZMAXIN); assert.equal(Z.zDec(Z.zEnc(edge)).length, Z.ZMAXIN);                          // esattamente al tetto: si comprime e si legge
});

// ---- l'archivio nell'app ----
const ros = makeRoster(14).map((p, i) => Object.assign(p, { id: 'p' + (1729440000000 + i * 1137) + String(100 + i * 7) })), rid = ros.map(p => p.id);
const mkGames = (n, o = {}) => Array.from({ length: n }, (_, i) => Object.assign(toAvanzata(genGame({ id: 'g' + (BASE_TS + i * 86400000), name: 'vs Squadra ' + i, roster: ros, ids: rid, seed: 100 + i, nPoints: 28, startTs: BASE_TS - i * 86400000 }), { seed: 100 + i, kmin: 2, kspan: 7 }), { u: 1000 + i }, o));
const stateOf = games => ({ roster: ros, games, events: [], teams: [], tmv: 1, schema: 3, ru: 1000 });
const stats = app => J(app.ev('trkStatAll(S.games)'));
const stored = app => app.store.get('ult-stats2');

test('sotto soglia l\'archivio è JSON in chiaro, byte per byte come prima di questa funzione', APP_ONLY, () => {
  const app = loadApp({ state: stateOf(mkGames(3)) }); app.ev('save()');
  const raw = stored(app), plain = app.ev('JSON.stringify(S)');
  assert.ok(plain.length < 1e6); assert.equal(raw, plain); assert.equal(raw.slice(0, 1), '{');
  assert.equal(app.ev('statePack(S)'), plain);
  const empty = loadApp(); empty.ev('save()'); assert.equal(stored(empty), empty.ev('JSON.stringify(S)'));
});

test('soglia esatta: fino a ZMIN caratteri l\'archivio resta in chiaro, un carattere in più e si comprime', APP_ONLY, () => {
  const app = loadApp({ state: stateOf(mkGames(37)) }), zmin = app.ev('ZMIN'); assert.equal(zmin, 1000000);
  app.ev("S.zz=''"); const base = app.ev('JSON.stringify(S)').length; assert.ok(base < zmin && base > zmin - 100000, 'base appena sotto soglia: ' + base);
  const at = n => { app.ev(`S.zz='x'.repeat(${n - base})`); assert.equal(app.ev('JSON.stringify(S)').length, n); app.ev('ZC.on=false'); return app.ev('statePack(S)'); };
  const atMin = at(zmin), over = at(zmin + 1);
  assert.equal(atMin.length, zmin); assert.equal(atMin.slice(0, 1), '{');                                         // esattamente ZMIN: in chiaro, come sempre
  assert.equal(over.slice(0, 5), 'FSZ1:');                                                                      // ZMIN + 1: compresso
});

test('sopra soglia le partite senza meta in corso si salvano compresse (7 volte più corte), quelle con una meta in corso e quelle piccole restano in chiaro', APP_ONLY, () => {
  const games = mkGames(60), live = genGame({ id: 'g' + (BASE_TS + 999), name: 'vs Live', roster: ros, ids: rid, seed: 5, nPoints: 3, live: true }), tiny = Object.assign(genGame({ id: 'g' + (BASE_TS + 998), name: 'vs Breve', roster: ros, ids: rid, seed: 6, nPoints: 1 }), { points: [], tend: 1 });
  assert.ok(live.cur && !tiny.cur && games.some(g => !g.tend));                                                       // la prova comprende anche partite mai chiuse: contano solo la meta in corso e la lunghezza
  const app = loadApp({ state: stateOf([live, tiny, ...games]) }); app.ev('save()');
  const raw = stored(app), plainLen = app.ev('JSON.stringify(S)').length;
  assert.ok(plainLen > 1e6, 'la prova deve stare sopra soglia: ' + plainLen); assert.equal(raw.slice(0, 5), 'FSZ1:');
  assert.ok(raw.length < plainLen / 5, `compresso ${raw.length} su ${plainLen}`);
  const o = JSON.parse(raw.slice(5)); assert.equal(o.games.length, 62);
  assert.equal(o.games[0].id, live.id); assert.equal(o.games[0].fsz, undefined);                                   // con una meta in corso: in chiaro
  assert.equal(o.games[1].id, tiny.id); assert.equal(o.games[1].fsz, undefined);                                   // troppo piccola: in chiaro
  assert.ok(o.games.slice(2).every(g => typeof g.fsz === 'string' && typeof g.h === 'number' && g.id === undefined)); // tutte le altre: compresse, e l'ordine resta
  console.log(`  ↳ ${plainLen} caratteri in chiaro → ${raw.length} compressi (${(plainLen / raw.length).toFixed(1)} volte)`);
});

test('riavvio: dall\'archivio compresso si ritrovano le stesse partite (anche quella con la meta in corso, rimasta in chiaro), le stesse statistiche, lo stesso ordine; il primo salvataggio dopo non ricomprime nulla', APP_ONLY, () => {
  const live = genGame({ id: 'g' + (BASE_TS + 999), name: 'vs Live', roster: ros, ids: rid, seed: 5, nPoints: 3, live: true });
  const a = loadApp({ state: stateOf([live, ...mkGames(60)]) }); a.ev('save()'); const raw = stored(a); assert.equal(raw.slice(0, 5), 'FSZ1:');
  const b = loadApp({ preStore: { 'ult-stats2': raw } });
  assert.equal(b.ev('SYS.BOOTST'), 'ok'); assert.deepEqual(b.S().games, a.S().games); assert.deepEqual(b.S().roster, a.S().roster); assert.ok(b.S().games[0].cur);
  assert.deepEqual(stats(b), stats(a)); assert.deepEqual(b.S().games.map(g => g.id), a.S().games.map(g => g.id));
  assert.equal(b.ev('ZC.dec'), 60);
  b.ev('save()'); assert.equal(b.ev('ZC.enc'), 0, 'nessuna partita è stata cambiata: nessuna ricompressione'); assert.equal(stored(b), raw);   // stesso testo di prima, byte per byte
});

test('cache: una partita cambiata si ricomprime da sola, le altre no; cancellando partite si torna al formato in chiaro', APP_ONLY, () => {
  const app = loadApp({ state: stateOf(mkGames(60)) }); app.ev('save()'); const enc0 = app.ev('ZC.enc'); assert.equal(enc0, 60);
  app.ev('save()'); assert.equal(app.ev('ZC.enc'), enc0);                                                          // nulla è cambiato
  app.ev(`S.games[5].name='Rinominata'`); app.ev('save()'); assert.equal(app.ev('ZC.enc'), enc0 + 1);
  const back = loadApp({ preStore: { 'ult-stats2': stored(app) } }); assert.equal(back.S().games[5].name, 'Rinominata');
  app.ev('S.games.splice(20)'); app.ev('save()'); assert.equal(stored(app).slice(0, 5), 'FSZ1:');                    // 20 partite sono ancora tante: compresso
  app.ev('S.games.splice(8)'); app.ev('save()'); app.ev('save()');
  assert.equal(stored(app).slice(0, 1), '{'); assert.equal(stored(app), app.ev('JSON.stringify(S)'));               // poche partite: di nuovo in chiaro
});

test('dati rovinati: un blocco cambiato, troncato o con l\'impronta sbagliata rende l\'archivio «illeggibile»: si mette da parte, non si sovrascrive', APP_ONLY, () => {
  const a = loadApp({ state: stateOf(mkGames(60)) }); a.ev('save()'); const raw = stored(a);
  const o = JSON.parse(raw.slice(5)), bi = o.games.findIndex(g => g.fsz);
  const flip = (t, k) => t.slice(0, k) + String.fromCharCode(32 + ((t.charCodeAt(k) - 32 + 777) % 32768)) + t.slice(k + 1);
  const variants = {
    'carattere cambiato': 'FSZ1:' + JSON.stringify(Object.assign({}, o, { games: o.games.map((g, i) => i === bi ? { fsz: flip(g.fsz, 40), h: g.h } : g) })),
    'impronta sbagliata': 'FSZ1:' + JSON.stringify(Object.assign({}, o, { games: o.games.map((g, i) => i === bi ? { fsz: g.fsz, h: g.h + 1 } : g) })),
    'blocco troncato': 'FSZ1:' + JSON.stringify(Object.assign({}, o, { games: o.games.map((g, i) => i === bi ? { fsz: g.fsz.slice(0, 50), h: g.h } : g) })),
    'file troncato': raw.slice(0, raw.length - 200),
    'solo il prefisso': 'FSZ1:',
    'prefisso e testo qualunque': 'FSZ1:non è json',
    'non un oggetto': 'FSZ1:[1,2,3]'
  };
  for (const [name, bad] of Object.entries(variants)) {
    const b = loadApp({ preStore: { 'ult-stats2': bad } });
    assert.equal(b.ev('SYS.BOOTST'), 'corrupt', name); assert.equal(b.ev('SYS.SAVELOCK'), true, name);
    assert.ok([...b.store.keys()].some(k => k.startsWith('ult-stats2.corrupt-')), name + ': messo da parte');
    b.ev('save()'); assert.equal(stored(b), bad, name + ': il valore rovinato non è stato sovrascritto');
  }
});

test('un blocco che non si ricomprime uguale resta in chiaro (nessun dato si perde se il compressore sbaglia)', APP_ONLY, () => {
  const app = loadApp({ state: stateOf(mkGames(60)) }); app.ev('zEnc=function(){return "garbage"}'); app.ev('save()');
  const raw = stored(app), o = JSON.parse(raw.startsWith('FSZ1:') ? raw.slice(5) : raw);
  assert.ok(o.games.every(g => g.fsz === undefined) && o.games.length === 60);                                       // tutte in chiaro
  assert.deepEqual(J(app.ev('stateUnpack(statePack(S))').games), app.S().games);
  // se il compressore stesso lancia un errore, si salva comunque tutto in chiaro (e il salvataggio riesce)
  const b = loadApp({ state: stateOf(mkGames(60)) }); b.ev('zEnc=function(){throw new Error("rotto")}'); b.ev('save()');
  assert.equal(b.ev('SYS.localOk'), true); assert.equal(stored(b), b.ev('JSON.stringify(S)')); assert.equal(stored(b).slice(0, 1), '{');
});

test('spazio: con un limite simulato di 2,6 milioni di caratteri (il caso peggiore di Safari) 100 e 300 partite avanzate si salvano; in chiaro non ci stavano', APP_ONLY, () => {
  const LIM = 2.6e6, limit = app => app.ev(`(()=>{const o=localStorage.setItem;localStorage.setItem=function(k,v){if(String(v).length>${LIM})throw new DOMException('q','QuotaExceededError');return o.call(this,k,v)}})()`);
  for (const n of [100, 300]) {
    const app = loadApp({ state: stateOf(mkGames(n)) }); limit(app);
    const plain = app.ev('JSON.stringify(S)').length; assert.ok(plain > LIM, 'in chiaro non ci starebbe: ' + plain);
    app.ev('save()'); assert.equal(app.ev('SYS.localOk'), true, n + ' partite'); assert.equal(stored(app).slice(0, 5), 'FSZ1:'); assert.ok(stored(app).length < LIM);
    console.log(`  ↳ ${n} partite avanzate: ${plain} caratteri in chiaro → ${stored(app).length} compressi (limite simulato ${LIM})`);
    const b = loadApp({ preStore: { 'ult-stats2': stored(app) } }); assert.equal(b.S().games.length, n); assert.deepEqual(stats(b), stats(app));
  }
  // se nemmeno compresso ci sta, il comportamento è quello di sempre: salvataggio non riuscito, dati in memoria, avviso
  const big = loadApp({ state: stateOf(mkGames(100)) }); big.ev(`(()=>{const o=localStorage.setItem;localStorage.setItem=function(k,v){if(String(v).length>100000)throw new DOMException('q','QuotaExceededError');return o.call(this,k,v)}})()`);
  big.ev('save()'); assert.equal(big.ev('SYS.localOk'), false); assert.equal(big.S().games.length, 100);
});

test('velocità: salvare a ogni tocco con 100 partite avanzate (cache calda) e riaprire l\'archivio compresso restano entro limiti larghi', APP_ONLY, () => {
  const a = loadApp({ state: stateOf(mkGames(100)) }), t = {}; const lap = (k, f) => { const t0 = performance.now(); const r = f(); t[k] = Math.round(performance.now() - t0); return r; };
  lap('primo salvataggio (comprime 100 partite)', () => a.ev('save()'));
  lap('salvataggio con cache calda (ogni tocco)', () => { for (let i = 0; i < 5; i++) a.ev('save()'); });
  const raw = stored(a); const b = lap('riapertura (decomprime 100 partite)', () => loadApp({ preStore: { 'ult-stats2': raw } }));
  assert.equal(b.S().games.length, 100);
  console.log('  ↳ tempi (ms): ' + Object.entries(t).map(([k, v]) => k + ' ' + v).join(' · '));
  for (const [k, v] of Object.entries(t)) assert.ok(v < 6000, `${k}: ${v} ms`);
});
