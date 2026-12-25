// Percorsi a caso (sempre gli stessi: il caso ha un seme) in tutta l'app iOS, scegliendo ogni volta l'azione toccata meno.
// A ogni passo: la schermata si costruisce senza errori, ogni comando del sito c'è anche nell'app (e viceversa), acceso e spento allo stesso modo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from './harness.mjs';
import { parseHtml } from '../src/minidom.js';
import { pieno } from '../../../tests/fixtures/archivio.mjs';
import { makeState } from '../../../tests/fixtures/builders.mjs';

/* comandi del sito che su iPhone sono fatti con elementi di sistema: menu ⋯, scorrimento della riga, barra in alto, campo toccabile, e, in «Modifica meta», «Modifica»: lì «Elimina» si vede sempre */
const NATIVI = new Set(['menu', 'swo', 'back', 'fldm', 'help', 'av_f']);
/* comandi che l'app mostra sempre nella barra in alto o in basso, o nei menu delle schede: sul sito compaiono da un'altra parte */
const BARRE = new Set(['tab', 'delg', 'nfx', 'edm', 'egx', 'undo']);
const flat = (x, out = []) => { if (Array.isArray(x)) x.forEach(v => flat(v, out)); else if (x && typeof x === 'object') { if (typeof x.a === 'string') out.push(x); Object.values(x).forEach(v => flat(v, out)); } return out; };
const key = x => [x.a, x.v ?? '', x.i ?? '', x.r ?? ''].join('|');
const nome = x => (/^(open|menu|tab|lv\w?)$/.test(x.a) ? x.a + ':' + x.v : x.a);
const nascosto = n => { for (let p = n; p; p = p.parent) if (p.attrs && p.attrs.hidden !== undefined) return true; return false; };
const usate = {}, dati = g => JSON.stringify(g, (k, v) => (k === 'u' || k === 'wn' ? undefined : v)), di = async (h, id) => (await h.state()).games.find(g => g.id === id);   // u e wn: versione e fogli già visti

async function giro(seme, passi, seed) {
  let r = seme; const caso = () => (r = (r * 1664525 + 1013904223) >>> 0) / 4294967296, h = await createEngine({ seed }), ultimi = [];
  for (let n = 0; n < passi; n++) {
    const dove = () => ` · seme ${seme}, passo ${n}, dopo ${ultimi.join(' > ')}`;
    let view; try { view = h.call('view'); } catch (e) { assert.fail('la schermata non si costruisce: ' + e.message.split('\n').slice(0, 5).join(' | ') + dove()); }
    /* testi: mai un valore che manca al posto di una parola */
    const rotto = /.{0,40}(\bundefined\b|\bNaN\b|\bInfinity\b|\[object).{0,20}/.exec(h.call('screenHtml').replace(/<[^>]*>/g, ' ') + JSON.stringify(view)); assert.equal(rotto && rotto[0], null, 'testo rotto' + dove());
    const S = await h.state(), partita = S.games.find(g => g.id === S.gid);
    /* «Annulla» e poi «Ripristina» riportano la partita esattamente com'era */
    if (partita && n % 6 === 0 && flat(view).some(x => x.a === 'undo' && !x.off)) {
      await h.act('undo'); assert.notEqual(dati(await di(h, S.gid)), dati(partita), 'Annulla non fa niente' + dove());
      await h.act('tundo'); assert.equal(dati(await di(h, S.gid)), dati(partita), 'Ripristina non riporta la partita com’era' + dove()); await h.tick(6000); continue;
    }
    /* chiudere e riaprire l'app non cambia nessuna partita */
    if (n % 100 === 99) { const riaperta = await (await createEngine({ seedRaw: h.store.get('ult-stats2') })).state(); assert.deepEqual(riaperta.games.map(dati), S.games.map(dati), 'dopo la riapertura i dati sono diversi' + dove()); }
    const sito = new Map(parseHtml(h.call('screenHtml')).find(e => e.attrs['data-a'] !== undefined && !nascosto(e)).map(e => { const a = e.attrs, x = { a: a['data-a'], v: a['data-v'], i: a['data-i'], r: a['data-r'] }; return [key(x), { ...x, off: a.disabled !== undefined || /(^|\s)off(\s|$)/.test(a.class || '') }]; }));
    const app = new Map(flat(view).map(x => [key(x), x])); for (const s of (view.live && view.live.setup && view.live.setup.sections) || []) for (const p of s.players) app.set('tog|' + p.id + '||', null);
    for (const [k, s] of sito) assert.ok(app.has(k) || NATIVI.has(s.a) || (s.a === 'edm' && view.name === 'document' && view.inGame), `manca nell'app ${k}` + dove());
    for (const [k, x] of app) if (x) { if (!sito.has(k)) assert.ok(BARRE.has(x.a), `solo nell'app: ${k} «${x.label}»` + dove()); else assert.equal(!!x.off, sito.get(k).off, `${k} «${x.label}»: acceso o spento diverso dal sito` + dove()); }
    const L = flat(view.modal || view).filter(x => !x.off && !['updgo', 'wd_go'].includes(x.a));   // «aggiorna» ricarica la pagina, il meteo chiede internet
    if (!L.length || caso() < .04) { for (let q = 0; q < 4 && h.call('view').modal; q++) await h.act('close'); await h.act('tab', ['home', 'all', 'team', 'set'][Math.floor(caso() * 4)]); continue; }
    const m = Math.min(...L.map(x => usate[nome(x)] || 0)), P = caso() < .75 ? L.filter(x => (usate[nome(x)] || 0) === m) : L, x = P[Math.floor(caso() * P.length)];
    usate[nome(x)] = (usate[nome(x)] || 0) + 1; ultimi.push(key(x)); if (ultimi.length > 8) ultimi.shift();
    if (x.a === 'av_f') await h.field(caso(), caso()); else await h.act(x.a, x.v, { i: x.i, r: x.r });
    assert.deepEqual(h.errors, [], 'errore del motore' + dove());
  }
}
const SEMI = (process.env.SEMI || '1,2,3,4,5,6').split(',').map(Number), PASSI = +(process.env.PASSI || 700);
for (const s of SEMI) test(`giro a caso n. ${s} su un archivio pieno`, () => giro(s, PASSI, pieno()));
test('giro a caso da un archivio vuoto', () => giro(7, 400, makeState({ roster: [], games: [] })));
test('i giri arrivano dappertutto', () => { const n = new Set(Object.keys(usate).map(k => k.split(':')[0])).size; if (process.env.SEMI) console.log(n + ' azioni'); assert.ok(n >= 140, `solo ${n} azioni diverse: i giri non arrivano più alle schermate`); });
