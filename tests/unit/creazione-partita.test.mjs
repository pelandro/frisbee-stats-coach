// Creazione partita (Macroarea 2): form riorganizzato, «Partita creata» / «Partita pronta», giocatori selezionati e composizione Mixed.
// 24 lineState/mixFeasible · 10 newHtml · 11 gameHtml (scheda) · 08 gameCard (pillola in Home).
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { mkGame, makeRoster } from '../fixtures/builders.mjs';

const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const ros = makeRoster(10, { gender: true });   // genere alternato M/F
const ids = ros.map(p => p.id);
const txt = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const boot = (g, nf) => { const app = loadApp(); app.setS({ roster: ros, games: g ? [g] : [], events: [], teams: [], gid: g ? g.id : null, tab: g ? 'game' : 'home', nf: nf || null }); OPEN(app); return app; };
const OPEN = app => app.ev('Object.keys(OPEN).forEach(k=>delete OPEN[k])');
const game = (o = {}) => mkGame(Object.assign({ id: 'g1', name: 'vs Test', roster: ros, maxp: 7, tend: null, t0: null, sel: [], first: 'O' }, o));
const LS = (app, g) => { app.sb.__g = JSON.parse(JSON.stringify(g)); return JSON.parse(JSON.stringify(app.ev('lineState(__g)'))); };
const nfBase = o => Object.assign({ name: 'vs Torino', cat: 'O', first: null, mode: 'grass', tmax: 2, team: null, ev: null, day: 1, sel: [], rec: 's', sl: 'r' }, o);
const form = (nf) => { const app = boot(null, nf); return { app, h: app.ev('newHtml()') }; };

test('lineState: giocatori mancanti, in più, pronta e prima scelta', APP_ONLY, () => {
  const app = boot(game());
  let s = LS(app, game({ sel: ids.slice(0, 5) }));
  assert.equal(s.need, 7); assert.equal(s.have, 5); assert.equal(s.missing, 2); assert.equal(s.lineOk, false); assert.equal(s.ready, false);
  assert.match(s.items[0], /^5\/7 giocatori selezionati: ne mancano 2$/);
  s = LS(app, game({ sel: ids.slice(0, 6) })); assert.match(s.items[0], /ne manca 1$/);
  s = LS(app, game({ sel: ids.slice(0, 7) })); assert.equal(s.ready, true); assert.deepEqual(s.items, []);
  s = LS(app, game({ sel: ids.slice(0, 8) })); assert.match(s.items[0], /ne hai scelti 1 in più/); assert.equal(s.ready, false);
  // formazione completa ma senza chi inizia → «creata», con l'invito a scegliere
  s = LS(app, game({ sel: ids.slice(0, 7), first: null })); assert.equal(s.lineOk, true); assert.equal(s.ready, false); assert.match(s.items.join('|'), /attacco o in difesa/);
});

test('lineState: con meno presenti del formato la linea è quella dei presenti (regola invariata) e nessuno selezionato = non pronta', APP_ONLY, () => {
  const app = boot(game({ roster: ros.slice(0, 3) }));
  const g3 = game({ roster: ros.slice(0, 3), sel: ids.slice(0, 3) });
  const s = LS(app, g3); assert.equal(s.need, 3); assert.equal(s.ready, true);
  const s0 = LS(app, game({ sel: [] })); assert.equal(s0.have, 0); assert.equal(s0.ready, false); assert.match(s0.items[0], /0\/7 giocatori selezionati: ne mancano 7/);
});

test('mixFeasible: servono ceil(n/2) e floor(n/2) in un senso o nell\'altro; chi non ha il genere non conta', APP_ONLY, () => {
  const app = boot(game()); const mf = (n, gens) => { app.sb.__a = [n, gens]; return JSON.parse(JSON.stringify(app.ev('mixFeasible(__a[0],__a[1])'))); };
  assert.equal(mf(7, ['M', 'M', 'M', 'M', 'F', 'F', 'F']).ok, true);
  assert.equal(mf(7, ['F', 'F', 'F', 'F', 'M', 'M', 'M']).ok, true);
  assert.equal(mf(7, ['M', 'M', 'M', 'M', 'M', 'M', 'F']).ok, false);
  const x = mf(7, ['M', 'M', 'M', 'M', 'F', 'F', null]); assert.equal(x.ok, false); assert.equal(x.x, 1); assert.equal(x.b, 4); assert.equal(x.sm, 3);
  assert.equal(mf(4, ['M', 'M', 'F', 'F']).ok, true); assert.equal(mf(4, ['M', 'M', 'M', 'F']).ok, false);
});

test('lineState Mixed: squilibrio uomini/donne e giocatori senza genere sono segnalati prima di iniziare', APP_ONLY, () => {
  const app = boot(game({ cat: 'M' }));
  const ms = ros.filter(p => p.gen === 'M').map(p => p.id), fs = ros.filter(p => p.gen === 'F').map(p => p.id);   // 5 + 5
  let s = LS(app, game({ cat: 'M', mj: 'M', sel: ms.slice(0, 5).concat(fs.slice(0, 2)) })); assert.equal(s.lineOk, false); assert.match(s.items.join('|'), /Mixed: servono 4 uomini e 3 donne \(ora 5 e 2\)/);
  s = LS(app, game({ cat: 'M', mj: 'M', sel: ms.slice(0, 4).concat(fs.slice(0, 3)) })); assert.equal(s.ready, true);
  s = LS(app, game({ cat: 'M', sel: ms.slice(0, 4).concat(fs.slice(0, 3)), mj: null })); assert.match(s.items.join('|'), /maggioranza/);   // prima meta: si sceglie la maggioranza
  const noG = ros.map((p, i) => i === 0 ? Object.assign({}, p, { gen: null }) : p);
  s = LS(app, game({ cat: 'M', mj: 'M', roster: noG, sel: noG.slice(0, 7).map(p => p.id) })); assert.equal(s.ready, false); assert.match(s.items.join('|'), /senza genere/);
});

test('form nuova partita: in alto avversario e «Si parte in», poi le regole in una riga da aprire, poi i giocatori', APP_ONLY, () => {
  const chiuso = form(nfBase({ sel: ids.slice(0, 3) })).h;
  assert.match(txt(chiuso), /Si parte in.*Regole Grass 7v7 · a 15 · Open · 2 timeout · semplice.*Giocatori presenti \(3\)/s);
  for (const a of ['nfm', 'nfcat', 'nfr', 'nft', 'nfl']) assert.ok(!chiuso.includes('data-a="' + a + '"'), a + ' solo a regole aperte');
  assert.match(form(nfBase({ mode: null, sel: ids.slice(0, 3) })).h, /data-a="nfm"/, 'senza tipo di partita le regole sono già aperte');
  const app = boot(null, nfBase({ sel: ids.slice(0, 3) })); app.ev('OPEN.nfo=true'); const h = app.ev('newHtml()');
  assert.match(h, /<button class="hdb" data-a="open" data-v="nfx" aria-expanded="false" aria-controls="nfmx">/);
  assert.match(h, /<div id="nfmx" class="nfmx" hidden>/);
  for (const a of ['nff', 'nfsl', 'nft', 'nfl']) if (a !== 'nfsl') assert.ok(h.includes('data-a="' + a + '"'), a + ' resta nel DOM');   // possesso, timeout, campo non spariscono
  assert.match(h, /aria-label="Possesso iniziale"/);
});

test('form nuova partita: «Altre impostazioni» si apre da OPEN.nfx e il riassunto segue le scelte', APP_ONLY, () => {
  const app = boot(null, nfBase({ first: 'D', rec: 'a', sl: 'l', tmax: 1, sel: ids.slice(0, 7) }));
  app.ev('OPEN.nfo=true;OPEN.nfx=1'); const h = app.ev('newHtml()');
  assert.match(h, /aria-expanded="true"/); assert.doesNotMatch(h, /<div id="nfmx" class="nfmx" hidden>/);
  assert.match(h, /data-a="nfsl"/);                                  // orientamento (solo avanzata)
  assert.match(txt(h), /· 1 timeout · avanzata.*segniamo a sinistra · campo \d+×\d+ m/);
});

test('form nuova partita: si può creare senza «Si inizia in» (non è obbligatorio) e il pulsante dice cosa manca solo se manca davvero', APP_ONLY, () => {
  let { h } = form(nfBase({ sel: ids.slice(0, 2) }));
  assert.match(h, /data-a="nfc"[^>]*>Crea partita</); assert.doesNotMatch(h, /data-a="nfc"[^>]*disabled/);
  ({ h } = form(nfBase({ sel: [] }))); assert.match(txt(h), /Scegli almeno un giocatore/);
  ({ h } = form(nfBase({ mode: null, sel: ids.slice(0, 2) }))); assert.match(txt(h), /Scegli il tipo di partita/);
});

test('form nuova partita: «N/M giocatori selezionati» e avviso finché ne mancano; completa = solo il numero, in più = «in campo per meta»', APP_ONLY, () => {
  let { h } = form(nfBase({ sel: ids.slice(0, 5) }));
  assert.match(h, /class="nfrdy warn" role="status"/); assert.equal((txt(h).match(/5\/7 giocatori selezionati/g) || []).length, 1);
  assert.match(txt(h), /Ne mancano 2\. Puoi creare la partita lo stesso/);
  ({ h } = form(nfBase({ sel: ids.slice(0, 7) }))); assert.match(h, /class="nfrdy ok" role="status"/); assert.match(txt(h), /✓ 7 giocatori selezionati/);
  ({ h } = form(nfBase({ sel: ids.slice(0, 9) }))); assert.match(txt(h), /✓ 9 giocatori selezionati · 7 in campo per meta/);
  ({ h } = form(nfBase({ sel: [] }))); assert.doesNotMatch(h, /nfrdy/);                    // nessuna selezione: nessun riquadro
});

test('form nuova partita Mixed: composizione dei presenti controllata prima di creare (squilibrio e senza genere)', APP_ONLY, () => {
  const ms = ros.filter(p => p.gen === 'M').map(p => p.id), fs = ros.filter(p => p.gen === 'F').map(p => p.id);
  let { h } = form(nfBase({ cat: 'M', sel: ms.slice(0, 5).concat(fs.slice(0, 2)) }));
  assert.match(txt(h), /Mixed 4-3: tra i presenti ci sono 5 uomini e 2 donne/); assert.match(txt(h), /non si potrà iniziare una meta finché non aggiungi giocatori/);
  assert.match(h, /class="nfrdy warn"/);
  ({ h } = form(nfBase({ cat: 'M', sel: ms.slice(0, 4).concat(fs.slice(0, 3)) }))); assert.match(h, /class="nfrdy ok"/); assert.doesNotMatch(txt(h), /Mixed 4-3: tra i presenti/);
  // un giocatore senza genere in Mixed: avviso per impostarlo in Squadra (lo stesso con la composizione non verificabile)
  const app = boot(null, nfBase({ cat: 'M', sel: ids.slice(0, 7) })); app.ev('S.roster[0].gen=null'); assert.match(txt(app.ev('newHtml()')), /Un giocatore non ha il genere: impostalo in Squadra/);
  ({ h } = form(nfBase({ cat: 'O', sel: ms.concat(fs).slice(0, 7) }))); assert.doesNotMatch(h, /nfrdy warn/); assert.doesNotMatch(txt(h), /tra i presenti|non ha il genere/);   // Open: nessun controllo sulla composizione
});

test('form nuova partita: evento/squadra scelti dicono da dove vengono le impostazioni preimpostate', APP_ONLY, () => {
  const app = boot(null, nfBase({ ev: 'e1', mode: 'beach', cat: 'M', tmax: 1, sel: [] }));
  app.setS({ roster: ros, games: [], events: [{ id: 'e1', name: 'Coppa Roma', team: null, mode: 'beach', cat: 'M', tmax: 1 }], teams: [], nf: nfBase({ ev: 'e1', mode: 'beach', cat: 'M', tmax: 1 }) });
  assert.match(txt(app.ev('newHtml()')), /Regole Beach 5v5 · a 13 · Mixed · 1 timeout · semplice Dall’evento «Coppa Roma»/);
  app.setS({ events: [], nf: nfBase() }); assert.doesNotMatch(app.ev('newHtml()'), /Dall’evento|Dalla squadra/);
});

test('partita non iniziata: «Partita creata» con cosa manca oppure «Partita pronta»; sparisce quando la meta è iniziata', APP_ONLY, () => {
  const g = game({ sel: ids.slice(0, 5) }); let app = boot(g); let h = app.ev('gameHtml(S.games[0])');
  assert.match(h, /class="card nfrdy warn" role="status"/); assert.match(txt(h), /Partita creata 5\/7 giocatori selezionati: ne mancano 2/); assert.doesNotMatch(txt(h), /Partita pronta/);
  const g2 = game({ sel: ids.slice(0, 7) }); app = boot(g2); h = app.ev('gameHtml(S.games[0])');
  assert.match(h, /class="card nfrdy ok" role="status"/); assert.match(txt(h), /✓ Partita pronta Formazione 7\/7 · si parte in attacco/);
  const g3 = game({ sel: ids.slice(0, 7), t0: 5000 }); app = boot(g3); assert.doesNotMatch(app.ev('gameHtml(S.games[0])'), /nfrdy/);   // già iniziata
});

test('Home: la partita non iniziata mostra «PRONTA» oppure «N/M» con il nome accessibile; una partita giocata mostra l\'esito di sempre', APP_ONLY, () => {
  let app = boot(game({ sel: ids.slice(0, 5), t0: null })); app.sb.__g = JSON.parse(JSON.stringify(app.ev('S.games[0]')));
  let c = app.ev('gameCard(__g)'); assert.match(c, />5\/7</); assert.match(c, /aria-label="Formazione incompleta: 5 su 7 giocatori"/);
  app = boot(game({ sel: ids.slice(0, 7), t0: null })); app.sb.__g = JSON.parse(JSON.stringify(app.ev('S.games[0]')));
  c = app.ev('gameCard(__g)'); assert.match(c, />PRONTA</); assert.match(c, /aria-label="Partita pronta/);
  app = boot(game({ sel: ids.slice(0, 7), tend: 5, t0: 1000 })); app.sb.__g = JSON.parse(JSON.stringify(app.ev('S.games[0]')));
  c = app.ev('gameCard(__g)'); assert.doesNotMatch(c, /PRONTA|\d\/\d</);
});
