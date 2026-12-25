// Prepara gli stati delle schermate (con dati inventati) che l'app mostra nella «prova delle foto» sul simulatore:
// un file JSON per ogni schermata, identico a ciò che il motore manda all'interfaccia.
//   node test/stati.mjs CARTELLA
import fs from 'node:fs';
import path from 'node:path';
import { createEngine } from './harness.mjs';
import { actionsIn } from '../src/views/document.js';
import { makeRoster, makeState, genGame, gid, eid, tid, BASE_TS } from '../../../tests/fixtures/builders.mjs';
import { toAvanzata } from '../../../tests/fixtures/avanzata.mjs';
import { FakeSupabase } from '../../../tests/helpers/fake-supabase.mjs';

process.env.TZ = 'Europe/Rome';

/* una rosa con ruoli e linee, due squadre, due eventi, partite vinte e perse, una con i passaggi */
export function season() {
  const roster = makeRoster(12);
  roster.forEach((p, i) => { p.role = i % 5 === 4 ? null : i % 2 ? 'C' : 'H'; p.line = i % 6 === 5 ? null : i < 6 ? 'O' : 'D'; });
  const teams = [{ id: tid(1), name: 'Open A', cat: 'O', mode: 'grass', mem: roster.slice(0, 9).map(p => p.id), nums: {} }, { id: tid(2), name: 'Mixed', cat: 'M', mode: 'beach', mem: roster.map(p => p.id), nums: {} }];
  const events = [{ id: eid(1), name: 'Torneo di primavera', cat: 'O', mode: 'grass', team: tid(1) }, { id: eid(2), name: 'Coppa d’autunno', cat: 'M', mode: 'beach' }];
  const names = ['vs Torino', 'vs Genova', 'vs Milano', 'vs Napoli', 'vs Roma'];
  const games = names.map((name, i) => {
    const g = genGame({ id: gid(i + 2), name, roster, seed: 11 + i * 7, nPoints: 14 + i, date: (18 - i) + '/10/2026' });
    if (i === 1 || i === 2) { g.ev = eid(1); g.day = i; }
    if (i < 3) g.team = tid(1);
    return i === 0 ? toAvanzata(g, { seed: 3, full: true }) : g;
  });
  return makeState({ roster, games, events, teams });
}

export async function states(save) {
  const start = async seed => {
    const h = await createEngine(seed ? { seed } : {});
    const snap = name => save(name, h.call('view'), h);
    /* apre tutte le sezioni chiuse che la schermata offre */
    const closed = (x, out = []) => { if (Array.isArray(x)) x.forEach(v => closed(v, out)); else if (x && typeof x === 'object') { if (x.t === 'section' && !x.open && x.action.a === 'open') out.push(x.action.v); Object.values(x).forEach(v => closed(v, out)); } return out; };
    const openAll = async () => { for (const v of closed(h.call('view').blocks)) await h.act('open', v); };
    return { h, snap, openAll };
  };

  /* primo avvio */
  {
    const { h, snap } = await start();
    snap('home-vuota');
    await h.act('tab', 'team'); snap('squadra-vuota');
    await h.act('tab', 'all'); snap('generali-vuote');
  }

  /* una stagione */
  const { h, snap, openAll } = await start(season());
  const G = await h.state().then(s => s.games.map(g => g.id));
  snap('home');
  await h.act('open', 'evnew'); snap('evento-nuovo'); await h.act('open', 'evnew');
  await h.act('evo', eid(1)); snap('evento');
  await h.act('open', 'evset'); snap('evento-impostazioni'); await h.act('open', 'evset'); await h.act('evx');
  await h.act('delg', G[4]); snap('elimina-partita'); await h.act('cfmx');

  await h.act('tab', 'team'); snap('squadra');
  await h.act('edm'); snap('squadra-modifica'); await h.act('edm');
  await h.act('tmsel', tid(1)); snap('squadra-scelta'); await h.act('tmsel', '');
  const [anna] = await h.ids();
  await h.act('pl', anna); snap('scheda-giocatore'); await h.act('plx');

  await h.act('tab', 'set'); snap('impostazioni');
  await h.act('tab', 'all');
  await h.act('lv', 'r'); snap('generali-riepilogo');
  await h.act('lv', 'a'); snap('generali-analisi');
  await h.act('lv', 'g'); snap('generali-giocatori'); await h.act('lvg', 'co'); snap('generali-coppie'); await h.act('lvg', 'ta');
  await h.act('lv', 'm'); snap('generali-storico');
  for (const [v, n] of [['ev', 'eventi'], ['av', 'avversari'], ['cf', 'confronto']]) { await h.act('lvm', v); snap('generali-' + n); }
  await h.act('lvm', 'pa');
  await h.act('open', 'filt'); snap('generali-filtri'); await h.act('open', 'filt');

  /* una partita finita */
  await h.act('tab', 'home'); await h.act('opg', G[0]); snap('partita-finita');
  await h.act('tab', 'stats');
  await h.act('lv', 'r'); snap('stat-riepilogo');
  await h.act('fill'); snap('completa-turnover'); await h.act('close');
  await h.act('lv', 'a');
  for (const [v, n] of [['at', 'attacco'], ['di', 'difesa'], ['to', 'turnover'], ['zo', 'zona'], ['pa', 'passaggi']]) {
    await h.act('lvs', v); if (v === 'pa') await openAll(); snap('stat-' + n);
  }
  await h.act('lv', 'g'); snap('stat-giocatori'); await h.act('tbc', 'x'); snap('stat-tutte-le-colonne'); await h.act('tbc', 'p');
  await h.act('lvg', 'cp'); for (const p of (await h.ids()).slice(0, 3)) await h.act('an_cp', p); snap('stat-confronto'); await h.act('an_cm', 'r'); snap('stat-confronto-radar'); await h.act('an_cm', 'b');
  await h.act('lvg', 'ln'); snap('stat-linee'); await h.act('lvg', 'ta');
  await h.act('lv', 'm'); snap('stat-mete'); await h.act('mop', '2'); snap('stat-meta-aperta'); await h.act('mop', '2');
  await h.act('rep', G[0]); snap('report'); await h.act('repx');
  await h.act('tab', 'game'); await h.act('back');

  /* nuova partita */
  await h.act('newg'); snap('nuova-partita-vuota');
  await h.act('open', 'nfo');
  await h.set('#nn', 'vs Verona'); await h.act('nfm', 'grass'); await h.act('nftm', tid(1)); await h.act('nfr', 's'); await h.act('open', 'nfx'); snap('nuova-partita');
  await h.act('nfm', 'custom'); snap('nuova-personalizzata'); await h.act('nfm', 'grass');
  await h.act('nfc'); await h.tick(1000); snap('linea-vuota');

  /* dal vivo, registrazione semplice */
  const line = (await h.state()).games[0].roster.slice(0, 7).map(p => p.id);
  for (const id of line.slice(0, 5)) await h.act('tog', id);
  snap('linea-incompleta');
  for (const id of line.slice(5)) await h.act('tog', id);
  await h.act('typ', 'O'); snap('linea-pronta');
  await h.act('start'); await h.tick(1000); snap('meta-attacco');
  await h.act('help'); snap('aiuto'); await h.act('close');
  await h.act('fldm'); snap('modalita-campo'); await h.act('close');
  await h.act('to'); snap('scelta-turnover'); await h.act('popt', 'tk:p'); await h.act('pick', line[2]); snap('meta-disco-avversario');
  await h.act('def'); snap('scelta-difesa'); await h.act('pick', line[3]);
  await h.act('goal'); snap('scelta-goal'); await h.act('pick', line[0]); snap('scelta-assist'); await h.act('pick', line[1]); await h.tick(1000);
  snap('dopo-la-meta');
  await h.act('sellast'); await h.act('start'); await h.tick(500); snap('meta-pull');
  await h.act('pull'); snap('scelta-pull'); await h.act('pick', line[1]); await h.act('inj'); snap('scelta-infortunio'); await h.act('close');
  await h.act('mk', line[0], { i: 1 }); snap('giocate'); await h.act('mku', 'star'); await h.act('close');
  await h.act('them'); await h.tick(1000);
  await h.act('ed', undefined, { i: 0 }); snap('modifica-meta'); await h.act('edx');
  await h.act('tmo', 'us');
  { const v = h.call('view'), c = v.live.timeouts.countdown; c.start = Date.now(); c.end = c.start + 59 * 6e4; save('conto-timeout', v, h); }   // finisce un'ora dopo: nella foto deve scorrere ancora
  await h.act('sellast'); await h.act('start'); await h.tick(300); await h.act('goal'); await h.act('pick', line[4]); await h.act('pick', line[5]); await h.tick(1000);
  await h.act('back'); snap('home-in-corso');
  await h.act('opg', (await h.state()).games.find(g => !g.tend).id);
  await h.act('endg'); snap('conferma-fine'); await h.act('cfmx');
  await h.act('back');

  /* dal vivo, Mixed con registrazione avanzata */
  await h.act('newg'); await h.act('nfm', 'beach'); await h.act('nfcat', 'M'); await h.act('nfr', 'a');
  const missing = actionsIn(h.call('view').blocks).filter(i => i.a === 'nfs' && !i.on); for (const i of missing) await h.act('nfs', i.v);
  snap('nuova-avanzata');
  await h.act('nfc'); await h.tick(1000);
  const m = (await h.state()).games.find(g => !g.tend && g.cat === 'M' && !g.points.length);
  await h.act('maj', 'M'); snap('linea-mixed');
  const by = k => m.roster.filter(p => p.gen === k).map(p => p.id), L = by('M').slice(0, 3).concat(by('F').slice(0, 2));
  for (const id of L) await h.act('tog', id);
  await h.act('typ', 'O'); await h.act('start'); await h.tick(1000); snap('campo-vuoto');
  await h.field(0.3, 0.5); await h.act('av_p', L[0]); await h.field(0.5, 0.35); await h.act('av_p', L[1]); await h.field(0.66, 0.6); snap('campo-passaggi');
  await h.act('av_p', L[2]); await h.act('to'); await h.act('popt', 'tk:l'); await h.act('pick', L[2]); await h.tick(500); snap('campo-avversario');
  await h.act('back');

  /* contrasto alto e testo grande */
  await h.act('tab', 'set');
  for (const i of actionsIn(h.call('view').blocks).filter(i => i.toggle && /Contrasto/.test(i.label))) await h.act(i.a, i.v);
  await h.act('tab', 'home'); snap('home-contrasto');
  if (h.errors.length) throw new Error(h.errors.join('\n'));

  /* Salvataggio: con iCloud a posto, senza rete, con un errore; le copie automatiche, i dettagli e la scelta all'importazione */
  {
    const fake = new FakeSupabase(); fake.access.set('icloud', { uid: 'apple-1', exp: Infinity });
    let down = false;
    const onFetch = async e => { if (down) return { status: 503, body: '{}' }; const url = new URL(e.url), r = await fake.handle(e.method, url.pathname + url.search, { token: 'icloud', body: e.body ? JSON.parse(e.body) : undefined }); return { status: r.status, body: JSON.stringify(r.json) }; };
    const c = await createEngine({ seed: season(), cloud: { user: 'apple-1' }, onFetch }), snap = name => save(name, c.call('view'), c);
    await c.tick(4000); await c.act('tab', 'home'); snap('home-icloud'); await c.act('tab', 'set'); snap('impostazioni-icloud');
    await c.act('snaplist'); snap('salvataggio-copie'); await c.act('snapq', actionsIn(c.call('view').modal.blocks).find(i => i.a === 'snapq').v); snap('salvataggio-ripristina'); await c.act('snaplist'); await c.act('shx');
    await c.act('svd'); snap('salvataggio-dettagli'); await c.act('shx');
    await c.act('bkdl'); const file = c.files.at(-1); c.call('importFiles', { files: [{ name: file.filename, mime: file.type, b64: file.buf.toString('base64') }] }); await c.drain(); await c.tick(300); snap('salvataggio-importa'); await c.act('impno'); await c.act('tab', 'set');
    down = true; await c.act('retrydb'); await c.tick(500); snap('impostazioni-icloud-errore');
    if (c.errors.length) throw new Error(c.errors.join('\n'));
  }
}

if (process.argv[2]) {
  const out = process.argv[2], names = [];
  fs.mkdirSync(out, { recursive: true });
  await states((name, view) => { names.push(name); fs.writeFileSync(path.join(out, name + '.json'), JSON.stringify(view)); });
  /* i dati dell'immagine per la chat: la disegna l'app */
  const h = await createEngine({ seed: season() }), won = (await h.state()).games[0].id;
  h.call('act', { a: 'img', v: won });
  const card = h.peek().events.find(e => e.type === 'share').files[0];
  fs.writeFileSync(path.join(out, 'immagine.dati'), Buffer.from(card.b64, 'base64'));
  fs.writeFileSync(path.join(out, 'elenco.txt'), names.join('\n') + '\n');
  console.log(names.length + ' schermate');
}
