// Prova dello schema SQL (docs/supabase/schema.sql) con un Postgres vero in-process (PGlite): regole di sicurezza per utente,
// scrittura "vince la modifica più recente", lapidi, limiti. Un piccolo finto schema `auth` imita quello di Supabase.
//   node tests/sql/run.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SCHEMA = fs.readFileSync(path.join(ROOT, 'docs/supabase/schema.sql'), 'utf8');
let failed = 0; const ok = (c, m) => { if (!c) { failed++; console.log('✗ ' + m); } else console.log('✓ ' + m); };

const db = new PGlite();
await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create schema auth; create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated; grant usage on schema public to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
`);
const A = '11111111-1111-1111-1111-111111111111', B = '22222222-2222-2222-2222-222222222222';
await db.exec(`insert into auth.users values ('${A}'), ('${B}')`);
await db.exec(SCHEMA);
let again = true; try { await db.exec(SCHEMA); } catch (e) { again = e.message; }
ok(again === true, 'lo schema si può eseguire due volte senza errori' + (again === true ? '' : ': ' + again));

// esegue come utente (ruolo authenticated, id nel token) o come anonimo
const as = async (uid, fn) => {
  await db.exec(`set role ${uid ? 'authenticated' : 'anon'}; select set_config('request.jwt.claim.sub', '${uid || ''}', false)`);
  try { return await fn(); } finally { await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false)`); }
};
const put = (uid, docs) => as(uid, async () => (await db.query('select public.put_docs($1::jsonb) r', [JSON.stringify(docs)])).rows[0].r);
const fails = async (fn) => { try { await fn(); return null; } catch (e) { return e.message; } };
const rows = (uid) => as(uid, async () => (await db.query('select id, u, deleted, data from public.docs order by id')).rows);
const now = Date.now();

// ---- scrittura
let r = await put(A, [{ id: 'roster', data: { list: [1] }, u: now }, { id: 'g_1', data: { name: 'x' }, u: now }]);
ok(r.length === 2 && r.every(x => x.ok), 'due documenti nuovi vengono scritti');
r = await put(A, [{ id: 'g_1', data: { name: 'vecchia' }, u: now - 1000 }]);
ok(r[0].ok === false && r[0].u === now, 'una versione più vecchia NON sovrascrive quella online (e dice qual è la versione online)');
r = await put(A, [{ id: 'g_1', data: { name: 'uguale' }, u: now }]);
ok(r[0].ok === false, 'una versione con la stessa data non riscrive (invio ripetuto senza danni)');
r = await put(A, [{ id: 'g_1', data: { name: 'nuova' }, u: now + 5 }]);
ok(r[0].ok === true && (await rows(A)).find(x => x.id === 'g_1').data.name === 'nuova', 'una versione più recente sostituisce quella online');

// ---- lapidi
r = await put(A, [{ id: 'g_1', deleted: true, u: now + 10 }]);
let g1 = (await rows(A)).find(x => x.id === 'g_1');
ok(r[0].ok && g1.deleted === true && g1.data === null, 'l\'eliminazione si scrive come lapide (dati vuoti)');
r = await put(A, [{ id: 'g_1', data: { name: 'zombie' }, u: now + 7 }]);
ok(r[0].ok === false, 'una modifica più vecchia dell\'eliminazione non fa risorgere la partita');
r = await put(A, [{ id: 'g_1', data: { name: 'risorta' }, u: now + 20 }]);
g1 = (await rows(A)).find(x => x.id === 'g_1');
ok(r[0].ok && g1.deleted === false && g1.data.name === 'risorta', 'una modifica più recente dell\'eliminazione la annulla');

// ---- sicurezza per utente
ok((await rows(B)).length === 0, 'un altro utente non vede le righe di A');
const hacked = await as(B, async () => (await db.query(`update public.docs set data = '{"x":1}' where id = 'roster' returning id`)).rows.length);
ok(hacked === 0, 'un altro utente non può modificare le righe di A');
const deleted = await as(B, async () => (await db.query(`delete from public.docs where id = 'roster' returning id`)).rows.length);
ok(deleted === 0, 'un altro utente non può cancellare le righe di A');
const spoof = await fails(() => as(B, () => db.query(`insert into public.docs (user_id, id, data, u) values ('${A}', 'g_spoof', '{}', 1)`)));
ok(/row-level security/i.test(spoof || ''), 'non si può scrivere una riga a nome di un altro utente' + (spoof ? '' : ' (NON bloccato)'));
r = await put(B, [{ id: 'roster', data: { list: [9] }, u: now - 99999 }]);
ok(r[0].ok === true && (await rows(A)).find(x => x.id === 'roster').data.list[0] === 1 && (await rows(B)).length === 1, 'B scrive il suo "roster" senza toccare quello di A (stesso id, utenti diversi)');
const anonRead = await fails(() => as(null, () => db.query('select * from public.docs')));
ok(/permission denied/i.test(anonRead || ''), 'senza accesso (anon) non si legge nulla' + (anonRead ? '' : ' (NON bloccato)'));
const anonPut = await fails(() => as(null, () => db.query(`select public.put_docs('[]'::jsonb)`)));
ok(/permission denied/i.test(anonPut || ''), 'senza accesso (anon) non si può chiamare put_docs' + (anonPut ? '' : ' (NON bloccato)'));
const noUid = await fails(async () => { await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '', false)`); try { await db.query(`select public.put_docs('[]'::jsonb)`); } finally { await db.exec('reset role'); } });
ok(/accesso richiesto/.test(noUid || ''), 'put_docs rifiuta chi non ha un utente nel token');

// ---- limiti
ok(/check/i.test(await fails(() => put(A, [{ id: 'x"><img', data: {}, u: now }])) || ''), 'un id con caratteri strani viene rifiutato');
ok(/check/i.test(await fails(() => put(A, [{ id: 'g_' + 'a'.repeat(65), data: {}, u: now }])) || ''), 'un id troppo lungo viene rifiutato');
ok(/check/i.test(await fails(() => put(A, [{ id: 'g_big', data: { t: 'x'.repeat(4100000) }, u: now }])) || ''), 'un documento da più di 4 MB viene rifiutato');
ok(/non valida/.test(await fails(() => put(A, Array.from({ length: 201 }, (_, i) => ({ id: 'g_' + i, data: {}, u: now })))) || ''), 'più di 200 documenti per chiamata vengono rifiutati');
ok(/orologio/.test(await fails(() => put(A, [{ id: 'g_fut', data: {}, u: now + 5 * 86400000 }])) || ''), 'una data di modifica troppo avanti nel futuro (orologio sbagliato) viene rifiutata');
ok(/non valida/.test(await fails(() => put(A, { id: 'g_1' })) || ''), 'un input che non è una lista viene rifiutato');
const total = (await rows(A)).length;
ok(total === 2, 'dopo i rifiuti non sono rimaste righe a metà (' + total + ' righe di A)');

// ---- elenco leggero (usato dall'app per capire cosa scaricare)
const meta = await as(A, async () => (await db.query('select id, u, deleted from public.docs order by id')).rows);
ok(meta.length === 2 && meta.every(m => typeof m.u !== 'undefined'), 'l\'elenco id/u/deleted si legge senza scaricare i dati');

await db.close();
console.log(failed ? `\n${failed} controlli falliti.` : '\nTutti i controlli dello schema superati.');
process.exit(failed ? 1 : 0);
