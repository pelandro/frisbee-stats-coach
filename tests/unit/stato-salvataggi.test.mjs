// Lo stato dei salvataggi in una frase (svNow, 34) e la sezione «Salvataggio»: ogni situazione dice che cosa è al sicuro, dove, e che cosa serve fare.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';

const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const STATE = () => ({ roster: [{ id: 'p1', name: 'Anna' }], games: [], events: [], teams: [], tmv: 1, schema: 3, ru: 5 });
const J = (app, x) => JSON.parse(app.ev(`JSON.stringify(${x})`));
/* un dispositivo con il servizio configurato e l'accesso fatto, già allineato */
const online = () => {
  const app = loadApp({ globals: { FSC_SYNC: { url: 'https://prova.supabase.co', key: 'k' } }, state: STATE() });
  app.ev("SY.sess={refresh_token:'r',user:{id:'u1',email:'anna@esempio.it'}};SY.uid='u1';SY.email='anna@esempio.it';SY.linked=true;SY.known={roster:S.ru};SYS.localOk=true;SYS.cloud='ok';SYS.cloudErr='';SY.last=Date.now()");
  return app;
};
const card = app => app.ev('saveCard()');

test('senza sincronizzazione: tutto sul dispositivo, un tasto neutro «Salva ora» e il consiglio del backup', APP_ONLY, () => {
  const app = loadApp({ state: STATE() });
  assert.deepEqual(J(app, 'svNow()'), { k: 'ok', t: 'Tutto salvato su questo dispositivo', s: 'L’app salva da sola a ogni tocco.' });
  assert.match(card(app), /<button data-a="savenow">💾 Salva ora/); assert.doesNotMatch(card(app), /retrydb|syconf/);
  assert.match(card(app), /In archivio<\/span><span>0 partite · 1 giocatore/);
  assert.match(card(app), /data-a="svd"/);
});

test('sincronizzazione: ogni situazione ha la sua frase, il suo colore e il suo tasto', APP_ONLY, () => {
  const app = online(), now = (set, k, t, s) => { app.ev(set); const n = J(app, 'svNow()'); assert.equal(n.k, k, set); assert.match(n.t, t); assert.match(n.s, s); };
  now('0', 'ok', /^Tutto salvato$/, /^Su questo dispositivo e online · ultima sincronizzazione oggi alle \d\d:\d\d\.$/);
  assert.match(card(app), /<button data-a="retrydb">🔄 Sincronizza ora/); assert.doesNotMatch(card(app), /savenow/);
  now("SYS.cloud='sync'", 'wait', /in corso/, /già salvati su questo dispositivo/);
  now("SYS.cloud='err';SYS.cloudErr='senza rete'", 'wait', /^Salvato su questo dispositivo$/, /^Senza rete: la sincronizzazione riparte da sola/);
  assert.match(card(app), /<button data-a="retrydb">🔄 Sincronizza ora/, 'senza rete non è un allarme: il tasto resta neutro');
  now('SY.known={roster:1}', 'wait', /^Salvato su questo dispositivo$/, /^Senza rete: 1 modifica parte da sola appena torna/);
  now("SYS.cloud='ok';SYS.cloudErr=''", 'wait', /^Salvato su questo dispositivo$/, /^1 modifica sta per partire\.$/);
  now("SYS.cloud='err';SYS.cloudErr='il servizio non risponde'", 'warn', /^Sincronizzazione non riuscita$/, /^Il servizio non risponde\. I dati sono salvati su questo dispositivo e riprovo da solo\.$/);
  assert.match(card(app), /<button class="pri" data-a="retrydb">🔄 Riprova ora/);
  now("SY.known={roster:S.ru};SYS.cloud='';SYS.cloudErr=''", 'ok', /^Salvato su questo dispositivo$/, /^Ultima sincronizzazione oggi alle/);
  now('SY.last=0', 'ok', /^Salvato su questo dispositivo$/, /parte da sola tra poco/);
  now('SY.ask={}', 'warn', /^Salvato su questo dispositivo$/, /^Scegli come collegare i dati di questo dispositivo a quelli online\.$/);
  assert.match(card(app), /<button class="pri" data-a="retrydb">🔄 Scegli adesso/);
  app.ev('syUiRetry()'); assert.deepEqual(J(app, 'UI.SHEET'), { k: 'sylink', lock: 1 }, 'il tasto riapre la scelta'); app.ev('UI.SHEET=null');
  now("SY.ask=null;SY.conf=[{id:'roster',kind:'roster',l:{u:1},r:{u:2}}]", 'warn', /^1 elemento modificato su due dispositivi$/, /non sovrascrivo niente/);
  assert.match(card(app), /<button class="pri" data-a="syconf">Scegli cosa tenere<\/button><button data-a="retrydb">🔄 Sincronizza ora/);
});

test('memoria del dispositivo che non salva: si dice dove sono i dati, e il tasto riprova', APP_ONLY, () => {
  const app = online(); app.ev('SYS.localOk=false;SV.fails=1;SV.since=Date.now();SV.retries=SV_MAXRETRY');
  assert.equal(J(app, 'svNow()').t, 'Salvato solo online'); assert.match(card(app), /class="pri" data-a="retrydb">🔄 Riprova ora/);
  app.ev("SYS.cloud='err';SYS.cloudErr='senza rete'"); assert.equal(J(app, 'svNow()').t, 'I dati non vengono salvati');
  const solo = loadApp({ state: STATE() }); solo.ev('SYS.localOk=false;SV.fails=1;SV.since=Date.now();SV.retries=SV_MAXRETRY');
  assert.match(card(solo), /class="svs warn"/); assert.match(card(solo), /class="pri" data-a="savenow">💾 Riprova a salvare/);
});

test('le date si dicono come si parla: oggi, ieri, giorno e mese, con l\'anno solo se è un altro', APP_ONLY, () => {
  const app = loadApp(); app.ev("Date.now=()=>0"); const q = (y, m, d, h, i) => app.ev(`quando(new Date(${y},${m},${d},${h},${i}).getTime())`), o = new Date();
  assert.equal(q(o.getFullYear(), o.getMonth(), o.getDate(), 9, 7), 'oggi alle 09:07');
  assert.equal(q(o.getFullYear(), o.getMonth(), o.getDate() - 1, 23, 59), 'ieri alle 23:59');
  assert.equal(q(2019, 2, 5, 18, 30), '05/03/2019 alle 18:30');
  const b = new Date(o.getFullYear(), o.getMonth() > 5 ? 0 : 11, 15); if (b < o) assert.match(q(b.getFullYear(), b.getMonth(), b.getDate(), 8, 0), /^15\/01 alle 08:00$/);
});

test('«Sincronizza ora» mentre una sincronizzazione è già in corso: non dice che non è riuscita; prima riscrive sul dispositivo', APP_ONLY, async () => {
  const app = online(); const said = []; app.sb.__said = said; app.ev("toast=(m,o)=>{__said.push([m,!!(o&&o.err)])}");
  app.ev("SY.busy=true;SYS.cloud='sync';__w=0;{const f=localStorage.setItem;localStorage.setItem=function(k,v){if(k==='ult-stats2')__w++;return f.call(this,k,v)}}"); app.ev('syUiRetry()'); await new Promise(r => setTimeout(r, 5));
  assert.equal(JSON.stringify(said), '[["Sincronizzazione già in corso…",false]]'); assert.equal(app.ev('__w'), 1);
});

test('spazio online finito: non è «il servizio non risponde»', APP_ONLY, () => {
  const app = loadApp(); assert.equal(app.ev('syErr(507,{message:"spazio esaurito"}).msg'), 'lo spazio online è finito'); assert.equal(app.ev('syErr(503,{}).msg'), 'il servizio non risponde');
});
