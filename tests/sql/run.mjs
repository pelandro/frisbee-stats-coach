// Prova dello schema SQL (docs/supabase/schema.sql) con un Postgres vero in-process (PGlite): regole di sicurezza per utente,
// scrittura "vince la modifica più recente", lapidi, limiti. Un piccolo finto schema `auth` imita quello di Supabase.
//   node tests/sql/run.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SCHEMA = fs.readFileSync(path.join(ROOT, 'docs/supabase/schema.sql'), 'utf8');
const ADMIN = fs.readFileSync(path.join(ROOT, 'docs/supabase/lettura-admin.sql'), 'utf8');
const PING = fs.readFileSync(path.join(ROOT, 'docs/supabase/attivita-settimanale.sql'), 'utf8');
let failed = 0; const ok = (c, m) => { if (!c) { failed++; console.log('✗ ' + m); } else console.log('✓ ' + m); };

const db = new PGlite();
await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create schema auth; create table auth.users (id uuid primary key, email text, last_sign_in_at timestamptz);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated; grant usage on schema public to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
`);
const A = '11111111-1111-1111-1111-111111111111', B = '22222222-2222-2222-2222-222222222222';
await db.exec(`insert into auth.users (id, email) values ('${A}', 'a@esempio.it'), ('${B}', 'b@esempio.it')`);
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

// ---- controllo della versione attesa (`base`): non si sovrascrive ciò che un altro dispositivo ha cambiato (documento a parte, tolto alla fine)
await put(A, [{ id: 'g_cas', data: { name: 'v1' }, u: now }]);
const cas = async () => (await rows(A)).find(x => x.id === 'g_cas');
r = await put(A, [{ id: 'g_cas', data: { name: 'base giusta' }, u: now + 5, base: now }]);
ok(r[0].ok === true && (await cas()).data.name === 'base giusta', 'con `base` uguale alla versione online la scrittura passa');
r = await put(A, [{ id: 'g_cas', data: { name: 'base vecchia' }, u: now + 100, base: now }]);
ok(r[0].ok === false && r[0].u === now + 5 && (await cas()).data.name === 'base giusta', 'con `base` diversa dalla versione online NON si scrive, anche se la nuova ha una data più alta (e si riceve la versione online)');
r = await put(A, [{ id: 'g_cas', data: { name: 'base zero' }, u: now + 100, base: 0 }]);
ok(r[0].ok === false && (await cas()).data.name === 'base giusta', 'base 0 («online non c\'è») non sovrascrive un documento che online esiste già');
r = await put(A, [{ id: 'g_cas2', data: { name: 'nuova' }, u: now, base: 0 }]);
ok(r[0].ok === true, 'base 0 su un documento che online non esiste: si scrive');
r = await put(A, [{ id: 'g_cas', data: { name: 'più vecchia' }, u: now + 5, base: now + 5 }]);
ok(r[0].ok === false, 'anche con `base` giusta, una versione non più alta di quella online non passa');
r = await put(A, [{ id: 'g_cas', data: { name: 'base null' }, u: now + 6, base: null }, { id: 'g_cas2', data: { name: 'senza base' }, u: now + 1 }, { id: 'g_cas', data: { name: 'base testo' }, u: now + 7, base: 'x' }]);
ok(r.every(x => x.ok) && (await cas()).data.name === 'base testo', 'senza `base` (o con `base` non numerica) vale la regola semplice, come prima');
r = await put(A, [{ id: 'g_cas', deleted: true, u: now + 9, base: now + 7 }, { id: 'g_cas2', deleted: true, u: now + 9, base: now + 2 }]);
ok(r[0].ok === true && r[1].ok === false && (await cas()).deleted === true, 'anche la lapide rispetta `base`: passa solo se online c\'è la versione che si conosceva');
await db.exec(`delete from public.docs where user_id = '${A}' and id in ('g_cas', 'g_cas2')`);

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

// ---- viste di lettura per il proprietario del progetto (docs/supabase/lettura-admin.sql)
await db.exec(ADMIN);
let adminAgain = true; try { await db.exec(ADMIN); } catch (e) { adminAgain = e.message; }
ok(adminAgain === true, 'lo script delle viste di lettura si può eseguire due volte senza errori' + (adminAgain === true ? '' : ': ' + adminAgain));
const t1 = now + 1000;
await put(A, [
  { id: 'roster', u: t1, data: { list: [{ id: 'p1', name: 'Anna', num: '7' }, { id: 'p2', name: 'Bruno', num: '3' }], ev: [{ id: 'e1', name: 'Torneo Test' }], tm: [{ id: 't1', name: 'Squadra Rossa' }], u: t1 } },
  { id: 'g_h1', u: t1, data: { id: 'h1', name: 'vs Torino', date: '20/10/2026', ev: 'e1', team: 't1', tend: 300000, points: [{ events: [{ t: 'pull' }, { t: 'goal' }] }, { events: [{ t: 'them' }] }, { events: [{ t: 'goal' }] }] } },
  { id: 'g_h2', u: t1, data: { id: 'h2', name: 'vs Milano', date: '21/10/2026', tend: null, points: [{ events: [{ t: 'goal' }] }] } }
]);
await put(B, [{ id: 'roster', u: t1, data: { list: [{ id: 'q1', name: 'Carla', num: '12' }], ev: [], tm: [], u: t1 } }]);
const adm = async sql => (await db.query(sql)).rows;   // senza `as`: ruolo del proprietario, come l'SQL Editor di Supabase
const ut = await adm(`select email, partite::int, eliminate::int from admin.utenti order by email`);
ok(JSON.stringify(ut) === JSON.stringify([{ email: 'a@esempio.it', partite: 3, eliminate: 0 }, { email: 'b@esempio.it', partite: 0, eliminate: 0 }]), 'admin.utenti: una riga per utente con il numero di partite (3 per A, 0 per B)');
const pa = await adm(`select partita, evento, squadra, punti_noi::int noi, punti_loro::int loro, mete, stato from admin.partite where email = 'a@esempio.it' order by partita`);
const h1 = pa.find(x => x.partita === 'vs Torino'), h2 = pa.find(x => x.partita === 'vs Milano');
ok(h1 && h1.noi === 2 && h1.loro === 1 && h1.mete === 3 && h1.stato === 'conclusa' && h1.evento === 'Torneo Test' && h1.squadra === 'Squadra Rossa', 'admin.partite: punteggio 2-1, 3 mete, conclusa, con nome dell\'evento e della squadra');
ok(h2 && h2.noi === 1 && h2.loro === 0 && h2.stato === 'in corso' && h2.evento === null, 'admin.partite: una partita in corso (1-0) senza evento né squadra');
ok(pa.length === 3 && pa.some(x => x.partita === 'risorta' && x.mete === 0), 'admin.partite: anche un documento senza mete non fa fallire la vista (3 partite per A)');
const gi = await adm(`select email, giocatore, maglia from admin.giocatori order by email, 1`);
ok(JSON.stringify(gi.map(x => x.email + ':' + x.giocatore + ':' + x.maglia)) === JSON.stringify(['a@esempio.it:Bruno:3', 'a@esempio.it:Anna:7', 'b@esempio.it:Carla:12']), 'admin.giocatori: giocatori di tutti gli utenti con la maglia, in ordine di numero');
for (const [who, uid] of [['un utente', A], ['senza accesso (anon)', null]]) {
  for (const v of ['utenti', 'partite', 'giocatori']) {
    const e = await fails(() => as(uid, () => db.query(`select * from admin.${v}`)));
    ok(/permission denied/i.test(e || ''), `${who} non può leggere admin.${v}` + (e ? '' : ' (NON bloccato)'));
  }
}
ok((await adm(`select count(*)::int n from pg_views where schemaname = 'public'`))[0].n === 0, 'nello schema public non ci sono viste (l\'API le esporrebbe)');

// ---- funzione ping (docs/supabase/attivita-settimanale.sql): serve al controllo settimanale che tiene attivo il progetto
await db.exec(PING);
let pingAgain = true; try { await db.exec(PING); } catch (e) { pingAgain = e.message; }
ok(pingAgain === true, 'lo script della funzione ping si può eseguire due volte senza errori' + (pingAgain === true ? '' : ': ' + pingAgain));
for (const [who, uid] of [['senza accesso (anon)', null], ['un utente', A]]) {
  const v = await fails(async () => { const r = await as(uid, () => db.query('select public.ping() p')); if (r.rows[0].p !== 1) throw new Error('valore ' + r.rows[0].p); });
  ok(v === null, `${who} può chiamare ping() e riceve 1` + (v ? ': ' + v : ''));
}
const pingFn = (await adm(`select p.prosecdef, p.provolatile from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ping'`))[0];
ok(pingFn && pingFn.prosecdef === false && pingFn.provolatile === 's', 'ping() non ha permessi del proprietario (security invoker) ed è di sola lettura (stable): non può leggere né scrivere dati');
const anonStill = await fails(() => as(null, () => db.query('select * from public.docs')));
ok(/permission denied/i.test(anonStill || ''), 'dopo aver creato ping(), senza accesso (anon) i dati restano illeggibili');

await db.close();
console.log(failed ? `\n${failed} controlli falliti.` : '\nTutti i controlli dello schema superati.');
process.exit(failed ? 1 : 0);
