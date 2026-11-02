// Controllo settimanale che tiene attivo Supabase (tools/keepalive-supabase.mjs): prova con un piccolo server locale al posto del servizio vero.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readConfig, keepAlive } from '../../tools/keepalive-supabase.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const KEY = 'chiave-pubblica-di-prova';

// server finto: `plan` è la lista delle risposte successive [stato, corpo] (l'ultima si ripete)
async function stub(plan) {
  const seen = [];
  const srv = http.createServer((req, res) => {
    let body = ''; req.on('data', c => { body += c; });
    req.on('end', () => { seen.push({ method: req.method, url: req.url, headers: req.headers, body }); const [st, tx] = plan[Math.min(seen.length - 1, plan.length - 1)]; res.writeHead(st, { 'content-type': 'application/json' }); res.end(tx); });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${srv.address().port}`, seen, close: () => new Promise(r => srv.close(r)) };
}
const run = (s, o = {}) => keepAlive({ url: s.url, key: KEY, waitMs: 5, ...o });

test('configurazione di produzione (app/sync-config.js): indirizzo https del progetto e chiave pubblica leggibili', () => {
  const c = readConfig(fs.readFileSync(path.join(ROOT, 'app/sync-config.js'), 'utf8'));
  assert.match(c.url, /^https:\/\/[a-z0-9-]+\.supabase\.co$/);
  assert.ok(c.key.length > 20);
  assert.throws(() => readConfig("window.FSC_SYNC = { url: '', key: '' };"), /mancanti/);
  assert.throws(() => readConfig("window.FSC_SYNC = { url: 'http://esempio.it', key: 'x' };"), /mancanti/);
});

test('ping riuscito: chiama public.ping() con la sola chiave pubblica, senza dati e senza Authorization', async () => {
  const s = await stub([[200, '1']]);
  try {
    const r = await run(s);
    assert.equal(r.attempts, 1);
    assert.equal(s.seen.length, 1);
    const q = s.seen[0];
    assert.equal(q.method, 'POST'); assert.equal(q.url, '/rest/v1/rpc/ping'); assert.equal(q.headers.apikey, KEY); assert.equal(q.body, '{}');
    assert.equal(q.headers.authorization, undefined, 'la chiave non va anche come Authorization');
  } finally { await s.close(); }
});

test('un errore momentaneo si riprova; poi riesce', async () => {
  const s = await stub([[503, 'servizio non disponibile'], [200, '1']]);
  try { const r = await run(s); assert.equal(r.attempts, 2); assert.equal(s.seen.length, 2); } finally { await s.close(); }
});

test('progetto in pausa o non raggiungibile: dopo i tentativi fallisce con il suggerimento «Restore project»', async () => {
  const s = await stub([[540, 'Project is paused']]);
  try { await assert.rejects(() => run(s), e => /540/.test(e.message) && /Restore project/.test(e.message)); assert.equal(s.seen.length, 3); } finally { await s.close(); }
  const s2 = await stub([[200, '1']]); const url = s2.url; await s2.close();   // porta chiusa: nessuno risponde
  await assert.rejects(() => keepAlive({ url, key: KEY, waitMs: 5, attempts: 2 }), /Restore project/);
});

test('funzione ping mancante: errore chiaro, senza insistere', async () => {
  const s = await stub([[404, '{"code":"PGRST202","message":"Could not find the function public.ping"}']]);
  try { await assert.rejects(() => run(s), /attivita-settimanale\.sql/); assert.equal(s.seen.length, 1); } finally { await s.close(); }
});

test('una risposta diversa da 1 non vale come riuscita', async () => {
  const s = await stub([[200, '[]']]);
  try { await assert.rejects(() => run(s, { attempts: 1 }), /inattesa/); } finally { await s.close(); }
});
