// js/31c-schermo-acceso.js: lo schermo resta acceso solo con una partita NON finita aperta, e si può spegnere da Impostazioni (S.nwk).
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { E, mkPoint, mkGame, makeRoster } from '../fixtures/builders.mjs';

const roster = makeRoster(7, { gender: false });
const live = mkGame({ id: 'gL', roster, cur: mkPoint('O', []) });
const done = mkGame({ id: 'gD', roster, tend: 1, points: [mkPoint('O', [E.goal(roster[0].id, null, 'n')])] });
// un finto navigator.wakeLock che conta richieste e rilasci
function fake() {
  const st = { req: 0, rel: 0, live: 0 };
  const wl = { request: async () => { st.req++; st.live++; let on = true; const l = {}; const off = () => { if (on) { on = false; st.rel++; st.live--; l.release && l.release(); } }; st.system = off; return { addEventListener: (e, f) => { l[e] = f; }, release: async () => off() }; } };
  return { st, wl };
}
const boot = (withLock = true) => { const app = loadApp({ state: { roster, games: [live, done], events: [], teams: [] } }); const f = fake(); if (withLock) app.sb.navigator.wakeLock = f.wl; return { app, f }; };

test('senza partita aperta: nessuna richiesta', async () => {
  const { app, f } = boot();
  assert.equal(app.ev('wlWanted()'), false); await app.ev('wlSync()'); assert.equal(f.st.req, 0);
});
test('con una partita in corso aperta: una richiesta sola, anche chiamando più volte', async () => {
  const { app, f } = boot(); app.ev("S.gid='gL'");
  assert.equal(app.ev('wlWanted()'), true);
  await app.ev('wlSync()'); await app.ev('wlSync()'); await app.ev('wlSync()');
  assert.equal(f.st.req, 1); assert.equal(app.ev('wlActive()'), true);
});
test('tornando alle Partite o a partita finita il blocco si lascia andare', async () => {
  const { app, f } = boot(); app.ev("S.gid='gL'"); await app.ev('wlSync()'); assert.equal(f.st.live, 1);
  app.ev('S.gid=null'); await app.ev('wlSync()'); assert.equal(f.st.live, 0); assert.equal(app.ev('wlActive()'), false);
  app.ev("S.gid='gD'"); assert.equal(app.ev('wlWanted()'), false); await app.ev('wlSync()'); assert.equal(f.st.req, 1);   // la partita finita non lo richiede
});
test('interruttore spento (S.nwk): non si richiede nulla; riacceso, si richiede', async () => {
  const { app, f } = boot(); app.ev("S.gid='gL'; S.nwk=true");
  assert.equal(app.ev('wlWanted()'), false); await app.ev('wlSync()'); assert.equal(f.st.req, 0);
  app.ev('S.nwk=false'); await app.ev('wlSync()'); assert.equal(f.st.req, 1);
});
test('il sistema toglie il blocco (pagina in secondo piano): al ritorno lo si richiede', async () => {
  const { app, f } = boot(); app.ev("S.gid='gL'"); await app.ev('wlSync()'); assert.equal(f.st.req, 1);
  f.st.system();   // il sistema rilascia il blocco: il sentinel emette «release»
  assert.equal(app.ev('wlActive()'), false);
  await app.ev('wlSync()'); assert.equal(f.st.req, 2); assert.equal(app.ev('wlActive()'), true);
});
test('browser senza Wake Lock: nessun errore', async () => {
  const { app } = boot(false); app.ev("S.gid='gL'"); await app.ev('wlSync()'); assert.equal(app.ev('wlActive()'), false);
});
test('rifiuto del permesso (batteria scarica): nessun errore e si riprova alla prossima sincronizzazione', async () => {
  const { app, f } = boot(); app.sb.navigator.wakeLock = { request: async () => { f.st.req++; throw new DOMException('no', 'NotAllowedError'); } };
  app.ev("S.gid='gL'"); await app.ev('wlSync()'); assert.equal(app.ev('wlActive()'), false); await app.ev('wlSync()'); assert.equal(f.st.req, 2);
});
