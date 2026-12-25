// Prova di iniezione di HTML (A3): un backup costruito ad arte, con testi pericolosi in OGNI campo, viene importato e l'app viene percorsa
// in tutte le schermate principali. Non deve comparire nessun elemento "iniettato" e nessuno script deve girare.
// Seconda parte: se comunque un testo pericoloso arrivasse nella pagina (qui: dati caricati senza passare dall'importazione), la
// Content-Security-Policy deve impedire che lo script giri.
//   node tests/security/run.mjs
import { createHarness, shutdown } from '../golden/lib/harness.mjs';
import { makeRoster, makeState, genGame, gid, eid, tid, BASE_TS } from '../fixtures/builders.mjs';
import { toAvanzata } from '../fixtures/avanzata.mjs';

let failed = 0; const ok = (c, m) => { if (!c) { failed++; console.log('✗ ' + m); } else console.log('✓ ' + m); };
const C = f => `"><img src=x id=pwn_${f} onerror="window.__x=1">`;

// ---- dati di prova: tutto con id "normali", poi gli id e i campi vengono sostituiti con testi pericolosi
const roster = makeRoster(8);
const events = [{ id: eid(1), name: 'Torneo', cat: 'O', mode: 'grass', tmax: 2, team: tid(1) }];
const teams = [{ id: tid(1), name: 'Open', cat: 'O', mode: 'grass', mem: roster.map(p => p.id), nums: { p1: 11, p2: 12 }, lg: [{ id: 'lg1', k: 'O', name: 'Attacco Alfa', p: ['p1', 'p2', 'p3', 'p4', 'p5'] }] }];   // gruppi di linea: dati di una versione precedente, ormai ignorati dall'app (non si mostrano): devono restare innocui
const games = [1, 2].map(k => Object.assign(genGame({ id: gid(k), name: 'vs Torino', roster, date: '20/10/2026', startTs: BASE_TS - k * 86400000, seed: 10 + k, nPoints: 10, ev: eid(1), day: 1, team: tid(1), marksP: 0.6 }), { notes: 'note', time: '10:30' }));
games.push(Object.assign(toAvanzata(genGame({ id: gid(0), name: 'vs Live', roster, seed: 5, nPoints: 3, live: true, team: tid(1) }), { seed: 5, kmin: 1, kspan: 4 }), { notes: 'x' }));   // in corso, registrata in avanzato
games.push(Object.assign(toAvanzata(genGame({ id: gid(4), name: 'vs Avanzata', roster, date: '20/10/2026', startTs: BASE_TS - 5 * 86400000, seed: 21, nPoints: 8, team: tid(1) }), { seed: 4, kmin: 1, kspan: 4 }), { notes: 'note', time: '10:30', hk: 25, fld: { L: 90, W: 35, Z: 16 } }));
const clean = JSON.stringify({ v: 2, roster, events, teams, games, settings: { tf: tid(1), exc: [gid(1)], cat: 'O', glass: 50 } });
// Due file malevoli: in uno sono pericolosi i campi di testo e i valori (gli id restano buoni, così i dati vengono importati davvero e
// l'app li mostra); nell'altro sono pericolosi gli id (e i riferimenti), quindi tutto deve essere scartato.
const mkEvil = swaps => { let t = clean; for (const [a, b] of swaps) t = t.split(JSON.stringify(a)).join(JSON.stringify(b)); return t; };
const fieldSwaps = [['Torneo', C('evname')], ['Open', C('tname')], ['10:30', C('time')], ['20/10/2026', C('date')], ['note', C('notes')], ['grass', C('mode')], ['star', C('mark')], ['skull', C('mark2')], ['Attacco Alfa', C('lgname')],
  ...roster.map((p, i) => [p.name, C('pname' + i)]), ...games.map((g, i) => [g.name, C('gname' + i)])];
const idSwaps = [...roster.map((p, i) => [p.id, C('pid' + i)]), ...games.map((g, i) => [g.id, C('gid' + i)]), [eid(1), C('eid')], [tid(1), C('tid')]];
const evilFields = JSON.parse(mkEvil(fieldSwaps));
{ const ga = evilFields.games.find(g => g.rec === 'a' && g.tend), pe = ga.points[0].events.filter(e => e.t === 'ps'), lv = evilFields.games.find(g => g.rec === 'a' && !g.tend);
  pe[0].c = C('c'); pe[1].y = C('y'); pe[2].r = C('r'); pe[3].q = C('q'); ga.fld = { L: C('fldL'), W: 37, Z: 18 }; ga.hk = C('hk'); ga.ty = C('ty'); ga.sq = C('sq'); ga.points[1].ra = C('ra'); ga.points[1].rz = C('rz');
  evilFields.teams[0].lg[0].p.push(C('lgp')); evilFields.teams[0].lg.push({ id: C('lgid'), k: 'O', name: 'x', p: ['p1'] }); if (lv) lv.fld = { L: C('livefld'), W: 1e12, Z: -1 }; }
evilFields.roster[0].num = C('pnum'); evilFields.teams[0].nums = { p1: C('tnum'), p2: 12 }; evilFields.games[0].points[0].events.push({ t: C('evt'), s: C('s') });
const fileFields = Buffer.from(JSON.stringify(evilFields)), fileIds = Buffer.from(mkEvil(idSwaps));

const steps = h => [
  ['home', async () => {}],
  ['evento', () => h.page.evaluate(() => { const e = S.events[0]; if (e) { S.evId = e.id; render(); } })],
  ['partita', () => h.page.evaluate(() => { const g = S.games.find(x => x.tend); if (g) { S.evId = null; S.gid = g.id; S.tab = 'stats'; render(); } })],
  ['giocatori', async () => { await h.act('lv', 'g').catch(() => {}); await h.act('tbc', 'x').catch(() => {}); }],
  ['linee', async () => { await h.act('lvg', 'ln').catch(() => {}); }],
  ['mete', async () => { await h.act('lv', 'm').catch(() => {}); await h.act('mop', '0').catch(() => {}); }],
  ['partita-avanzata', () => h.page.evaluate(() => { const g = S.games.find(x => x.rec === 'a' && x.tend); if (g) { S.evId = null; S.gid = g.id; S.tab = 'stats'; render(); } })],
  ['giocatori-avanzata', async () => { await h.act('lv', 'g').catch(() => {}); await h.act('lvg', 'ta').catch(() => {}); await h.act('tbc', 'x').catch(() => {}); }],
  ['legenda', async () => { await h.act('open', 'leg').catch(() => {}); }],
  ['analisi-passaggi', async () => { await h.act('lv', 'a').catch(() => {}); await h.act('lvs', 'pa').catch(() => {}); for (const k of ['anpb']) await h.act('open', k).catch(() => {}); }],
  ['analisi-giocatori', async () => { await h.act('lv', 'g').catch(() => {}); await h.act('lvg', 'cp').catch(() => {}); for (const r of (await h.page.evaluate(() => [...document.querySelectorAll('[data-a=an_cp]')].slice(0, 2).map(b => b.dataset.v)))) await h.act('an_cp', r).catch(() => {}); }],
  ['analisi-mappa-e-play', async () => { await h.act('an_cm', 'r').catch(() => {}); await h.act('lv', 'a').catch(() => {}); await h.act('an_hk', 'dep').catch(() => {}); await h.act('an_pp', '1').catch(() => {}); await h.act('an_ps', 'n').catch(() => {}); }],
  ['analisi-esporta', async () => { await h.act('lv', 'r').catch(() => {}); for (const k of ['sta', 'eve', 'pas', 'pos', 'jso']) await h.act('an_ex', k).catch(() => {}); }],
  ['report', () => h.act('rep').catch(() => {})], ['report-chiuso', () => h.act('repx').catch(() => {})],
  ['scheda-giocatore', () => h.page.evaluate(() => { const p = S.roster[0]; if (p) { PL = p.id; render(); } }).catch(() => {})],
  ['scheda-chiusa', () => h.act('plx').catch(() => {})],
  ['menu', () => h.page.evaluate(() => { const g = S.games[0]; if (g) { S.gid = null; S.tab = 'home'; render(); } })],
  ['generali', () => h.page.evaluate(() => { S.gid = null; S.tab = 'all'; UI.LV = 'r'; render(); })],
  ...['pa', 'ev', 'av', 've', 'cf'].map(k => ['storico-' + k, async () => { await h.act('lv', 'm').catch(() => {}); await h.act('lvm', k).catch(() => {}); }]),
  ['coppie', async () => { await h.act('lv', 'g').catch(() => {}); await h.act('lvg', 'co').catch(() => {}); }],
  ['generali-squadra', () => h.page.evaluate(() => { S.tf = S.teams[0] && S.teams[0].id; render(); })],
  ['squadra', () => h.page.evaluate(() => { S.tab = 'team'; S.tm = null; render(); })],
  ['squadra-selezionata', () => h.page.evaluate(() => { S.tab = 'team'; S.tm = S.teams[0] && S.teams[0].id; render(); })],
  ['impostazioni', () => h.page.evaluate(() => { S.tab = 'set'; render(); })],
  ['partita-live', () => h.page.evaluate(() => { const g = S.games.find(x => !x.tend); if (g) { S.gid = g.id; S.tab = 'game'; S.tm = null; render(); } })],
  ['partita-live-avanzata', () => h.page.evaluate(() => { const g = S.games.find(x => x.rec === 'a' && !x.tend); if (g) { if (!g.cur && g.points.length) { g.cur = g.points.pop(); delete g.cur.t1; } S.evId = null; S.gid = g.id; S.tab = 'game'; S.tm = null; render(); } })],
  ['aiuto', () => h.act('help').catch(() => {})], ['aiuto-chiuso', () => h.act('close').catch(() => {})],
  ['nuova-partita', () => h.page.evaluate(() => { S.gid = null; S.tab = 'home'; render(); }).then(() => h.act('newg')).catch(() => {})],
  ['nuova-partita-chiusa', () => h.act('nfx').catch(() => {})],
  ['copie-automatiche', () => h.page.evaluate(() => { S.tab = 'set'; SHEET = { k: 'snaps' }; render(); })]
];

async function inspect(h, label, hits) {
  const r = await h.page.evaluate(() => ({ ids: [...document.querySelectorAll('[id^=pwn_]')].map(e => e.id), imgs: document.querySelectorAll('img[src="x"],[onerror]').length, x: window.__x === 1 }));
  if (r.ids.length || r.imgs || r.x) hits.push(`${label}: ${JSON.stringify(r)}`);
}

// ---- Parte A1: testi e valori pericolosi, id buoni
{
  const h = await createHarness({ target: 'app' });
  await h.importFile('malevolo.json', fileFields, 'application/json');
  const st = await h.state();
  ok(st.games.length === 4 && st.roster.length === 8 && st.events.length === 1 && st.teams.length === 1, `A1: i dati con id buoni vengono importati davvero (${st.games.length} partite, ${st.roster.length} giocatori, ${st.events.length} evento, ${st.teams.length} squadra)`);
  const hits = []; let notesShown = false, namesShown = false, anMap = false, anEx = false, fieldShown = false;
  for (const [label, f] of steps(h)) {
    try { await f(); } catch (e) { /* schermata non raggiungibile con questi dati */ }
    await h.tick(80); await inspect(h, label, hits);
    const t = await h.page.evaluate(() => ({ n: [...document.querySelectorAll('textarea')].some(x => x.value.includes('pwn_notes')), g: document.body.innerHTML.includes('pwn_gname') }));
    notesShown = notesShown || t.n; namesShown = namesShown || t.g;
    const av = await h.page.evaluate(() => ({ map: !!document.querySelector('svg.fld') && !!document.querySelector('[data-a=an_ps],[data-a=an_hk],.hml'), ex: !!document.querySelector('[data-a=an_ex]'), live: !!document.querySelector('.card.avc svg.fld[data-a=av_f]') }));
    anMap = anMap || av.map; anEx = anEx || av.ex; fieldShown = fieldShown || av.live;
  }
  ok(hits.length === 0, 'A1: nessun elemento iniettato in nessuna schermata' + (hits.length ? ': ' + hits.slice(0, 4).join(' | ') : ''));
  ok(namesShown, 'A1: prova di controllo: i nomi pericolosi (ripuliti) vengono davvero mostrati, come semplice testo');
  ok(anMap && anEx, 'A1: prova di controllo: le analisi della partita avanzata (mappa, esportazione) vengono davvero mostrate con i dati ripuliti');
  ok(fieldShown, 'A1: prova di controllo: il campo della partita avanzata in corso viene davvero mostrato');
  ok(notesShown, 'A1: prova di controllo: le note pericolose vengono mostrate come semplice testo (campo di testo)');
  ok(h.errors.filter(e => !/404/.test(e)).length === 0, 'A1: nessun errore nella pagina, compresi gli avvisi della Content-Security-Policy' + (h.errors.length ? ': ' + h.errors.slice(0, 2).join(' | ') : ''));
  const stored = JSON.parse(await h.page.evaluate(() => localStorage.getItem('ult-stats2') || '{}'));
  const bad = JSON.stringify({ ...stored, games: stored.games.map(g => ({ ...g, notes: undefined })) }).match(/[<>]/);
  ok(!bad, 'A1: nei dati salvati, tranne le note, non resta nessun < o >');
  await h.close();
}
// ---- Parte A2: id pericolosi
{
  const h = await createHarness({ target: 'app' });
  await h.importFile('malevolo-id.json', fileIds, 'application/json');
  const st = await h.state();
  ok(st.games.length === 0 && st.roster.length === 0 && st.events.length === 0 && st.teams.length === 0, `A2: con gli id pericolosi tutto viene scartato (${st.games.length} partite, ${st.roster.length} giocatori)`);
  const hits = [];
  for (const [label, f] of steps(h)) { try { await f(); } catch (e) {} await h.tick(80); await inspect(h, label, hits); }
  ok(hits.length === 0, 'A2: nessun elemento iniettato in nessuna schermata' + (hits.length ? ': ' + hits.slice(0, 4).join(' | ') : ''));
  ok(h.errors.filter(e => !/404/.test(e)).length === 0, 'A2: nessun errore nella pagina');
  await h.close();
}

// ---- Parte B: la Content-Security-Policy ferma gli script anche se un testo pericoloso arrivasse nella pagina
{
  const raw = makeState({ roster, games: [Object.assign(genGame({ id: gid(1), name: 'vs Torino', roster, date: '20/10/2026', seed: 11, nPoints: 6 }), { time: C('csp'), tend: 1 })], events: [], teams: [] });
  const h = await createHarness({ target: 'app', seed: raw });
  await h.page.addInitScript?.(() => {});
  await h.page.evaluate(() => { window.__csp = 0; document.addEventListener('securitypolicyviolation', () => { window.__csp++; }); });
  await h.page.evaluate(() => { S.tab = 'home'; document.getElementById('app').innerHTML = ''; render(); }); await h.tick(80);   // da zero: il ridisegno a pezzi non rifarebbe l'immagine già caricata
  for (let i = 0; i < 80 && !(await h.page.evaluate(() => window.__csp > 0)); i++) await new Promise(r => setTimeout(r, 25));   // l'errore di caricamento dell'immagine arriva in tempo reale
  const r = await h.page.evaluate(() => ({ el: !!document.getElementById('pwn_csp'), x: window.__x === 1, csp: window.__csp }));
  ok(r.el, 'prova di controllo: il testo pericoloso (non filtrato) arriva davvero nella pagina');
  ok(!r.x, 'Content-Security-Policy: lo script inserito NON viene eseguito');
  ok(r.csp >= 1, 'Content-Security-Policy: il browser segnala la violazione (' + r.csp + ')');
  const meta = await h.page.evaluate(() => (document.querySelector('meta[http-equiv="Content-Security-Policy"]') || {}).content || '');
  ok(/script-src 'self'/.test(meta) && !/script-src[^;]*unsafe-inline/.test(meta) && /object-src 'none'/.test(meta), 'la policy vieta script inline e oggetti');
  ok(/connect-src 'self' https:\/\/\*\.supabase\.co https:\/\/api\.open-meteo\.com;/.test(meta), 'le connessioni sono permesse solo a se stessa, a Supabase e (per il vento, solo su richiesta) a open-meteo.com');
  await h.close();
}
// ---- Parte C: la password scritta nel foglio di accesso non resta in nessun posto dopo l'uso
{
  const { FakeSupabase } = await import('../helpers/fake-supabase.mjs');
  const fake = new FakeSupabase(); fake.addUser('anna@esempio.it', 'Segreta-Da-Non-Salvare-1');
  const h = await createHarness({ target: 'app', seed: makeState({ roster, games: [], events: [], teams: [] }), syncFake: fake, idb: true });
  await h.act('tab', 'set'); await h.act('syin'); await h.set('#syem', 'anna@esempio.it'); await h.set('#sypwd', 'sbagliata-Da-Non-Salvare-2');
  const draft = await h.page.evaluate(() => Object.keys(DRAFT).filter(k => /pwd/.test(k)).length);
  ok(draft === 0, 'la password non entra nelle bozze dell\'app mentre si scrive');
  await h.act('sypw'); await h.until('!SYUI.busy');
  ok(await h.page.evaluate(() => document.getElementById('sypwd').value === ''), 'dopo una password errata il campo è vuoto');
  await h.set('#sypwd', 'Segreta-Da-Non-Salvare-1'); await h.act('sypw');
  await h.until("cloud==='ok' || (SHEET && SHEET.k === 'sylink')"); if (await h.page.evaluate(() => cloud !== 'ok')) { await h.act('sylink'); await h.until("cloud==='ok'"); }   // il telefono ha dati e online è vuoto: prima si sceglie come collegarli
  await h.page.evaluate(async () => { await archFlush(); await archIdle(); });
  const where = await h.page.evaluate(async () => {
    const hits = [], has = s => /Segreta-Da-Non-Salvare|sbagliata-Da-Non-Salvare/.test(s);
    for (const st of [localStorage, sessionStorage]) for (let i = 0; i < st.length; i++) if (has(st.key(i)) || has(st.getItem(st.key(i)) || '')) hits.push('storage:' + st.key(i));
    if (has(JSON.stringify(SYUI)) || has(JSON.stringify(DRAFT)) || has(JSON.stringify(SY))) hits.push('memoria');
    const dbs = await indexedDB.databases(); for (const d of dbs) { const db = await new Promise(r => { const q = indexedDB.open(d.name); q.onsuccess = () => r(q.result); }); for (const n of db.objectStoreNames) { const all = await new Promise(r => { const q = db.transaction(n).objectStore(n).getAll(); q.onsuccess = () => r(q.result); }); if (has(JSON.stringify(all))) hits.push('idb:' + n); } db.close(); }
    return hits;
  });
  ok(where.length === 0, 'la password non compare né nell\'archivio del browser né in memoria dopo l\'accesso' + (where.length ? ': ' + where.join(', ') : ''));
  await h.close();
}
await shutdown();
console.log(failed ? `\n${failed} controlli falliti.` : '\nTutti i controlli di sicurezza superati.');
process.exit(failed ? 1 : 0);
