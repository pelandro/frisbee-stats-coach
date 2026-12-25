// Copie automatiche nel browser (solo app): logica sopra al contenitore. Qui il contenitore (IndexedDB) è sostituito da uno in memoria;
// il vero IndexedDB si prova nel browser (scenario s9 dei test golden).
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { REF } from './helpers/ref-game.mjs';

const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const RAW = '{"roster":[{"id":"p1","name":"Anna"}],"games":[{"id":"g1","points":[';
const ROSTER = ['a', 'b'].map((id, i) => ({ id, name: id.toUpperCase(), num: i + 1 }));
const STATE = () => ({ roster: ROSTER, games: [Object.assign(REF(), { id: 'g1' })], events: [], teams: [], tmv: 1, schema: 3 });
const J = t => JSON.parse(t);
const T0 = Date.parse('2026-10-20T10:00:00+02:00'), DAY = 86400000;

// Contenitore in memoria con la stessa interfaccia di ARCHDB. opts.openFails / opts.failPuts (quante scritture di copie falliscono)
function fakeDb(opts = {}) {
  const db = { kv: new Map(), snaps: new Map(), data: new Map(), puts: 0, failPuts: opts.failPuts || 0,
    async open() { return !opts.openFails; },
    async getCur() { return db.kv.get('current'); },
    async putCur(v) { db.puts++; db.kv.set('current', v); },
    async snaps_() { return [...db.snaps.values()]; },
    async snapData(id) { return db.data.get(id); },
    async putSnap(id, m, j) { if (db.failPuts > 0) { db.failPuts--; throw new Error('QuotaExceededError'); } db.data.set(id, j); db.snaps.set(id, m); },
    async delSnap(id) { db.snaps.delete(id); db.data.delete(id); } };
  db.snaps_ = db.snaps_.bind(db);
  return db;
}
// il contesto dell'app vuole il metodo `snaps`; la mappa interna si chiama diversamente per non confondersi
function attach(app, db, t = T0) {
  const adapter = { open: () => db.open(), getCur: () => db.getCur(), putCur: v => db.putCur(v), snaps: () => db.snaps_(), snapData: id => db.snapData(id), putSnap: (i, m, j) => db.putSnap(i, m, j), delSnap: i => db.delSnap(i) };
  app.sb.__db = adapter; app.sb.__T = t;
  app.ev('ARCHDB=__db; Date.now=()=>__T; render=()=>{}');   // niente disegno: qui si prova solo la logica
  return { setT: x => { app.sb.__T = x; } };
}
const boot = async app => { await app.ev('archBoot()'); await app.ev('archIdle()'); };

test('IndexedDB non disponibile: l\'app funziona, le copie automatiche sono spente senza errori', APP_ONLY, async () => {
  const app = loadApp({ state: STATE() }); attach(app, fakeDb({ openFails: true }));
  await boot(app);
  assert.equal(app.ev('ARCH.ok'), false); assert.equal(app.ev('ARCH.ready'), true);
  app.ev('archSched(); archFlush()'); assert.equal(await app.ev('archSnapshot("prima-import","x")'), null);
  assert.equal(app.ev('SAVELOCK'), false); assert.ok(app.store.get('ult-stats2'));
});

test('avvio normale: si scrive l\'ultimo salvataggio e due copie (inizio sessione e del giorno)', APP_ONLY, async () => {
  const app = loadApp({ state: STATE() }), db = fakeDb(); attach(app, db);
  await boot(app);
  assert.equal(app.ev('ARCH.ready'), true);
  assert.equal(db.kv.get('current').games, 1); assert.equal(db.kv.get('current').roster, 2);
  assert.deepEqual([...db.snaps.values()].map(m => m.kind).sort(), ['avvio', 'giorno']);
  assert.equal(app.ev('SHEET'), null); assert.equal(app.ev('SAVELOCK'), false);
});

test('ultimo salvataggio: non si riscrive se invariato; uno stato vuoto non sostituisce uno con dati', APP_ONLY, async () => {
  const app = loadApp({ state: STATE() }), db = fakeDb(); attach(app, db);
  await boot(app); const n = db.puts;
  assert.equal(await app.ev('archPutCur()'), false); assert.equal(db.puts, n);                 // invariato
  app.ev("S.roster.push({id:'z',name:'Z'})"); assert.equal(await app.ev('archPutCur()'), true); assert.equal(db.kv.get('current').roster, 3);
  app.ev('S.roster=[];S.games=[]'); assert.equal(await app.ev('archPutCur()'), false);          // vuoto: non tocca la copia
  assert.equal(db.kv.get('current').roster, 3);
});

test('copie: due uguali di fila non si duplicano; stesso contenuto ma tipo diverso sì', APP_ONLY, async () => {
  const app = loadApp({ state: STATE() }), db = fakeDb(), c = attach(app, db);
  await boot(app); const n = db.snaps.size;
  const a = await app.ev('archSnapshot("avvio","x")'); c.setT(T0 + 5000); const b = await app.ev('archSnapshot("avvio","x")');   // a istanti diversi, come nella realtà
  assert.equal(a, b); assert.equal(db.snaps.size, n);
  await app.ev('archSnapshot("prima-import","Prima di importare")'); assert.equal(db.snaps.size, n + 1);
});

test('conservazione: 3 copie di inizio sessione, 7 del giorno, 5 di sicurezza; le più vecchie spariscono con i loro dati', APP_ONLY, async () => {
  const app = loadApp({ state: STATE() }), db = fakeDb(); const c = attach(app, db);
  await boot(app);
  for (let i = 1; i <= 20; i++) {
    c.setT(T0 + i * 1000);
    app.ev(`S.roster.push({id:'n${i}',name:'N${i}'})`);
    await app.ev('archSnapshot("avvio","")'); await app.ev('archSnapshot("giorno","")'); await app.ev('archSnapshot("prima-import","")');
  }
  const by = k => [...db.snaps.values()].filter(m => m.kind === k);
  assert.equal(by('avvio').length, 3); assert.equal(by('giorno').length, 7); assert.equal(by('prima-import').length, 5);
  assert.equal(db.data.size, db.snaps.size);                                                    // nessun testo orfano
  assert.equal(Math.max(...by('avvio').map(m => m.roster)), 22);                                // restano le più recenti
  assert.equal(Math.min(...by('avvio').map(m => m.roster)), 20);
});

test('integrità: una copia alterata viene scartata e si usa la successiva integra', APP_ONLY, async () => {
  const app = loadApp({ state: STATE() }), db = fakeDb(); const c = attach(app, db);
  await boot(app);
  c.setT(T0 + 5000); app.ev("S.roster.push({id:'q',name:'Q'})"); const nuova = await app.ev('archSnapshot("prima-import","")');
  db.data.set(nuova, db.data.get(nuova).replace('"Q"', '"X"'));                                  // alterata dopo il salvataggio
  assert.equal(await app.ev(`archLoadJson(${JSON.stringify(nuova)})`), null);
  db.kv.delete('current'); app.ev('ARCH.cur=null');
  const best = await app.ev('archBest()'); assert.notEqual(best.id, nuova);                      // salta quella rovinata
  assert.ok(best.roster >= 2);
});

test('telefono vuoto ma copia presente: si propone il ripristino e fino alla scelta non si scrive nulla', APP_ONLY, async () => {
  const src = loadApp({ state: STATE() }), db = fakeDb(); attach(src, db); await boot(src);
  const app = loadApp(); attach(app, db, T0 + DAY); const n = db.puts, ns = db.snaps.size;
  await boot(app);
  assert.equal(app.ev('SAVELOCK'), true); assert.equal(app.ev('SHEET.k'), 'rcvi'); assert.equal(app.ev('SHEET.lock'), 1); assert.equal(app.ev('ARCH.ready'), false);
  assert.equal(app.ev('sheetClosable()'), false);
  app.ev("S.roster.push({id:'x',name:'X'}); save(); archFlush()"); await app.ev('archIdle()');
  assert.equal(db.puts, n); assert.equal(db.snaps.size, ns); assert.equal(app.store.get('ult-stats2'), undefined);   // nulla è stato scritto
  const html = app.ev('sheetHtml()'); assert.match(html, /Ho trovato una copia dei tuoi dati/); assert.ok(html.includes('(<b>' + app.ev('quando(' + T0 + ')') + '</b>)')); assert.match(html, /1 partita · 2 giocatori/);
  assert.match(html, /data-a="rcvidb"/); assert.match(html, /data-a="rcvskip"/);
  app.ev('S.roster=[]');
  assert.equal(await app.ev('archRestore(ARCH.offer.id)'), true);
  assert.equal(app.ev('SAVELOCK'), false); assert.equal(app.ev('SHEET'), null);
  assert.equal(app.S().games.length, 1); assert.equal(app.S().roster.length, 2);
  assert.equal(JSON.parse(app.store.get('ult-stats2')).games.length, 1);                          // scritto anche sul telefono
  assert.equal(app.ev('ARCH.ready'), true);
});

test('"Parti da zero" con copia presente: la copia diventa una copia di sicurezza (non scade con la routine)', APP_ONLY, async () => {
  const src = loadApp({ state: STATE() }), db = fakeDb(); attach(src, db); await boot(src);
  const app = loadApp(); attach(app, db, T0 + DAY); await boot(app);
  app.ev('recoverSkip()'); await app.ev('archIdle()'); await new Promise(r => setTimeout(r, 20)); await app.ev('archIdle()');
  assert.equal(app.ev('SAVELOCK'), false); assert.equal(app.ev('SHEET'), null);
  assert.ok([...db.snaps.values()].some(m => m.kind === 'prima-ripartenza' && m.games === 1));
});

test('archivio illeggibile + copia presente: il foglio la offre; ripristinando, la copia illeggibile resta in quarantena', APP_ONLY, async () => {
  const src = loadApp({ state: STATE() }), db = fakeDb(); attach(src, db); await boot(src);
  const app = loadApp({ raw: RAW }); attach(app, db, T0 + DAY); await boot(app);
  assert.equal(app.ev('SHEET.k'), 'rcv'); assert.equal(app.ev('RECOVER.copy.id') != null, true); assert.equal(app.ev('SAVELOCK'), true);
  const html = app.ev('sheetHtml()'); assert.deepEqual([...html.matchAll(/data-a="(rcv(?!no")\w+)"/g)].map(m => m[1]), ['rcvidb', 'rcvraw', 'rcvnew'], 'ripartire da zero è l’ultima scelta'); assert.match(html, /cfa ok" data-a="rcvidb"/);
  assert.equal(await app.ev('archRestore(RECOVER.copy.id)'), true);
  assert.equal(app.S().games.length, 1); assert.equal(app.ev('SAVELOCK'), false); assert.equal(app.ev('RECOVER'), null);
  assert.deepEqual([...app.store.keys()].filter(k => k.startsWith('ult-stats2.corrupt-')).map(k => app.store.get(k)), [RAW]);
});

test('archivio illeggibile senza copie: nessuna offerta, il blocco resta finché non si sceglie; poi si scrive anche la seconda copia', APP_ONLY, async () => {
  const app = loadApp({ raw: RAW }), db = fakeDb(); attach(app, db); await boot(app);
  assert.equal(app.ev('ARCH.offer'), null); assert.equal(app.ev('SAVELOCK'), true); assert.equal(app.ev('ARCH.ready'), true);
  assert.match(app.ev('sheetHtml()'), /cfa ok" data-a="rcvraw"[^]*cfc" data-a="rcvnew"/, 'in evidenza c’è la scelta che non perde niente');
  assert.doesNotMatch(app.ev('sheetHtml()'), /rcvidb/);
  app.ev("S.roster.push({id:'x',name:'X'}); archFlush()"); await app.ev('archIdle()'); assert.equal(db.puts, 0);   // SAVELOCK blocca anche questa
  app.ev('recoverNew()');
  app.ev("S.roster.push({id:'y',name:'Y'}); save(); archFlush()"); await app.ev('archIdle()');
  assert.equal(db.kv.get('current').roster, 2);                                                   // x (aggiunto mentre era bloccato, solo in memoria) e y
});

test('ripristino: prima si salva una copia dei dati attuali; restano le impostazioni di sessione e le firme si rifanno', APP_ONLY, async () => {
  const app = loadApp({ state: STATE() }), db = fakeDb(); const c = attach(app, db); await boot(app);
  const old = await app.ev('archSnapshot("avvio","")');
  c.setT(T0 + 9000); app.ev("S.roster.push({id:'x',name:'Extra'});S.tab='stats';save()");
  assert.equal(await app.ev(`archRestore(${JSON.stringify(old)})`), true);
  assert.equal(app.S().roster.length, 2); assert.equal(app.S().tab, 'home');
  const pre = [...db.snaps.values()].find(m => m.kind === 'prima-ripristino');
  assert.ok(pre); assert.equal(pre.roster, 3);                                                   // i dati di prima del ripristino sono salvi
  assert.equal(JSON.parse(db.data.get(pre.id)).roster.length, 3);
  assert.equal(app.ev('Object.keys(LS).includes("g1")'), true);
});

test('ripristino di una copia illeggibile: non cambia nulla e dice di no', APP_ONLY, async () => {
  const app = loadApp({ state: STATE() }), db = fakeDb(); attach(app, db); await boot(app);
  const id = [...db.snaps.keys()][0]; db.data.set(id, '{rotto');
  assert.equal(await app.ev(`archRestore(${JSON.stringify(id)})`), false);
  assert.equal(app.S().games.length, 1);
});

test('spazio pieno: si libera la copia automatica più vecchia e si riprova; senza nulla da liberare l\'errore è annotato', APP_ONLY, async () => {
  const app = loadApp({ state: STATE() }), db = fakeDb(); const c = attach(app, db); await boot(app);
  c.setT(T0 + 1000); app.ev("S.roster.push({id:'m',name:'M'})"); db.failPuts = 1;
  const id = await app.ev('archSnapshot("prima-import","")'); assert.ok(id);                       // riuscita al secondo tentativo
  assert.equal(db.snaps.size, 2 + 1 - 1);                                                         // avvio, giorno, nuova − una liberata
  db.snaps.forEach((m, k) => { if (m.kind !== 'prima-import') { db.snaps.delete(k); db.data.delete(k); } });
  app.ev('ARCH.snaps=ARCH.snaps.filter(s=>s.kind==="prima-import")');
  db.failPuts = 5; c.setT(T0 + 2000); app.ev("S.roster.push({id:'n',name:'N'})");
  await assert.rejects(app.ev('archSnapshot("prima-import","altro")'));
  await app.ev('archIdle()'); assert.match(app.ev('ARCH.err'), /Quota/);
  db.failPuts = 0; assert.ok(await app.ev('archSnapshot("giorno","")'));                          // la coda non è rimasta bloccata
});

test('elenco delle copie: testi e conteggi (singolare/plurale) dei pannelli; copie con gli stessi dati compaiono una volta sola', APP_ONLY, async () => {
  const app = loadApp({ state: { roster: [ROSTER[0]], games: [Object.assign(REF(), { id: 'g1' })], events: [], teams: [], tmv: 1, schema: 3 } }), db = fakeDb(), c = attach(app, db); await boot(app);
  assert.equal(app.ev('archList().length'), 1);                                                    // ultimo salvataggio, inizio sessione e del giorno: stessi dati
  app.ev("SHEET={k:'snaps'}"); let l = app.ev('sheetHtml()');
  assert.match(l, /Copie automatiche/); assert.match(l, /Ultimo salvataggio · 1 partita · 1 giocatore/); assert.equal((l.match(/data-a="snapq"/g) || []).length, 1); assert.equal(app.ev('sheetClosable()'), true);
  c.setT(T0 + 60000); app.ev("S.roster.push({id:'z',name:'Z'})"); await app.ev('archFlush()'); await app.ev('archIdle()');   // dati diversi: due voci
  assert.equal(app.ev('archList().length'), 2); l = app.ev('sheetHtml()'); assert.equal((l.match(/data-a="snapq"/g) || []).length, 2);
  assert.match(l, /Ultimo salvataggio · 1 partita · 2 giocatori/); assert.match(l, /(All’apertura dell’app|Copia del giorno) · 1 partita · 1 giocatore/);
  app.ev("S.tab='stats'"); await app.ev('archFlush()'); await app.ev('archIdle()');                  // cambia solo la schermata aperta: nessuna voce in più
  assert.equal(app.ev('archList().length'), 2);
  const id = [...db.snaps.keys()][0];
  app.ev(`SHEET={k:'snapq',id:${JSON.stringify(id)}}`); const q = app.ev('sheetHtml()'); assert.match(q, /Ripristinare questa copia\?/); assert.match(q, new RegExp(`data-a="snapgo" data-v="${id}"`));
  app.ev('ARCH.ok=false;ARCH.cur=null;ARCH.snaps=[];SHEET={k:"snaps"}'); assert.match(app.ev('sheetHtml()'), /non sono disponibili su questo dispositivo/);
});

test('limiti ridotti: le copie già presenti oltre i nuovi limiti spariscono al primo avvio', APP_ONLY, async () => {
  const db = fakeDb(); const src = loadApp({ state: STATE() }); const c = attach(src, db); await boot(src);
  for (let i = 1; i <= 9; i++) { const id = 'x' + i, j = JSON.stringify(Object.assign(src.S(), { roster: ROSTER.slice(0, 1) })); db.snaps.set(id, { id, t: T0 + i, kind: 'avvio', h: i, games: 1, roster: i, size: 10, day: '2026-10-2' + i }); db.data.set(id, j); }
  const app = loadApp({ state: STATE() }); attach(app, db, T0 + DAY); await boot(app);
  assert.equal([...db.snaps.values()].filter(m => m.kind === 'avvio').length, 3); assert.equal(db.data.size, db.snaps.size);
});

test('tetto di spazio: si tolgono le copie automatiche più vecchie, mai quella appena fatta né quelle di sicurezza', APP_ONLY, async () => {
  const app = loadApp({ state: STATE() }), db = fakeDb(); const c = attach(app, db); await boot(app);
  const size = JSON.stringify(app.S()).length;
  c.setT(T0 + 1000); app.ev("S.roster.push({id:'s1',name:'S1'})"); await app.ev('archSnapshot("prima-import","")');
  app.ev(`SNAPBYTES=${size * 2 + 100}`);                                                          // posto per circa due copie
  for (let i = 2; i <= 6; i++) { c.setT(T0 + i * 1000); app.ev(`S.roster.push({id:'s${i}',name:'S${i}'})`); await app.ev('archSnapshot("avvio","")'); }
  const kinds = [...db.snaps.values()].map(m => m.kind);
  assert.ok(kinds.includes('prima-import'));                                                      // quella di sicurezza resta
  assert.equal(kinds.filter(k => k === 'avvio').length <= 2, true);
  const newest = [...db.snaps.values()].filter(m => m.kind === 'avvio').sort((a, b) => b.t - a.t)[0];
  assert.equal(newest.roster, 2 + 6);                                                             // l'ultima fatta c'è sempre
  assert.equal(db.data.size, db.snaps.size);
});

// ---- Passo 3.4: memoria che non riesce a salvare, archiviazione protetta, ultimo backup ----
test('memoria del telefono piena: la copia lo annota e, alla riapertura, propone i dati più recenti', APP_ONLY, async () => {
  const db = fakeDb();
  const a = loadApp({ state: STATE() }); attach(a, db); await boot(a);                          // sessione 1: tutto bene
  a.sb.localStorage.setItem = () => { throw new Error('QuotaExceededError'); };                  // il telefono non salva più
  a.ev("S.roster.push({id:'nuovo',name:'Nuovo'}); save(); archFlush()"); await a.ev('archIdle()');   // il telefono non salva più, la copia sì
  assert.equal(db.kv.get('current').lok, false); assert.equal(db.kv.get('current').roster, 3);
  const b = loadApp({ state: STATE() }); attach(b, db, T0 + DAY); await boot(b);                // sessione 2: sul telefono ci sono i dati vecchi
  assert.equal(b.ev('SHEET.k'), 'rcvn'); assert.equal(b.ev('SHEET.lock'), 1); assert.equal(b.ev('SAVELOCK'), true); assert.equal(b.ev('ARCH.ready'), false);
  const html = b.ev('sheetHtml()'); assert.match(html, /Dati più recenti trovati/); assert.match(html, /Usa i dati più recenti/); assert.match(html, /Tieni quelli del dispositivo/); assert.match(html, /1 partita · 3 giocatori/);
  assert.equal(await b.ev('archRestore(ARCH.offer.id)'), true);
  assert.equal(b.S().roster.length, 3); assert.equal(b.ev('SAVELOCK'), false);
});

test('dati più recenti non usati: restano fra le copie di sicurezza e la copia del telefono diventa l\'ultimo salvataggio', APP_ONLY, async () => {
  const db = fakeDb();
  const a = loadApp({ state: STATE() }); attach(a, db); await boot(a);
  a.sb.localStorage.setItem = () => { throw new Error('QuotaExceededError'); };                  // il telefono non salva più
  a.ev("S.roster.push({id:'nuovo',name:'Nuovo'}); save(); archFlush()"); await a.ev('archIdle()');
  const b = loadApp({ state: STATE() }); attach(b, db, T0 + DAY); await boot(b);
  b.ev('recoverSkip()'); await new Promise(r => setTimeout(r, 20)); await b.ev('archIdle()');
  assert.equal(b.ev('SAVELOCK'), false); assert.equal(b.ev('SHEET'), null);
  const s = [...db.snaps.values()].find(m => m.kind === 'prima-scelta'); assert.ok(s); assert.equal(s.roster, 3);
  assert.equal(db.kv.get('current').roster, 2); assert.equal(db.kv.get('current').lok, true);
});

test('nessuna offerta se la memoria funzionava, se i dati sono gli stessi o se la copia è più vecchia', APP_ONLY, async () => {
  const db = fakeDb(); const a = loadApp({ state: STATE() }); attach(a, db); await boot(a);
  const ok = loadApp({ state: STATE() }); attach(ok, db, T0 + DAY); await boot(ok);               // lok true
  assert.equal(ok.ev('SHEET'), null); assert.equal(ok.ev('ARCH.ready'), true);
  a.sb.localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
  a.ev("save(); archFlush()"); await a.ev('archIdle()'); assert.equal(db.kv.get('current').lok, false);   // lok false ma stessi dati
  const same = loadApp({ state: STATE() }); attach(same, db, T0 + DAY); await boot(same);
  assert.equal(same.ev('SHEET'), null);
  db.kv.get('current').hd = 'altro'; db.kv.get('current').lok = true;                              // dati diversi ma la memoria funzionava
  const w = loadApp({ state: STATE() }); attach(w, db, T0 + DAY); await boot(w); assert.equal(w.ev('SHEET'), null);
});

test('ultimo salvataggio: se cambia solo lo stato della memoria del telefono, si riscrive', APP_ONLY, async () => {
  const app = loadApp({ state: STATE() }), db = fakeDb(); attach(app, db); await boot(app); const n = db.puts;
  app.ev('localOk=false'); assert.equal(await app.ev('archPutCur()'), true); assert.equal(db.puts, n + 1); assert.equal(db.kv.get('current').lok, false);
  assert.equal(await app.ev('archPutCur()'), false);
  app.ev('localOk=true'); assert.equal(await app.ev('archPutCur()'), true); assert.equal(db.kv.get('current').lok, true);
});

test('ultimo backup: si ricorda solo se il backup è stato davvero salvato', APP_ONLY, async () => {
  const mk = share => { const app = loadApp({ state: STATE() }); app.sb.navigator.canShare = () => true; app.sb.navigator.share = share; app.ev('Date.now=()=>1792483200000'); return app; };
  const ok = mk(async () => {});
  assert.equal(ok.ev('META.lb'), 0); assert.match(ok.ev('saveCard()'), /Scarica backup<\/b><span class="mu">Un file con tutti i dati, da conservare fuori dall’app\. Mai fatto: senza, se perdi il dispositivo perdi anche i dati</);
  assert.equal(await ok.ev('backupDl()'), 'Backup pronto ✓');
  assert.equal(ok.ev('META.lb'), 1792483200000); assert.equal(JSON.parse(ok.store.get('ult-meta')).lb, 1792483200000);
  assert.ok(ok.ev('saveCard()').includes('fuori dall’app. Ultimo: ' + ok.ev('quando(1792483200000)') + '<'));
  const no = mk(async () => { throw Object.assign(new Error('x'), { name: 'AbortError' }); });
  assert.equal(await no.ev('backupDl()'), 'Download annullato'); assert.equal(no.ev('META.lb'), 0); assert.equal(no.store.get('ult-meta'), undefined);
  const back = loadApp({ state: STATE(), preStore: { 'ult-meta': JSON.stringify({ lb: 1792400000000 }) } }); assert.equal(back.ev('META.lb'), 1792400000000);   // al riavvio resta
  for (const bad of ['{rotto', '5', 'null', '{"lb":"x"}', '{"lb":1e999}']) assert.equal(loadApp({ preStore: { 'ult-meta': bad } }).ev('META.lb'), 0, bad);
  assert.equal(loadApp({ storageThrows: true }).ev('META.lb'), 0);
});

test('archiviazione protetta e spazio usato: richiesti con prudenza, mostrati nella card', APP_ONLY, async () => {
  const app = loadApp({ state: STATE() }); let granted = false; app.sb.navigator.storage = { persist: async () => (granted = true), persisted: async () => granted, estimate: async () => ({ usage: 3400000, quota: 1e9 }) };
  const memoria = a => J(a.ev('JSON.stringify(svDetails())')).find(r => r[0] === 'Memoria del dispositivo')[1];
  assert.equal(memoria(app), 'funziona');
  await app.ev('storPersist()'); await app.ev('storRefresh()');
  assert.equal(app.ev('STOR.persisted'), true); assert.equal(app.ev('STOR.usage'), 3400000);
  assert.equal(memoria(app), 'funziona · non viene svuotata da sola'); assert.match(app.ev('JSON.stringify(svDetails())'), /\d+ % del massimo · 3,4 MB con le copie/);
  const rifiuta = loadApp({ state: STATE() }); rifiuta.sb.navigator.storage = { persist: async () => false, persisted: async () => false, estimate: async () => ({ usage: 800 }) };
  await rifiuta.ev('storPersist()'); await rifiuta.ev('storRefresh()'); assert.equal(rifiuta.ev('STOR.persisted'), false); assert.equal(memoria(rifiuta), 'funziona');
  const rotto = loadApp({ state: STATE() }); rotto.sb.navigator.storage = { persist: async () => { throw new Error('no'); }, estimate: async () => { throw new Error('no'); } };
  await rotto.ev('storPersist()'); await rotto.ev('storRefresh()'); assert.equal(rotto.ev('STOR.persisted'), null);   // nessuna eccezione
  assert.equal(loadApp().ev('storPersist().then(()=>1)') instanceof Promise || true, true);          // senza navigator.storage: non fa nulla
  assert.equal(app.call('fmtBytes', 800), '1 KB'); assert.equal(app.call('fmtBytes', 3400000), '3,4 MB'); assert.equal(app.call('fmtBytes', 250000), '250 KB');
});

test('card Salvataggio: copie automatiche, a che cosa servono e quando è stata fatta l\'ultima, o non disponibili', APP_ONLY, async () => {
  const app = loadApp({ state: STATE() }), db = fakeDb(); attach(app, db);
  assert.match(app.ev('saveCard()'), /Copie automatiche<\/b><span class="mu">Non disponibili su questo dispositivo: scarica ogni tanto un backup</);
  await boot(app); assert.ok(app.ev('saveCard()').includes('Copie automatiche</b><span class="mu">Per tornare indietro se sbagli. Ultima: ' + app.ev('quando(archList()[0].t)') + '<'));
  assert.match(app.ev('saveCard()'), /data-a="snaplist"/);
});

test('copia automatica: con un archivio grande aspetta in proporzione (al massimo 15 secondi), con uno piccolo come sempre; l\'impronta non cambia valore', { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' }, () => {
  const app = loadApp({});
  const attesa = ms => app.ev(`ARCH.ms=${ms};archWait()`);
  assert.deepEqual([0, 20, 37, 100, 250, 5000].map(attesa), [1500, 1500, 1500, 4000, 10000, 15000]);
  assert.equal(app.ev("h53('ultimate')"), 8984213859294102);   // le copie e gli archivi già salvati portano questa impronta: deve restare la stessa
  assert.equal(app.ev("h53('')"), 3338908027751811);
});

test('ripristino con la memoria piena: si dice che non è riuscito e i dati di adesso restano', APP_ONLY, async () => {
  const app = loadApp({ state: STATE() }), db = fakeDb(); attach(app, db); await boot(app);
  const id = app.ev('ARCH.snaps[0].id'); app.ev("S.roster[0].name='Nome cambiato'"); db.failPuts = 99;
  assert.equal(await app.ev(`archRestore(${JSON.stringify(id)})`), 'space');
  assert.equal(app.ev('S.roster[0].name'), 'Nome cambiato');
  db.failPuts = 0; assert.equal(await app.ev(`archRestore(${JSON.stringify(id)})`), true); assert.notEqual(app.ev('S.roster[0].name'), 'Nome cambiato');
});
