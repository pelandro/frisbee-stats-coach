// Schermate per la scheda dell'app su Google Play: partite di esempio (nomi inventati), telefono 1080×1920 e tablet 1920×1200.
//   node tools/schermate-play.mjs <cartella di uscita> [telefono|tablet|tutto]
// Usa il banco di prova dei test (orologio fermo, dati fissi): le immagini sono sempre uguali tra una prova e l'altra.
import fs from 'node:fs';
import path from 'node:path';
import { createHarness, shutdown } from '../tests/golden/lib/harness.mjs';
import { makeRoster, makeState, genGame, gid, eid, tid, BASE_TS } from '../tests/fixtures/builders.mjs';
import { toAvanzata } from '../tests/fixtures/avanzata.mjs';

const out = process.argv[2], which = process.argv[3] || 'tutto';
if (!out) { console.log('uso: node tools/schermate-play.mjs <cartella> [telefono|tablet|tutto]'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });

const roster = makeRoster(12, { gender: false });
const ev = { id: eid(1), name: 'Torneo di primavera', cat: 'O', mode: 'grass', tmax: 2, team: tid(1) };
const team = { id: tid(1), name: 'Open A', cat: 'O', mode: 'grass', mem: roster.map(p => p.id), nums: {} };
const mk = (k, name, o = {}) => genGame(Object.assign({ id: gid(k), name, roster, date: '18/10/2026', startTs: BASE_TS - (10 - k) * 86400000, seed: 10 + k, nPoints: 16, team: tid(1) }, o));
const games = [
  mk(1, 'vs Torino'), mk(2, 'vs Roma'), mk(3, 'vs Napoli'),
  toAvanzata(mk(7, 'vs Bologna', { seed: 31, nPoints: 18 }), { seed: 31, kmin: 2, kspan: 6 })   // finita, registrata passo per passo
];
const seed = makeState({ roster, games, events: [ev], teams: [team] });
const sizes = { telefono: { w: 360, h: 720, s: 3 }, tablet: { w: 960, h: 600, s: 2 } };

async function run(kind, steps) {
  const z = sizes[kind];
  const h = await createHarness({ target: 'app', seed, viewport: { width: z.w, height: z.h }, colorScheme: 'light', scale: z.s });
  let n = 0;
  const shot = async name => {
    await h.settle();
    await h.tick(6000);   // gli avvisi («Foto salvata ✓» ecc.) spariscono prima dello scatto
    const f = path.join(out, `${kind}-${String(++n).padStart(2, '0')}-${name}.png`);
    fs.writeFileSync(f, await h.page.screenshot({ animations: 'disabled', caret: 'initial' })); console.log(f);
  };
  await steps(h, shot);
  if (h.errors.length) console.log('errori nella pagina:', h.errors.slice(0, 2));
  await h.close();
}
const scroll = (h, sel, off = 70) => h.page.evaluate(([s, o]) => { const e = document.querySelector(s); if (e) window.scrollTo(0, e.getBoundingClientRect().top + scrollY - o); }, [sel, off]);


// facce di fantasia (sagoma su sfondo colorato): mai foto di persone vere
async function avatar(h, id, hue) {
  await h.act('tab', 'all'); await h.act('lv', 'd'); await h.act('pl', id);
  const b64 = await h.page.evaluate(hu => { const c = document.createElement('canvas'); c.width = c.height = 320; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 320, 320); g.addColorStop(0, `hsl(${hu} 70% 62%)`); g.addColorStop(1, `hsl(${hu + 40} 65% 38%)`); x.fillStyle = g; x.fillRect(0, 0, 320, 320);
    x.fillStyle = 'rgba(255,255,255,.92)'; x.beginPath(); x.arc(160, 128, 58, 0, 7); x.fill(); x.beginPath(); x.ellipse(160, 320, 112, 128, 0, Math.PI, 0); x.fill();
    return c.toDataURL('image/png').split(',')[1]; }, hue);
  await h.page.setInputFiles('#pimgin', { name: 'f.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') });
  await h.tick(1500); await h.act('plx'); await h.act('tab', 'home');
}
const sel = async (h, list) => { for (const i of list) await h.act('tog', i); };
const pick = (h, v) => h.act('pick', v);
async function nuova(h, nome, rec) {   // partita nuova creata dall'app, per avere orologio e punteggio puliti
  await h.act('tab', 'home'); await h.act('newg'); await h.set('#nn', nome); await h.act('nfm', 'grass'); await h.act('nff', 'O'); await h.act('nfr', rec);
  await h.act('nfc'); await h.tick(15000);
}
async function liveSemplice(h, I) {
  const l1 = I.slice(0, 7), l2 = [I[7], ...I.slice(0, 6)], pull = async () => { await h.act('pull'); await pick(h, I[7]); await pick(h, 'in'); await h.tick(30000); };
  await nuova(h, 'vs Padova', 's');
  await sel(h, l1); await h.act('start'); await h.tick(40000); await h.act('goal'); await pick(h, I[0]); await pick(h, I[1]); await pick(h, 'n'); await h.tick(20000);       // 1–0
  await sel(h, l2); await h.act('start'); await h.tick(5000); await pull();
  await h.act('def'); await pick(h, I[4]); await pick(h, 't'); await h.tick(20000); await h.act('goal'); await pick(h, I[5]); await pick(h, I[4]); await pick(h, 'n'); await h.tick(20000);   // break: 2–0
  await sel(h, l2); await h.act('start'); await h.tick(5000); await pull(); await h.act('them'); await h.tick(20000);                                                                   // 2–1
  await sel(h, l1); await h.act('start'); await h.tick(30000); await h.act('to'); await pick(h, I[2]); await pick(h, 'p'); await pick(h, 'c'); await h.tick(20000);
  await h.act('def'); await pick(h, I[3]); await pick(h, 'n'); await h.tick(20000); await h.act('goal'); await pick(h, I[6]); await pick(h, I[3]); await pick(h, 'n'); await h.tick(20000);   // 3–1
  await sel(h, l2); await h.act('start'); await h.tick(5000); await pull(); await h.act('def'); await pick(h, I[1]); await pick(h, 'n'); await h.tick(8000);                            // in corso, disco nostro
}
async function liveAvanzata(h, I, finale) {
  const l1 = I.slice(0, 7), l2 = [I[7], ...I.slice(0, 6)];
  await nuova(h, 'vs Firenze', 'a');
  await sel(h, l1); await h.act('start'); await h.tick(5000);
  await h.field(.12, .5); await h.act('av_p', I[0]); await h.field(.3, .35); await h.act('av_p', I[1]); await h.field(.55, .62); await h.act('av_p', I[2]); await h.tick(8000);
  await h.field(.8, .5); await h.act('goal'); await pick(h, I[3]); await pick(h, 'n'); await h.tick(20000);
  await sel(h, l2); await h.act('start'); await h.tick(5000); await h.field(.8, .3); await h.act('pull'); await pick(h, I[7]); await pick(h, 'in'); await h.tick(30000); await h.act('them'); await h.tick(10000);
  await sel(h, l1); await h.act('start'); await h.tick(5000);
  await finale();
}
const home = async h => { for (let k = 0; k < 4; k++) { if (await h.page.evaluate(() => !!document.querySelector('[data-a=tab][data-v=all]'))) return; await h.act('back'); } };
const live = async (h, n) => {   // passaggi sul campo: disco al punto, ricevitori in sequenza, mirino sul prossimo punto
  const ids = await h.page.evaluate(() => [...document.querySelectorAll('.avp>button[data-v]')].map(b => b.dataset.v).filter(v => v !== 'unk'));
  const pts = [[.14, .5], [.3, .32], [.46, .62], [.6, .36], [.74, .55]];
  for (let k = 0; k < n; k++) { await h.field(...pts[k]); await h.act('av_p', ids[k % ids.length]); }
  await h.field(...pts[n]);
};

if (which !== 'tablet') await run('telefono', async (h, shot) => {
  const I = await h.ids();
  await avatar(h, I[1], 210); await avatar(h, I[0], 18); await avatar(h, I[2], 130);
  await liveSemplice(h, I); await shot('partita-in-corso'); await home(h);
  await liveAvanzata(h, I, async () => { await live(h, 3); await shot('registrazione-avanzata'); }); await home(h);
  await h.act('opg', gid(7)); await h.act('tab', 'stats'); await shot('riepilogo');
  await h.act('lv', 'a'); await h.act('lvs', 'to'); await shot('turnover');
  await h.act('lvs', 'pa'); await shot('passaggi-di-squadra');
  await h.act('lv', 'd'); await h.act('pl', I[1]); await shot('scheda-giocatore'); await h.act('plx');
  await home(h); await h.act('tab', 'all'); await h.act('lv', 'd'); await scroll(h, '#plh', 165); await shot('generali-giocatori');
  await h.act('tab', 'team'); await scroll(h, '.card.rost', 110); await shot('squadra');
});
if (which !== 'telefono') await run('tablet', async (h, shot) => {
  const I = await h.ids();
  await avatar(h, I[1], 210);
  await liveAvanzata(h, I, async () => { await live(h, 3); await shot('registrazione-avanzata'); }); await home(h);
  await h.act('opg', gid(7)); await h.act('tab', 'stats'); await shot('riepilogo');
  await h.act('lv', 'a'); await h.act('lvs', 'pa'); await scroll(h, 'svg.fld', 158); await shot('mappa-di-calore');
  await h.act('lv', 'd'); await h.act('pl', I[1]); await shot('scheda-giocatore');
});
await shutdown();
