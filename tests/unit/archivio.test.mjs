// Archivio dei dati (solo app): lettura protetta, quarantena, blocco del salvataggio, schema versionato, recupero.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { REF } from './helpers/ref-game.mjs';

const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const RAW = '{"roster":[{"id":"p1","name":"Anna"}],"games":[{"id":"g1","points":[';   // JSON troncato
const ROSTER = ['a', 'b'].map((id, i) => ({ id, name: id.toUpperCase(), num: i + 1 }));
const quar = app => [...app.store.keys()].filter(k => k.startsWith('ult-stats2.corrupt-'));

test('archivio illeggibile: non si sovrascrive, si mette da parte e il salvataggio resta bloccato', APP_ONLY, () => {
  const app = loadApp({ raw: RAW });
  assert.equal(app.ev('SAVELOCK'), true); assert.equal(app.ev('RECOVER.raw'), RAW); assert.equal(app.ev('SHEET.k'), 'rcv');
  assert.equal(app.S().games.length, 0);
  app.ev("S.roster.push({id:'x',name:'Nuovo'}); save()"); app.ev('persistLocal()');
  assert.equal(app.store.get('ult-stats2'), RAW);                        // il valore originale è ancora lì, intatto
  assert.deepEqual(quar(app).map(k => app.store.get(k)), [RAW]);         // e ne esiste una copia messa da parte
});

test('quarantena: ripetere l\'operazione non crea duplicati', APP_ONLY, () => {
  const app = loadApp({ raw: RAW }), k = app.ev('RECOVER.key');
  assert.equal(app.ev('storedQuarantine(RECOVER.raw)'), k); assert.equal(app.ev('storedQuarantine(RECOVER.raw)'), k);
  assert.equal(quar(app).length, 1);
  assert.notEqual(app.ev("storedQuarantine('{altro')"), k);               // contenuto diverso → chiave diversa
});

test('"Ricomincia da zero": si torna a salvare, la copia messa da parte resta', APP_ONLY, () => {
  const app = loadApp({ raw: RAW });
  app.ev('recoverNew()');
  assert.equal(app.ev('SAVELOCK'), false); assert.equal(app.ev('RECOVER'), null); assert.equal(app.ev('SHEET'), null);
  assert.doesNotThrow(() => JSON.parse(app.store.get('ult-stats2')));   // l'archivio valido esiste subito, senza aspettare un altro salvataggio
  app.ev("S.roster.push({id:'x',name:'Nuovo'}); save()");
  assert.equal(JSON.parse(app.store.get('ult-stats2')).roster.length, 1);
  assert.deepEqual(quar(app).map(k => app.store.get(k)), [RAW]);
});

test('valori validi ma non oggetti (5, null, lista, testo) sono trattati come illeggibili', APP_ONLY, () => {
  for (const raw of ['5', 'null', '[1,2]', '"x"', 'true']) {
    const app = loadApp({ raw }); assert.equal(app.call('storedRead').status, 'corrupt', raw); assert.equal(app.ev('SAVELOCK'), true, raw);
  }
});

test('archivio assente: nessun blocco; archivio non accessibile: nessun blocco e nessuna eccezione', APP_ONLY, () => {
  const a = loadApp(); assert.equal(a.call('storedRead').status, 'none'); assert.equal(a.ev('SAVELOCK'), false); assert.equal(a.ev('SHEET'), null);
  const b = loadApp({ storageThrows: true }); assert.equal(b.call('storedRead').status, 'unavailable'); assert.equal(b.ev('SAVELOCK'), false);
});

test('schema: i dati senza versione passano alla 3 con una copia di sicurezza; già aggiornati o vuoti no', APP_ONLY, () => {
  const old = { roster: ROSTER, games: [Object.assign(REF(), { id: 'g1' })], events: [], teams: [], tmv: 1 };
  const app = loadApp({ state: old });
  assert.equal(app.S().schema, 3);
  assert.equal(app.store.get('ult-stats2.premig-v2'), JSON.stringify(old));          // com'era prima
  app.ev('save()'); assert.equal(JSON.parse(app.store.get('ult-stats2')).schema, 3);
  const again = loadApp({ preStore: { 'ult-stats2': app.store.get('ult-stats2') } });
  assert.ok(![...again.store.keys()].some(k => k.includes('premig')));               // già alla 3: nessuna copia
  const empty = loadApp({ state: { roster: [], games: [], events: [], teams: [] } });
  assert.ok(![...empty.store.keys()].some(k => k.includes('premig')));               // niente dati: niente da proteggere
});

test('schema: dati con tmv ma senza versione risultano versione 2, senza tmv versione 1', APP_ONLY, () => {
  assert.ok(loadApp({ state: { roster: ROSTER, games: [], events: [], teams: [] } }).store.has('ult-stats2.premig-v1'));
  assert.ok(loadApp({ state: { roster: ROSTER, games: [], events: [], teams: [], tmv: 1 } }).store.has('ult-stats2.premig-v2'));
});

test('Salva ora (savenow) non scrive mentre il salvataggio è bloccato', APP_ONLY, () => {
  const app = loadApp({ raw: RAW });
  assert.equal(app.ev('persistLocal()'), false); assert.equal(app.store.get('ult-stats2'), RAW);
});

test('pannello di recupero: testo e pulsanti', APP_ONLY, () => {
  const html = loadApp({ raw: RAW }).ev('sheetHtml()');
  assert.match(html, /Dati non leggibili/); assert.match(html, /data-a="rcvnew"/); assert.match(html, /data-a="rcvraw"/); assert.match(html, /data-a="rcvno"/);
  assert.equal(loadApp().ev('sheetHtml()'), '');
});

test('"Salva copia dei dati illeggibili" condivide il contenuto originale', APP_ONLY, async () => {
  let got = null; const app = loadApp({ raw: RAW });
  Object.assign(app.sb.navigator, { canShare: () => true, share: async d => { got = d.files[0]; } });
  app.ev('recoverRaw()'); await new Promise(r => setTimeout(r, 10));
  assert.match(got.name, /^ultimate-dati-illeggibili-\d{4}-\d{2}-\d{2}\.json$/); assert.equal(await got.text(), RAW);
});

test('Esc e trascinamento chiudono i pannelli normali ma non quello di recupero', APP_ONLY, () => {
  const a = loadApp({ raw: RAW }); assert.equal(a.ev('sheetClosable()'), false);
  const b = loadApp(); b.ev("SHEET={k:'snaps'}"); assert.equal(b.ev('sheetClosable()'), true);
});

test('avviso di spazio: sotto il 70 % del tetto nessun avviso; sopra compare in Home e nella card Salvataggio con l\'invito a esportare', APP_ONLY, () => {
  const app = loadApp();
  app.ev('SYS.stored=1700000'); assert.equal(app.ev('spacePct()'), 68); assert.equal(app.ev('spaceNote()'), '');   // 68 %: niente
  assert.doesNotMatch(app.ev('homeX()'), /Archivio pieno/);
  app.ev('SYS.stored=1750000'); assert.equal(app.ev('spacePct()'), 70); assert.match(app.ev('spaceNote()'), /Archivio pieno al 70 %/);   // 70 %: avviso
  assert.match(app.ev('homeX()'), /Archivio pieno al 70 %[\s\S]*data-a="bkdl"/); assert.match(app.ev('saveCard()'), /Archivio pieno al 70 %/);
  app.ev('S.games=[]; persistLocal()'); assert.equal(app.ev('SYS.stored') > 0, true); assert.equal(app.ev('spacePct()'), 0);   // si aggiorna a ogni salvataggio
});
