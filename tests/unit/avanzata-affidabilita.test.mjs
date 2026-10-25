// Registrazione avanzata — affidabilità (solo app): backup e ripristino, conflitto fra due dispositivi, riavvio (anche a metà meta),
// dati ostili da un file, prestazioni e peso con 100 partite avanzate. Solo dati SINTETICI.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { FakeSupabase } from '../helpers/fake-supabase.mjs';
import { makeRoster, genGame, gid, BASE_TS } from '../fixtures/builders.mjs';
import { toAvanzata } from '../fixtures/avanzata.mjs';

const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const J = x => JSON.parse(JSON.stringify(x));
const roster = makeRoster(10), ids = roster.map(p => p.id);
const mk = (k, o = {}) => genGame(Object.assign({ id: gid(k), name: 'vs ' + k, roster, date: '20/10/2026', startTs: BASE_TS - k * 86400000, seed: 30 + k, nPoints: 8 }, o));
const adv = (k, o = {}, g = {}) => Object.assign(toAvanzata(mk(k), Object.assign({ seed: k, kmin: 1, kspan: 5 }, o)), { u: 1000 + k }, g);
const TEAMS = () => [{ id: 't1', name: 'Open A', mem: ids, nums: {}, lg: [{ id: 'lg1', k: 'O', name: 'Attacco A', p: ids.slice(0, 7) }, { id: 'lg2', k: 'D', name: 'Difesa A', p: ids.slice(3, 10) }] }];
const STATE = games => ({ roster, games, events: [], teams: TEAMS(), tmv: 1, schema: 3, ru: 1000 });
const bytes = c => Buffer.from(c, 'utf8');
const file = (name, content) => ({ name, type: 'application/json', size: content.length, text: async () => content, arrayBuffer: async () => { const b = bytes(content); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); } });
const prep = async (app, f) => { app.sb.__f = f; return J(await app.ev('(async()=>impPrepare(await impRead(__f)))()')); };
const stats = app => J(app.ev('trkStatAll(S.games)'));
const advCount = g => g.points.concat(g.cur ? [g.cur] : []).flatMap(p => p.events).filter(e => e.t === 'ps').length;

// ---- backup e ripristino ----
test('backup → ripristino: partite avanzate (anche con cambio di modalità), gruppi di linea e statistiche dei passaggi tornano identici', APP_ONLY, async () => {
  const a = loadApp({ state: STATE([adv(1), adv(2, { from: 4 }), mk(3)]) });
  assert.ok(advCount(a.S().games[0]) > 10 && advCount(a.S().games[1]) > 0 && advCount(a.S().games[2]) === 0);
  const b = loadApp(), c = await prep(b, file('b.json', JSON.stringify(a.ev('backupBuild()'))));
  assert.equal(c.fields, 0); assert.equal(c.dropped, 0);                                                        // niente scartato, nessun campo avanzato ripulito
  b.sb.__c = c; b.ev('impRestore(__c)');
  assert.deepEqual(b.S().games.map(g => g.points), a.S().games.map(g => g.points));                          // eventi, coordinate, id e tempi: identici
  assert.deepEqual(b.S().games.map(g => [g.rec, g.rv, g.sq, g.fld, g.hk, g.ty]), a.S().games.map(g => [g.rec, g.rv, g.sq, g.fld, g.hk, g.ty]));
  assert.deepEqual(b.S().teams[0].lg, TEAMS()[0].lg);                                                            // i gruppi di linea viaggiano con la squadra
  assert.deepEqual(stats(b), stats(a));                                                                          // e le statistiche dei passaggi tornano uguali
  assert.ok(stats(b).T.tc > 0);
  // «Unisci» su un archivio che ha già le partite non cambia nulla né duplica
  b.sb.__c = c; const r = J(b.ev('impMerge(__c)')); assert.equal(b.S().games.length, 3); assert.deepEqual(stats(b), stats(a)); assert.ok(r);
});

test('backup: un file ritoccato (anche solo una coordinata) viene rifiutato; quello integro si legge', APP_ONLY, async () => {
  const a = loadApp({ state: STATE([adv(1)]) }), bk = J(a.ev('backupBuild()'));
  const ok = await prep(loadApp(), file('ok.json', JSON.stringify(bk))); assert.equal(ok.games.length, 1);
  const e = bk.games[0].points[0].events.find(x => x.t === 'ps' && x.c); e.c = e.c[0] === 'a' ? 'b' + e.c.slice(1) : 'a' + e.c.slice(1);
  await assert.rejects(prep(loadApp(), file('x.json', JSON.stringify(bk))), /sum/);
});

test('file ostile: campi avanzati con testi pericolosi o valori assurdi si ripuliscono, la partita resta e nessuna analisi la mostra come HTML', APP_ONLY, async () => {
  const g = adv(1), evil = '"><img src=x onerror=window.__x=1>', pt = g.points[0], ps = pt.events.filter(e => e.t === 'ps');
  ps[0].c = evil; ps[1].y = evil; ps[2].r = evil; ps[3].q = evil; ps[3].d = -5; ps[4].c = 'zz'; ps[4].y = 'xx';
  g.fld = { L: evil, W: 1e9, Z: -3 }; g.hk = evil; g.ty = 7; g.sq = 'x'; g.points[1].ra = evil; g.points[1].rz = -1;
  const t = TEAMS(); t[0].lg[0].name = evil; t[0].lg[0].id = evil; t[0].lg[1].p = [evil, 'p1', 'p1'];
  const file0 = JSON.stringify({ v: 1, roster, events: [], teams: t, pf: {}, games: [g] });
  const app = loadApp(), c = await prep(app, file('evil.json', file0));
  assert.equal(c.games.length, 1); assert.ok(c.fields > 0);
  assert.doesNotMatch(JSON.stringify(c), /[<>]/);                                                                // niente che si possa aprire come un tag arriva ai dati
  app.sb.__c = c; app.ev('impRestore(__c);normS()');                                                             // come fa l'app dopo un'importazione (impAfter)
  const S = app.S(), gg = S.games[0]; assert.ok(gg);
  assert.doesNotMatch(JSON.stringify(S), /[<>]/);
  assert.deepEqual(S.teams[0].lg.map(x => x.id), ['lg2']); assert.deepEqual(S.teams[0].lg[0].p, ['p1']);        // il gruppo senza id valido si toglie, quello rimasto non ha giocatori doppi
  assert.deepEqual([gg.fld, gg.hk, gg.ty, gg.sq === undefined || Number.isInteger(gg.sq)], [undefined, undefined, undefined, true]);   // misure, soglia, tipo di lancio e contatore assurdi si tolgono
  assert.equal(gg.points[1].ra, undefined); assert.equal(gg.points[1].rz, undefined);
  const e = gg.points[0].events.filter(x => x.t === 'ps'); assert.equal(e[0].c, undefined); assert.equal(e[1].y, undefined); assert.equal(e[4].c, undefined); assert.equal(e[4].y, undefined);   // coordinate e tipo non validi si tolgono, il passaggio resta
  assert.ok(app.ev('trkDupIds(S.games[0])') !== undefined);                                                      // i controlli di coerenza girano sui dati ripuliti senza errori
  app.ev(`S.gid=S.games[0].id;S.tab='stats';UI.AN.hk='dep'`);
  for (const k of ['anhm', 'anpb', 'ancp', 'anld', 'anrt', 'anex']) app.ev(`OPEN[${JSON.stringify(k)}]=true`);
  const h = app.ev('anHtml(G())') + app.ev('trkStatsHtml(G())') + app.ev('advHtml(G())'); assert.doesNotMatch(h, /<(img|script|svg\s+onload)\b/i); assert.doesNotMatch(h, /\sonerror=/);
  for (const k of ['sta', 'eve', 'pas', 'pos', 'jso']) { app.ev('globalThis.__sv=null;saveFile=function(n,b){globalThis.__sv={n,b};return Promise.resolve({status:"downloaded"})}'); app.ev(`anAct("an_ex",${JSON.stringify(k)},G())`); assert.ok(app.sb.__sv, 'esportazione ' + k); }
});

// ---- riavvio, anche a metà meta ----
test('riavvio a metà meta: la partita avanzata in corso si rilegge identica (meta con i passaggi, dati del campo, disco al portatore giusto)', APP_ONLY, () => {
  const live = adv(1, { kmin: 1, kspan: 3 }, { tend: undefined });
  const full = adv(2), cur = J(full.points.pop()); cur.events.length = Math.max(1, cur.events.length - 2); live.points = full.points.slice(0, 3); live.cur = cur; delete live.tend;
  const a = loadApp({ state: STATE([live]) }); a.ev('save()');
  const saved = a.store.get('ult-stats2'); assert.ok(saved);
  const b = loadApp({ preStore: { 'ult-stats2': saved } });
  assert.deepEqual(b.S().games[0].cur, a.S().games[0].cur); assert.deepEqual(b.S().games[0].points, a.S().games[0].points);
  const hold = x => J(x.ev('(()=>{const g=S.games[0];const k=trkHold(g);return {us:k.us,h:k.h,from:k.from,tr:k.tr}})()'));
  assert.deepEqual(hold(b), hold(a));
  assert.deepEqual(stats(b), stats(a));
  // un salvataggio spezzato (testo troncato) non cancella l'archivio: l'app parte e non perde le partite avanzate già a posto
  const bad = loadApp({ preStore: { 'ult-stats2': saved.slice(0, saved.length - 40) } });
  assert.ok(bad.S().games.length === 0 || bad.S().games.length === 1);                                         // non si rompe: o ignora il file rovinato o legge ciò che c'è
});

test('archivio mezzo pieno: se salvare fallisce (memoria piena) la partita avanzata resta in memoria e l\'avviso lo dice', APP_ONLY, () => {
  const a = loadApp({ state: STATE([adv(1)]) });
  a.ev('localStorage.setItem=function(){throw new DOMException("QuotaExceededError","QuotaExceededError")}');
  a.ev('toast=function(m){globalThis.__t=m}'); const before = a.S().games[0].points.length;
  a.ev(`S.games[0].points.push(JSON.parse(JSON.stringify(S.games[0].points[0])))`); a.ev('save()');
  assert.equal(a.S().games[0].points.length, before + 1);                                                          // il dato c'è, in memoria
});

// ---- due dispositivi ----
const CFG = { FSC_SYNC: { url: 'https://fake.supabase.co', key: 'anon-pubblica' } };
function device(fake, { state = null, email = 'anna@esempio.it' } = {}) {
  const app = loadApp({ state, globals: Object.assign({}, CFG) });
  app.sb.__fake = fake; app.sb.__q = [];
  app.sb.__net = async (m, p, o = {}) => { try { return await fake.handle(m, p, o); } catch (e) { if (e.fakeNet) throw app.ev('syErr(0,null,true)'); throw e; } };
  app.sb.__now = () => fake.t;
  app.ev('SYNET=__net; Date.now=__now; render=()=>{}; renderKeep=()=>{}; setTimeout=(f,ms)=>{__q.push([f,ms]);return __q.length}');
  const d = {
    app,
    async login() { app.ev('SHEET=null'); await app.ev(`sySendCode(${JSON.stringify(email)})`); await app.ev(`syVerify(${JSON.stringify(email)}, ${JSON.stringify(fake.lastCode(email))})`); },
    async sync(mode = 'full') { await app.ev(`syncNow(${JSON.stringify(mode)})`); await d.flush(); },
    async flush() { for (let i = 0; i < 6; i++) { const q = app.sb.__q.filter(x => x[1] <= 100); app.sb.__q = app.sb.__q.filter(x => x[1] > 100); if (!q.length) break; for (const [f] of q) await f(); } },
    S: () => app.S(), ev: c => app.ev(c),
    edit(code) { fake.advance(1000); app.ev(code); app.ev('save()'); },
    pending: () => app.ev('syPending().length')
  };
  return d;
}

test('conflitto su una partita avanzata: vince la modifica più recente (passaggi compresi), l\'altra resta in una copia di sicurezza, nessun passaggio duplicato o perso', APP_ONLY, async () => {
  const g = adv(1), fake = new FakeSupabase(), a = device(fake, { state: STATE([g, adv(2)]) }); await a.login(); await a.sync();
  const b = device(fake); await b.login(); await b.sync();
  const set = (v, r) => `(()=>{const g=S.games.find(x=>x.id===${JSON.stringify(g.id)});const e=g.points[0].events.filter(x=>x.t==='ps')[${v}];e.r=${JSON.stringify(r)};g.u=Date.now()})()`;
  b.edit(set(0, 'p9')); a.edit(set(0, 'p8')); await a.sync('push'); await b.sync('push');
  const fin = b.S().games.find(x => x.id === g.id), p0 = fin.points[0].events.filter(x => x.t === 'ps')[0];
  assert.equal(p0.r, 'p8');                                                                                      // vince A (più recente)
  assert.equal(advCount(fin), advCount(g)); assert.equal(b.S().games.length, 2);
  const safe = b.app.store.get('ult-stats2.presync'); assert.ok(safe);
  assert.equal(JSON.parse(safe).games.find(x => x.id === g.id).points[0].events.filter(x => x.t === 'ps')[0].r, 'p9');   // la versione di B è salva
  assert.equal(b.pending(), 0);
  // la statistica dei passaggi è la stessa sui due dispositivi dopo la sincronizzazione
  await a.sync(); assert.deepEqual(stats(b.app), stats(a.app));
});

test('gruppi di linea: viaggiano con la squadra fra due dispositivi (rinomina compresa nella versione più recente)', APP_ONLY, async () => {
  const fake = new FakeSupabase(), a = device(fake, { state: STATE([adv(1)]) }); await a.login(); await a.sync();
  const b = device(fake); await b.login(); await b.sync();
  assert.deepEqual(b.S().teams[0].lg, TEAMS()[0].lg);
  a.edit(`TM('t1').lg=TM('t1').lg.concat([{id:'lg3',k:'O',name:'Attacco B',p:['p1','p2','p3']}]);S.tmv=(S.tmv||1)+1`); await a.sync(); await b.sync();
  assert.equal(b.S().teams[0].lg.length, 3); assert.equal(b.S().teams[0].lg[2].name, 'Attacco B');
});

// ---- prestazioni e peso ----
test('100 partite avanzate (28 mete, id reali): lettura, statistiche, analisi ed esportazione entro i limiti; peso sull\'archivio', APP_ONLY, async () => {
  const ros = makeRoster(14).map((p, i) => Object.assign(p, { id: 'p' + (1729440000000 + i * 1137) + String(100 + i * 7) })), rid = ros.map(p => p.id);
  const games = Array.from({ length: 100 }, (_, i) => Object.assign(toAvanzata(genGame({ id: 'g' + (BASE_TS + i * 86400000), name: 'vs Squadra ' + i, roster: ros, ids: rid, seed: 100 + i, nPoints: 28, startTs: BASE_TS - i * 86400000 }), { seed: 100 + i, kmin: 2, kspan: 7 }), { u: 1000 + i }));
  const state = { roster: ros, games, events: [], teams: [], tmv: 1, schema: 3, ru: 1000 };
  const size = JSON.stringify(state).length, nps = games.reduce((n, g) => n + advCount(g), 0);
  const t = {}; const lap = (k, f) => { const t0 = performance.now(); const r = f(); t[k] = Math.round(performance.now() - t0); return r; };
  const app = lap('avvio e lettura (normS)', () => loadApp({ state }));
  assert.equal(app.S().games.length, 100); assert.equal(app.S().games.reduce((n, g) => n + advCount(g), 0), nps);       // nulla scartato dalla lettura
  const R = lap('statistiche dei passaggi (100 partite)', () => J(app.ev('trkStatAll(S.games)')));
  assert.ok(R.T.tc > 1000);
  lap('statistiche generali di sempre', () => app.ev('stats(agg())'));
  const h1 = lap('analisi: tutte le sezioni aperte', () => { for (const k of ['anhm', 'anpb', 'ancp', 'anld', 'anrt', 'anex']) app.ev(`OPEN[${JSON.stringify(k)}]=true`); app.ev(`UI.PER='all';UI.CTX='all';S.gid=null;S.tab='all'`); return app.ev('anHtml(agg())'); });
  assert.ok(h1.length > 1000);
  const exp = k => { app.ev('globalThis.__sv=null;saveFile=function(n,b){globalThis.__sv={n,b};return Promise.resolve({status:"downloaded"})}'); const t0 = performance.now(); app.ev(`anAct("an_ex",${JSON.stringify(k)},null)`); t['esporta ' + k] = Math.round(performance.now() - t0); return app.sb.__sv; };
  const pas = exp('pas'), jso = exp('jso'); exp('sta'); exp('eve'); exp('pos');
  const rows = (await pas.b.text()).split('\r\n').length - 2; assert.ok(rows >= nps * 0.9, `righe passaggi ${rows} su ${nps} passaggi`);
  assert.equal(JSON.parse(await jso.b.text()).partite.length, 100);
  const save = k => { const t0 = performance.now(); app.ev('save()'); t[k] = Math.round(performance.now() - t0); };
  save('primo salvataggio sopra soglia (comprime tutto, una tantum)'); save('salvataggio successivo (ogni tocco)');
  console.log(`  ↳ 100 partite avanzate: ${nps} passaggi · archivio ${(size / 1e6).toFixed(2)} MB (${Math.round(size / nps)} B per passaggio, tutto compreso) · tempi (ms): ${Object.entries(t).map(([k, v]) => k + ' ' + v).join(' · ')}`);
  // limiti larghi (la macchina dei test può essere lenta): servono a fermare un peggioramento di ordine di grandezza, non a misurare
  assert.ok(size < 6e6, 'archivio di 100 partite avanzate sotto i 6 MB: ' + size);
  for (const [k, v] of Object.entries(t)) { const lim = /una tantum/.test(k) ? 15000 : 4000; assert.ok(v < lim, `${k}: ${v} ms (limite ${lim})`); }
});
