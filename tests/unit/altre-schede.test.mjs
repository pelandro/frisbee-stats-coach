// Due schede (o finestre) aperte sullo stesso sito, e archivio illeggibile con la memoria piena: nessuna delle due situazioni deve far perdere dati.
// La versione nel browser vero (evento `storage`) è in tests/pwa/run.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { makeRoster, genGame, gid, BASE_TS } from '../fixtures/builders.mjs';

const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const roster = makeRoster(8);
const game = (k, extra = {}) => Object.assign(genGame({ id: gid(k), name: 'vs ' + k, roster, date: '20/10/2026', startTs: BASE_TS - k * 86400000, seed: 20 + k, nPoints: 4 }), { u: 1000 + k }, extra);
const state = (o = {}) => Object.assign({ roster, games: [game(1), game(2)], events: [], teams: [], exc: [], dels: [], tmv: 1, schema: 3, ru: 1000 }, o);
const read = app => JSON.parse(app.store.get('ult-stats2'));
const quiet = app => app.ev('render=()=>{}; renderKeep=()=>{}; toast=()=>{}; location={reload(){globalThis.__ric=(globalThis.__ric||0)+1}}');
// l'altra scheda: stesso archivio, un'altra memoria
const write = (app, fn) => { const o = read(app); fn(o); app.store.set('ult-stats2', JSON.stringify(o)); };

test('un\'altra scheda ha salvato: tornando qui i dati si rileggono e si resta dove si era', APP_ONLY, () => {
  const app = loadApp({ state: state() }); quiet(app);
  app.ev(`S.tab='team'; save()`);
  write(app, o => { o.roster.push({ id: 'pB', name: 'Bianca' }); o.ru = 2000; o.games[0].notes = 'altra scheda'; o.games[0].u = 5000; o.tab = 'home'; });
  assert.equal(app.ev('tabAdopt()'), true);
  assert.ok(app.S().roster.some(p => p.id === 'pB')); assert.equal(app.S().games[0].notes, 'altra scheda'); assert.equal(app.S().tab, 'team');
  assert.equal(app.ev('tabAdopt()'), false, 'senza novità non si rifà niente');
  app.ev('save()'); assert.ok(read(app).roster.some(p => p.id === 'pB')); assert.equal(read(app).games[0].u, 5000, 'rileggere non è una modifica');
});

test('scrittura che trova dati sconosciuti: si uniscono, vince la versione più recente di ogni partita', APP_ONLY, () => {
  const app = loadApp({ state: state() }); quiet(app);
  write(app, o => { o.games.unshift(game(9, { u: 9000 })); o.games.find(g => g.id === gid(2)).notes = 'di là'; o.games.find(g => g.id === gid(2)).u = 9001; o.roster.push({ id: 'pB', name: 'Bianca' }); o.ru = 2000; });
  app.ev(`S.games.find(g=>g.id==='${gid(1)}').notes='di qui'; save()`);
  const o = read(app), by = k => o.games.find(g => g.id === gid(k));
  assert.equal(o.games.length, 3); assert.equal(by(1).notes, 'di qui'); assert.equal(by(2).notes, 'di là'); assert.ok(by(9)); assert.ok(o.roster.some(p => p.id === 'pB'));
  assert.deepEqual(app.S().games.map(g => g.id).sort(), o.games.map(g => g.id).sort(), 'la memoria della scheda è uguale all\'archivio');
});

test('partite eliminate in una scheda non tornano dall\'altra', APP_ONLY, () => {
  const app = loadApp({ state: state() }); quiet(app);
  write(app, o => { o.games = o.games.filter(g => g.id !== gid(2)); o.dels = [gid(2)]; });
  app.ev(`S.games.find(g=>g.id==='${gid(1)}').notes='x'; save()`);
  assert.deepEqual(read(app).games.map(g => g.id), [gid(1)]); assert.deepEqual(read(app).dels, [gid(2)]);
  const b = loadApp({ state: state() }); quiet(b);
  write(b, o => { o.roster.push({ id: 'pB', name: 'Bianca' }); o.ru = 2000; });
  b.ev(`S.games=S.games.filter(g=>g.id!=='${gid(2)}'); S.dels=['${gid(2)}']; save()`);
  assert.deepEqual(read(b).games.map(g => g.id), [gid(1)]); assert.ok(read(b).roster.some(p => p.id === 'pB'));
});

test('cambio di account nell\'altra scheda: niente unione, la pagina si ricarica e non scrive', APP_ONLY, () => {
  const app = loadApp({ state: state() }); quiet(app);
  app.store.set('ult-owner', JSON.stringify({ uid: 'u2', email: '' }));
  write(app, o => { o.games = []; o.roster = [{ id: 'pZ', name: 'Zeno' }]; });
  const before = app.store.get('ult-stats2');
  app.ev('S.games[0].notes="mio"; save()');
  assert.equal(app.store.get('ult-stats2'), before); assert.equal(app.ev('globalThis.__ric'), 1); assert.equal(app.ev('SAVELOCK'), true);
});

test('l\'altra scheda usa una versione più recente dell\'app: qui si smette di scrivere', APP_ONLY, () => {
  const app = loadApp({ state: state() }); quiet(app);
  write(app, o => { o.schema = 99; o.nuovo = 'non so cos\'è'; });
  const before = app.store.get('ult-stats2');
  app.ev('S.games[0].notes="mio"; save()');
  assert.equal(app.store.get('ult-stats2'), before); assert.equal(app.ev('SHEET.k'), 'schnew');
});

test('archivio illeggibile e memoria piena: non si dichiara una copia che non c\'è e non si copre l\'originale', APP_ONLY, () => {
  const raw = '{rotto'.padEnd(500, 'x');
  const full = new Map([['ult-stats2', raw]]);
  const ls = { getItem: k => (full.has(k) ? full.get(k) : null), setItem(k, v) { if (k.includes('.corrupt-')) throw Object.assign(new Error('pieno'), { name: 'QuotaExceededError' }); full.set(k, String(v)); }, removeItem: k => full.delete(k), key: i => [...full.keys()][i], get length() { return full.size; } };
  const app = loadApp({ globals: { localStorage: ls } }); quiet(app);
  assert.match(app.ev('sheetHtml()'), /non c'è spazio per metterne da parte una copia/); assert.doesNotMatch(app.ev('sheetHtml()'), /ne ho messo da parte/);
  app.ev('recoverNew()');
  assert.equal(full.get('ult-stats2'), raw); assert.equal(app.ev('SHEET.k'), 'rcv'); assert.equal(app.ev('SAVELOCK'), true);
  app.ev('RECOVER.saved=true; recoverNew()');   // l'utente l'ha salvata fuori
  assert.equal(app.ev('SAVELOCK'), false); assert.notEqual(full.get('ult-stats2'), raw);
  const ok = loadApp({ raw }); quiet(ok);
  assert.match(ok.ev('sheetHtml()'), /ne ho messo da parte una copia/); ok.ev('recoverNew()'); assert.equal(ok.ev('SAVELOCK'), false);
});
