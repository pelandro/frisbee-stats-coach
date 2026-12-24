// Prove del motore iOS per ciò che la parità con la PWA non copre: avvio, chiusura improvvisa, archivio rovinato,
// memoria piena, versione più recente, sincronizzazione fra due dispositivi. Tutto con dati inventati.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createEngine, T0 } from './harness.mjs';
import { FakeSupabase } from '../../../tests/helpers/fake-supabase.mjs';

process.env.TZ = 'Europe/Rome';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const imports = file => [...fs.readFileSync(file, 'utf8').matchAll(/^import .*?'(?:[./]*\/)?(?:app\/js\/)?(\d\d[a-z]?-[\w-]+\.js)';/gm)].map(m => m[1]);
/* solo disegno ed effetti della pagina: su iOS li fa SwiftUI */
const WEB_ONLY = ['31a-barra-schede.js', '31b-vetro.js', '31c-schermo-acceso.js', '31d-scorri-livelli.js', '41-pwa.js'];

const addPlayers = async (h, names) => { await h.act('tab', 'team'); for (const n of names) { await h.set('#np', n); await h.act('add'); } };

test('il motore importa tutti i moduli della PWA, nello stesso ordine (salvo quelli solo web)', () => {
  const app = imports(path.join(HERE, '../../../app/js/main.js')).filter(m => !WEB_ONLY.includes(m));
  assert.deepEqual(imports(path.join(HERE, '../src/index.js')), app);
});

test('primo avvio: archivio vuoto, nessun errore, nessuna richiesta di rete', async () => {
  const h = await createEngine();
  assert.deepEqual((await h.state()).roster, []);
  assert.deepEqual(h.errors, []);
  assert.deepEqual(h.requests, []);
});

test('chiusura improvvisa e riavvio: tutto ciò che era stato toccato c\'è ancora', async () => {
  const a = await createEngine();
  await addPlayers(a, ['Anna', 'Bruno', 'Carla', 'Dario', 'Elena', 'Fabio', 'Giulia']);
  await a.act('tab', 'home'); await a.act('newg'); await a.act('nfm', 'grass'); await a.act('nff', 'O'); await a.act('nfc');
  for (const id of await a.ids()) await a.act('tog', id);
  await a.act('start');
  const b = await createEngine({ store: a.store });          // nessuna chiusura ordinata: si riparte dall'archivio
  const s = await b.state();
  assert.equal(s.games.length, 1);
  assert.equal(s.games[0].cur.players.length, 7);
  assert.deepEqual(b.errors, []);
});

test('archivio rovinato: non viene sovrascritto, ne resta una copia', async () => {
  const raw = '{"roster":[{"id":';
  const h = await createEngine({ seedRaw: raw });
  assert.equal(h.call('state').SYS.SAVELOCK, true);
  await addPlayers(h, ['Anna']);
  assert.equal(h.store.get('ult-stats2'), raw);
  assert.ok([...h.store.keys()].some(k => k.startsWith('ult-stats2.corrupt-') && h.store.get(k) === raw));
});

test('dati di una versione più recente: si leggono ma non si riscrivono', async () => {
  const raw = JSON.stringify({ schema: 99, roster: [], games: [], events: [], teams: [] });
  const h = await createEngine({ seedRaw: raw });
  await addPlayers(h, ['Anna']);
  assert.equal(h.store.get('ult-stats2'), raw);
  assert.equal(h.call('state').SYS.newer, true);
});

test('scrittura che fallisce: il salvataggio risulta non riuscito (non si finge che vada bene)', async () => {
  const h = await createEngine({ storageFails: true });
  await addPlayers(h, ['Anna']);
  await h.tick(20000);
  assert.equal(h.call('state').SYS.localOk, false);
  assert.equal((await h.state()).roster.length, 1);          // in memoria i dati restano
});

test('sincronizzazione fra due dispositivi con il servizio finto', async () => {
  const fake = new FakeSupabase(); fake.t = T0;
  const email = 'prova@esempio.it', pw = 'una-password-lunga';
  fake.addUser(email, pw);
  const onFetch = async e => {
    const u = new URL(e.url);
    const r = await fake.handle(e.method, u.pathname + u.search, { token: (e.headers.Authorization || '').replace(/^Bearer /, ''), body: e.body ? JSON.parse(e.body) : undefined });
    return { status: r.status, body: r.json == null ? '' : JSON.stringify(r.json) };
  };
  const sync = { url: 'https://fake.supabase.co', key: 'chiave-anon-di-prova' };
  const login = async h => { await h.act('tab', 'set'); await h.act('syin'); await h.set('#syem', email); h.call('input', { id: 'sypwd', value: pw, type: 'password' }); await h.act('sypw'); await h.tick(1000); };
  const a = await createEngine({ sync, onFetch });
  await addPlayers(a, ['Anna', 'Bruno']);
  await login(a);
  await a.act('sylink'); await a.tick(3000);
  const b = await createEngine({ sync, onFetch, fixed: T0 + 60000 });
  await login(b); await b.tick(3000);
  assert.deepEqual((await b.state()).roster.map(p => p.name), ['Anna', 'Bruno']);
  b.setTime(T0 + 120000); fake.t = T0 + 120000;
  await addPlayers(b, ['Carla']); await b.tick(3000);
  a.setTime(T0 + 180000); fake.t = T0 + 180000;
  await a.act('tab', 'set'); await a.act('retrydb'); await a.tick(3000);
  assert.deepEqual((await a.state()).roster.map(p => p.name), ['Anna', 'Bruno', 'Carla']);
  assert.ok(![...a.store.values()].some(v => v.includes(pw)), 'la password non va salvata');
  assert.deepEqual([...a.errors, ...b.errors], []);
});

test('copie automatiche: esistono, stanno fuori dall’archivio principale e lo salvano se si rovina', async () => {
  const a = await createEngine();
  await a.tick(100);
  await addPlayers(a, ['Anna', 'Bruno']);
  await a.tick(5000);
  const keys = () => [...a.store.keys()];
  assert.ok(keys().some(k => k === 'idb.kv.current'), 'ultimo salvataggio duplicato: ' + keys().join(' '));
  const b = await createEngine({ store: a.store }); await b.tick(5000);
  assert.ok(keys().some(k => k.startsWith('idb.snaps.')) && keys().some(k => k.startsWith('idb.snapdata.')), 'copia di inizio sessione');
  a.store.delete('ult-stats2');                                   // l'archivio principale sparisce
  a.store.set('idb.snaps.rotta', '{a met');                       // una copia rovinata non deve nascondere quelle buone
  const c = await createEngine({ store: a.store }); await c.tick(5000);
  const view = c.call('view');
  assert.ok(view.modal, 'propone di recuperare la copia');
  await c.act('rcvidb', 'current'); await c.tick(1000);
  if (c.call('view').modal?.title) { await c.act('cfmgo'); await c.tick(5000); }
  assert.equal((await c.state()).roster.length, 2);
  assert.deepEqual(c.errors, []);
});

test('report: «Copia» mette negli appunti il testo, «Riassunto» arriva come pannello', async () => {
  const h = await createEngine();
  await addPlayers(h, ['Anna', 'Bruno', 'Carla', 'Dario', 'Elena', 'Fabio', 'Giulia']);
  await h.act('tab', 'home'); await h.act('newg'); await h.act('nfm', 'grass'); await h.act('nfc');
  for (const id of await h.ids()) await h.act('tog', id);
  await h.act('typ', 'O'); await h.act('start'); await h.act('goal');
  await h.act('pick', (await h.ids())[0]); await h.act('pick', (await h.ids())[1]); await h.tick(1000);
  await h.act('tab', 'stats'); await h.act('rep', (await h.state()).games[0].id);
  const view = h.call('view');
  assert.equal(view.modal && view.modal.title, 'Riassunto');
  h.call('act', { a: 'copyrep' });
  await new Promise(r => setTimeout(r, 20));
  const copied = h.call('drain').events.find(e => e.type === 'clipboard');
  assert.ok(copied && /Anna/.test(copied.text), 'testo copiato');
  assert.deepEqual(h.errors, []);
});

/* ---- interventi della revisione ---- */
const point = async (h, first = 'O') => {
  await addPlayers(h, ['Anna', 'Bruno', 'Carla', 'Dario', 'Elena', 'Fabio', 'Giulia']);
  await h.act('tab', 'home'); await h.act('newg'); await h.act('nfm', 'grass'); await h.act('nff', first); await h.act('nfc');
  for (const id of await h.ids()) await h.act('tog', id);
  await h.act('start');
};
const human = async (h, a, v) => { h.call('act', { a, v, human: true }); await h.drain(); };
const current = async h => (await h.state()).games[0].cur;

test('doppio tocco: il secondo, nell\'istante in cui si apre il foglio, non sceglie nulla; un attimo dopo sì', async () => {
  const h = await createEngine(); await point(h); const [a, b] = await h.ids();
  await h.tick(1000);
  await human(h, 'goal'); await human(h, 'pick', a);
  assert.equal(h.call('state').UI.P.k, 'g1', 'il secondo tocco immediato non conta');
  await h.tick(300); await human(h, 'pick', a);
  assert.equal(h.call('state').UI.P.k, 'g2');
  await human(h, 'pick', b);
  assert.equal(h.call('state').UI.P.k, 'g2', 'doppio tocco sul marcatore: l\'assist resta da scegliere');
  await h.tick(300); await human(h, 'pick', b);
  assert.deepEqual((await h.state()).games[0].points[0].events.at(-1), { t: 'goal', s: a, a: b, k: 'n' });
});

test('doppio tocco su «Loro errore»: un solo errore, e non si apre il foglio del nostro turnover', async () => {
  const h = await createEngine(); await point(h, 'D'); const [a] = await h.ids();
  await h.act('pull'); await h.act('pick', a); await h.tick(1000);
  assert.deepEqual(h.call('view').live.point.main.map(m => m.label), ['Callahan', 'Loro errore', 'Difesa', 'Meta subita']);
  await human(h, 'to'); await human(h, 'to');
  assert.deepEqual((await current(h)).events.map(e => e.t), ['pull', 'opp']); assert.equal(h.call('state').UI.P, null);
  assert.deepEqual(h.call('view').live.point.main.map(m => m.label), ['Goal', 'Turnover', 'Difesa', 'Meta subita']);
});

test('toccare in fretta più giocatori della linea: nessun tocco va perso', async () => {
  const h = await createEngine(); await point(h); await h.act('undo'); await h.act('selclr'); await h.tick(1000);
  for (const id of await h.ids()) await human(h, 'tog', id);
  assert.equal((await h.state()).games[0].sel.length, 7);
});

test('a riposo il motore non sveglia l\'app ogni secondo; il play-by-play sì, ma solo mentre scorre', async () => {
  const h = await createEngine(); await point(h); await h.tick(5000);
  const next = h.call('drain').nextTimer;
  assert.ok(next === null || next > 30000, `prossimo risveglio fra ${next} ms`);
  h.call('state').UI; h.ctx.FS_call('act', JSON.stringify({ a: 'an_pl' })); await h.drain();
  assert.ok(h.call('drain').nextTimer <= 900);
});

test('i giocatori stanno sempre nello stesso ordine, per numero, comunque sia stata scelta la linea', async () => {
  const h = await createEngine(); await addPlayers(h, ['Anna', 'Bruno', 'Carla', 'Dario', 'Elena', 'Fabio', 'Giulia']);
  const ids = await h.ids(), num = [44, 7, 21, 3, 99, 10, 5];
  for (const [i, id] of ids.entries()) await h.set('#rn_' + id, String(num[i]), { change: true });
  await h.act('tab', 'home'); await h.act('newg'); await h.act('nfm', 'grass'); await h.act('nff', 'O'); await h.act('nfc');
  for (const id of [...ids].reverse()) await h.act('tog', id);
  await h.act('start');
  const wanted = ['#3 Dario', '#5 Giulia', '#7 Bruno', '#10 Fabio', '#21 Carla', '#44 Anna', '#99 Elena'];
  assert.deepEqual(h.call('view').live.point.players.map(p => p.name), wanted);
  await h.act('goal');
  const labels = JSON.stringify(h.call('view').modal).match(/#\d+ [A-Z][a-z]+/g);
  assert.deepEqual([...new Set(labels)], wanted);
});

test('Siri e tasto Azione: «Apri la partita in corso» e «Nuova partita» arrivano sempre, da qualunque schermata', async () => {
  const ask = async (h, what) => { h.call('shortcut', { what }); await h.drain(); return h.call('view'); };
  const h = await createEngine(); await point(h); const { gid, roster } = await h.state();
  const from = {
    'partita': async () => {}, 'statistiche': () => h.act('tab', 'stats'), 'conferma aperta': () => h.act('endg'), 'foglio aperto': () => h.act('to'),
    'elenco': () => h.act('back'), 'scheda giocatore': async () => { await h.act('back'); await h.act('tab', 'team'); await h.act('pl', roster[0].id); },
    'modulo nuova partita': async () => { await h.act('back'); await h.act('newg'); }
  };
  for (const [name, go] of Object.entries(from)) {
    await go(); const v = await ask(h, 'resume');
    assert.ok(v.live && v.live.id === gid && !v.modal && !v.form, 'riprendi da: ' + name);
    await go(); const n = await ask(h, 'create'); assert.ok(n.form && !n.modal, 'nuova da: ' + name);
    await ask(h, 'resume');
  }
  await h.act('back'); await h.act('newg'); await h.set('#nn', 'Già scritto'); await ask(h, 'create');
  assert.match(JSON.stringify(h.call('view')), /Già scritto/);
  const e = await createEngine(); await ask(e, 'resume'); assert.equal(e.toasts.at(-1), 'Nessuna partita in corso');
  assert.deepEqual(h.errors.concat(e.errors), []);
});
