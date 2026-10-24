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
    async login() { app.ev('SHEET=null'); await app.ev(`sySendCode(${JSON.stringify(email)})`); await app.ev(`syVerify(${JSON.stringify(email)}, ${JSON.stringify(fake.lastCode(email))})`); },
    async sync(mode = 'full') { await app.ev(`syncNow(${JSON.stringify(mode)})`); await d.flush(); },
    async flush() { for (let i = 0; i < 6; i++) { const q = app.sb.__q.filter(x => x[1] <= 100); app.sb.__q = app.sb.__q.filter(x => x[1] > 100); if (!q.length) break; for (const [f] of q) await f(); } },
    S: () => app.S(), ev: c => app.ev(c),
    edit(code) { fake.advance(1000); app.ev(code); app.ev('save()'); },
    pending: () => app.ev('syPending().length'),
    ids: () => app.S().games.map(g => g.id)
  };
  return d;
}

test('senza configurazione la sincronizzazione è spenta e la card non dice nulla di online', APP_ONLY, () => {
  const app = loadApp({ state: mkState(1) });
  assert.equal(app.ev('syOn()'), false); assert.equal(app.ev('syIn()'), false); assert.doesNotMatch(app.ev('saveCard()'), /Accedi|Account|Online:/);
  app.ev('schedSync()'); assert.equal(app.ev('cloud'), 'off');
  const bad = loadApp({ globals: { FSC_SYNC: { url: 'http://non-sicuro.example', key: 'x' } } }); assert.equal(bad.ev('syOn()'), false);   // solo https
});

test('accesso: codice per email, errori comprensibili, sessione salvata e riletta', APP_ONLY, async () => {
  const fake = new FakeSupabase(), d = device(fake);
  assert.equal(d.ev('syOn()'), true); assert.equal(d.ev('syIn()'), false);
  assert.match(d.ev('saveCard()'), /Online: non hai ancora fatto l’accesso/); assert.match(d.ev('saveCard()'), /data-a="syin"/);
  await assert.rejects(d.ev("sySendCode('non-una-email')"), e => /non valido/.test(e.msg));
  fake.otpLimit = true; await assert.rejects(d.ev("sySendCode('anna@esempio.it')"), e => /troppi tentativi/.test(e.msg)); fake.otpLimit = false;
  await d.ev("sySendCode('anna@esempio.it')");
  await assert.rejects(d.ev("syVerify('anna@esempio.it','000000')"), e => /codice errato o scaduto/.test(e.msg));
  await d.ev(`syVerify('anna@esempio.it', ${JSON.stringify(fake.lastCode('anna@esempio.it'))})`);
  assert.equal(d.ev('syIn()'), true); assert.equal(d.ev('SY.email'), 'anna@esempio.it');
  assert.ok(JSON.parse(d.app.store.get('ult-auth')).refresh_token);
  // riavvio: la sessione si rilegge
  const again = loadApp({ globals: Object.assign({}, CFG), preStore: { 'ult-auth': d.app.store.get('ult-auth'), 'ult-sync': d.app.store.get('ult-sync') || '' } });
  assert.equal(again.ev('syIn()'), true); assert.equal(again.ev('SY.email'), 'anna@esempio.it');
  assert.match(d.ev('saveCard()'), /Account: anna@esempio.it/); assert.match(d.ev('saveCard()'), /data-a="syout"/);
});

test('codice scaduto dopo un\'ora; senza rete l\'invio del codice dice «senza rete»', APP_ONLY, async () => {
  const fake = new FakeSupabase(), d = device(fake);
  await d.ev("sySendCode('anna@esempio.it')"); const c = fake.lastCode('anna@esempio.it'); fake.advance(3600001 + 1);
  await assert.rejects(d.ev(`syVerify('anna@esempio.it', '${c}')`), e => /codice errato o scaduto/.test(e.msg));
  fake.offline = true; await assert.rejects(d.ev("sySendCode('anna@esempio.it')"), e => e.net === true && /senza rete/.test(e.msg));
});

test('piano: scaricare / inviare / già allineati, con lapidi', APP_ONLY, () => {
  const app = loadApp(); const P = (L, R) => app.call('syPlan', L, R);
  const o = (u, del = false) => ({ u, del });
  assert.deepEqual(P({ a: o(5) }, {}), { pull: [], push: ['a'], same: [] });                            // online non c'è
  assert.deepEqual(P({}, { a: o(5) }), { pull: ['a'], push: [], same: [] });                            // qui non c'è
  assert.deepEqual(P({ a: o(5) }, { a: o(9) }), { pull: ['a'], push: [], same: [] });                   // online più recente
  assert.deepEqual(P({ a: o(9) }, { a: o(5) }), { pull: [], push: ['a'], same: [] });                   // qui più recente
  assert.deepEqual(P({ a: o(5) }, { a: o(5) }), { pull: [], push: [], same: ['a'] });
  assert.deepEqual(P({ a: o(5, true) }, {}), { pull: [], push: [], same: [] });                         // lapide per ciò che online non esiste: niente
  assert.deepEqual(P({}, { a: o(5, true) }), { pull: [], push: [], same: [] });                         // eliminata online, qui non c'è: niente
  assert.deepEqual(P({ a: o(9, true) }, { a: o(5) }), { pull: [], push: ['a'], same: [] });             // eliminata qui dopo l'ultima versione online: si invia la lapide
  assert.deepEqual(P({ a: o(5, true) }, { a: o(9) }), { pull: ['a'], push: [], same: [] });             // modificata online dopo l'eliminazione: resta
  assert.deepEqual(P({ a: o(5) }, { a: o(9, true) }), { pull: ['a'], push: [], same: [] });             // eliminata online dopo l'ultima modifica qui: si elimina
  assert.deepEqual(P({ a: o(9) }, { a: o(5, true) }), { pull: [], push: ['a'], same: [] });             // modificata qui dopo l'eliminazione online: risorge
});

test('primo dispositivo: invia tutto; secondo dispositivo vuoto: scarica tutto, senza chiedere nulla', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(3, { events: [{ id: 'e1', name: 'Torneo' }], teams: [{ id: 't1', name: 'Open', mem: ['p1'], nums: {} }] }) });
  await a.login(); await a.sync();
  assert.equal(a.ev('cloud'), 'ok'); assert.equal(a.ev('SY.linked'), true); assert.equal(a.pending(), 0);
  assert.deepEqual([...fake.userDocs('anna@esempio.it').keys()].sort(), ['g_' + gid(1), 'g_' + gid(2), 'g_' + gid(3), 'roster'].sort());
  assert.equal(fake.userDocs('anna@esempio.it').get('roster').data.list.length, 8);
  assert.equal(a.app.ev('SHEET'), null);
  const b = device(fake); await b.login(); await b.sync();
  assert.equal(b.ev('SHEET'), null); assert.equal(b.ev('SY.ask'), null); assert.equal(b.ev('cloud'), 'ok');
  assert.deepEqual(b.ids().sort(), a.ids().sort()); assert.equal(b.S().roster.length, 8); assert.equal(b.S().events.length, 1); assert.equal(b.S().teams[0].name, 'Open');
  assert.deepEqual(b.S().games.map(g => g.u).sort(), a.S().games.map(g => g.u).sort());
  assert.equal(b.pending(), 0);
  const puts = fake.calls(/put_docs/).length; await b.sync(); assert.equal(fake.calls(/put_docs/).length, puts);   // nessun va-e-vieni: scaricato ≠ modificato
  assert.match(b.S().games.map(g => g.name).join(), /vs 1/);
});

test('partita avanzata: passaggi, coordinate, id e tempi viaggiano online intatti; una modifica a un passaggio arriva sull\'altro dispositivo; nessun duplicato', APP_ONLY, async () => {
  const adv = Object.assign(toAvanzata(mkGame(1), { seed: 3, kmin: 1, kspan: 5 }), { u: 2000 });
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(2, { games: [adv, mkGame(2)] }) }); await a.login(); await a.sync();
  const doc = fake.userDocs('anna@esempio.it').get('g_' + adv.id);
  assert.deepEqual(JSON.parse(JSON.stringify(doc.data)), adv);   // il servizio riceve la partita com'è: nessun campo avanzato perso (né aggiunto)
  const b = device(fake); await b.login(); await b.sync();
  const got = b.S().games.find(g => g.id === adv.id); assert.deepEqual(got, adv);
  assert.equal(b.pending(), 0); const puts = fake.calls(/put_docs/).length; await b.sync(); assert.equal(fake.calls(/put_docs/).length, puts);   // scaricare non è modificare
  // correggo un ricevitore sul dispositivo A: arriva su B senza duplicare nulla
  a.edit(`(()=>{const g=S.games.find(x=>x.id===${JSON.stringify(adv.id)});const e=g.points[0].events.find(x=>x.t==='ps');e.r='p8';g.u=Date.now()})()`);
  await a.sync(); await b.sync();
  const after = b.S().games.find(g => g.id === adv.id), ev0 = after.points[0].events.find(x => x.t === 'ps');
  assert.equal(ev0.r, 'p8'); assert.equal(b.S().games.length, 2); assert.equal(after.points[0].events.length, adv.points[0].events.length);
});

test('una modifica fatta su un dispositivo arriva sull\'altro (e solo quella)', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(3) }); await a.login(); await a.sync();
  const b = device(fake); await b.login(); await b.sync();
  b.edit(`S.games.find(g=>g.id==='${gid(2)}').name='Rinominata su B'`);
  assert.equal(b.pending(), 1); await b.sync('push'); assert.equal(b.pending(), 0);
  assert.equal(fake.calls(/put_docs/).at(-1).body.p_docs.length, 1);                                         // inviata solo la partita cambiata
  await a.sync(); assert.equal(a.S().games.find(g => g.id === gid(2)).name, 'Rinominata su B');
  b.edit("S.roster.push({id:'nuovo',name:'Nuovo'})"); await b.sync('push'); await a.sync();
  assert.equal(a.S().roster.length, 9);
});

test('le eliminazioni si propagano e la partita non risorge', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(3) }); await a.login(); await a.sync();
  const b = device(fake); await b.login(); await b.sync();
  a.edit(`S.games=S.games.filter(g=>g.id!=='${gid(2)}');(S.dels=S.dels||[]).push('${gid(2)}')`);
  assert.equal(a.pending(), 1); await a.sync('push'); assert.equal(a.pending(), 0);
  const tomb = fake.userDocs('anna@esempio.it').get('g_' + gid(2)); assert.equal(tomb.deleted, true); assert.equal(tomb.data, null);
  await b.sync(); assert.equal(b.ids().includes(gid(2)), false); assert.ok(b.S().dels.includes(gid(2)));
  await b.sync(); await a.sync(); assert.equal(a.ids().includes(gid(2)), false); assert.equal(b.ids().includes(gid(2)), false);   // nessuna resurrezione
  assert.equal(b.pending(), 0);
});

test('modificata dopo l\'eliminazione (da un altro dispositivo): la partita ritorna ovunque', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(2) }); await a.login(); await a.sync();
  const b = device(fake); await b.login(); await b.sync();
  a.edit(`S.games=S.games.filter(g=>g.id!=='${gid(1)}');(S.dels=S.dels||[]).push('${gid(1)}')`); await a.sync('push');   // A elimina
  b.edit(`S.games.find(g=>g.id==='${gid(1)}').name='Ritoccata dopo'`);                                                // B (offline, non sa) la modifica DOPO
  await b.sync(); assert.equal(fake.userDocs('anna@esempio.it').get('g_' + gid(1)).deleted, false);                    // vince la modifica più recente
  await a.sync(); assert.equal(a.S().games.find(g => g.id === gid(1)).name, 'Ritoccata dopo'); assert.equal(a.S().dels.includes(gid(1)), false);
});

test('conflitto: due dispositivi modificano la stessa partita; vince la più recente e l\'altra versione resta in una copia di sicurezza', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(2) }); await a.login(); await a.sync();
  const b = device(fake); await b.login(); await b.sync();
  b.edit(`S.games.find(g=>g.id==='${gid(1)}').name='Versione B (offline)'`);
  a.edit(`S.games.find(g=>g.id==='${gid(1)}').name='Versione A (più recente)'`); await a.sync('push');
  await b.sync('push');                                                  // B invia: online c'è di meglio → rifiutato, poi scarica
  assert.equal(b.S().games.find(g => g.id === gid(1)).name, 'Versione A (più recente)');
  assert.equal(fake.userDocs('anna@esempio.it').get('g_' + gid(1)).data.name, 'Versione A (più recente)');
  const safe = b.app.store.get('ult-stats2.presync');                      // senza IndexedDB la copia va nella memoria del telefono
  assert.ok(safe && JSON.parse(safe).games.find(g => g.id === gid(1)).name === 'Versione B (offline)');
  assert.equal(b.pending(), 0);
});

test('primo collegamento con dati da entrambe le parti: si chiede, nulla parte prima della scelta; «Unisci» unisce senza perdere niente', APP_ONLY, async () => {
  const fake = new FakeSupabase();
  const a = device(fake, { state: mkState(2) }); await a.login(); await a.sync();                           // online: partite 1-2, 8 giocatori
  const extra = makeRoster(10).slice(8);                                                                      // due giocatori in più solo su B
  const sb = mkState(0, { roster: [...roster.slice(0, 3), ...extra], games: [mkGame(7), mkGame(2, { name: 'vs 2 (B, vecchia)', u: 5 })], ru: 2000 });
  const b = device(fake, { state: sb }); await b.login();
  const puts = fake.calls(/put_docs/).length;
  await b.sync();
  assert.equal(b.ev('SHEET.k'), 'sylink'); assert.equal(b.ev('SHEET.lock'), 1); assert.equal(b.ev('SY.ask.local.games'), 2); assert.equal(b.ev('SY.ask.remote.games'), 2); assert.equal(b.ev('SY.linked'), false);
  assert.equal(fake.calls(/put_docs/).length, puts);                                                          // niente è partito
  const html = b.ev('sheetHtml()'); assert.match(html, /Collegare i dati online\?/); assert.match(html, /data-a="sylink"/); assert.match(html, /data-a="synolink"/); assert.match(html, /2 partite/);
  await b.ev('syLinkMerge()'); await b.sync();
  assert.equal(b.ev('SY.linked'), true); assert.equal(b.ev('SY.ask'), null); assert.equal(b.ev('SHEET'), null);
  assert.deepEqual(b.ids().sort(), [gid(1), gid(2), gid(7)].sort());                                          // unione delle partite
  assert.equal(b.S().games.find(g => g.id === gid(2)).name, 'vs 2');                                          // di ogni partita vince la versione più recente (quella online)
  assert.equal(b.S().roster.length, 10);                                                                      // rosa unita per id: 8 online + 2 solo di B
  assert.ok(b.app.store.get('ult-stats2.presync'));                                                           // copia di sicurezza prima
  await a.sync(); assert.equal(a.S().roster.length, 10); assert.ok(a.ids().includes(gid(7)));                // e arriva anche su A
});

test('«Non collegare»: si esce e non parte nulla', APP_ONLY, async () => {
  const fake = new FakeSupabase(); const a = device(fake, { state: mkState(1) }); await a.login(); await a.sync();
  const b = device(fake, { state: mkState(2, { games: [mkGame(9)] }) }); await b.login(); await b.sync();
  const puts = fake.calls(/put_docs/).length; b.ev('syUiNoLink()');
  assert.equal(b.ev('syIn()'), false); assert.equal(b.ev('SY.ask'), null); assert.equal(fake.calls(/put_docs/).length, puts); assert.equal(b.S().games.length, 1);
});

test('senza rete: le modifiche restano in attesa, lo stato lo dice, al ritorno della rete partono', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(2) }); await a.login(); await a.sync();
  fake.offline = true;
  a.edit(`S.games.find(g=>g.id==='${gid(1)}').name='Offline 1'`); a.edit("S.roster.push({id:'z',name:'Z'})");
  await a.sync('push');
  assert.equal(a.ev('cloud'), 'err'); assert.equal(a.ev('cloudErr'), 'senza rete'); assert.equal(a.pending(), 2);
  assert.match(a.ev('cloudTxt()'), /Salvataggio online non riuscito \(senza rete\)/); assert.match(a.ev('saveCard()'), /2 modifiche in attesa/);
  assert.ok(a.app.sb.__q.some(x => x[1] >= 5000));                                                           // un nuovo tentativo è in programma
  assert.equal(a.S().games[0].name !== undefined, true);                                                     // i dati sul telefono sono intatti
  fake.offline = false; await a.sync('full');
  assert.equal(a.ev('cloud'), 'ok'); assert.equal(a.pending(), 0); assert.equal(fake.userDocs('anna@esempio.it').get('g_' + gid(1)).data.name, 'Offline 1');
  assert.equal(a.ev('SY.tries'), 0);
});

test('rete instabile: tentativi sempre più distanti (5 s, 15 s, 45 s…), al massimo 5 minuti', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(1) }); await a.login(); await a.sync();
  a.edit(`S.games[0].name='x'`);
  const waits = [];
  for (let i = 0; i < 7; i++) { fake.fail({ path: /put_docs/, status: 500, times: 1 }); a.app.sb.__q = []; await a.sync('push'); waits.push(a.app.sb.__q.find(x => x[1] >= 5000)[1]); }
  assert.deepEqual(waits, [5000, 15000, 45000, 135000, 300000, 300000, 300000]);
  assert.equal(a.ev('cloudErr'), 'il servizio non risponde');
});

test('sessione: il token si rinnova da solo, anche se scade o viene rifiutato; dati e modifiche non si perdono', APP_ONLY, async () => {
  const fake = new FakeSupabase({ ttl: 600 }), a = device(fake, { state: mkState(2) }); await a.login(); await a.sync();
  const t1 = a.ev('SY.sess.access_token'); fake.advance(580000);                                              // sta per scadere
  a.edit(`S.games[0].name='dopo il rinnovo'`); await a.sync('push');
  assert.notEqual(a.ev('SY.sess.access_token'), t1); assert.equal(a.ev('cloud'), 'ok'); assert.equal(a.pending(), 0);
  fake.expireAccess(); a.edit(`S.games[0].name='token rifiutato'`); await a.sync('push');                      // rifiutato dal servizio (401): rinnovo e secondo tentativo
  assert.equal(a.ev('cloud'), 'ok'); assert.equal(fake.userDocs('anna@esempio.it').get('g_' + a.ids()[0]).data.name, 'token rifiutato');
  assert.equal(fake.calls(/grant_type=refresh_token/).length, 2);
});

test('sessione revocata: si chiede di accedere di nuovo, i dati restano; dopo il nuovo accesso si riprende', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(2) }); await a.login(); await a.sync();
  fake.revokeAll(); fake.expireAccess();
  a.edit(`S.games[0].name='solo sul telefono'`); await a.sync('push');
  assert.equal(a.ev('syIn()'), false); assert.equal(a.ev('SY.expired'), true); assert.equal(a.ev('cloud'), 'off'); assert.equal(a.ev('cloudErr'), 'accesso scaduto: accedi di nuovo');
  assert.match(a.ev('cloudTxt()'), /online non attivo \(accesso scaduto: accedi di nuovo\)/); assert.match(a.ev('saveCard()'), /data-a="syin"/);
  assert.equal(a.S().games[0].name, 'solo sul telefono'); assert.equal(a.app.store.get('ult-auth'), undefined);
  await a.login(); a.ev('SY.expired=false');
  assert.equal(a.ev('syIn()'), true);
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
  await a.login(); await a.sync();
  const calls = fake.calls(/put_docs/); assert.deepEqual(calls.map(c => c.body.p_docs.length), [20, 20, 6]); assert.equal(fake.userDocs('anna@esempio.it').size, 46);
  const big = fake.mine('user-1'); for (let i = 0; i < 1200; i++) big.set('g_x' + String(i).padStart(5, '0'), { data: { id: 'x' + i }, u: 1, deleted: false });
  const list = await a.ev('syList()'); assert.equal(Object.keys(list).length, 1246);
});

test('uscita: la sessione sparisce, i dati restano, un altro utente riparte da zero', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(2) }); await a.login(); await a.sync();
  await a.ev('syLogout()'); assert.equal(a.ev('syIn()'), false); assert.equal(a.app.store.get('ult-auth'), undefined); assert.equal(a.app.store.get('ult-sync'), undefined); assert.equal(a.S().games.length, 2);
  assert.equal(fake.calls(/logout/).length, 1);
  const o = device(fake, { state: mkState(2), email: 'luca@esempio.it' }); await o.login(); await o.sync();                    // altro utente: spazio separato
  assert.equal(o.ev('SHEET'), null); assert.equal(fake.userDocs('luca@esempio.it').size, 3); assert.equal(fake.userDocs('anna@esempio.it').size, 3);   // spazi online separati: ognuno ha i suoi
});

test('mentre una sincronizzazione è in corso, un\'altra richiesta aspetta e poi parte', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(1) }); await a.login();
  const p1 = a.ev("syncNow('full')"); const p2 = a.ev("syncNow('push')"); await p1; await p2; await a.flush();
  assert.equal(a.pending(), 0); assert.equal(fake.calls(/rest\/v1\/docs\?select=id,u,deleted/).length >= 1, true);
});

test('modifiche appena fatte non si sincronizzano se non ce ne sono in attesa (nessun traffico inutile)', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(2) }); await a.login(); await a.sync();
  const n = fake.log.length; a.ev("S.tab='stats'; save(); schedSync()"); a.app.sb.__q.filter(x => x[1] === 800).forEach(([f]) => f()); await a.flush();
  assert.equal(fake.log.length, n);                                                                          // cambiare schermata non invia nulla
  a.edit(`S.games[0].name='vera modifica'`); a.app.sb.__q.filter(x => x[1] === 800).forEach(([f]) => f()); await new Promise(r => setTimeout(r, 20)); await a.flush();
  assert.equal(a.pending(), 0); assert.equal(fake.calls(/put_docs/).length >= 1, true);
});

test('stato in intestazione e nella card durante e dopo la sincronizzazione', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(1) }); await a.login(); await a.sync();
  assert.match(a.ev('cloudShort()'), /Salvato online/); assert.match(a.ev('cloudTxt()'), /Salvataggio online attivo/);
  assert.match(a.ev('saveCard()'), /ultima sincronizzazione \d\d\/\d\d\/2026 \d\d:\d\d/); assert.doesNotMatch(a.ev('saveCard()'), /in attesa/);
  fake.offline = true; a.edit(`S.games[0].name='y'`); await a.sync('push');
  assert.match(a.ev('cloudShort()'), /Salvataggio online non riuscito/); assert.match(a.ev('saveCard()'), /1 modifica in attesa/);
});

test('una partita eliminata qui e mai arrivata online non resta «in attesa»', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(2) }); await a.login(); await a.sync();
  a.edit(`S.games.push(${JSON.stringify(mkGame(9))})`); a.edit(`S.games=S.games.filter(g=>g.id!=='${gid(9)}');(S.dels=S.dels||[]).push('${gid(9)}')`);
  assert.equal(a.pending(), 1); await a.sync();                                                              // mai inviata: la lapide non serve
  assert.equal(a.pending(), 0); assert.equal(fake.userDocs('anna@esempio.it').has('g_' + gid(9)), false);
});

test('una modifica fatta qui MENTRE si scarica non viene sovrascritta: resta e viene inviata', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: mkState(2) }); await a.login(); await a.sync();
  const b = device(fake); await b.login(); await b.sync();
  b.edit(`S.games.find(g=>g.id==='${gid(1)}').name='da B'`); await b.sync('push');
  let done = false;
  fake.hook = async (m, p) => { if (!done && /select=id,u,deleted,data/.test(p)) { done = true; a.edit(`S.games.find(g=>g.id==='${gid(1)}').name='scritta su A durante lo scarico'`); } };
  await a.sync();
  fake.hook = null;
  assert.equal(a.S().games.find(g => g.id === gid(1)).name, 'scritta su A durante lo scarico');   // non sovrascritta dalla versione scaricata
  await a.sync(); assert.equal(fake.userDocs('anna@esempio.it').get('g_' + gid(1)).data.name, 'scritta su A durante lo scarico'); assert.equal(a.pending(), 0);
});

test('accesso con email e password: sessione, errori comprensibili, la password non resta salvata', APP_ONLY, async () => {
  const fake = new FakeSupabase(), d = device(fake); fake.addUser('anna@esempio.it', 'una-password-lunga');
  await assert.rejects(d.ev("syLoginPw('anna@esempio.it','sbagliata')"), e => /email o password errate/.test(e.msg));
  await assert.rejects(d.ev("syLoginPw('altra@esempio.it','una-password-lunga')"), e => /email o password errate/.test(e.msg));   // utente inesistente: stesso messaggio
  fake.pwLimit = true; await assert.rejects(d.ev("syLoginPw('anna@esempio.it','una-password-lunga')"), e => /troppi tentativi/.test(e.msg)); fake.pwLimit = false;
  fake.addUser('nuova@esempio.it', 'x', { confirmed: false }); await assert.rejects(d.ev("syLoginPw('nuova@esempio.it','x')"), e => /account non confermato/.test(e.msg));
  fake.offline = true; await assert.rejects(d.ev("syLoginPw('anna@esempio.it','una-password-lunga')"), e => e.net === true); fake.offline = false;
  await d.ev("syLoginPw('anna@esempio.it','una-password-lunga')");
  assert.equal(d.ev('syIn()'), true); assert.equal(d.ev('SY.email'), 'anna@esempio.it');
  const stored = [...d.app.store.values()].join('\n'); assert.doesNotMatch(stored, /una-password-lunga/);                  // la password non finisce da nessuna parte
  assert.equal(JSON.stringify(fake.log.filter(l => /token\?grant_type=password/.test(l.path)).at(-1).body), JSON.stringify({ email: 'anna@esempio.it', password: 'una-password-lunga' }));
  assert.doesNotMatch(JSON.stringify(fake.log.map(l => l.path)), /una-password-lunga/);                                       // e non compare negli indirizzi
});

test('foglio di accesso: email e password; il pulsante «codice via email» compare solo se abilitato in configurazione', APP_ONLY, async () => {
  const fake = new FakeSupabase(), d = device(fake); fake.addUser('anna@esempio.it', 'una-password-lunga');
  d.ev("SHEET={k:'syin'}"); let h = d.ev('sheetHtml()');
  assert.match(h, /id="syem"/); assert.match(h, /id="sypwd" type="password" autocomplete="current-password"/); assert.match(h, /data-a="sypw"/); assert.doesNotMatch(h, /data-a="sysend"/);
  const otp = loadApp({ globals: { FSC_SYNC: { url: 'https://fake.supabase.co', key: 'k', otp: true } } }); otp.ev("SHEET={k:'syin'}"); assert.match(otp.ev('sheetHtml()'), /data-a="sysend"/);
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
