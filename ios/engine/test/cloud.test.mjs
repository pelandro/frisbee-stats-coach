// iCloud: il motore della PWA parla con un indirizzo interno e a rispondere è il nativo (qui: il servizio finto,
// con le stesse regole di scrittura «solo se online c'è ancora la versione che conoscevo»). Dati inventati.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngine, T0 } from './harness.mjs';
import { FakeSupabase } from '../../../tests/helpers/fake-supabase.mjs';

process.env.TZ = 'Europe/Rome';
const addPlayers = async (h, names) => { await h.act('tab', 'team'); for (const n of names) { await h.set('#np', n); await h.act('add'); } };

function icloud() {
  const fake = new FakeSupabase();
  fake.access.set('icloud', { uid: 'apple-1', exp: Infinity });
  const onFetch = async e => {
    const url = new URL(e.url);
    assert.equal(url.host, 'icloud.ultimate.invalid');
    const r = await fake.handle(e.method, url.pathname + url.search, { token: 'icloud', body: e.body ? JSON.parse(e.body) : undefined });
    return { status: r.status, body: JSON.stringify(r.json) };
  };
  return { fake, onFetch };
}
const device = async (server, user = 'apple-1', opts = {}) => {
  const h = await createEngine(Object.assign({ cloud: { user }, onFetch: server.onFetch }, opts));
  await h.tick(4000);
  return h;
};
const names = async h => (await h.state()).roster.map(p => p.name).sort();
const resync = async h => { h.call('visibility', { state: 'hidden' }); h.call('visibility', { state: 'active' }); await h.drain(); await h.tick(3000); };
const texts = value => JSON.stringify(value);

test('due dispositivi: i dati passano da soli, senza accesso e senza domande', async () => {
  const server = icloud();
  const phone = await device(server);
  await addPlayers(phone, ['Anna', 'Bruno']);
  await phone.tick(2000);
  const pad = await device(server, 'apple-1', { fixed: T0 + 60000 });
  assert.deepEqual(await names(pad), ['Anna', 'Bruno']);
  await addPlayers(pad, ['Carla']);
  await pad.tick(2000);
  await resync(phone);
  assert.deepEqual(await names(phone), ['Anna', 'Bruno', 'Carla']);
  assert.deepEqual(phone.errors.concat(pad.errors), []);
  assert.equal(phone.call('view').modal, null);
  assert.equal(pad.call('view').modal, null);
});

test('due dispositivi che avevano già dati diversi: si uniscono, non vince una parte sola', async () => {
  const server = icloud();
  const phone = await createEngine();
  await addPlayers(phone, ['Anna']);
  const pad = await createEngine({ fixed: T0 + 60000 });
  await addPlayers(pad, ['Bruno']);
  const phone2 = await device(server, 'apple-1', { store: phone.store });
  const pad2 = await device(server, 'apple-1', { store: pad.store, fixed: T0 + 120000 });
  await pad2.tick(3000);
  await resync(phone2);
  assert.deepEqual(await names(pad2), ['Anna', 'Bruno']);
  assert.deepEqual(await names(phone2), ['Anna', 'Bruno']);
});

test('account Apple cambiato: niente si mescola senza una scelta', async () => {
  const first = icloud();
  const a = await device(first);
  await addPlayers(a, ['Anna']);
  await a.tick(2000);
  const second = icloud();
  const b = await device(second, 'apple-2', { store: a.store, fixed: T0 + 60000 });
  assert.equal(second.fake.calls(/put_docs/).length, 0, 'niente inviato al nuovo account prima della scelta');
  const view = b.call('view');
  assert.ok(view.modal, 'viene chiesto cosa fare');
  assert.match(texts(view.modal), /di un altro account Apple/);
  assert.doesNotMatch(texts(view.modal), /online|Supabase/i);
});

test('con iCloud non ci sono accessi né account: i testi parlano di iCloud e i nomi scritti dall\'utente non cambiano', async () => {
  const h = await device(icloud());
  await addPlayers(h, ['Mister online']);
  await h.tick(2000);
  await h.act('tab', 'set');
  const view = h.call('view'), all = texts(view.blocks);
  assert.doesNotMatch(all, /"syin"|"syout"|Accedi|Supabase|Salvataggio online/);
  assert.match(all, /iCloud/);
  await h.act('tab', 'team');
  assert.match(texts(h.call('view')), /Mister online/);
});

test('senza iCloud (non attivo sul dispositivo) l\'app resta solo locale, senza richieste', async () => {
  const h = await createEngine();
  await addPlayers(h, ['Anna']);
  await h.tick(4000);
  assert.deepEqual(h.requests, []);
  await h.act('tab', 'set');
  assert.doesNotMatch(texts(h.call('view').blocks), /Accedi|Supabase/);
});

test('iCloud che si spegne e si riaccende: i dati restano e le modifiche fatte nel frattempo arrivano', async () => {
  const server = icloud();
  const phone = await device(server);
  await addPlayers(phone, ['Anna']);
  await phone.tick(2000);
  const off = await createEngine({ store: phone.store, fixed: T0 + 60000 });
  await addPlayers(off, ['Bruno']);
  await off.tick(4000);
  assert.deepEqual(off.requests, [], 'senza iCloud nessuna richiesta');
  assert.deepEqual(off.errors, []);
  await device(server, 'apple-1', { store: phone.store, fixed: T0 + 120000 });
  const pad = await device(server, 'apple-1', { fixed: T0 + 180000 });
  assert.deepEqual(await names(pad), ['Anna', 'Bruno']);
});

test('la partita in corso viene descritta per il blocco schermo; a partita chiusa o vecchia no', async () => {
  const h = await createEngine();
  await addPlayers(h, ['Anna', 'Bruno', 'Carla', 'Dario', 'Elena', 'Fabio', 'Giulia']);
  await h.act('tab', 'home'); await h.act('newg'); await h.act('nfm', 'grass'); await h.act('nff', 'O'); await h.act('nfc');
  assert.equal(h.call('view').activity, null, 'partita solo preparata');
  for (const id of await h.ids()) await h.act('tog', id);
  await h.act('start');
  const a = h.call('view').activity;
  assert.deepEqual([a.us, a.them, a.status, a.possession], [0, 0, 'Meta 1 · Attacco', 'Disco nostro']);
  assert.deepEqual([a.side, a.attack, a.cap, a.last, a.timeoutEnd], ['us', true, 15, null, null], 'i colori del blocco schermo');
  const [who, mate] = (await h.state()).games[0].cur.players;
  await h.act('goal'); let v = h.call('view');
  assert.deepEqual([v.modal.tag.kind, /1 di 2/.test(v.modal.tag.text)], ['goal', true], 'nel foglio si legge che cosa si registra');
  await h.act('pick', who); v = h.call('view'); assert.match(v.modal.tag.text, /2 di 2/);
  await h.act('pick', mate); v = h.call('view');
  assert.deepEqual([v.activity.us, v.activity.side, v.activity.attack, v.activity.status], [1, 'line', null, 'Meta 2']);
  assert.match(v.activity.last, /^Goal/); assert.equal(v.live.setup.guide.type, 'D', 'dopo il goal si riparte in difesa');
  assert.deepEqual(v.live.setup.guide.slots.map(s => [s.n, s.of]), [[0, 7]]);
  await h.act('back');
  assert.equal(h.call('view').activity.id, a.id, 'resta anche uscendo dalla partita');
  h.setTime(T0 + 9 * 3600e3);
  assert.equal(h.call('view').activity, null, 'dimenticata aperta da ore: non riappare');
});

test('in difesa la meta si presenta come difesa (nell\'app e sul blocco schermo)', async () => {
  const h = await createEngine();
  await addPlayers(h, ['Anna', 'Bruno', 'Carla', 'Dario', 'Elena', 'Fabio', 'Giulia']);
  await h.act('tab', 'home'); await h.act('newg'); await h.act('nfm', 'grass'); await h.act('nfc'); await h.act('typ', 'D');
  for (const id of await h.ids()) await h.act('tog', id);
  await h.act('start');
  const v = h.call('view');
  assert.match(v.live.point.type, /Difesa/);
  assert.equal(v.activity.status, 'Meta 1 · Difesa');
  assert.equal(v.activity.possession, 'Pull'); assert.equal(v.activity.side, 'pull'); assert.equal(v.activity.attack, false);
});

test('unione non riuscita a metà: nessuna domanda bloccata, si riprova al giro dopo', async () => {
  const server = icloud();
  const phone = await device(server);
  await addPlayers(phone, ['Anna']);
  await phone.tick(2000);
  const pad = await createEngine({ fixed: T0 + 60000 });
  await addPlayers(pad, ['Bruno']);
  let reads = 0, broken = true;
  const flaky = async e => (broken && /data&id=in/.test(e.url) && ++reads >= 2 ? { status: 500, body: '{}' } : server.onFetch(e));
  const b = await createEngine({ store: pad.store, cloud: { user: 'apple-1' }, onFetch: flaky, fixed: T0 + 120000 });
  await b.tick(4000);
  assert.ok(reads >= 2, 'il guasto è capitato durante l\'unione');
  assert.ok(!(await names(b)).includes('Anna'), 'niente unito a metà');
  assert.equal(b.call('view').modal, null);
  broken = false;
  await resync(b);
  assert.deepEqual(await names(b), ['Anna', 'Bruno']);
});

test('con due partite in corso il blocco schermo segue quella che si sta usando', async () => {
  const h = await createEngine();
  await addPlayers(h, ['Anna', 'Bruno', 'Carla', 'Dario', 'Elena', 'Fabio', 'Giulia']);
  const play = async () => {
    await h.act('tab', 'home'); await h.act('newg'); await h.act('nfm', 'grass'); await h.act('nfc'); await h.act('typ', 'O');
    for (const id of await h.ids()) await h.act('tog', id);
    await h.act('start');
    return (await h.state()).gid;
  };
  const first = await play();
  await h.act('back');
  h.setTime(T0 + 3600e3);
  const second = await play();
  await h.act('back');
  assert.equal(h.call('view').activity.id, second);
  await h.act('opg', first);
  assert.equal(h.call('view').activity.id, first, 'quella aperta');
  h.setTime(T0 + 2 * 3600e3);
  await h.act('tmo', 'us');   // un'azione che si salva subito
  await h.act('back');
  assert.equal(h.call('view').activity.id, first, 'quella toccata per ultima');
});
