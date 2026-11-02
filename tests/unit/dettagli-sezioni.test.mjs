// Macroarea 4: «Dettagli» con sezioni che si chiudono (foldSecs/META.fold), nomi estesi delle colonne abbreviate.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { mkGame, makeRoster, mkPoint, E } from '../fixtures/builders.mjs';

const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const ros = makeRoster(6, { gender: true });
const game = () => mkGame({ id: 'g1', name: 'vs Torino', roster: ros, tend: 5, points: [mkPoint('O', [E.goal('a', 'b', 'n')]), mkPoint('D', [E.goal('a', 'b', 'n')])] });
const boot = () => { const app = loadApp(); app.setS({ roster: ros, games: [game()], events: [], teams: [], gid: 'g1', tab: 'stats' }); app.ev("UI.LV='d'"); app.ev('Object.keys(META.fold).forEach(k=>delete META.fold[k])'); return app; };
const txt = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

test('foldSecs: il titolo diventa un pulsante con aria-expanded/aria-controls e il blocco segue fino al titolo successivo', APP_ONLY, () => {
  const app = boot(); const h = app.ev('foldSecs(\'<h2 id="sqh">Squadra</h2><div class="card">A</div><h2 id="plh">Per giocatore</h2><div class="card">B</div><h2>Altro</h2><p>C</p>\')');
  assert.match(h, /<h2 id="sqh" class="fh"><button class="fhb" data-a="fold" data-v="sqh" aria-expanded="true" aria-controls="fb-sqh"><span>Squadra<\/span>/);
  assert.match(h, /<div id="fb-sqh" class="fb"><div class="card">A<\/div><\/div>/); assert.match(h, /<div id="fb-plh" class="fb"><div class="card">B<\/div><\/div>/);
  assert.match(h, /<h2>Altro<\/h2><p>C<\/p>$/);   // un titolo senza id (o non ripiegabile) resta com'è e non entra nel blocco precedente
});

test('foldSecs: il Recap per meta (il blocco più lungo) parte chiuso ma resta nel DOM; lo stato salvato prevale sul predefinito', APP_ONLY, () => {
  const app = boot(); const src = '<h2 id="rch">Recap per meta</h2><div class="recaps">R1R2</div><h2 id="exh">Esporta</h2><div class="card">E</div>';
  let h = app.ev(`foldSecs('${src}')`);
  assert.match(h, /data-v="rch" aria-expanded="false"/); assert.match(h, /<div id="fb-rch" class="fb" hidden><div class="recaps">R1R2<\/div><\/div>/); assert.match(h, /data-v="exh" aria-expanded="true"/);
  app.ev('foldToggle("rch");foldToggle("exh")'); h = app.ev(`foldSecs('${src}')`);
  assert.match(h, /data-v="rch" aria-expanded="true"/); assert.doesNotMatch(h, /fb-rch" class="fb" hidden/); assert.match(h, /<div id="fb-exh" class="fb" hidden>/);
  app.ev('foldToggle("zzz")'); assert.equal(app.ev('"zzz" in META.fold'), false);   // solo i blocchi previsti
});

test('lo stato delle sezioni sta in ult-meta (non nei dati, non nei backup) e si rilegge solo se valido', APP_ONLY, () => {
  const app = boot(); app.ev('foldToggle("plh")');
  const m = JSON.parse(app.store.get('ult-meta')); assert.deepEqual(m.fold, { plh: false }); assert.equal(typeof m.lb, 'number');
  assert.equal('fold' in JSON.parse(app.store.get('ult-stats2') || '{}'), false);   // i dati non portano le preferenze di vista
  assert.equal(app.ev('JSON.stringify(backupSrc()).includes("\\"fold\\"")'), false);
  // rilettura: valori non booleani e chiavi strane si scartano
  app.store.set('ult-meta', JSON.stringify({ lb: 5, fold: { plh: false, rch: 'si', 'x y': true, ok1: true } }));
  const app2 = boot(); app2.store.set('ult-meta', JSON.stringify({ lb: 5, fold: { plh: false, rch: 'si', 'x y': true, ok1: true } })); app2.ev('Object.keys(META.fold).forEach(k=>delete META.fold[k]);metaRead()');
  assert.deepEqual(JSON.parse(JSON.stringify(app2.ev('META.fold'))), { plh: false, ok1: true }); assert.equal(app2.ev('META.lb'), 5);
});

test('Dettagli di una partita: Squadra, Per giocatore, Note, Esporta e Recap sono sezioni richiudibili e l\'indice «Vai a» resta', APP_ONLY, () => {
  const app = boot(); const h = app.ev('statsHtml(G())');
  for (const id of ['sqh', 'plh', 'noh', 'exh', 'rch']) assert.match(h, new RegExp(`<button class="fhb" data-a="fold" data-v="${id}"`), id);
  assert.match(h, /<nav class="secx" aria-label="Vai a">/); assert.match(h, /data-a="go" data-v="rch"/);
  assert.match(h, /data-v="rch" aria-expanded="false"/);
  app.ev('foldToggle("plh")'); assert.match(app.ev('statsHtml(G())'), /<div id="fb-plh" class="fb" hidden>/);
});

test('colonne abbreviate: nome esteso come tooltip e come nome accessibile (che comincia con il testo visibile)', APP_ONLY, () => {
  const app = boot(); const h = app.ev('ptable(G(),false,false)');
  assert.match(h, /data-v='pa' title='Mete giocate partendo in attacco' aria-label='M\.Att: Mete giocate partendo in attacco'>M\.Att/);
  assert.match(h, /data-v='gam' title='Goal più assist per meta giocata' aria-label='G\+A\/meta: /);
  assert.match(h, /data-v='g'>Goal/);   // «Goal» è già esteso: nessun doppione
  for (const m of h.matchAll(/aria-label='([^:']+): [^']+'>([^<]+)</g)) assert.ok(m[2].replace(/ [▲▼]$/, '').startsWith(m[1]) || m[2].includes(m[1]), m[0]);
});

test('colonne abbreviate delle avanzate: nome esteso come tooltip e nome accessibile', APP_ONLY, () => {
  const app = boot(); assert.match(app.ev('PCOLN.rd'), /non presi/); assert.match(app.ev('PCOLN.hn'), /Huck/);
  const P = { a: { mp: 3, tc: 4, lt: 2, lc: 1, rc: 2, rd: 1, pk: 3, cn: 1, cf: 5, rn: 1, rf: 3, hn: 0, hc: 0, tcT: 20, sa: 0 } };
  app.sb.__P = JSON.parse(JSON.stringify(P)); const h = app.ev('trkPlayersHtml(__P)');
  assert.match(h, /data-v='p:rd' title='Lanci diretti a lui non presi' aria-label='Drop: Lanci diretti a lui non presi'>Drop/);
  assert.match(h, /data-v='p:mp' title=/);
});
