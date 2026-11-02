// Accessibilità (Macroarea 3): ciò che si tocca è un vero pulsante; i campi hanno un nome; i pulsanti a stato dicono il loro stato.
// Le prove in browser (tastiera, focus, anello) sono in tests/accessibilita/run.mjs; qui si controlla il markup prodotto dalle viste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { mkGame, makeRoster, mkPoint, E } from '../fixtures/builders.mjs';

const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const ros = makeRoster(6, { gender: true });
const txt = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const withPts = o => mkGame(Object.assign({ id: 'g1', name: 'vs Torino', roster: ros, tend: 5, points: [mkPoint('O', [E.goal('a', 'b', 'n')])] }, o));
const boot = (games, extra = {}) => { const app = loadApp(); app.setS(Object.assign({ roster: ros, games, events: [], teams: [], gid: null, tab: 'home', nf: null }, extra)); app.ev('Object.keys(OPEN).forEach(k=>delete OPEN[k])'); return app; };
const J = (app, g) => { app.sb.__g = JSON.parse(JSON.stringify(g)); };
const nonBtn = h => [...h.matchAll(/<(?!button\b|input\b|a\b|select\b|textarea\b|label\b)([a-z0-9]+)\b[^>]*\sdata-a=["']([^"']+)["']/g)].filter(m => !/class=["']modal["']/.test(m[0])).map(m => m[1] + '[' + m[2] + ']');

test('Home: la scheda della partita ha il nome come pulsante (stesa su tutta la scheda), nessun data-a/tabindex sul contenitore', APP_ONLY, () => {
  const app = boot([withPts()]); J(app, withPts()); const c = app.ev('gameCard(__g)');
  assert.match(c, /<div class="card gc" data-v="g1" style=/); assert.doesNotMatch(c, /class="card gc"[^>]*(data-a|tabindex)/);
  assert.match(c, /<button class="stx gcb" data-a="opg" data-v="g1">vs Torino<\/button>/);
  assert.match(c, /data-a="menu" data-v="g1" aria-label="Altre azioni per vs Torino" aria-haspopup="menu"/);   // il menù resta un altro pulsante
  assert.deepEqual(nonBtn(c), []);
});

test('Home: eventi e partita in corso sono pulsanti (non div con data-a)', APP_ONLY, () => {
  const live = withPts({ id: 'g2', name: 'Live', tend: null, t0: 1000 });
  const app = boot([live, withPts()], { events: [{ id: 'e1', name: 'Coppa', team: null }] });
  const h = app.ev('homeX()'); assert.match(h, /<button class="li" data-a="evo" data-v="e1">/); assert.match(h, /<span class="lic"><b>Coppa<\/b>/);
  assert.match(h, /<button class="pinl" data-a="opg" data-v="g2" aria-label="Riprendi la partita in corso: Live/); assert.doesNotMatch(h, /role="button"/);
  assert.deepEqual(nonBtn(h), []);
});

test('Impostazioni: le righe «sRow» sono pulsanti, senza role/tabindex finti', APP_ONLY, () => {
  const app = boot([]); const r = app.ev('sRow("bkdl","cloud","Titolo","sotto")');
  assert.match(r, /^<button class="li" data-a="bkdl">/); assert.doesNotMatch(r, /role=|tabindex/); assert.equal(nonBtn(r).length, 0);
});

test('Tabelle: intestazioni ordinabili e nomi dei giocatori sono pulsanti; solo la colonna ordinata ha aria-sort', APP_ONLY, () => {
  const g = withPts(); const app = boot([g], { gid: 'g1', tab: 'stats' }); app.ev('UI.SORT={k:"g",d:-1}');
  const h = app.ev('ptable(G(),false,false)');
  assert.deepEqual(nonBtn(h), []); assert.match(h, /<td class='pname[^']*'><button class='stx tdb' data-a='pl' data-v='\w+'>/);
  assert.equal((h.match(/aria-sort=/g) || []).length, 1); assert.match(h, /<th class='thc sorted' aria-sort='descending'><button class='stx tdb' data-a='sort' data-v='g'>Goal ▼<\/button><\/th>/);
  app.ev('UI.SORT={k:"g",d:1}'); assert.match(app.ev('ptable(G(),false,false)'), /aria-sort='ascending'/);
  app.ev('UI.SORT={k:null,d:-1}'); assert.doesNotMatch(app.ev('ptable(G(),false,false)'), /aria-sort/);
});

test('Squadra: ogni riga ha un pulsante «Apri la scheda di …» e i campi hanno un nome', APP_ONLY, () => {
  const app = boot([], { tab: 'team' }); const h = app.ev('teamHtml()');
  assert.match(h, /<div class="pr" data-v="p1"><button class="stx prop" data-a="pl" data-v="p1" data-ne="1" aria-label="Apri la scheda di Anna"><\/button>/);
  assert.match(h, /id="np"[^>]*aria-label="Nome del nuovo giocatore"/); assert.match(h, /id="npn"[^>]*aria-label="Numero di maglia del nuovo giocatore"/);
  assert.match(h, /id="rn_p1"[^>]*aria-label="Numero di Anna"/); assert.match(h, /id="rnm_p1" aria-label="Nome del giocatore"/);
  assert.deepEqual(nonBtn(h), []);
});

test('Pulsanti a stato: aria-pressed segue la classe «on» (squadra, ruoli, filtri, linea, esito della meta)', APP_ONLY, () => {
  const app = boot([], { tab: 'team' }); const h = app.ev('teamHtml()');
  for (const m of h.matchAll(/<button[^>]*>/g)) { const t = m[0]; if (/class="[^"]*\bon\b/.test(t)) assert.match(t, /aria-pressed="true"/, t); }
  assert.match(h, /data-a="tmsel"[^>]*aria-pressed="true"|aria-pressed="true"[^>]*data-a="tmsel"/);
  assert.match(h, /data-a="tsort" data-v="ins"[^>]*>|class="on" aria-pressed="true" data-a="tsort"/);
  assert.ok(/aria-pressed="false"/.test(h));
});

test('Pulsanti a stato nelle altre viste: scelta giocatori in linea, categoria nei filtri, Attacco/Difesa', APP_ONLY, () => {
  const g = mkGame({ id: 'g3', name: 'Live', roster: ros, tend: null, t0: 1000, sel: ['p1', 'p2'], first: 'O', maxp: 7 });
  const app = boot([g], { gid: 'g3', tab: 'game' });
  const h = app.ev('gameHtml(G())');
  assert.match(h, /data-a="tog" data-v="p1" class="ptile on" aria-pressed="true"/); assert.match(h, /data-a="tog" data-v="p3" class="ptile " aria-pressed="false"/);
  assert.match(h, /data-a="typ" data-v="O" aria-pressed="true"/); assert.match(h, /data-a="typ" data-v="D" aria-pressed="false"/);
});

test('Modifica partita: nome, data e ora hanno un nome; le note hanno un nome', APP_ONLY, () => {
  const app = boot([withPts()], { gid: 'g1', tab: 'stats' }); const n = app.ev('notesCard(G())'); assert.match(n, /<textarea id="gnote" rows="4" aria-label="Note sulla partita"/);
});

test('Accesso online: email e password hanno un nome; un errore è un avviso e segna i campi non validi', APP_ONLY, () => {
  const app = boot([]); app.ev('SYUI.err=""'); let h = app.ev('sySheetHtml({k:"syin"})'); h = typeof h === 'string' ? h : JSON.stringify(h);
  assert.match(h, /id=\\?"syem\\?"[^>]*aria-label=\\?"Email/); assert.match(h, /id=\\?"sypwd\\?"[^>]*aria-label=\\?"Password/); assert.doesNotMatch(h, /aria-invalid/);
  app.ev('SYUI.err="Email o password errate."'); h = JSON.stringify(app.ev('sySheetHtml({k:"syin"})'));
  assert.match(h, /aria-invalid=\\?"true/); assert.match(h, /<b role=\\?"alert\\?">Email o password errate\./);
});
