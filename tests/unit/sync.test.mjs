// Sincronizzazione online (solo app), provata con un servizio FINTO (tests/helpers/fake-supabase.mjs): due dispositivi, rete che cade,
// sessioni che scadono, eliminazioni, conflitti, primo collegamento, dati ostili dal servizio.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { FakeSupabase } from '../helpers/fake-supabase.mjs';
import { makeRoster, genGame, gid, BASE_TS } from '../fixtures/builders.mjs';
import { toAvanzata } from '../fixtures/avanzata.mjs';

const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const CFG = { FSC_SYNC: { url: 'https://fake.supabase.co', key: 'anon-pubblica' } };
const roster = makeRoster(8);
const mkGame = (k, extra = {}) => Object.assign(genGame({ id: gid(k), name: 'vs ' + k, roster, date: '20/10/2026', startTs: BASE_TS - k * 86400000, seed: 20 + k, nPoints: 6 }), { u: 1000 + k }, extra);
const G = k => `S.games.find(g=>g.id==='${gid(k)}')`;
const mkState = (n, o = {}) => Object.assign({ roster, games: Array.from({ length: n }, (_, i) => mkGame(i + 1)), events: [], teams: [], tmv: 1, schema: 3, ru: 1000 }, o);

// un "dispositivo": l'app con il suo archivio, collegata al servizio finto; setTimeout in coda (si esegue solo ciò che il test decide)
function device(fake, { state = null, auth = false, email = 'anna@esempio.it' } = {}) {
  const app = loadApp({ state, globals: Object.assign({}, CFG), storageThrows: false });
  app.sb.__fake = fake; app.sb.__q = [];
  app.sb.__net = async (m, p, o = {}) => { try { return await fake.handle(m, p, o); } catch (e) { if (e.fakeNet) throw app.ev('syErr(0,null,true)'); throw e; } };
  app.sb.__now = () => fake.t;
  app.ev('SYNET=__net; Date.now=__now; render=()=>{}; renderKeep=()=>{}; setTimeout=(f,ms)=>{__q.push([f,ms]);return __q.length}');
  const d = {
    app, fake, email,
    async login() { app.ev('SHEET=null'); fake.pw.has(email) || fake.addUser(email, 'password-di-prova-lunga'); await app.ev(`syLoginPw(${JSON.stringify(email)}, 'password-di-prova-lunga')`); },
    // accesso + primo giro; se l'app chiede come collegare i dati di questo telefono, si sceglie (di base «collega/unisci») e si risincronizza
    async join(choice = 'link') {
      await d.login(); await d.sync();
      if (app.ev('SY.ask')) { await app.ev(choice === 'link' ? 'syLinkMerge()' : 'syLinkNew()'); await d.sync(); }
    },
    async sync(mode = 'full') { await app.ev(`syncNow(${JSON.stringify(mode)})`); await d.flush(); },
    async flush() { for (let i = 0; i < 6; i++) { const q = app.sb.__q.filter(x => x[1] <= 100); app.sb.__q = app.sb.__q.filter(x => x[1] > 100); if (!q.length) break; for (const [f] of q) await f(); } },
    S: () => app.S(), ev: c => app.ev(c),
    edit(code) { fake.advance(1000); app.ev(code); app.ev('save()'); },
    pending: () => app.ev('syPending().length'),
    ids: () => app.S().games.map(g => g.id)
  };
  return d;
}

// due dispositivi dello stesso account già allineati (A con n partite, B le ha scaricate)
async function pair(n = 2) { const fake = new FakeSupabase(), a = device(fake, { state: mkState(n) }); await a.join(); const b = device(fake); await b.join(); return { fake, a, b }; }
const conf = d => JSON.parse(d.ev('JSON.stringify(SY.conf)'));

test('senza configurazione la sincronizzazione è spenta e la card non dice nulla di online', APP_ONLY, () => {
  const app = loadApp({ state: mkState(1) });
  assert.equal(app.ev('syOn()'), false); assert.equal(app.ev('syIn()'), false); assert.doesNotMatch(app.ev('saveCard()'), /Accedi|Account|Online:/);
  app.ev('schedSync()'); assert.equal(app.ev('cloud'), 'off');
  const bad = loadApp({ globals: { FSC_SYNC: { url: 'http://non-sicuro.example', key: 'x' } } }); assert.equal(bad.ev('syOn()'), false);   // solo https
});

test('accesso: email e password, errori comprensibili, sessione salvata e riletta', APP_ONLY, async () => {
  const fake = new FakeSupabase(), d = device(fake);
  assert.equal(d.ev('syOn()'), true); assert.equal(d.ev('syIn()'), false);
  assert.match(d.ev('saveCard()'), /Accedi per ritrovare i dati anche sugli altri dispositivi/); assert.match(d.ev('saveCard()'), /data-a="syin"/);
  fake.addUser('anna@esempio.it', 'una-password-lunga');
  await assert.rejects(d.ev("syLoginPw('anna@esempio.it','sbagliata')"), e => /email o password errate/.test(e.msg));
  fake.pwLimit = true; await assert.rejects(d.ev("syLoginPw('anna@esempio.it','una-password-lunga')"), e => /troppi tentativi/.test(e.msg)); fake.pwLimit = false;
  await d.ev("syLoginPw('anna@esempio.it','una-password-lunga')");
  assert.equal(d.ev('syIn()'), true); assert.equal(d.ev('SY.email'), 'anna@esempio.it');
  assert.ok(JSON.parse(d.app.store.get('ult-auth')).refresh_token);
  // riavvio: la sessione si rilegge
  const again = loadApp({ globals: Object.assign({}, CFG), preStore: { 'ult-auth': d.app.store.get('ult-auth'), 'ult-sync': d.app.store.get('ult-sync') || '' } });
  assert.equal(again.ev('syIn()'), true); assert.equal(again.ev('SY.email'), 'anna@esempio.it');
  assert.match(d.ev('saveCard()'), /anna@esempio.it<\/b><\/span><span class="mu">attivo/); assert.match(d.ev('saveCard()'), /data-a="syout"/);
});

test('piano: scaricare / inviare / già allineati / conflitto, con lapidi e versioni note', APP_ONLY, () => {
  const app = loadApp(); const P = (L, R, K) => app.call('syPlan', L, R, K);
  const o = (u, del = false) => ({ u, del }), E = [];
  // senza storia in comune (primo collegamento, nessuna versione nota): vale la più recente
  assert.deepEqual(P({ a: o(5) }, {}), { pull: [], push: ['a'], same: [], conf: E });                            // online non c'è
  assert.deepEqual(P({}, { a: o(5) }), { pull: ['a'], push: [], same: [], conf: E });                            // qui non c'è
  assert.deepEqual(P({ a: o(5) }, { a: o(9) }), { pull: ['a'], push: [], same: [], conf: E });                   // online più recente
  assert.deepEqual(P({ a: o(9) }, { a: o(5) }), { pull: [], push: ['a'], same: [], conf: E });                   // qui più recente
  assert.deepEqual(P({ a: o(5) }, { a: o(5) }), { pull: [], push: [], same: ['a'], conf: E });
  assert.deepEqual(P({ a: o(5, true) }, {}), { pull: [], push: [], same: [], conf: E });                         // lapide per ciò che online non esiste: niente
  assert.deepEqual(P({}, { a: o(5, true) }), { pull: [], push: [], same: [], conf: E });                         // eliminata online, qui non c'è: niente
  assert.deepEqual(P({ a: o(9, true) }, { a: o(5) }), { pull: [], push: ['a'], same: [], conf: E });             // eliminata qui dopo l'ultima versione online: si invia la lapide
  assert.deepEqual(P({ a: o(5, true) }, { a: o(9) }), { pull: ['a'], push: [], same: [], conf: E });             // modificata online dopo l'eliminazione: resta
  assert.deepEqual(P({ a: o(5) }, { a: o(9, true) }), { pull: ['a'], push: [], same: [], conf: E });             // eliminata online dopo l'ultima modifica qui: si elimina
  assert.deepEqual(P({ a: o(9) }, { a: o(5, true) }), { pull: [], push: ['a'], same: [], conf: E });             // modificata qui dopo l'eliminazione online: risorge
  // con la versione nota (k = 5): conta CHI ha cambiato dopo l'allineamento
  const K = { a: 5 };
  assert.deepEqual(P({ a: o(5) }, { a: o(5) }, K), { pull: [], push: [], same: ['a'], conf: E });                // nessuno ha cambiato
  assert.deepEqual(P({ a: o(7) }, { a: o(5) }, K), { pull: [], push: ['a'], same: [], conf: E });                // ha cambiato solo questo dispositivo
  assert.deepEqual(P({ a: o(5) }, { a: o(9) }, K), { pull: ['a'], push: [], same: [], conf: E });                // ha cambiato solo l'altro
  assert.deepEqual(P({ a: o(7) }, { a: o(9) }, K), { pull: [], push: [], same: [], conf: ['a'] });               // hanno cambiato entrambi: conflitto (anche se online ha la data più recente)
  assert.deepEqual(P({ a: o(9) }, { a: o(7) }, K), { pull: [], push: [], same: [], conf: ['a'] });               // …e anche al contrario: la data non decide
  assert.deepEqual(P({ a: o(7) }, { a: o(7) }, K), { pull: [], push: [], same: [], conf: ['a'] });               // stessa versione per caso: si confrontano i contenuti
  assert.deepEqual(P({ a: o(7, true) }, { a: o(9) }, K), { pull: [], push: [], same: [], conf: ['a'] });         // eliminata qui, modificata online
  assert.deepEqual(P({ a: o(7) }, { a: o(9, true) }, K), { pull: [], push: [], same: [], conf: ['a'] });         // modificata qui, eliminata online
  assert.deepEqual(P({ a: o(7, true) }, { a: o(9, true) }, K), { pull: [], push: [], same: ['a'], conf: E });     // eliminata da entrambi: va bene così
});

test('primo dispositivo: invia tutto; secondo dispositivo vuoto: scarica tutto, senza chiedere nulla', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(3, { events: [{ id: 'e1', name: 'Torneo' }], teams: [{ id: 't1', name: 'Open', mem: ['p1'], nums: {} }] }) });
  await a.join();
  assert.equal(a.ev('cloud'), 'ok'); assert.equal(a.ev('SY.linked'), true); assert.equal(a.pending(), 0);
  assert.deepEqual([...fake.userDocs('anna@esempio.it').keys()].sort(), ['g_' + gid(1), 'g_' + gid(2), 'g_' + gid(3), 'roster'].sort());
  assert.equal(fake.userDocs('anna@esempio.it').get('roster').data.list.length, 8);
  assert.equal(a.app.ev('SHEET'), null);
  const b = device(fake); await b.join();
  assert.equal(b.ev('SHEET'), null); assert.equal(b.ev('SY.ask'), null); assert.equal(b.ev('cloud'), 'ok');
  assert.deepEqual(b.ids().sort(), a.ids().sort()); assert.equal(b.S().roster.length, 8); assert.equal(b.S().events.length, 1); assert.equal(b.S().teams[0].name, 'Open');
  assert.deepEqual(b.S().games.map(g => g.u).sort(), a.S().games.map(g => g.u).sort());
  assert.equal(b.pending(), 0);
  const puts = fake.calls(/put_docs/).length; await b.sync(); assert.equal(fake.calls(/put_docs/).length, puts);   // nessun va-e-vieni: scaricato ≠ modificato
  assert.match(b.S().games.map(g => g.name).join(), /vs 1/);
});

test('partita avanzata: passaggi, coordinate, id e tempi viaggiano online intatti; una modifica a un passaggio arriva sull\'altro dispositivo; nessun duplicato', APP_ONLY, async () => {
  const adv = Object.assign(toAvanzata(mkGame(1), { seed: 3, kmin: 1, kspan: 5 }), { u: 2000 });
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(2, { games: [adv, mkGame(2)] }) }); await a.join();
  const doc = fake.userDocs('anna@esempio.it').get('g_' + adv.id);
  const sent = JSON.parse(JSON.stringify(doc.data)); assert.equal(sent.sch, 3); delete sent.sch;   // l'unica aggiunta è `sch`, lo schema di chi scrive (serve alle versioni più vecchie per non sovrascrivere)
  assert.deepEqual(sent, adv);   // il servizio riceve la partita com'è: nessun campo avanzato perso (né aggiunto)
  const b = device(fake); await b.join();
  const got = b.S().games.find(g => g.id === adv.id); assert.deepEqual(got, adv);
  assert.equal(b.pending(), 0); const puts = fake.calls(/put_docs/).length; await b.sync(); assert.equal(fake.calls(/put_docs/).length, puts);   // scaricare non è modificare
  // correggo un ricevitore sul dispositivo A: arriva su B senza duplicare nulla
  a.edit(`(()=>{const g=S.games.find(x=>x.id===${JSON.stringify(adv.id)});const e=g.points[0].events.find(x=>x.t==='ps');e.r='p8';g.u=Date.now()})()`);
  await a.sync(); await b.sync();
  const after = b.S().games.find(g => g.id === adv.id), ev0 = after.points[0].events.find(x => x.t === 'ps');
  assert.equal(ev0.r, 'p8'); assert.equal(b.S().games.length, 2); assert.equal(after.points[0].events.length, adv.points[0].events.length);
});

test('una modifica fatta su un dispositivo arriva sull\'altro (e solo quella)', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(3) }); await a.join();
  const b = device(fake); await b.join();
  b.edit(`S.games.find(g=>g.id==='${gid(2)}').name='Rinominata su B'`);
  assert.equal(b.pending(), 1); await b.sync('push'); assert.equal(b.pending(), 0);
  assert.equal(fake.calls(/put_docs/).at(-1).body.p_docs.length, 1);                                         // inviata solo la partita cambiata
  await a.sync(); assert.equal(a.S().games.find(g => g.id === gid(2)).name, 'Rinominata su B');
  b.edit("S.roster.push({id:'nuovo',name:'Nuovo'})"); await b.sync('push'); await a.sync();
  assert.equal(a.S().roster.length, 9);
});

test('le eliminazioni si propagano e la partita non risorge', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(3) }); await a.join();
  const b = device(fake); await b.join();
  a.edit(`S.games=S.games.filter(g=>g.id!=='${gid(2)}');(S.dels=S.dels||[]).push('${gid(2)}')`);
  assert.equal(a.pending(), 1); await a.sync('push'); assert.equal(a.pending(), 0);
  const tomb = fake.userDocs('anna@esempio.it').get('g_' + gid(2)); assert.equal(tomb.deleted, true); assert.equal(tomb.data, null);
  await b.sync(); assert.equal(b.ids().includes(gid(2)), false); assert.ok(b.S().dels.includes(gid(2)));
  await b.sync(); await a.sync(); assert.equal(a.ids().includes(gid(2)), false); assert.equal(b.ids().includes(gid(2)), false);   // nessuna resurrezione
  assert.equal(b.pending(), 0);
});

test('eliminata su un dispositivo e modificata sull\'altro: è un conflitto, non vince in silenzio nessuno dei due', APP_ONLY, async () => {
  const { fake, a, b } = await pair(); const doc = () => fake.userDocs('anna@esempio.it').get('g_' + gid(1));
  a.edit(`S.games=S.games.filter(g=>g.id!=='${gid(1)}');(S.dels=S.dels||[]).push('${gid(1)}')`); await a.sync('push');   // A elimina
  b.edit(`${G(1)}.name='Ritoccata dopo'`);                                                                          // B (offline, non sa) la modifica
  await b.sync();
  assert.equal(doc().deleted, true);                                                                                 // niente è stato sovrascritto
  const c = conf(b); assert.equal(c.length, 1); assert.equal(c[0].l.del, false); assert.equal(c[0].r.del, true); assert.equal(b.S().games.find(g => g.id === gid(1)).name, 'Ritoccata dopo');
  b.ev("SHEET={k:'syconf'}"); const h = b.ev('sheetHtml()'); assert.match(h, /Partita eliminata e modificata/); assert.match(h, /Tieni la mia/); assert.match(h, /Elimina anche qui/);
  assert.equal(await b.ev(`syResolve('g_${gid(1)}','mine')`), 'ok'); await b.sync();                                // «Tieni la mia»: torna online
  assert.equal(doc().deleted, false); assert.equal(doc().data.name, 'Ritoccata dopo'); assert.equal(b.ev('SY.conf.length'), 0); assert.equal(b.pending(), 0);
  await a.sync(); assert.equal(a.S().games.find(g => g.id === gid(1)).name, 'Ritoccata dopo'); assert.equal(a.S().dels.includes(gid(1)), false);   // ed è tornata anche su A
});

test('eliminata online e modificata qui: «Elimina anche qui» toglie la partita (con copia di sicurezza); più conflitti: il foglio li conta', APP_ONLY, async () => {
  const { fake, a, b } = await pair(3); const doc = id => fake.userDocs('anna@esempio.it').get('g_' + gid(id));
  a.edit(`S.games=S.games.filter(g=>g.id!=='${gid(1)}');(S.dels=S.dels||[]).push('${gid(1)}')`); await a.sync('push');
  b.edit(`${G(1)}.name='Ritoccata dopo'`); await b.sync();
  assert.equal(await b.ev(`syResolve('g_${gid(1)}','theirs')`), 'ok'); await b.sync();
  assert.equal(b.ids().includes(gid(1)), false); assert.ok(b.S().dels.includes(gid(1))); assert.equal(doc(1).deleted, true); assert.equal(b.ev('SY.conf.length'), 0);
  assert.equal(JSON.parse(b.app.store.get('ult-stats2.presync')).games.find(g => g.id === gid(1)).name, 'Ritoccata dopo');   // la sua versione resta nella copia
  // due conflitti insieme
  b.edit(`${G(2)}.name='2 B'`); a.edit(`${G(2)}.name='2 A'`); b.edit(`${G(3)}.name='3 B'`); a.edit(`${G(3)}.name='3 A'`); await a.sync('push'); await b.sync();
  assert.equal(b.ev('SY.conf.length'), 2); b.ev("SHEET={k:'syconf'}"); const h = b.ev('sheetHtml()'); assert.match(h, /1 di 2/); assert.match(h, /data-a="syresall"/);
});

test('conflitto: due dispositivi modificano la stessa partita; niente viene sovrascritto finché non si sceglie; «Tieni entrambe» non perde nulla', APP_ONLY, async () => {
  const { fake, a, b } = await pair(); const doc = () => fake.userDocs('anna@esempio.it').get('g_' + gid(1));
  b.edit(`${G(1)}.name='Versione B (offline)'`);
  a.edit(`${G(1)}.name='Versione A'`); await a.sync('push');
  const puts = fake.calls(/put_docs/).length;
  await b.sync('push');                                                  // B invia: online è cambiato dopo l'ultimo allineamento → non si scrive, il giro completo confronta
  assert.equal(fake.calls(/put_docs/).length, puts); assert.equal(doc().data.name, 'Versione A');
  assert.equal(b.S().games.find(g => g.id === gid(1)).name, 'Versione B (offline)'); assert.equal(b.pending(), 1);   // la modifica di B è ancora lì
  const c = conf(b); assert.equal(c.length, 1); assert.equal(c[0].id, 'g_' + gid(1)); assert.equal(c[0].kind, 'game');
  assert.equal(c[0].l.info.name, 'Versione B (offline)'); assert.equal(c[0].r.info.name, 'Versione A'); assert.equal(c[0].l.info.points, 6); assert.equal(c[0].r.info.points, 6);
  // avvisi e foglio: solo numeri e scelte
  assert.match(b.ev('syConfNote()'), /1 elemento modificato su due dispositivi/); assert.match(b.ev('saveCard()'), /data-a="syconf"/); assert.match(b.ev('homeX()'), /data-a="syconf"/);
  b.ev("SHEET={k:'syconf'}"); const h = b.ev('sheetHtml()');
  assert.match(h, /Partita modificata su due dispositivi/); assert.match(h, /Questo dispositivo<\/b> · modificata/); assert.match(h, /6 mete · \d+–\d+/); assert.match(h, /data-a="syres" data-v="both"/); assert.match(h, /data-a="syres" data-v="mine"/); assert.match(h, /data-a="syres" data-v="theirs"/);
  const light = fake.calls(/select=id,u,deleted&id=in/).length;
  await b.sync(); await b.sync('push'); assert.equal(b.ev('SY.conf.length'), 1); assert.equal(fake.calls(/put_docs/).length, puts);        // nuovi giri: il conflitto resta, nessuna scrittura
  assert.equal(fake.calls(/select=id,u,deleted&id=in/).length, light);                                                           // e nemmeno richieste inutili per quel documento
  b.edit(`${G(2)}.name='altra partita'`); await b.sync('push');                                                                   // le altre partite continuano a partire
  assert.equal(fake.calls(/put_docs/).at(-1).body.p_docs.map(d => d.id).join(), 'g_' + gid(2)); assert.equal(doc().data.name, 'Versione A');
  // «Tieni entrambe»: la mia resta, quella online diventa una partita a parte
  assert.equal(await b.ev(`syResolve('g_${gid(1)}','both')`), 'ok'); await b.sync();
  assert.equal(b.ev('SY.conf.length'), 0); assert.equal(b.pending(), 0);
  assert.equal(b.S().games.length, 3); assert.equal(b.S().games.find(g => g.id === gid(1)).name, 'Versione B (offline)'); assert.ok(b.S().games.some(g => g.name === 'Versione A (versione online)'));
  assert.equal(doc().data.name, 'Versione B (offline)'); assert.equal(fake.userDocs('anna@esempio.it').size, 4);               // roster + 3 partite
  await a.sync(); assert.equal(a.S().games.length, 3); assert.equal(a.S().games.find(g => g.id === gid(1)).name, 'Versione B (offline)'); assert.equal(a.pending(), 0);
  assert.ok(b.app.store.get('ult-stats2.presync'));                                                                                // copia di sicurezza prima di scegliere
});

test('conflitto: «Tieni quella di questo telefono» sostituisce l\'online; «Usa quella online» sostituisce la locale (con copia di sicurezza)', APP_ONLY, async () => {
  for (const choice of ['mine', 'theirs']) {
    const { fake, a, b } = await pair(); const doc = () => fake.userDocs('anna@esempio.it').get('g_' + gid(1));
    b.edit(`${G(1)}.name='Versione B'`); a.edit(`${G(1)}.name='Versione A'`); await a.sync('push'); await b.sync();
    assert.equal(b.ev('SY.conf.length'), 1);
    assert.equal(await b.ev(`syResolve('g_${gid(1)}','${choice}')`), 'ok'); await b.sync(); await a.sync();
    const want = choice === 'mine' ? 'Versione B' : 'Versione A';
    assert.equal(doc().data.name, want); assert.equal(a.S().games.find(g => g.id === gid(1)).name, want); assert.equal(b.S().games.find(g => g.id === gid(1)).name, want);
    assert.equal(b.ev('SY.conf.length'), 0); assert.equal(a.pending(), 0); assert.equal(b.pending(), 0);
    assert.equal(JSON.parse(b.app.store.get('ult-stats2.presync')).games.find(g => g.id === gid(1)).name, 'Versione B');         // la locale è salva in ogni caso
  }
});

test('conflitto: se online cambia ancora mentre si sceglie, non si applica la scelta alla cieca ma si ricontrolla', APP_ONLY, async () => {
  const { fake, a, b } = await pair();
  b.edit(`${G(1)}.name='Versione B'`); a.edit(`${G(1)}.name='Versione A'`); await a.sync('push'); await b.sync();
  a.edit(`${G(1)}.name='Versione A2'`); await a.sync('push');                                     // l'altro dispositivo cambia di nuovo
  assert.equal(await b.ev(`syResolve('g_${gid(1)}','mine')`), 'changed');
  assert.equal(fake.userDocs('anna@esempio.it').get('g_' + gid(1)).data.name, 'Versione A2');       // niente sovrascritto
  await b.sync(); const c = conf(b); assert.equal(c.length, 1); assert.equal(c[0].r.info.name, 'Versione A2');   // il giro successivo lo ripropone con i dati nuovi
});

test('stessa modifica fatta su entrambi i dispositivi: nessun conflitto, si allineano da soli', APP_ONLY, async () => {
  const { fake, a, b } = await pair();
  b.edit(`${G(1)}.name='Uguale'`); a.edit(`${G(1)}.name='Uguale'`); await a.sync('push'); await b.sync();
  assert.equal(b.ev('SY.conf.length'), 0); assert.equal(b.pending(), 0); assert.equal(fake.userDocs('anna@esempio.it').get('g_' + gid(1)).data.name, 'Uguale');
  const puts = fake.calls(/put_docs/).length; await b.sync(); await a.sync(); assert.equal(fake.calls(/put_docs/).length, puts);
});

test('rosa e eventi cambiati su entrambi i dispositivi: conflitto con «Unisci» (nessuno si perde)', APP_ONLY, async () => {
  const { fake, a, b } = await pair();
  a.edit("S.roster.push({id:'xa',name:'Da A'})"); b.edit("S.roster.push({id:'xb',name:'Da B'})"); await a.sync('push'); await b.sync();
  const c = conf(b); assert.equal(c.length, 1); assert.equal(c[0].kind, 'roster'); assert.equal(c[0].l.info.players, 9); assert.equal(c[0].r.info.players, 9);
  b.ev("SHEET={k:'syconf'}"); const h = b.ev('sheetHtml()'); assert.match(h, /Rosa ed eventi in conflitto/); assert.match(h, /data-v="merge"/); assert.match(h, /9 giocatori/); assert.match(h, /solo qui: Da B/); assert.match(h, /solo online: Da A/);
  assert.equal(await b.ev("syResolve('roster','merge')"), 'ok'); await b.sync(); await a.sync();
  for (const d of [a, b]) assert.deepEqual(d.S().roster.map(p => p.id).filter(id => /^x/.test(id)).sort(), ['xa', 'xb']);
  assert.equal(fake.userDocs('anna@esempio.it').get('roster').data.list.length, 10); assert.equal(a.pending() + b.pending(), 0);
});

test('«per tutte»: ogni conflitto va alla versione più recente (rosa: unione)', APP_ONLY, async () => {
  const { a, b } = await pair(3);
  b.edit(`${G(1)}.name='1 B'`); a.edit(`${G(1)}.name='1 A'`); await a.sync('push');           // 1: A più recente
  a.edit(`${G(2)}.name='2 A'`); b.edit(`${G(2)}.name='2 B'`); await a.sync('push');           // 2: B più recente (modifica dopo)
  a.edit("S.roster.push({id:'xa',name:'Da A'})"); b.edit("S.roster.push({id:'xb',name:'Da B'})"); await a.sync('push'); await b.sync();
  assert.equal(b.ev('SY.conf.length'), 3);
  await b.ev('syUiResAll()'); await b.flush(); await b.sync(); await a.sync();
  assert.equal(b.ev('SY.conf.length'), 0); assert.equal(b.S().games.find(g => g.id === gid(1)).name, '1 A'); assert.equal(b.S().games.find(g => g.id === gid(2)).name, '2 B');
  assert.equal(a.S().games.find(g => g.id === gid(2)).name, '2 B'); assert.deepEqual(a.S().roster.map(p => p.id).filter(id => /^x/.test(id)).sort(), ['xa', 'xb']); assert.equal(a.pending() + b.pending(), 0);
});

test('versioni: crescono sempre, anche se l\'orologio del telefono torna indietro; la modifica non sembra «vecchia» e non si perde', APP_ONLY, async () => {
  const { fake, a, b } = await pair(); const doc = () => fake.userDocs('anna@esempio.it').get('g_' + gid(1));
  const u0 = doc().u; fake.advance(-86400000 * 3);                                               // l'orologio di A va indietro di 3 giorni
  a.edit(`${G(1)}.name='Orologio indietro'`);
  const u1 = a.ev(`${G(1)}.u`); assert.ok(u1 > u0, 'la nuova versione è più alta della precedente'); assert.equal(a.pending(), 1);
  await a.sync('push'); assert.equal(doc().data.name, 'Orologio indietro'); assert.equal(doc().u, u1); assert.equal(a.pending(), 0);
  await b.sync(); assert.equal(b.S().games.find(g => g.id === gid(1)).name, 'Orologio indietro');   // e arriva sull'altro: non è stata scartata come vecchia
  b.edit(`${G(1)}.name='di nuovo B'`); assert.ok(b.ev(`${G(1)}.u`) > u1);
});

test('con la funzione vecchia del servizio (senza controllo `base`) una modifica fatta su dati ormai cambiati online non li sovrascrive lo stesso', APP_ONLY, async () => {
  const { fake, a, b } = await pair(); fake.legacy = true; const doc = () => fake.userDocs('anna@esempio.it').get('g_' + gid(1));
  a.edit(`${G(1)}.name='Versione A'`); await a.sync('push');
  fake.advance(5000); b.edit(`${G(1)}.name='Versione B'`);                                                  // B è più recente di A ma non sa nulla
  await b.sync('push');
  assert.equal(doc().data.name, 'Versione A');                                                              // il controllo leggero lo evita
  assert.equal(b.ev('SY.conf.length'), 1);
});

test('il controllo del servizio al momento della scrittura (`base`) ferma anche una gara: online cambia fra il controllo e l\'invio', APP_ONLY, async () => {
  const { fake, a, b } = await pair(); const doc = () => fake.userDocs('anna@esempio.it').get('g_' + gid(1));
  b.edit(`${G(1)}.name='Versione B'`); let done = false;
  fake.hook = async (m, p) => { if (!done && m === 'POST' && /put_docs/.test(p)) { done = true; fake.advance(-1500); a.edit(`${G(1)}.name='Versione A'`); fake.advance(1500); fake.hook = null; await a.sync('push'); } };   // la versione di A è più BASSA di quella di B: la regola semplice farebbe vincere B
  await b.sync('push');
  assert.equal(doc().data.name, 'Versione A'); assert.equal(b.ev('SY.conf.length'), 1); assert.equal(b.S().games.find(g => g.id === gid(1)).name, 'Versione B');
});

test('primo collegamento con dati da entrambe le parti: si chiede, nulla parte prima della scelta; «Unisci» unisce senza perdere niente', APP_ONLY, async () => {
  const fake = new FakeSupabase();
  const a = device(fake, { state: mkState(2) }); await a.join();                           // online: partite 1-2, 8 giocatori
  const extra = makeRoster(10).slice(8);                                                                      // due giocatori in più solo su B
  const sb = mkState(0, { roster: [...roster.slice(0, 3), ...extra], games: [mkGame(7), mkGame(2, { name: 'vs 2 (B, vecchia)', u: 5 })], ru: 2000 });
  const b = device(fake, { state: sb }); await b.login();
  const puts = fake.calls(/put_docs/).length;
  await b.sync();
  assert.equal(b.ev('SHEET.k'), 'sylink'); assert.equal(b.ev('SHEET.lock'), 1); assert.equal(b.ev('SY.ask.local.games'), 2); assert.equal(b.ev('SY.ask.remote.games'), 2); assert.equal(b.ev('SY.linked'), false);
  assert.equal(fake.calls(/put_docs/).length, puts);                                                          // niente è partito
  const html = b.ev('sheetHtml()'); assert.match(html, /Collegare i dati online\?/); assert.match(html, /data-a="sylink"/); assert.match(html, /data-a="synew"/); assert.match(html, /data-a="synolink"/); assert.match(html, /2 partite/); assert.match(html, /Usa solo i dati online/); assert.match(html, /non ancora collegati a nessun account/);
  await b.ev('syLinkMerge()'); assert.ok(b.app.store.get('ult-stats2.presync'));                               // copia di sicurezza prima di unire
  b.app.store.delete('ult-stats2.presync'); await b.sync();                                                  // …e il giro rifà la sua prima di sostituire modifiche non inviate
  assert.equal(JSON.parse(b.app.store.get('ult-stats2.presync')).games.find(g => g.id === gid(2)).name, 'vs 2 (B, vecchia)');
  assert.equal(b.ev('SY.linked'), true); assert.equal(b.ev('SY.ask'), null); assert.equal(b.ev('SHEET'), null);
  assert.deepEqual(b.ids().sort(), [gid(1), gid(2), gid(7)].sort());                                          // unione delle partite
  assert.equal(b.S().games.find(g => g.id === gid(2)).name, 'vs 2');                                          // di ogni partita vince la versione più recente (quella online)
  assert.equal(b.S().roster.length, 10);                                                                      // rosa unita per id: 8 online + 2 solo di B
  assert.ok(b.app.store.get('ult-stats2.presync'));                                                           // copia di sicurezza prima
  await a.sync(); assert.equal(a.S().roster.length, 10); assert.ok(a.ids().includes(gid(7)));                // e arriva anche su A
});

test('«Non collegare»: si esce e non parte nulla', APP_ONLY, async () => {
  const fake = new FakeSupabase(); const a = device(fake, { state: mkState(1) }); await a.join();
  const b = device(fake, { state: mkState(2, { games: [mkGame(9)] }) }); await b.login(); await b.sync();
  const puts = fake.calls(/put_docs/).length; b.ev('syUiNoLink()');
  assert.equal(b.ev('syIn()'), false); assert.equal(b.ev('SY.ask'), null); assert.equal(fake.calls(/put_docs/).length, puts); assert.equal(b.S().games.length, 1);
});

// Anna ha collegato il telefono; poi Luca accede sullo stesso telefono con un archivio online ancora vuoto
// telefono con dati MAI collegati a un account (senza proprietario): chi accede la prima volta decide lui cosa farne (foglio del primo collegamento)
async function unownedPhone() {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(2), email: 'luca@esempio.it' });
  await a.login(); const puts = fake.calls(/put_docs/).length; await a.sync();
  return { fake, a, puts };
}
// telefono di Anna (collegato, 2 partite); Anna esce o resta, poi entra Luca con la sua password
const LUCA = 'password-di-luca-lunga';
async function secondAccount({ out = true } = {}) {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(2) }); await a.join();
  if (out) await a.ev('syUiOut()'); fake.addUser('luca@esempio.it', LUCA);
  await a.ev(`syLoginPw('luca@esempio.it','${LUCA}')`); const puts = fake.calls(/put_docs/).length; await a.sync();
  return { fake, a, puts };
}
const slots = a => [...a.app.store.keys()].filter(k => k.startsWith('ult-acct.') && JSON.parse(a.app.store.get(k)).state);   // cassetti con dati (quello dell'account attivo resta solo con l'allineamento)

test('PIÙ ACCOUNT: il secondo account NON riceve i dati del primo: Anna resta nel suo cassetto, Luca parte vuoto, nessuna domanda, niente va online', APP_ONLY, async () => {
  const { fake, a, puts } = await secondAccount(); const anna = fake.userDocs('anna@esempio.it'), before = JSON.stringify([...anna.entries()]);
  assert.equal(a.ev('SHEET'), null); assert.equal(a.ev('SY.ask'), null);                                            // nessun foglio da decidere
  assert.equal(a.S().games.length, 0); assert.equal(a.S().roster.length, 0); assert.equal(a.ev('SY.owner.email'), 'luca@esempio.it'); assert.equal(a.ev('SY.linked'), true);
  assert.equal(fake.calls(/put_docs/).length, puts); assert.equal(fake.userDocs('luca@esempio.it').size, 0); assert.equal(JSON.stringify([...anna.entries()]), before);
  assert.equal(JSON.parse(a.app.store.get('ult-stats2')).games.length, 0);                                           // e l'archivio salvato è davvero quello vuoto
  const k = slots(a); assert.equal(k.length, 1); const rec = JSON.parse(a.app.store.get(k[0])); assert.equal(rec.email, 'anna@esempio.it'); assert.equal(rec.games, 2); assert.equal(rec.roster, 8);
  // da qui l'archivio di Luca funziona e si sincronizza da solo
  a.edit("S.roster.push({id:'l1',name:'Luca 1'})"); await a.sync('push'); assert.equal(fake.userDocs('luca@esempio.it').get('roster').data.list.length, 1); assert.equal(a.ev('SHEET'), null);
  assert.equal(JSON.stringify([...anna.entries()]), before);                                                         // Anna online non è cambiata
});

test('PIÙ ACCOUNT: se Luca ha già dati online, entra e li scarica; quelli di Anna non si mescolano. Anche senza essere usciti prima', APP_ONLY, async () => {
  const fake = new FakeSupabase(), l = device(fake, { state: mkState(1, { games: [mkGame(5)] }), email: 'luca@esempio.it' }); await l.join();   // Luca ha la sua partita 5 online
  const a = device(fake, { state: mkState(2) }); await a.join();                                                                                 // Anna ha 1-2 sul telefono
  await a.ev("syLoginPw('luca@esempio.it','password-di-prova-lunga')"); await a.sync();                           // entra Luca senza che Anna sia uscita
  assert.equal(a.ev('SHEET'), null); assert.deepEqual(a.ids(), [gid(5)]); assert.equal(a.ev('SY.owner.email'), 'luca@esempio.it');
  assert.equal(fake.userDocs('luca@esempio.it').size, 2); assert.equal(fake.userDocs('anna@esempio.it').size, 3);
  assert.equal(a.ev('SYS.cloud'), 'ok');
});

test('PIÙ ACCOUNT: si torna ad Anna e ci sono i suoi dati, senza domande e senza inviare niente; le modifiche fatte da Luca restano a Luca', APP_ONLY, async () => {
  const { fake, a } = await secondAccount(); a.edit("S.roster.push({id:'l1',name:'Luca 1'})"); await a.sync('push');
  await a.ev('syUiOut()'); const putsL = fake.calls(/put_docs/).length;
  await a.ev("syLoginPw('anna@esempio.it','password-di-prova-lunga')"); await a.sync();
  assert.equal(a.ev('SHEET'), null); assert.equal(a.ev('SY.owner.email'), 'anna@esempio.it'); assert.equal(a.S().games.length, 2); assert.equal(a.S().roster.length, 8); assert.equal(a.pending(), 0);
  assert.equal(fake.calls(/put_docs/).length, putsL);                                                              // nessun invio: era tutto già allineato
  assert.equal(fake.userDocs('luca@esempio.it').get('roster').data.list.length, 1); assert.equal(a.S().roster.some(p => p.id === 'l1'), false);
  assert.equal(slots(a).length, 1); assert.equal(JSON.parse(a.app.store.get(slots(a)[0])).email, 'luca@esempio.it');   // ora nel cassetto c'è Luca
});

test('PIÙ ACCOUNT: «Esci» e rientro con lo stesso account: i dati restano, nessuna domanda, nessun invio (l\'allineamento è ricordato)', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(2) }); await a.join(); const puts = fake.calls(/put_docs/).length;
  await a.ev('syUiOut()'); assert.equal(a.ev('syIn()'), false); assert.equal(a.S().games.length, 2); assert.equal(slots(a).length, 0);   // niente copia dei dati: restano nell'archivio attivo
  await a.ev("syLoginPw('anna@esempio.it','password-di-prova-lunga')"); await a.sync();
  assert.equal(a.ev('SHEET'), null); assert.equal(a.ev('SY.linked'), true); assert.equal(a.S().games.length, 2); assert.equal(a.pending(), 0); assert.equal(fake.calls(/put_docs/).length, puts);
});

test('PIÙ ACCOUNT: «Passa a» cambia con un tocco (senza password, la sessione è nel cassetto); archivi separati, nessuna modifica va nell\'account sbagliato', APP_ONLY, async () => {
  const { fake, a } = await secondAccount({ out: false });                                                           // Anna non è uscita: la sua sessione resta nel cassetto
  const annaUid = JSON.parse(a.app.store.get(slots(a)[0])).uid; assert.ok(JSON.parse(a.app.store.get(slots(a)[0])).sess);
  a.edit("S.roster.push({id:'l1',name:'Luca 1'})"); await a.sync('push');
  assert.equal(a.ev(`acctSwitch('${annaUid}')`), 'ok'); await a.sync();
  assert.equal(a.ev('SY.owner.email'), 'anna@esempio.it'); assert.equal(a.ev('syIn()'), true); assert.equal(a.ev('SY.email'), 'anna@esempio.it'); assert.equal(a.S().games.length, 2); assert.equal(a.S().roster.some(p => p.id === 'l1'), false);
  assert.equal(a.ev('SHEET'), null); assert.equal(a.pending(), 0);
  a.edit("S.roster.push({id:'a9',name:'Anna 9'})"); await a.sync('push');
  assert.equal(fake.userDocs('anna@esempio.it').get('roster').data.list.some(p => p.id === 'a9'), true); assert.equal(fake.userDocs('luca@esempio.it').get('roster').data.list.some(p => p.id === 'a9'), false);
  assert.equal(a.ev('acctSwitch(SY.owner.uid)'), 'same'); assert.equal(a.ev("acctSwitch('non-esiste')"), 'none');
  const lucaUid = JSON.parse(a.app.store.get(slots(a)[0])).uid; assert.equal(a.ev(`acctSwitch('${lucaUid}')`), 'ok'); await a.sync();
  assert.equal(a.ev('SY.owner.email'), 'luca@esempio.it'); assert.equal(a.S().roster.map(p => p.id).join(), 'l1'); assert.equal(a.S().games.length, 0);
});

test('PIÙ ACCOUNT: se l\'account è uscito (niente sessione) «Passa a» apre i suoi dati e chiede la password; i dati sono già quelli giusti', APP_ONLY, async () => {
  const { a } = await secondAccount();                                                                               // Anna è uscita: nel suo cassetto non c'è la sessione
  const rec = JSON.parse(a.app.store.get(slots(a)[0])); assert.equal(rec.sess, null);
  assert.equal(a.ev(`acctSwitch('${rec.uid}')`), 'ok');
  assert.equal(a.ev('SY.owner.email'), 'anna@esempio.it'); assert.equal(a.S().games.length, 2); assert.equal(a.ev('syIn()'), false); assert.equal(a.ev('SHEET.k'), 'syin'); assert.equal(a.ev('SYUI.email'), 'anna@esempio.it');
});

test('PIÙ ACCOUNT: dopo «Passa a» si vede subito il cambio (foglio «Hai cambiato account» con l\'email, si torna alle Partite, riga «Account in uso»); se serve la password resta il foglio dell\'accesso', APP_ONLY, async () => {
  const { a } = await secondAccount({ out: false });
  const uid = JSON.parse(a.app.store.get(slots(a)[0])).uid; a.ev("S.tab='set';UI.SHEET=null");
  a.ev(`syUiSwitch('${uid}')`);
  assert.equal(a.ev('SHEET.k'), 'acok'); assert.equal(a.ev('S.tab'), 'home');                                        // impossibile non accorgersene
  const sh = a.ev('sheetHtml()'); assert.match(sh, /Hai cambiato account/); assert.match(sh, /<b>anna@esempio\.it<\/b>/); assert.match(sh, /2 partite/); assert.match(sh, /La sincronizzazione è attiva/); assert.match(sh, /data-a="shx">OK/);
  assert.match(a.ev('homeX()'), /Account in uso: <b>anna@esempio\.it<\/b>/);                                        // e in Partite resta scritto quale account è in uso
  const b = (await secondAccount()).a, rec = JSON.parse(b.app.store.get(slots(b)[0]));                               // Anna è uscita: serve la password
  b.ev("S.tab='set';UI.SHEET=null"); b.ev(`syUiSwitch('${rec.uid}')`); assert.equal(b.ev('SHEET.k'), 'syin');
});

test('VERSIONI DIVERSE: un documento online scritto da una versione più recente non si scarica né si sovrascrive (partita e rosa); l\'avviso resta; tornato compatibile, si sincronizza di nuovo', APP_ONLY, async () => {
  const { fake, a, b } = await pair(); const docs = () => fake.userDocs('anna@esempio.it'), doc = () => docs().get('g_' + gid(1));
  const nome0 = b.S().games.find(g => g.id === gid(1)).name;
  // un altro dispositivo con l'app più nuova riscrive la partita (e la rosa) con campi che questa versione non conosce
  const d = doc(); d.u += 5000; d.data = Object.assign({}, d.data, { sch: 99, name: 'Dal futuro', nuovoCampo: { x: 1 } });
  const r = docs().get('roster'); r.u += 5000; r.data = Object.assign({}, r.data, { sch: 99, nuovoCampoRosa: [1, 2] });
  await b.sync();
  assert.equal(b.S().games.find(g => g.id === gid(1)).name, nome0);                                                            // non scaricata
  assert.deepEqual(Object.keys(JSON.parse(b.ev('JSON.stringify(SY.newer)'))).sort(), ['g_' + gid(1), 'roster']);
  assert.equal(b.ev('SY.conf.length'), 0);                                                                                       // nessuna «scelta» da proporre: non c'è niente da scegliere
  const al = b.ev('svAlerts(false)'); assert.match(al, /Online ci sono dati di una versione più recente dell’app/); assert.match(al, /data-a="updchk">Aggiorna l’app/);
  // B modifica la stessa partita e la rosa: NON va online (non si perde ciò che la versione nuova ha scritto)
  b.edit(`${G(1)}.name='Locale'`); b.edit("S.roster.push({id:'zz',name:'Zeta'})"); await b.sync();
  assert.equal(doc().data.name, 'Dal futuro'); assert.deepEqual(doc().data.nuovoCampo, { x: 1 }); assert.deepEqual(docs().get('roster').data.nuovoCampoRosa, [1, 2]); assert.equal(docs().get('roster').data.list.some(p => p.id === 'zz'), false);
  assert.equal(b.S().games.find(g => g.id === gid(1)).name, 'Locale'); assert.ok(b.pending() >= 1);                             // i dati locali restano al loro posto, ancora «in attesa»
  const gets = fake.calls(/rest\/v1\/docs\?select=id,u,deleted,data/).length; await b.sync(); assert.equal(fake.calls(/rest\/v1\/docs\?select=id,u,deleted,data/).length, gets);   // non si riscaricano a ogni giro
  // l'altro dispositivo torna compatibile (stesso schema): se ne parla di nuovo, ora come conflitto normale (entrambi hanno cambiato)
  delete doc().data.sch; delete docs().get('roster').data.sch; doc().u += 10; docs().get('roster').u += 10; await b.sync();   // (una riscrittura cambia anche la versione)
  assert.equal(b.ev('Object.keys(SY.newer).length'), 0); assert.ok(conf(b).length >= 1);
});

test('VERSIONI DIVERSE: la prima volta che si collega, un documento online di una versione più recente non viene sovrascritto da quello locale', APP_ONLY, async () => {
  const fake = new FakeSupabase(); const a = device(fake, { state: mkState(2) }); await a.join();
  const d = fake.userDocs('anna@esempio.it').get('g_' + gid(1)); d.data = Object.assign({}, d.data, { sch: 99, name: 'Dal futuro' });
  const b = device(fake, { state: mkState(2) });                                                                                 // un altro telefono con la STESSA partita, mai collegato, modificata più di recente
  b.edit(`${G(1)}.u=${d.u + 9000};${G(1)}.name='Mia'`);
  await b.join();
  assert.equal(fake.userDocs('anna@esempio.it').get('g_' + gid(1)).data.name, 'Dal futuro'); assert.equal(fake.userDocs('anna@esempio.it').get('g_' + gid(1)).data.sch, 99);
});

test('PIÙ ACCOUNT: se non riesco a mettere da parte l\'archivio attuale (spazio pieno) l\'accesso non avviene e non cambia niente', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(2) }); await a.join(); await a.ev('syUiOut()'); fake.addUser('luca@esempio.it', LUCA);
  a.ev("localStorage.setItem=function(){throw new Error('memoria piena')}");
  await assert.rejects(a.ev(`syLoginPw('luca@esempio.it','${LUCA}')`), e => /spazio/.test(e.msg));
  assert.equal(a.S().games.length, 2); assert.equal(a.ev('SY.owner.email'), 'anna@esempio.it'); assert.equal(a.ev('syIn()'), false);
});

test('PIÙ ACCOUNT: togliere un account dal telefono cancella solo i suoi dati locali (online no); l\'account attivo non si può togliere', APP_ONLY, async () => {
  const { fake, a } = await secondAccount(); const annaOnline = fake.userDocs('anna@esempio.it').size; const uid = JSON.parse(a.app.store.get(slots(a)[0])).uid;
  assert.match(a.ev('saveCard()'), /Account su questo dispositivo/); assert.match(a.ev('saveCard()'), new RegExp('data-a="acsw" data-v="' + uid + '"'));
  assert.equal(a.ev('acctRemove(SY.owner.uid)'), false);
  a.ev(`syUiRemoveAsk('${uid}')`); assert.equal(a.ev('SHEET.k'), 'syrm'); assert.match(a.ev('sheetHtml()'), /Online non cambia niente/);
  a.ev(`syUiRemove('${uid}')`); assert.equal(slots(a).length, 0); assert.equal(fake.userDocs('anna@esempio.it').size, annaOnline); assert.doesNotMatch(a.ev('saveCard()'), /data-a="acsw"/);
});

test('telefono con dati MAI collegati (nessun proprietario): chi accede la prima volta sceglie, come prima — i dati non vanno da soli sull\'account', APP_ONLY, async () => {
  const { fake, a, puts } = await unownedPhone();
  assert.equal(a.ev('SHEET.k'), 'sylink'); assert.equal(a.ev('SHEET.lock'), 1); assert.equal(a.ev('SY.linked'), false);
  assert.equal(fake.calls(/put_docs/).length, puts); assert.equal(fake.userDocs('luca@esempio.it').size, 0);        // niente è partito
  assert.equal(a.ev('SY.ask.own'), false); assert.equal(a.ev('SY.ask.owner'), ''); assert.equal(a.ev('SY.ask.remote.games'), 0);
  const h = a.ev('sheetHtml()');
  assert.match(h, /Collegare i dati a questo account\?/); assert.match(h, /non ancora collegati a nessun account/); assert.match(h, /data-a="sylink"/); assert.match(h, /data-a="synew"/); assert.match(h, /data-a="synolink"/);
  await a.sync('push'); await a.sync(); assert.equal(fake.calls(/put_docs/).length, puts); assert.equal(a.ev('SHEET.k'), 'sylink'); assert.equal(a.S().games.length, 2);
});

test('dati mai collegati: «Collega i dati di questo telefono» li carica sull\'account (scelta esplicita)', APP_ONLY, async () => {
  const { fake, a } = await unownedPhone();
  await a.ev('syLinkMerge()'); await a.sync();
  assert.equal(a.ev('SY.linked'), true); assert.equal(a.ev('SY.owner.email'), 'luca@esempio.it'); assert.equal(a.ev('SHEET'), null);
  assert.equal(fake.userDocs('luca@esempio.it').size, 3); assert.equal(JSON.parse(a.app.store.get('ult-owner')).uid, a.ev('SY.uid'));
});

test('dati mai collegati: «Archivio separato» li mette da parte (copia + elenco account «Dati senza account») e riparte vuoto; si può tornare ai dati senza account', APP_ONLY, async () => {
  const { fake, a } = await unownedPhone();
  await a.ev('syUiNew()'); for (let i = 0; i < 20; i++) await Promise.resolve(); await a.sync();
  assert.equal(a.S().games.length, 0); assert.equal(a.ev('SY.owner.email'), 'luca@esempio.it'); assert.equal(fake.userDocs('luca@esempio.it').size, 0);
  assert.equal(JSON.parse(a.app.store.get('ult-stats2.account')).games.length, 2);                                   // copia di sicurezza
  assert.ok(slots(a).includes('ult-acct.local')); assert.equal(JSON.parse(a.app.store.get('ult-acct.local')).games, 2);
  assert.equal(a.ev("acctSwitch('local')"), 'ok'); assert.equal(a.S().games.length, 2); assert.equal(a.ev('SY.owner'), null); assert.equal(a.ev('syIn()'), false);
});

test('dati mai collegati: «Usa solo i dati online» sostituisce quelli del telefono (che restano in una copia)', APP_ONLY, async () => {
  const fake = new FakeSupabase(), l = device(fake, { state: mkState(1, { games: [mkGame(5)] }), email: 'luca@esempio.it' }); await l.join();   // Luca ha la sua partita 5 online
  const a = device(fake, { state: mkState(2), email: 'luca@esempio.it' }); await a.login(); await a.sync();
  assert.equal(a.ev('SHEET.k'), 'sylink'); assert.equal(a.ev('SY.ask.remote.games'), 1); assert.match(a.ev('sheetHtml()'), /Collegare i dati online\?/); assert.match(a.ev('sheetHtml()'), /Usa solo i dati online/);
  assert.equal(await a.ev('syLinkNew()'), true); await a.sync();
  assert.deepEqual(a.ids(), [gid(5)]); assert.equal(JSON.parse(a.app.store.get('ult-stats2.account')).games.length, 2); assert.equal(fake.userDocs('luca@esempio.it').size, 2);
});

test('dati mai collegati: se la copia di sicurezza non riesce, l\'archivio non cambia: nessun dato perso', APP_ONLY, async () => {
  const { fake, a, puts } = await unownedPhone();
  a.ev("localStorage.setItem=function(){throw new Error('memoria piena')}");
  assert.equal(await a.ev('syLinkNew()'), false);
  assert.equal(a.S().games.length, 2); assert.equal(a.ev('SY.owner'), null); assert.equal(a.ev('SY.linked'), false); assert.equal(fake.calls(/put_docs/).length, puts);
});

test('lo stesso account che torna sullo stesso telefono (archivio vuoto o online vuoto) non viene interrogato; chi era già collegato prima di questa versione conserva i suoi dati', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(2) }); await a.join();
  await a.ev('syLogout()'); assert.equal(a.ev('SY.owner.email'), 'anna@esempio.it'); assert.equal(a.app.store.get('ult-sync'), undefined);
  fake.userDocs('anna@esempio.it').clear();                                                                       // online vuoto (per esempio ripulito)
  await a.login(); await a.sync(); assert.equal(a.ev('SHEET'), null); assert.equal(a.ev('SY.linked'), true); assert.equal(fake.userDocs('anna@esempio.it').size, 3);   // è il suo archivio: si ricarica da solo
  // telefono già collegato con la versione precedente: c'è ult-sync (linked) ma non ult-owner → l'archivio è di quell'account
  const st = a.app.store, old = loadApp({ globals: Object.assign({}, CFG), preStore: { 'ult-auth': st.get('ult-auth'), 'ult-sync': st.get('ult-sync') } });
  assert.equal(old.ev('SY.owner.email'), 'anna@esempio.it'); assert.equal(old.ev('SY.linked'), true); assert.ok(JSON.parse(old.store.get('ult-owner')).uid);
});

test('senza rete: le modifiche restano in attesa, lo stato lo dice, al ritorno della rete partono', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(2) }); await a.join();
  fake.offline = true;
  a.edit(`S.games.find(g=>g.id==='${gid(1)}').name='Offline 1'`); a.edit("S.roster.push({id:'z',name:'Z'})");
  await a.sync('push');
  assert.equal(a.ev('cloud'), 'err'); assert.equal(a.ev('cloudErr'), 'senza rete'); assert.equal(a.pending(), 2);
  assert.match(a.ev('saveCard()'), /class="svs wait".*Salvato su questo dispositivo<\/b>.*Senza rete: 2 modifiche partono da sole appena torna la connessione/);
  assert.ok(a.app.sb.__q.some(x => x[1] >= 5000));                                                           // un nuovo tentativo è in programma
  assert.equal(a.S().games[0].name !== undefined, true);                                                     // i dati sul telefono sono intatti
  fake.offline = false; await a.sync('full');
  assert.equal(a.ev('cloud'), 'ok'); assert.equal(a.pending(), 0); assert.equal(fake.userDocs('anna@esempio.it').get('g_' + gid(1)).data.name, 'Offline 1');
  assert.equal(a.ev('SY.tries'), 0);
});

test('rete instabile: tentativi sempre più distanti (5 s, 15 s, 45 s…), al massimo 5 minuti', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(1) }); await a.join();
  a.edit(`S.games[0].name='x'`);
  const waits = [];
  for (let i = 0; i < 7; i++) { fake.fail({ path: /put_docs/, status: 500, times: 1 }); a.app.sb.__q = []; await a.sync('push'); waits.push(a.app.sb.__q.find(x => x[1] >= 5000)[1]); }
  assert.deepEqual(waits, [5000, 15000, 45000, 135000, 300000, 300000, 300000]);
  assert.equal(a.ev('cloudErr'), 'il servizio non risponde');
});

test('sessione: il token si rinnova da solo, anche se scade o viene rifiutato; dati e modifiche non si perdono', APP_ONLY, async () => {
  const fake = new FakeSupabase({ ttl: 600 }), a = device(fake, { state: mkState(2) }); await a.join();
  const t1 = a.ev('SY.sess.access_token'); fake.advance(580000);                                              // sta per scadere
  a.edit(`S.games[0].name='dopo il rinnovo'`); await a.sync('push');
  assert.notEqual(a.ev('SY.sess.access_token'), t1); assert.equal(a.ev('cloud'), 'ok'); assert.equal(a.pending(), 0);
  fake.expireAccess(); a.edit(`S.games[0].name='token rifiutato'`); await a.sync('push');                      // rifiutato dal servizio (401): rinnovo e secondo tentativo
  assert.equal(a.ev('cloud'), 'ok'); assert.equal(fake.userDocs('anna@esempio.it').get('g_' + a.ids()[0]).data.name, 'token rifiutato');
  assert.equal(fake.calls(/grant_type=refresh_token/).length, 2);
});

test('sessione revocata: si chiede di accedere di nuovo, i dati restano; dopo il nuovo accesso si riprende', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(2) }); await a.join();
  fake.revokeAll(); fake.expireAccess();
  a.edit(`S.games[0].name='solo sul telefono'`); await a.sync('push');
  assert.equal(a.ev('syIn()'), false); assert.equal(a.ev('SY.expired'), true); assert.equal(a.ev('cloud'), 'off'); assert.equal(a.ev('cloudErr'), 'accesso scaduto: accedi di nuovo');
  assert.match(a.ev('saveCard()'), /class="svs warn".*L’accesso è scaduto: accedi di nuovo/); assert.match(a.ev('saveCard()'), /data-a="syin"/);
  assert.equal(a.S().games[0].name, 'solo sul telefono'); assert.equal(a.app.store.get('ult-auth'), undefined);
  assert.ok(Object.keys(JSON.parse(a.app.store.get('ult-sync')).known).length >= 2);                          // ciò che era allineato resta annotato
  await a.login(); a.ev('SY.expired=false');
  assert.equal(a.ev('syIn()'), true); assert.equal(a.ev('SY.linked'), true); await a.sync(); assert.equal(a.ev('SHEET'), null); assert.equal(a.pending(), 0);   // stesso account: nessuna domanda, la modifica fatta nel frattempo parte
  assert.equal(fake.userDocs('anna@esempio.it').get('g_' + a.ids()[0]).data.name, 'solo sul telefono');
});

test('dati ostili dal servizio: id e testi pericolosi non entrano nell\'app', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(0, { games: [], roster: [], ru: 0 }) }); await a.login();
  const m = fake.mine('user-1'), good = mkGame(1);
  m.set('g_' + gid(1), { data: Object.assign({}, good, { notes: 'ok', mode: '"><img src=x onerror=alert(1)>', name: 'vs <b>X</b>' }), u: 50, deleted: false });
  m.set('g_' + gid(2), { data: Object.assign({}, mkGame(2), { id: 'diverso"><i>' }), u: 50, deleted: false });          // id non coerente con quello del documento
  m.set('g_' + gid(3), { data: 'non è una partita', u: 50, deleted: false });
  m.set('roster', { data: { list: [{ id: 'p1', name: 'A' }, { id: 'x"><img>', name: 'B' }, 5, null], ev: 'no', tm: [{ id: 't1', name: 'T', mem: 'no' }] }, u: 60, deleted: false });
  await a.sync();
  const S = a.S();
  assert.deepEqual(S.games.map(g => g.id), [gid(1)]); assert.equal(S.games[0].mode, undefined); assert.equal(S.games[0].name, 'vs bX/b');
  assert.deepEqual(S.roster.map(p => p.id), ['p1']); assert.equal(S.teams.length, 0); assert.equal(S.events.length, 0);
});

test('molte partite: invio a gruppi da 20, elenco online oltre le 1000 righe', APP_ONLY, async () => {
  const fake = new FakeSupabase(), games = Array.from({ length: 45 }, (_, i) => mkGame(i + 1)), a = device(fake, { state: mkState(0, { games }) });
  await a.join();
  const calls = fake.calls(/put_docs/); assert.deepEqual(calls.map(c => c.body.p_docs.length), [20, 20, 6]); assert.equal(fake.userDocs('anna@esempio.it').size, 46);
  const big = fake.mine('user-1'); for (let i = 0; i < 1200; i++) big.set('g_x' + String(i).padStart(5, '0'), { data: { id: 'x' + i }, u: 1, deleted: false });
  const list = await a.ev('syList()'); assert.equal(Object.keys(list).length, 1246);
});

test('uscita: la sessione sparisce, i dati restano, un altro utente riparte da zero', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(2) }); await a.join();
  await a.ev('syLogout()'); assert.equal(a.ev('syIn()'), false); assert.equal(a.app.store.get('ult-auth'), undefined); assert.equal(a.app.store.get('ult-sync'), undefined); assert.equal(a.S().games.length, 2);
  assert.equal(fake.calls(/logout/).length, 1);
  const o = device(fake, { state: mkState(2), email: 'luca@esempio.it' }); await o.login(); await o.sync();   // altro utente, altro telefono con dati propri: prima si sceglie
  assert.equal(o.ev('SHEET.k'), 'sylink'); assert.equal(fake.userDocs('luca@esempio.it').size, 0);
  await o.ev('syLinkMerge()'); await o.sync(); assert.equal(o.ev('SHEET'), null); assert.equal(fake.userDocs('luca@esempio.it').size, 3); assert.equal(fake.userDocs('anna@esempio.it').size, 3);   // spazi online separati: ognuno ha i suoi
});

test('mentre una sincronizzazione è in corso, un\'altra richiesta aspetta e poi parte', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(1) }); await a.join(); a.edit(`S.games[0].name='x'`);
  const p1 = a.ev("syncNow('full')"); const p2 = a.ev("syncNow('push')"); await p1; await p2; await a.flush();
  assert.equal(a.pending(), 0); assert.equal(fake.calls(/rest\/v1\/docs\?select=id,u,deleted/).length >= 1, true);
});

test('modifiche appena fatte non si sincronizzano se non ce ne sono in attesa (nessun traffico inutile)', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(2) }); await a.join();
  const n = fake.log.length; a.ev("S.tab='stats'; save(); schedSync()"); a.app.sb.__q.filter(x => x[1] === 800).forEach(([f]) => f()); await a.flush();
  assert.equal(fake.log.length, n);                                                                          // cambiare schermata non invia nulla
  a.edit(`S.games[0].name='vera modifica'`); a.app.sb.__q.filter(x => x[1] === 800).forEach(([f]) => f()); await new Promise(r => setTimeout(r, 20)); await a.flush();
  assert.equal(a.pending(), 0); assert.equal(fake.calls(/put_docs/).length >= 1, true);
});

test('stato in intestazione e nella card durante e dopo la sincronizzazione', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(1) }); await a.join();
  assert.equal(a.ev('svShort()'), '☁ Tutto salvato, anche online'); assert.match(a.ev('saveCard()'), /class="svs ok".*Tutto salvato<\/b>/);
  assert.match(a.ev('saveCard()'), /Su questo dispositivo e online · ultima sincronizzazione (oggi|\d\d\/\d\d(\/\d{4})?) alle \d\d:\d\d/); assert.match(a.ev('saveCard()'), /data-a="retrydb">🔄 Sincronizza ora</); assert.doesNotMatch(a.ev('saveCard()'), /savenow/);   // un tasto solo
  fake.offline = true; a.edit(`S.games[0].name='y'`); await a.sync('push');
  assert.equal(a.ev('svShort()'), '⏳ Salvato su questo dispositivo · senza rete'); assert.match(a.ev('saveCard()'), /1 modifica parte da sola/);   // senza rete non è un allarme
});

test('una partita eliminata qui e mai arrivata online non resta «in attesa»', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(2) }); await a.join();
  a.edit(`S.games.push(${JSON.stringify(mkGame(9))})`); a.edit(`S.games=S.games.filter(g=>g.id!=='${gid(9)}');(S.dels=S.dels||[]).push('${gid(9)}')`);
  assert.equal(a.pending(), 1); await a.sync();                                                              // mai inviata: la lapide non serve
  assert.equal(a.pending(), 0); assert.equal(fake.userDocs('anna@esempio.it').has('g_' + gid(9)), false);
});

test('una modifica fatta qui MENTRE si scarica non viene sovrascritta: resta, e poiché anche l\'altro l\'aveva cambiata diventa un conflitto da risolvere', APP_ONLY, async () => {
  const { fake, a, b } = await pair();
  b.edit(`${G(1)}.name='da B'`); await b.sync('push');
  let done = false;
  fake.hook = async (m, p) => { if (!done && /select=id,u,deleted,data/.test(p)) { done = true; a.edit(`${G(1)}.name='scritta su A durante lo scarico'`); } };
  await a.sync();
  fake.hook = null;
  assert.equal(a.S().games.find(g => g.id === gid(1)).name, 'scritta su A durante lo scarico');   // non sovrascritta dalla versione scaricata
  await a.sync(); assert.equal(fake.userDocs('anna@esempio.it').get('g_' + gid(1)).data.name, 'da B');   // e nemmeno online: c'è un conflitto, non una vittoria in silenzio
  assert.equal(a.ev('SY.conf.length'), 1);
  assert.equal(await a.ev(`syResolve('g_${gid(1)}','mine')`), 'ok'); await a.sync(); assert.equal(fake.userDocs('anna@esempio.it').get('g_' + gid(1)).data.name, 'scritta su A durante lo scarico'); assert.equal(a.pending(), 0);
});

test('accesso con email e password: sessione, errori comprensibili, la password non resta salvata', APP_ONLY, async () => {
  const fake = new FakeSupabase(), d = device(fake); fake.addUser('anna@esempio.it', 'una-password-lunga');
  await assert.rejects(d.ev("syLoginPw('anna@esempio.it','sbagliata')"), e => /email o password errate/.test(e.msg));
  await assert.rejects(d.ev("syLoginPw('altra@esempio.it','una-password-lunga')"), e => /email o password errate/.test(e.msg));   // utente inesistente: stesso messaggio
  fake.pwLimit = true; await assert.rejects(d.ev("syLoginPw('anna@esempio.it','una-password-lunga')"), e => /troppi tentativi/.test(e.msg)); fake.pwLimit = false;
  fake.addUser('nuova@esempio.it', 'x', { confirmed: false }); await assert.rejects(d.ev("syLoginPw('nuova@esempio.it','x')"), e => /account non confermato/.test(e.msg));
  fake.offline = true; await assert.rejects(d.ev("syLoginPw('anna@esempio.it','una-password-lunga')"), e => e.net === true); fake.offline = false;
  fake.fail({ path: /grant_type=password/, status: 403, body: { message: 'vietato' } }); await assert.rejects(d.ev("syLoginPw('anna@esempio.it','una-password-lunga')"), e => e.status === 403 && !/accesso scaduto/.test(e.msg));   // un rifiuto del servizio non è «accesso scaduto»
  await d.ev("syLoginPw('anna@esempio.it','una-password-lunga')");
  assert.equal(d.ev('syIn()'), true); assert.equal(d.ev('SY.email'), 'anna@esempio.it');
  const stored = [...d.app.store.values()].join('\n'); assert.doesNotMatch(stored, /una-password-lunga/);                  // la password non finisce da nessuna parte
  assert.equal(JSON.stringify(fake.log.filter(l => /token\?grant_type=password/.test(l.path)).at(-1).body), JSON.stringify({ email: 'anna@esempio.it', password: 'una-password-lunga' }));
  assert.doesNotMatch(JSON.stringify(fake.log.map(l => l.path)), /una-password-lunga/);                                       // e non compare negli indirizzi
});

test('foglio di accesso: email e password', APP_ONLY, async () => {
  const fake = new FakeSupabase(), d = device(fake); fake.addUser('anna@esempio.it', 'una-password-lunga');
  d.ev("SHEET={k:'syin'}"); let h = d.ev('sheetHtml()');
  assert.match(h, /id="syem"/); assert.match(h, /id="sypwd" type="password" autocomplete="current-password"/); assert.match(h, /data-a="sypw"/);
  // dal foglio: validazioni, errore, successo
  d.ev('syInputs=()=>{}; toast=()=>{}');   // niente DOM: i campi si leggono da SYUI
  d.ev("SYUI.email='non-email';SYUI.pw='x';syUiPw()"); assert.equal(d.ev('SYUI.err'), 'Scrivi un indirizzo email valido.');
  d.ev("SYUI.email='anna@esempio.it';SYUI.pw='';syUiPw()"); assert.equal(d.ev('SYUI.err'), 'Scrivi la password.');
  d.ev("SYUI.pw='sbagliata';syUiPw()"); await new Promise(r => setTimeout(r, 30)); assert.equal(d.ev('SYUI.err'), 'Email o password errate.'); assert.equal(d.ev('SYUI.pw'), ''); assert.equal(d.ev('SHEET.k'), 'syin'); assert.equal(d.ev('syIn()'), false);
  d.ev("SYUI.pw='una-password-lunga';syUiPw()"); await new Promise(r => setTimeout(r, 60)); await d.flush();
  assert.equal(d.ev('syIn()'), true); assert.equal(d.ev('SHEET'), null); assert.equal(d.ev('SYUI.pw'), '');
});

test('configurazione di produzione (app/sync-config.js): indirizzo https del progetto e chiave PUBBLICA (anon), mai la chiave di servizio', APP_ONLY, async () => {
  const fs = await import('node:fs'), path = await import('node:path'), { fileURLToPath } = await import('node:url');
  const src = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../../app/sync-config.js'), 'utf8');
  const url = (src.match(/url:\s*'([^']*)'/) || [])[1], key = (src.match(/key:\s*'([^']*)'/) || [])[1];
  assert.ok(url && key, 'url e key compilati');
  assert.match(url, /^https:\/\/[a-z0-9]{20}\.supabase\.co$/);                                   // solo la base del progetto: niente /rest/v1/
  if (key.startsWith('eyJ')) {                                                                   // chiave in formato JWT (anon / service_role)
    const p = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString());
    assert.equal(p.role, 'anon', 'la chiave deve essere quella pubblica (anon), non service_role'); assert.equal(`https://${p.ref}.supabase.co`, url);
    assert.ok(p.exp * 1000 > Date.now() + 86400000 * 30, 'la chiave non scade a breve');
  } else assert.match(key, /^sb_publishable_/, 'solo chiavi pubbliche (anon o sb_publishable_…)');
  assert.doesNotMatch(src, /service_role['"]?\s*[:=]\s*['"]eyJ|sb_secret_/);
  const app = loadApp({ globals: { FSC_SYNC: { url, key } } }); assert.equal(app.ev('syOn()'), true);
});

test('linee salvate: arrivano all\'altro dispositivo, si uniscono, e una rosa scritta da una versione che non le conosce non le cancella', APP_ONLY, async () => {
  const { fake, a, b } = await pair(); const ros = () => fake.userDocs('anna@esempio.it').get('roster').data, nomi = d => (d.S().lines || []).map(l => l.name).sort();
  assert.equal('ln' in ros(), false, 'chi non le usa invia la rosa di sempre');
  a.edit("S.lines=[{id:'l1',name:'Attacco',ids:['a','b']}]"); await a.sync('push'); await b.sync(); assert.deepEqual(nomi(b), ['Attacco']);
  a.edit("S.lines.push({id:'l2',name:'Zona',ids:['c']})"); b.edit("S.lines.push({id:'l3',name:'Uomo',ids:['d']})"); await a.sync('push'); await b.sync();
  await b.ev("syResolve('roster','merge')"); await b.sync(); await a.sync();
  for (const d of [a, b]) assert.deepEqual(nomi(d), ['Attacco', 'Uomo', 'Zona']);
  b.ev("S.lines=undefined"); b.edit("S.roster.push({id:'xo',name:'Vecchia'})"); await b.sync('push'); assert.equal('ln' in ros(), false);
  await a.sync(); assert.equal(a.S().roster.some(p => p.id === 'xo'), true); assert.deepEqual(nomi(a), ['Attacco', 'Uomo', 'Zona']);
});

const setNet = (d, f) => { d.app.sb.__net = f; d.ev('SYNET=__net'); };

test('risposta dell\'invio persa: con un solo dispositivo non nasce nessun conflitto, nemmeno dopo aver riaperto l\'app', APP_ONLY, async () => {
  for (const reopen of [false, true]) {
    const fake = new FakeSupabase(); let a = device(fake, { state: mkState(1) }); await a.join();
    const net = a.app.sb.__net;
    setNet(a, async (m, p, o) => { const r = await net(m, p, o); if (/put_docs/.test(p)) throw a.ev('syErr(0,null,true)'); return r; });   // il servizio ha scritto, la risposta non arriva
    a.edit(`${G(1)}.notes='uno'`); await a.sync('push'); assert.equal(a.pending(), 1);
    if (reopen) {   // app chiusa e riaperta: vale ciò che è rimasto sul dispositivo
      const old = a, store = Object.fromEntries(old.app.store); a = device(fake); Object.entries(store).forEach(([k, v]) => a.app.store.set(k, v));
      a.ev('init03(); lsRebuild(); syLoad()');
    } else setNet(a, net);
    a.edit(`${G(1)}.notes='due'`); await a.sync('full');
    assert.deepEqual(conf(a), []); assert.equal(a.pending(), 0);
    const b = device(fake); await b.join(); assert.equal(b.S().games[0].notes, 'due');
  }
});

test('una vera modifica su un altro dispositivo dopo una risposta persa resta un conflitto', APP_ONLY, async () => {
  const { a, b } = await pair(1);
  const net = a.app.sb.__net;
  setNet(a, async (m, p, o) => { const r = await net(m, p, o); if (/put_docs/.test(p)) throw a.ev('syErr(0,null,true)'); return r; });
  a.edit(`${G(1)}.notes='uno'`); await a.sync('push'); setNet(a, net);
  await b.sync(); b.edit(`${G(1)}.notes='da B'`); await b.sync();
  a.edit(`${G(1)}.notes='due'`); await a.sync();
  assert.equal(conf(a).length, 1); assert.equal(a.S().games[0].notes, 'due');
});

test('partita modificata qui mentre si scaricava, con l\'orologio indietro: non viene sostituita in silenzio', APP_ONLY, async () => {
  const { fake, a, b } = await pair(1);
  a.edit(`${G(1)}.notes='da A'`); await a.sync();
  const net = b.app.sb.__net; let done = false;
  b.app.sb.__now = () => 1; b.ev('Date.now=__now');   // orologio molto indietro
  setNet(b, async (m, p, o) => { const r = await net(m, p, o); if (!done && /select=id,u,deleted,data/.test(p)) { done = true; b.ev(`${G(1)}.notes='da B'; save()`); } return r; });
  await b.sync(); assert.equal(done, true); assert.equal(b.S().games[0].notes, 'da B');
  await b.sync(); assert.equal(conf(b).length, 1, 'le due versioni si confrontano: decide l\'utente');
});

test('la partita aperta aggiornata da un altro dispositivo si ridisegna subito', APP_ONLY, async () => {
  const { a, b } = await pair(1);
  b.ev(`__dis=0; renderKeep=()=>{__dis++}; S.gid='${gid(1)}'; S.tab='game'; ED=0`);
  await b.sync(); assert.equal(b.ev('__dis'), 0, 'niente di nuovo: non si disturba chi sta registrando');
  a.edit(`${G(1)}.notes='nuova'`); await a.sync(); await b.sync();
  assert.ok(b.ev('__dis') > 0); assert.equal(b.ev('ED'), null);
});

// ---- ripristini ed eliminazioni con l'account attivo ----
const restore = async (d, j) => { d.app.sb.__j = j; d.ev('archLoadJson=async()=>__j'); await d.ev("archRestore('x')"); await d.flush(); };

test('ripristinare una copia vecchia: ciò che si è ripristinato arriva anche sugli altri dispositivi, partite eliminate comprese', APP_ONLY, async () => {
  const { fake, a, b } = await pair(3); const copy = JSON.stringify(a.S()), same = a.S().games.find(g => g.id === gid(3)).u;
  a.edit(`S.dels=['${gid(1)}'];S.games=S.games.filter(g=>g.id!=='${gid(1)}');${G(2)}.notes='sbagliata';S.roster[0].name='Sbagliato'`); await a.sync(); await b.sync();
  assert.deepEqual(b.ids().sort(), [gid(2), gid(3)].sort()); assert.equal(b.S().games.find(g => g.id === gid(2)).notes, 'sbagliata');
  fake.advance(1000); await restore(a, copy); await a.sync(); await b.sync();
  for (const d of [a, b]) { assert.deepEqual(d.ids().sort(), [gid(1), gid(2), gid(3)].sort()); assert.notEqual(d.S().games.find(g => g.id === gid(2)).notes, 'sbagliata'); assert.notEqual(d.S().roster[0].name, 'Sbagliato'); assert.equal(conf(d).length, 0); }
  assert.equal(a.S().games.find(g => g.id === gid(3)).u, same, 'chi non è cambiato non si rimanda');
  // e la partita ripristinata si può eliminare di nuovo, dappertutto
  a.edit(`S.dels.push('${gid(1)}');S.games=S.games.filter(g=>g.id!=='${gid(1)}')`); await a.sync(); await b.sync();
  assert.deepEqual(b.ids().sort(), [gid(2), gid(3)].sort());
});

test('dati del dispositivo persi e copia vecchia: se online c\'è di più recente, vince quello', APP_ONLY, async () => {
  const { a, b } = await pair(2); const copy = JSON.stringify(a.S());
  a.edit(`${G(1)}.notes='più recente'`); await a.sync();
  a.ev('SAVELOCK=true;S.games=[];S.roster=[]'); await restore(a, copy);
  assert.notEqual(a.S().games.find(g => g.id === gid(1)).notes, 'più recente');
  await a.sync(); await b.sync();
  for (const d of [a, b]) assert.equal(d.S().games.find(g => g.id === gid(1)).notes, 'più recente');
});

test('partita eliminata e poi reimportata identica: torna anche sugli altri dispositivi', APP_ONLY, async () => {
  const { a, b } = await pair(2); const g = JSON.stringify(a.S().games.find(x => x.id === gid(1)));
  a.edit(`S.dels=['${gid(1)}'];S.games=S.games.filter(x=>x.id!=='${gid(1)}')`); await a.sync(); await b.sync(); assert.deepEqual(b.ids(), [gid(2)]);
  a.app.sb.__g = JSON.parse(g); a.edit(`S.dels=[];S.games.push(__g)`); await a.sync(); await b.sync();
  assert.deepEqual(b.ids().sort(), [gid(1), gid(2)].sort());
});
