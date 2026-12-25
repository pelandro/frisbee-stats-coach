// Preme DAVVERO ogni tipo di pulsante dell'app, schermata per schermata, partendo da otto situazioni (archivio vuoto, pieno, partita in corso, Mixed, avanzata, finita…).
// Per ogni tocco: nessun errore, nessun tasto che non fa nulla (se è acceso deve cambiare qualcosa), nessun tasto coperto da un altro, e «Annulla» rimette i dati com'erano.
// L'esploratore apre prima le schermate con azioni mai toccate e si ferma quando non ce ne sono più.
// Uso: node tests/pulsanti/run.mjs [--solo=partita] [--tutto] [--elenco]   (FSC_ENGINE=webkit per il motore di Safari; --tutto = ogni schermata trovata, più lungo; --stati=cartella = salva le schermate trovate, per misurarle con altri formati)
import fs from 'node:fs';
import { createHarness, shutdown } from '../golden/lib/harness.mjs';
import { makeState, gid } from '../fixtures/builders.mjs';
import { pieno } from '../fixtures/archivio.mjs';
import { ENGINE } from '../helpers/motore.mjs';

const arg = n => (process.argv.find(a => a.startsWith(`--${n}=`)) || '').split('=')[1], ALL = process.argv.includes('--tutto'), PAGE = ['pagina.js', 'forma.js'].map(f => fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
/* azioni che non si premono qui, e perché */
const SKIP = { updgo: 'ricarica la pagina (prova PWA)' };
/* tasti che possono non cambiare nulla, e perché */
const QUIET = { go: 'scorre fino a un punto che può essere già sullo schermo', av_f: 'il punto toccato può essere già quello scelto' };

/* formati su cui si ridisegnano le schermate trovate: [larghezza, altezza, scelte] */
const FORME = {
  'telefono piccolo': [320, 568, {}], 'telefono piccolo, testo molto grande': [320, 568, { tz: 2 }], 'telefono piccolo, nomi lunghi': [320, 568, { lungo: 1 }],
  'telefono, nomi lunghi': [390, 844, { lungo: 1 }], 'telefono, alto contrasto': [390, 844, { hic: true, fxr: true }], 'telefono di lato': [844, 390, {}], tablet: [768, 1024, {}], computer: [1280, 800, { lungo: 1 }]
};
const nuova = async (h, cat, av) => {
  await h.act('newg'); await h.regole(); await h.set('#nn', 'vs Prova'); await h.act('nfm', 'grass'); await h.act('nftm', ''); await h.act('nfcat', cat); if (av) await h.act('nfr', 'a');
  for (;;) { const m = await h.page.evaluate(() => { const b = document.querySelector('[data-a=nfs][aria-pressed=false]'); if (b) b.click(); return !!b; }); await h.tick(40); if (!m) break; }
  await h.act('nfc'); await h.tick(1000); if (cat === 'M') await h.act('maj', 'M');
};
const inCampo = async (h, tipo) => {
  const mix = await h.page.evaluate(() => G().cat === 'M'), g = await h.page.evaluate(() => G().roster.map(r => [r.id, r.gen]));
  const L = mix ? [...g.filter(x => x[1] === 'M').slice(0, 4), ...g.filter(x => x[1] === 'F').slice(0, 3)] : g.slice(0, 7);
  for (const x of L) await h.act('tog', x[0]); if (await h.has(`[data-a=typ][data-v=${tipo}]`)) await h.act('typ', tipo); await h.act('start'); await h.tick(1000); return L.map(x => x[0]);
};
const live = h => h.page.evaluate(() => S.games.find(g => !g.tend).id);
/* nome: [archivio, come ci si arriva, quali schermate restano dentro la situazione] */
const DA = {
  vuoto: [() => makeState({ roster: [], games: [] }), async () => {}, 'true'],
  pieno: [pieno, async () => {}, '!S.gid'],
  linea: [pieno, async h => h.act('opg', await live(h)), 'S.gid&&!G().tend'],
  partita: [pieno, async h => { await h.act('opg', await live(h)); await inCampo(h, 'O'); }, 'S.gid&&!G().tend'],
  mixed: [pieno, async h => { await nuova(h, 'M'); await inCampo(h, 'D'); }, 'S.gid&&!G().tend'],
  avanzata: [pieno, async h => { await nuova(h, 'O', true); const l = await inCampo(h, 'O'); for (const [x, y, i] of [[.3, .5, 0], [.5, .4, 1]]) { await h.field(x, y); await h.act('av_p', l[i]); } await h.field(.6, .6); }, 'S.gid&&!G().tend'],
  finita: [pieno, async h => h.act('opg', gid(3)), 'S.gid&&G().tend'],
  semplice: [pieno, async h => h.act('opg', gid(6)), 'S.gid&&G().tend']
};

const globali = new Set();   // azioni già toccate in qualunque situazione: ognuna parte da ciò che manca
async function gira(nome) {
  const [seed, arriva, dentro] = DA[nome], h = await createHarness({ target: 'app', seed: seed() }), p = h.page, bad = [], mie = new Set(), viste = [], note = new Set(), fatte = new Set(); let tocchi = 0;
  for (const c of PAGE) await p.evaluate(c); await arriva(h);
  const segna = async () => { const s = await p.evaluate(d => [__sig(), !!eval(d)], dentro); if (!s[1] || note.has(s[0])) return; note.add(s[0]); await p.evaluate(() => { __snap(); }); viste.push(s[0]); };
  const nuove = s => s.split('§').pop().split(',').filter(a => !mie.has(a) && !SKIP[a]).length;
  await segna();
  for (;;) {
    let i = -1, best = ALL ? -1 : 0; viste.forEach((s, j) => { if (!fatte.has(j)) { const n = nuove(s); if (n > best) { best = n; i = j; } } }); if (i < 0) break; fatte.add(i);
    /* per ogni azione della schermata al massimo 3 tasti (il primo, il secondo e l'ultimo): gli altri fanno la stessa cosa su un altro nome */
    const items = await p.evaluate(i => { __rest(i); const by = {}; __items().forEach((e, ix) => (by[__act(e)] ||= []).push({ ix, k: __key(e), t: (e.getAttribute('aria-label') || e.textContent).trim().replace(/\s+/g, ' ').slice(0, 40) })); return Object.entries(by).flatMap(([a, l]) => (l.length > 3 ? [l[0], l[1], l.at(-1)] : l).map(x => ({ ...x, a }))); }, i);
    for (const it of items) {
      const a = it.a, b = it.k.split('|')[0]; if (SKIP[a] || (!ALL && mie.has(a) && it !== items.find(x => x.a === a) && fatte.size > 12)) continue;
      const di = m => bad.push(`${nome}: «${it.t}» (${it.k}) ${m} · ${viste[i].split('§').slice(0, 5).filter(Boolean).join(' › ')}`);
      let r; try { r = await p.evaluate(x => __press(...x), [i, it.ix, it.k]); } catch (e) { di('errore: ' + e.message.split('\n')[0]); break; }
      if (!r) continue; tocchi++; mie.add(a); globali.add(b); await h.quiet(); await h.tick(400);
      const d = await p.evaluate(() => __after()); if (d.err.length) di('dà errore: ' + d.err[0]); if (r.cov) di('è coperto da ' + r.cov); if (d.same && !r.idle && !QUIET[b]) di('non fa nulla');
      await segna();
      if (d.undo) { await p.evaluate(() => __undo()); await h.quiet(); await h.tick(400); const z = await p.evaluate(() => __undone()); if (z) di('«Annulla» non rimette tutto: ' + z); }
    }
  }
  /* le schermate trovate, ridisegnate su altri formati: nessun testo tagliato o sovrapposto, nessun tasto sopra un altro */
  const ogni = ALL ? 1 : 4; let viste2 = 0;
  for (const [k, [w, a, o]] of Object.entries(FORME)) { await p.setViewportSize({ width: w, height: a }); await h.tick(300);
    for (let i = viste2 % ogni; i < viste.length; i += ogni) { viste2++; for (const x of await p.evaluate(([i, o]) => __veste(i, o), [i, o])) bad.push(`${nome}, ${k}: ${x}`); } }
  if (arg('stati')) fs.writeFileSync(`${arg('stati')}/${nome}.json`, JSON.stringify(await p.evaluate(() => __st.map(s => JSON.stringify(s, (k, v) => (typeof v === 'function' ? undefined : v))))));
  for (const e of h.errors) if (!bad.some(b => b.includes(e.slice(-40)))) bad.push(`${nome}: ${e}`);
  await h.close?.(); return { nome, tocchi, viste: viste.length, forme: viste2, fatte: fatte.size, azioni: mie.size, bad: [...new Set(bad)] };
}
const t0 = Date.now(), coda = Object.keys(DA).filter(n => !arg('solo') || arg('solo').split(',').includes(n)), res = [];
console.log(`Motore: ${ENGINE}`);
await Promise.all(Array.from({ length: Math.min(4, coda.length) }, async () => { while (coda.length) { const r = await gira(coda.shift()); res.push(r); console.log(`  ${r.bad.length ? '✗' : '✓'} ${r.nome}: ${r.tocchi} tocchi, ${r.azioni} azioni, ${r.fatte} schermate aperte su ${r.viste} viste, ${r.forme} impaginazioni`); r.bad.slice(0, 25).forEach(b => console.log('      ' + b)); } }));
if (process.argv.includes('--elenco')) { const tutte = new Set(fs.readdirSync('app/js').flatMap(f => [...fs.readFileSync('app/js/' + f, 'utf8').matchAll(/data-a=["'](\w+)["']/g)].map(m => m[1]))); console.log('Mai toccate qui: ' + [...tutte].filter(a => !globali.has(a)).sort().join(' ')); }
await shutdown(); const bad = res.reduce((n, r) => n + r.bad.length, 0), poche = !arg('solo') && globali.size < 150;
if (poche) console.log(`✗ solo ${globali.size} azioni diverse toccate: l'esploratore non arriva più alle schermate`);
console.log(`${bad || poche ? '✗' : '✓'} ${res.reduce((n, r) => n + r.tocchi, 0)} tocchi, ${globali.size} azioni diverse, ${bad} problemi (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
process.exit(bad || poche ? 1 : 0);
