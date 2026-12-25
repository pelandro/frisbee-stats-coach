// Esito del salvataggio locale e compatibilità fra versioni (02a persistLocal/SV, 02b svLevel, 34 svAlerts/svSaveNow, 03 newerThanApp, 34a importazione, 34c sincronizzazione).
// In questo ambiente i timer non scattano (setTimeout è un finto): i nuovi tentativi si guidano a mano con SV.retries.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { mkGame, makeRoster, E, mkPoint } from '../fixtures/builders.mjs';

const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const ros = makeRoster(4).map((p, i) => Object.assign({}, p, { id: 'abcd'[i], name: 'G' + 'ABCD'[i], num: i + 1 }));
const game = () => mkGame({ id: 'g1', name: 'vs Torino', roster: ros, tend: 5, points: [mkPoint('O', [E.goal('a', 'b', 'n')])] });
const boot = (o = {}) => { const app = loadApp(o); app.setS({ roster: ros, games: [game()], events: [], teams: [], gid: null, tab: 'home' }); return app; };
const J = (app, c) => { const v = app.ev(c); return v === undefined ? v : JSON.parse(JSON.stringify(v)); };
const failing = (app, name = 'QuotaExceededError') => { const ls = app.sb.localStorage; ls._set = ls._set || ls.setItem; ls.setItem = () => { const e = new Error('The quota has been exceeded'); e.name = name; throw e; }; };
const working = app => { const ls = app.sb.localStorage; if (ls._set) ls.setItem = ls._set; };
const txt = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

test('salvataggio: tutto a posto = livello «ok», nessun avviso, il testo salvato è quello dello stato', APP_ONLY, () => {
  const app = boot(); assert.equal(app.ev('persistLocal()'), true);
  assert.equal(app.ev('svLevel()'), 'ok'); assert.equal(app.ev('svAlerts(false)'), ''); assert.equal(app.ev('svAlerts(true)'), '');
  assert.equal(JSON.parse(app.store.get('ult-stats2')).games.length, 1);
});

test('errore di salvataggio: all\'inizio è «temporaneo» (si riprova da soli, nessun allarme durante la registrazione); poi, se dura, l\'avviso resta e dice se ci sono copie', APP_ONLY, () => {
  const app = boot(); app.ev('persistLocal()'); failing(app);
  assert.equal(app.ev('persistLocal()'), false); assert.equal(app.ev('SYS.localOk'), false);
  assert.equal(app.ev('svLevel()'), 'retry'); assert.equal(app.ev('svAlerts(false)'), ''); assert.equal(app.ev('svAlerts(true)'), '');   // errore temporaneo: nessun allarme
  assert.match(app.ev('SV.err'), /memoria piena/); assert.equal(app.ev('SV.fails'), 1);
  assert.equal(app.ev('svShort()'), '⏳ Salvataggio non riuscito'); assert.match(app.ev('svNow().s'), /Riprovo da solo/);
  // i tentativi sono finiti e non c'è nessuna copia → situazione critica
  app.ev('SV.retries=SV_MAXRETRY'); assert.equal(app.ev('svLevel()'), 'critical');
  const big = app.ev('svAlerts(false)'); assert.match(big, /class="card svb crit" role="alert"/); assert.match(txt(big), /I dati non vengono salvati.*nessuna copia: scarica subito un backup/);
  assert.match(big, /data-a="svretry">Riprova/); assert.match(big, /data-a="bkdl">Scarica backup/); assert.match(big, /data-a="svd">Dettagli/);   // le tre azioni
  const small = app.ev('svAlerts(true)'); assert.match(small, /class="svb crit compact" role="alert"/); assert.match(small, /data-a="svd">Dettagli/); assert.doesNotMatch(small, /Scarica backup/);   // nella partita: una riga
  assert.equal(app.ev('svShort()'), '⚠ I dati non vengono salvati'); assert.match(app.ev('svNow().s'), /Scarica subito un backup/);
  // con una copia automatica scritta DOPO l'errore (IndexedDB) i dati sono al sicuro: avviso giallo
  app.ev('ARCH.ok=true;ARCH.err="";ARCH.cur={t:Date.now()+5,h:"x",games:1,roster:4,lok:false}');
  assert.equal(app.ev('svLevel()'), 'copies'); const w = app.ev('svAlerts(false)'); assert.match(w, /class="card svb warn" role="status"/); assert.match(txt(w), /La memoria del dispositivo non salva.*copie automatiche \(ultima alle \d\d:\d\d\)/);
  // una copia più vecchia dell'errore non basta
  app.ev('ARCH.cur.t=SV.since-1000'); assert.equal(app.ev('svLevel()'), 'critical');
  app.ev('ARCH.cur.t=Date.now()+5;ARCH.err="errore"'); assert.equal(app.ev('svLevel()'), 'critical');                                   // né una copia che segnala errori
});

test('ripristino: il successo si dichiara solo dopo aver RILETTO il testo salvato; un salvataggio «finto» non è un successo', APP_ONLY, () => {
  const app = boot(); app.ev('persistLocal()'); failing(app); app.ev('persistLocal()'); app.ev('SV.retries=SV_MAXRETRY');
  const ev = []; app.ev('SV.hook=e=>{globalThis.__ev=(globalThis.__ev||[]).concat(e)}');
  // setItem che non lancia ma NON salva (succede in alcuni browser con la memoria piena/bloccata): la verifica lo scopre
  app.ev("S.roster.push({id:'zz',name:'Zeta'})");   // lo stato cambia: il testo già in memoria sarebbe vecchio
  app.sb.localStorage.setItem = () => {};
  assert.equal(app.ev('persistLocal(true)'), false); assert.match(app.ev('SV.err'), /verifica non riuscita/); assert.equal(app.ev('SYS.localOk'), false); assert.equal(app.ev('typeof __ev==="undefined"'), true);   // nessun «ripristinato»
  assert.match(app.ev('svSaveNow()'), /^Salvataggio non riuscito: scarica subito un backup/);
  app.ev('ARCH.ok=true;ARCH.err="";ARCH.cur={t:Date.now()+5,h:"x",games:1,roster:4,lok:false}'); assert.match(app.ev('svSaveNow()'), /i dati sono nelle copie automatiche/);
  // di nuovo funzionante: salva, rilegge, e solo allora lo dice (una volta sola)
  working(app); app.sb.localStorage.setItem = (k, v) => { app.store.set(k, String(v)); };
  assert.equal(app.ev('persistLocal(true)'), true); assert.equal(app.ev('SYS.localOk'), true); assert.equal(app.ev('svLevel()'), 'ok'); assert.equal(app.ev('SV.fails'), 0); assert.equal(app.ev('svAlerts(false)'), '');
  assert.deepEqual(J(app, '__ev'), ['recovered']);
  assert.equal(app.ev('svSaveNow()'), 'Salvato sul dispositivo ✓');                                                                     // già a posto: conferma normale
});

test('«Salva ora»/«Riprova»: se il salvataggio era in errore e riesce, il messaggio lo dà l\'avviso «ripristinato» (nessun doppione); con l\'archivio bloccato non salva e lo dice', APP_ONLY, () => {
  const app = boot(); app.ev('persistLocal()'); failing(app); app.ev('persistLocal()'); working(app);
  assert.equal(app.ev('svSaveNow()'), '');                                                                                           // il toast lo dà l'hook 'recovered'
  app.ev('SYS.SAVELOCK=true'); assert.match(app.ev('svSaveNow()'), /Salvataggio sospeso/);
  app.ev('SYS.NEWER={schema:9,rv:0,raw:"{}"}'); assert.match(app.ev('svSaveNow()'), /versione più recente: non salvo niente/);
});

test('foglio «Dettagli»: stato della memoria, delle copie, dello spazio e azioni; le righe dicono il motivo dell\'errore', APP_ONLY, () => {
  const app = boot(); app.ev('persistLocal()'); failing(app); app.ev('persistLocal()'); app.ev('SV.retries=SV_MAXRETRY');
  const rows = J(app, 'svDetails()').map(r => r.join(': ')).join(' | ');
  assert.match(rows, /Memoria del dispositivo: non salva e non ci sono copie · memoria piena · dalle \d\d:\d\d/); assert.match(rows, /Spazio usato: \d+ %/);
  app.ev("UI.SHEET={k:'svd'}"); const h = app.ev('sheetHtml()');
  assert.match(h, /Salvataggio e dati/); assert.match(h, /data-a="svretry">Riprova a salvare/); assert.match(h, /data-a="bkdl"/); assert.match(h, /data-a="shx">Chiudi/);
  app.ev('UI.SHEET=null');
});

test('dati di una versione PIÙ RECENTE sul telefono: si leggono ma non si riscrive niente; foglio che spiega, nessuna scrittura, copia intatta scaricabile', APP_ONLY, () => {
  const g = game(), state = { roster: ros, games: [g], events: [], teams: [], schema: 99, tmv: 1, campoFuturo: { x: 1 } };
  const raw = JSON.stringify(state);
  const app = loadApp({ raw });
  assert.equal(app.ev('SYS.SAVELOCK'), true); assert.deepEqual(J(app, 'SYS.NEWER && {schema:SYS.NEWER.schema,rv:SYS.NEWER.rv}'), { schema: 99, rv: 0 });
  assert.equal(app.ev('UI.SHEET.k'), 'schnew'); assert.equal(app.ev('UI.SHEET.lock'), 1);
  assert.equal(app.ev('S.games.length'), 1);                                                    // si leggono
  assert.equal(app.ev('persistLocal()'), false); assert.equal(app.store.get('ult-stats2'), raw); // …ma l'archivio resta ESATTAMENTE com'era (nemmeno migrato)
  app.ev('save()'); assert.equal(app.store.get('ult-stats2'), raw);
  const h = app.ev('sheetHtml()'); assert.match(h, /Dati di una versione più recente/); assert.doesNotMatch(h, /schema/); assert.match(h, /non li modifico e non li salvo/);
  assert.match(h, /data-a="updchk">Aggiorna l’app/); assert.match(h, /data-a="bkdl">⬇ Scarica i dati/); assert.match(h, /data-a="newro">Continua senza salvare/);
  assert.doesNotMatch(h, /Ricomincia da zero/);                                                    // niente scelte distruttive
  const al = app.ev('svAlerts(false)'); assert.match(al, /class="card svb crit"/); assert.match(txt(al), /Dati di una versione più recente dell’app: nulla viene salvato/);
  assert.match(app.ev('svAlerts(true)'), /nulla viene salvato/);
  const src = app.ev('backupSrc()'); assert.equal(src.sch, 99); assert.equal(src.nw, true); assert.equal(src.src.games.length, 1); assert.equal(JSON.parse(JSON.stringify(src.src.campoFuturo)).x, 1);   // la copia scaricata è quella letta dall'archivio, col SUO schema
  // dati dello stesso schema (o precedente): tutto come prima
  const ok = loadApp({ state: Object.assign({}, state, { schema: 3, campoFuturo: undefined }) }); assert.equal(ok.ev('SYS.SAVELOCK'), false); assert.equal(ok.ev('SYS.NEWER'), null);
  assert.equal(loadApp({ state: Object.assign({}, state, { schema: undefined }) }).ev('SYS.NEWER'), null);   // archivio vecchio senza schema: si migra come sempre
  // una partita avanzata con versione di registrazione più alta basta a fermare tutto
  const rv = loadApp({ state: Object.assign({}, state, { schema: 3, games: [Object.assign({}, g, { rec: 'a', rv: 9 })] }) }); assert.equal(rv.ev('SYS.SAVELOCK'), true); assert.equal(rv.ev('SYS.NEWER.rv'), 9);
});

test('avviso nella partita: l\'intestazione porta la riga dell\'allarme (sempre visibile mentre si registra) solo se c\'è un problema', APP_ONLY, () => {
  const app = boot(); app.ev("S.gid='g1';S.tab='game'"); assert.doesNotMatch(app.ev('hdr(G())'), /svb/);
  app.ev('persistLocal()'); failing(app); app.ev('persistLocal()'); app.ev('SV.retries=SV_MAXRETRY');
  const h = app.ev('hdr(G())'); assert.match(h, /<div class="svb crit compact" role="alert">/); assert.match(h, /I dati non vengono salvati/); assert.doesNotMatch(h, /Nuova versione/);
});

test('importazione di un backup di una versione più recente: rifiutata PRIMA di scrivere, con un messaggio che dice di aggiornare l\'app', APP_ONLY, async () => {
  const app = boot(); app.ev('persistLocal()'); const prima = app.store.get('ult-stats2'), n = app.ev('S.games.length');
  const mk = o => JSON.stringify(Object.assign({ v: 2, format: 'frisbee-stats-backup', schema: 3, roster: [], events: [], teams: [], games: [], settings: {} }, o));
  const file = t => ({ name: 'b.json', size: t.length, arrayBuffer: async () => new TextEncoder().encode(t).buffer });
  app.sb.__f = file(mk({ schema: 99 })); await app.ev('impRead(__f).then(()=>"letto",e=>e.message)').then(r => assert.equal(r, 'newer'));
  app.sb.__f = file(mk({ schema: 3, games: [{ id: 'gx', points: [], roster: [], rv: 9 }] })); await app.ev('impRead(__f).then(()=>"letto",e=>e.message)').then(r => assert.equal(r, 'newer'));
  app.sb.__f = file(mk({ schema: 3 })); await app.ev('impRead(__f).then(()=>"letto",e=>e.message)').then(r => assert.equal(r, 'letto'));   // stesso schema: si legge
  assert.equal(app.store.get('ult-stats2'), prima); assert.equal(app.ev('S.games.length'), n);                      // nessuna scrittura
  assert.match(app.ev("impMsg(0,0,{newer:1},0,0)"), /versione più recente dell’app: aggiorna l’app e riprova\. Non ho cambiato nessun dato/);
});

test('sincronizzazione: i documenti portano lo schema di chi li scrive; uno scritto da una versione più recente non si scarica né si sovrascrive', APP_ONLY, () => {
  const app = boot();
  assert.equal(app.ev('docNewer({sch:99})'), true); assert.equal(app.ev('docNewer({sch:3})'), false); assert.equal(app.ev('docNewer({})'), false); assert.equal(app.ev('docNewer({rv:9})'), true); assert.equal(app.ev('docNewer(null)'), false);
  // la partita mandata online ha `sch`, ma quella tenuta qui no (e la «pulizia» dei dati in arrivo lo toglie)
  app.ev("lsRebuild()"); const d = J(app, "syDoc('g_g1')"); assert.equal(d.data.sch, 3); assert.equal(app.ev("'sch' in S.games[0]"), false);
  assert.equal(J(app, "syDoc('roster')").data.sch, 3);
  assert.equal(app.ev("'sch' in syCleanGame(JSON.parse(JSON.stringify(Object.assign({}, S.games[0], {sch:3}))),'g_g1')"), false);
});

test('aggiornamento dell\'app: nessuna ricarica da sola; «Ricarica» non parte durante una meta in corso; avviso discreto quando la versione nuova è pronta (non nella partita)', APP_ONLY, () => {
  const app = boot(); assert.equal(app.ev('SYS.upd'), '');
  app.ev("SYS.upd='ready'");
  const a = app.ev('svAlerts(false)'); assert.match(a, /class="card svb info"/); assert.match(txt(a), /Nuova versione dell’app pronta/); assert.match(a, /data-a="updgo">Ricarica ora/); assert.doesNotMatch(a, /Dettagli/);
  assert.equal(app.ev('svAlerts(true)'), '');                                                                                       // mai nell'intestazione della partita
  assert.equal(app.ev("updLine()"), 'Versione nuova pronta: ricarica l’app per usarla.');
  // con una meta in corso updGo rifiuta (non chiama location.reload)
  app.ev("S.gid='g1';G().cur={players:['a'],field:['a'],events:[],type:'O',t0:1};G().tend=null");
  assert.equal(app.ev('updGo()'), false);
});
