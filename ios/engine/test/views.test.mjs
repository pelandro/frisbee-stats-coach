// Contratto fra le viste su misura di iOS e la PWA: ogni azione che la vista nativa offre deve esistere nella schermata
// generata dall'app, con lo stesso stato (accesa o spenta). Se la PWA cambia e la vista no, questo test fallisce.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from './harness.mjs';
import { parseHtml } from '../src/minidom.js';
import { actionsIn, screenBlocks } from '../src/views/document.js';

process.env.TZ = 'Europe/Rome';
const key = x => [x.a, x.v ?? '', x.i ?? '', x.r ?? ''].join('|');
function onScreen(h) {
  const m = new Map();
  for (const n of parseHtml(h.call('screenHtml')).find(n => n.attrs['data-a'] !== undefined)) {
    let hidden = false; for (let p = n; p; p = p.parent) if (p.attrs && p.attrs.hidden !== undefined) hidden = true;
    if (hidden) continue;                                     // sezioni chiuse: non sono a schermo nemmeno nella PWA
    const a = n.attrs;
    m.set(key({ a: a['data-a'], v: a['data-v'], i: a['data-i'], r: a['data-r'] }), /(^|\s)off(\s|$)/.test(a.class || ''));
    if (a['data-a'] === 'menu') m.set(key({ a: 'delg', v: a['data-v'] }), false);   // «Elimina partita» sta nel menu ⋯ (14, menuItems)
  }
  return m;
}
/* tutti gli oggetti {a: …} dentro la vista */
function actionsOfModel(x, out = []) {
  if (Array.isArray(x)) x.forEach(v => actionsOfModel(v, out));
  else if (x && typeof x === 'object') { if (typeof x.a === 'string' && typeof x.label === 'string') out.push(x); Object.values(x).forEach(v => actionsOfModel(v, out)); }
  return out;
}
function check(h, step) {
  const view = h.call('view'), screen = onScreen(h);
  const model = view.live || view.home;
  for (const x of actionsOfModel(model)) {
    assert.ok(screen.has(key(x)), `${step}: la vista offre «${x.label}» (${key(x)}) che la PWA non ha`);
    assert.equal(!!x.off, screen.get(key(x)), `${step}: «${x.label}» acceso/spento diverso dalla PWA`);
  }
  if (view.name === 'home' && !view.modal) {
    // ogni azione della schermata «Partite» della PWA è nella vista nativa (menu ⋯ e scorrimento: «open» e «remove»)
    const mine = new Set(actionsOfModel(model).concat(actionsIn(view.notices)).map(key));
    for (const k of screen.keys()) if (!['menu', 'swo', 'tab', 'svd'].includes(k.split('|')[0]) || k.startsWith('tab|team')) assert.ok(mine.has(k), `${step}: manca nella schermata Partite nativa l'azione ${k}`);
  }
  if (view.name === 'live' && !view.modal && model.phase !== 'finished') {
    // e al contrario: le azioni di gioco della PWA ci sono tutte nella vista nativa
    const mine = new Set(actionsOfModel(model).map(key).concat(actionsIn(model.recap).map(key), model.setup ? actionsIn(model.setup.mixed).map(key) : [], model.point ? actionsIn(model.point.panel).map(key) : [], actionsIn(view.notices).map(key)));
    const players = model.setup ? model.setup.sections.flatMap(s => s.players.map(p => 'tog|' + p.id + '||')) : [];
    players.forEach(p => mine.add(p));
    const elsewhere = new Set(['back', 'fldm', 'help', 'tab', 'menu', 'ed']);
    assert.ok(view.header && view.header.name, step + ': intestazione della partita');   // comandi di intestazione e menu: in SwiftUI stanno nella barra
    for (const k of screen.keys()) {
      const a = k.split('|')[0];
      if (!elsewhere.has(a) && a !== 'av_f') assert.ok(mine.has(k), `${step}: manca nella vista nativa l'azione ${k}`);
    }
  }
  return view;
}
const names = ['Anna', 'Bruno', 'Carla', 'Dario', 'Elena', 'Fabio', 'Giulia', 'Hugo'];

async function newGame(h, { mixed = false } = {}) {
  await h.act('tab', 'team');
  for (const [i, n] of names.entries()) { await h.set('#np', n); await h.set('#npn', String(i + 1)); if (mixed) await h.act('ngen', i % 2 ? 'F' : 'M'); await h.act('add'); }
  await h.act('tab', 'home'); check(h, 'home con giocatori');
  await h.act('newg'); await h.act('nfm', 'grass'); if (mixed) await h.act('nfcat', 'M'); await h.act('nfc'); await h.tick(1000);
  return h.ids();
}

test('home: vuota, con giocatori, con partita in corso', async () => {
  const h = await createEngine();
  let v = check(h, 'primo avvio');
  assert.equal(v.name, 'home'); assert.ok(v.home.empty); assert.equal(v.home.welcome.action.a, 'tab');
  assert.deepEqual(v.tabs.map(t => t.label), ['Partite', 'Generali', 'Squadra', 'Impostazioni']);
  const ids = await newGame(h);
  for (const id of ids.slice(0, 7)) await h.act('tog', id);
  await h.act('typ', 'O'); await h.act('start'); await h.act('back'); await h.tick(1000);
  v = check(h, 'home con partita');
  assert.equal(v.home.live.running, true); assert.equal(v.home.live.statusLabel, '—');   // come la PWA con la prima meta in corso
  assert.equal(v.home.live.name, (await h.state()).games[0].name); assert.equal(v.home.games.length, 0, 'la partita in evidenza non si ripete');
});

for (const mixed of [false, true]) {
  test(`partita dal vivo (${mixed ? 'Mixed' : 'Open'}): linea, meta, selettori, timeout, fine`, async () => {
    const h = await createEngine();
    const I = await newGame(h, { mixed });
    check(h, 'linea vuota');
    if (mixed) { await h.act('maj', 'M'); check(h, 'maggioranza scelta'); }
    const state = async () => (await h.state()).games[0];
    const line = mixed ? [I[0], I[2], I[4], I[6], I[1], I[3], I[5]] : I.slice(0, 7);
    for (const id of line) await h.act('tog', id);
    await h.act('typ', 'O'); let v = check(h, 'linea completa');
    assert.ok(!v.live.setup.start.off, 'si deve poter iniziare: ' + v.live.setup.start.why);
    await h.act('start'); await h.tick(1000); check(h, 'meta in attacco');
    await h.act('to'); v = check(h, 'selettore turnover'); assert.ok(v.modal && actionsIn(v.modal.blocks).some(x => x.a === 'pick'), 'il pannello ha i tasti dei giocatori');
    await h.act('popt', 'tk:p'); await h.act('pick', line[0]); v = check(h, 'disco avversario'); assert.equal(v.live.point.possession, 'them');
    await h.act('def'); await h.act('pick', line[1]); await h.act('goal'); v = check(h, 'chi ha segnato');
    await h.act('pick', line[0]); await h.act('pick', line[1]); await h.tick(1000);
    v = check(h, 'dopo la meta'); assert.equal(v.live.us, 1); assert.equal(v.live.phase, 'setup'); assert.equal((await state()).points.length, 1);
    await h.act('tmo', 'us'); check(h, 'timeout');
    await h.act('endg'); v = check(h, 'conferma fine'); assert.ok(v.modal.title.includes('Terminare'));
    await h.tick(500); await h.act('cfmgo'); await h.tick(500);
    v = check(h, 'finita'); assert.equal(v.name, 'document'); assert.ok((await state()).tend);
    assert.deepEqual(h.errors, []);
  });
}

test('registrazione avanzata: campo come dati, tocco per frazioni, stesse azioni della PWA', async () => {
  const h = await createEngine();
  await h.act('tab', 'team'); for (const n of names) { await h.set('#np', n); await h.act('add'); }
  await h.act('tab', 'home'); await h.act('newg'); await h.act('nfm', 'grass'); await h.act('nfr', 'a'); await h.act('nfc'); await h.tick(1000);
  const I = await h.ids();
  for (const id of I.slice(0, 7)) await h.act('tog', id);
  await h.act('typ', 'O'); await h.act('start'); await h.tick(1000);
  let v = check(h, 'campo vuoto');
  const pitch = () => v.live.point.panel.flatMap(b => (b.t === 'card' ? b.blocks : [b])).find(b => b.t === 'drawing');
  assert.ok(v.live.point.advanced && pitch().tap === 'av_f', 'c\'è il campo, toccabile');
  await h.field(0.3, 0.5); await h.act('av_p', I[0]); v = check(h, 'primo portatore');
  const before = pitch().ops.length;
  await h.field(0.6, 0.4); v = check(h, 'mirino');
  assert.ok(pitch().ops.length > before, 'compare il mirino');
  await h.act('av_p', I[1]); v = check(h, 'dopo il passaggio');
  assert.equal((await h.state()).games[0].cur.events.filter(e => e.t === 'ps').length, 1);
  assert.ok(pitch().ops.some(o => o.stroke === '#ffffff' && o.width === 0.6), 'il passaggio è disegnato');
  assert.deepEqual(h.errors, []);
});

test('avvisi sui dati: compaiono anche sulle viste su misura', async () => {
  const h = await createEngine({ storageFails: true });
  await h.act('tab', 'team'); await h.set('#np', 'Anna'); await h.act('add'); await h.act('tab', 'home'); await h.tick(20000);
  const v = h.call('view');
  assert.equal(v.name, 'home'); assert.ok(v.notices.length, 'l\'avviso di salvataggio non riuscito deve arrivare');
});

test('eventi: scheda in elenco, pagina dell’evento con tutte le sue azioni', async () => {
  const h = await createEngine();
  await newGame(h); await h.act('back');
  await h.act('open', 'evnew'); await h.set('#en', 'Torneo di prova'); await h.act('evadd');
  let v = check(h, 'dopo il nuovo evento');
  if (v.back) await h.act('evx');
  v = check(h, 'elenco con evento');
  assert.equal(v.home.events.length, 1);
  await h.act('evo', v.home.events[0].id);
  v = check(h, 'pagina evento');
  assert.equal(v.name, 'document');
  assert.ok(actionsIn(v.blocks).some(x => x.a === 'egadd'), 'si può aggiungere la partita esistente');
});

test('scelta di file e foto: il motore la chiede al nativo', async () => {
  const h = await createEngine();
  await newGame(h); await h.act('back');
  const events = [];
  const spy = (a, v) => { h.call('act', { a, v }); events.push(...h.call('drain').events); };
  spy('impick');
  spy('tab', 'team');
  const id = (await h.ids())[0];
  spy('pimgt', id);
  assert.ok(events.some(e => e.type === 'pickFile'), 'selettore file');
  assert.equal(events.find(e => e.type === 'pickPhoto').player, id);
  const jpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k=';
  h.call('setPhoto', { player: id, dataUrl: jpeg });
  assert.equal((await h.state()).roster.find(p => p.id === id).img, jpeg);
});

test('server consentito: quello della PWA se richiesto, nessuno in modo predefinito', async () => {
  const h = await createEngine();
  assert.equal(h.call('syncHost'), '');
});

test('schermate in blocchi: ogni tasto e campo della PWA arriva alla vista nativa', async () => {
  const h = await createEngine();
  await newGame(h);
  for (const [a, v] of [['back'], ['tab', 'all'], ['tab', 'team'], ['tab', 'set'], ['tab', 'home'], ['newg'], ['open', 'nfo'], ['open', 'nfx']]) {
    await h.act(a, v);
    const html = h.call('screenHtml'), s = screenBlocks(html);
    const have = new Set(actionsIn(s.blocks).concat(s.modal ? actionsIn(s.modal.blocks) : []).map(key));
    for (const k of onScreen(h).keys()) if (!['menu', 'swo'].includes(k.split('|')[0])) assert.ok(have.has(k), `${a} ${v || ''}: manca ${k}`);
  }
});

test('Impostazioni: un interruttore per riga, con la spiegazione, e voci e valori separati', async () => {
  const h = await createEngine({});
  h.call('boot', {});
  h.call('act', { a: 'tab', v: 'set' });
  await h.drain();
  const blocks = h.call('view').blocks;
  const all = [];
  (function visit(list) { for (const b of list) { all.push(b); if (b.blocks) visit(b.blocks); } })(blocks);
  const texts = all.filter(b => b.t === 'text').map(b => b.s);
  const toggles = actionsIn(blocks).filter(a => a.toggle);
  assert.equal(toggles.length, 3);
  for (const t of toggles) {
    assert.ok(t.detail, `«${t.label}» senza spiegazione`);
    assert.ok(!texts.some(s => s.startsWith(t.label)), `«${t.label}» ripetuto come testo`);
  }
  assert.ok(all.some(b => b.t === 'kv' && b.items.some(i => i.label === 'In archivio' && i.text === '0 partite · 0 giocatori')));
  /* lo stato dei salvataggi: icona, frase, spiegazione e tono */
  const { t, title, text, icon, tone } = all.find(b => b.t === 'help');
  assert.deepEqual({ t, title, text, icon, tone }, { t: 'help', title: 'Tutto salvato su questo dispositivo', text: 'L’app salva da sola a ogni tocco.', icon: 'check', tone: 'ok' });
  assert.ok(!JSON.stringify(all).includes('Versione '), 'la versione la scrive l’app nativa');
});

test('Barra nativa della partita: Aiuto, Modalità campo e ritorno alle partite', async () => {
  const h = await createEngine({});
  h.call('boot', {});
  await newGame(h);
  const open = async a => { h.call('act', { a }); await h.drain(); return h.call('view'); };
  let view = await open('help');
  assert.equal(view.modal?.title, 'Come funziona');
  assert.ok(JSON.stringify(view.modal.blocks).includes('Possesso'));
  view = await open(view.modal.dismiss);
  assert.ok(!view.modal);
  view = await open('fldm');
  assert.equal(view.modal?.title, 'Modalità campo');
  assert.ok(actionsIn(view.modal.blocks).some(a => a.toggle && a.label === 'Contrasto alto'));
  await open(view.modal.dismiss);
  view = await open('back');
  assert.equal(view.name, 'home');
  assert.equal(view.home.games.length, 1, 'la partita resta raggiungibile dalla schermata Partite');
  assert.deepEqual(h.errors, []);
});

/* in ogni schermata preparata per le foto: nessuna azione della PWA va persa e i componenti hanno i loro pezzi */
test('tutte le schermate: ogni azione resta raggiungibile e ogni componente è completo', async () => {
  const { states } = await import('./stati.mjs');
  const kinds = new Set(); let count = 0;
  await states((name, view, h) => {
    count++;
    (function visit(x) { if (Array.isArray(x)) x.forEach(visit); else if (x && typeof x === 'object') { if (x.t) kinds.add(x.t); Object.values(x).forEach(visit); } })([view.blocks, view.modal, view.live]);
    const nav = new Set(['swo', 'menu', 'back', 'fldm', 'help', 'tab', 'repx', 'av_f', 'nfx', 'edm', 'syin', 'syout']);   // stanno nella barra di iOS, o non servono (con iCloud non c'è un accesso)
    if (view.name === 'live') return;                          // provata sopra, passo per passo
    const have = new Set(actionsIn([view.blocks, view.home, view.modal, view.back, view.edit]).map(key));
    for (const k of onScreen(h).keys()) { const a = k.split('|')[0]; if (!nav.has(a) && !(view.modal && view.modal.dismiss === a)) assert.ok(have.has(k), `${name}: manca ${k}`); }
  });
  assert.ok(count > 50, 'schermate: ' + count);
  for (const t of ['tiles', 'recaps', 'player', 'section', 'stepper', 'table', 'banner', 'hero', 'steps', 'zones', 'scale', 'split', 'bars', 'equation', 'list', 'kv', 'help', 'empty', 'game', 'entry']) assert.ok(kinds.has(t), 'manca un esempio di ' + t);
});

test('testi e disegni: a capo come nella PWA, legenda con i colori, mappe del riassunto, provenienza delle regole', () => {
  const uno = html => screenBlocks(html).blocks;
  assert.equal(uno('<div class="mu">Noi 3 · Loro 2<br>Serie più lunghe: 2</div>')[0].s, 'Noi 3 · Loro 2\nSerie più lunghe: 2');
  const l = uno('<div class="mt16"><b>Hold e Break</b> <span class="slg"><span style="--c:var(--ch-hold)">Hold</span><span style="--c:var(--ch-break)">Break</span></span></div>')[0];
  assert.deepEqual(l.runs.filter(r => r.c).map(r => r.c), ['ch-hold', 'ch-break']); assert.match(l.s, /● Hold ● Break/);
  const m = uno('<div data-k="hm"><svg role="img" aria-label="Turnover · heat map" viewBox="0 0 100 37"><rect width="100" height="37" fill="#d2e8dc"/></svg></div>')[0];
  assert.equal(m.t, 'drawing'); assert.equal(m.label, 'Turnover · heat map');
  const r = uno('<div class="card"><button class="hdb" data-a="open" data-v="nfo" aria-expanded="false"><span class="fl2"><span>Grass 7v7</span><small class="mu">Dalla squadra «A»</small></span></button></div>')[0];
  assert.equal(r.title, 'Grass 7v7'); assert.equal(r.detail, 'Dalla squadra «A»');
});
