// Registrazione avanzata — flusso dal vivo (js/05a, 33a, 33b e i punti dove si innesta nel resto dell'app): tocchi sul campo e sui giocatori, portatore del disco,
// goal e turnover con il portatore noto, posizioni date agli eventi di sempre, cambio di modalità, annulla e modifiche. Tutto con dati finti, senza browser:
// i tocchi veri sul campo (coordinate dal dito, schermo reale) li provano gli scenari in Chromium.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
import { emptyGame, makeRoster, BASE_TS } from '../fixtures/builders.mjs';

const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const roster = makeRoster(8), ids = roster.slice(0, 7).map(p => p.id), [A, B, C, D, E_, F_, G_] = ids;
const app = loadApp();
const R = code => app.ev(code);
R('globalThis.FB={getBoundingClientRect:()=>({left:0,top:0,width:1000,height:1000})};globalThis.__tap=fn=>{const g=G(),sn=trkSnap(g);fn(g);trkAfter(g,sn);return g};');

// parte una meta in attacco (o in difesa) in una partita avanzata; `now` fisso per avere tempi prevedibili
function live({ type = 'O', rec = 'a', ra = 0, events = [], extra = {} } = {}) {
  const g = emptyGame({ id: 'g1', roster, ids: roster.map(p => p.id) });
  g.t0 = BASE_TS; g.first = type;
  if (rec === 'a') { g.rec = 'a'; g.rv = 1; g.sq = 0; }
  g.cur = { players: ids.slice(), field: ids.slice(), events, type, t0: Date.now() - 20000 };
  if (ra != null) g.cur.ra = ra;
  Object.assign(g, extra);
  app.setS({ roster, games: [g], events: [], teams: [], gid: 'g1', tab: 'game' });
  R('UI.T.x=null;UI.T.s=null;UI.T.h=null;UI.T.ch=false;UI.T.k=null;UI.T.o="r";UI.P=null;UI.ED=null');
  return g;
}
const cur = () => app.S().games[0].cur, game = () => app.S().games[0];
const field = (x, y) => R(`__tap(g=>trkAct('av_f',null,FB,{clientX:${x},clientY:${y}},g))`);   // orientamento «r»: i pixel sono le coordinate
const who = id => R(`__tap(g=>trkAct('av_p',${JSON.stringify(id)},null,null,g))`);
const act = (a, v = null) => R(`__tap(g=>trkAct(${JSON.stringify(a)},${JSON.stringify(v)},FB,null,g))`);
const ui = () => JSON.parse(R('JSON.stringify(UI.T)'));
const picker = () => JSON.parse(R('JSON.stringify(UI.P)'));
const pk = v => R(`__tap(g=>pick(g,${JSON.stringify(v)}))`);   // una scelta in un selettore, come dentro il gestore dei tocchi
const J = code => JSON.parse(R('JSON.stringify(' + code + ')'));   // un valore del contesto isolato come oggetto normale (per assert.deepEqual)
const thr = () => J('trkThrows(G().cur)'), thr0 = () => J('trkThrows(G().points[0])');
const dec = s => J(`trkDec(${JSON.stringify(s)})`);

test('primo passaggio dell\'attacco: prima si dice chi ha il disco (non è un evento), poi si passa; il lanciatore si salva perché non si ricava', APP_ONLY, () => {
  live();
  who(A);                                         // chi ha il disco
  assert.equal(cur().events.length, 0); assert.equal(ui().h, A);
  who(B);                                         // passaggio A → B
  const e = cur().events; assert.equal(e.length, 1);
  assert.deepEqual([e[0].t, e[0].f, e[0].r, e[0].q], ['ps', A, B, 1]); assert.equal(e[0].c, undefined);   // niente posizioni toccate → nessuna coordinata inventata
  assert.ok(Number.isInteger(e[0].d) && e[0].d >= 19 && e[0].d <= 25, 'tempo in secondi dall\'inizio della meta: ' + e[0].d);
  who(C);                                         // B → C: il lanciatore ora si ricava, non si salva
  assert.equal(cur().events[1].f, undefined); assert.equal(cur().events[1].q, 2); assert.equal(game().sq, 2);
  assert.equal(ui().h, null);                     // la scelta a mano è finita: ora il portatore viene dagli eventi
});

test('posizioni: si salva l\'ARRIVO di ogni passaggio; la partenza solo la prima volta (scelta a mano), poi è l\'arrivo del passaggio prima', APP_ONLY, () => {
  live();
  field(100, 500); who(A);                        // il disco è qui, in mano ad A
  field(300, 400); who(B);                        // A → B, ricevuto in (300,400)
  field(600, 450); who(C);                        // B → C
  const e = cur().events;
  assert.deepEqual(dec(e[0].c), [100, 500, 300, 400]); assert.deepEqual(dec(e[1].c), [600, 450]);   // il secondo passaggio ha un solo punto: 4 caratteri in meno nel salvataggio
  assert.deepEqual(thr().map(t => t.c), [[100, 500, 300, 400], [300, 400, 600, 450]]);   // ma chi legge vede partenza e arrivo
  assert.equal(game().sq, 2);
});

test('posizioni: se se ne salta una, l\'arrivo che si conosce non si perde; solo il passaggio che «non ha da dove partire» resta senza tratta', APP_ONLY, () => {
  live();
  field(100, 500); who(A);
  who(B);                                         // niente punto: A → B senza coordinate (dove B ha ricevuto non si sa)
  field(500, 500); who(C);                        // B → C: l'arrivo si sa, la partenza no
  field(800, 500); who(D);                        // C → D: partenza (arrivo di prima) e arrivo si conoscono
  const e = cur().events;
  assert.equal(e[0].c, undefined); assert.deepEqual(dec(e[1].c), [500, 500]); assert.deepEqual(dec(e[2].c), [800, 500]);
  const t = thr(); assert.deepEqual(t.map(x => x.c), [null, null, [500, 500, 800, 500]]); assert.deepEqual(t.map(x => x.e), [null, [500, 500], [800, 500]]);
});

test('il punto toccato vale solo per lo stato in cui è stato scelto: dopo un annulla o un evento non si porta dietro', APP_ONLY, () => {
  live();
  who(A); field(300, 300);
  assert.deepEqual(ui().x, [300, 300]);
  R('undo(G())');                                 // niente da annullare nella meta (0 eventi) → la meta sparisce; il punto non deve restare
  live();
  who(A); field(300, 300); who(B);                // il passaggio consuma il punto
  who(C);
  assert.equal(cur().events[1].c, undefined);     // B → C senza punto: il «300,300» non torna
  field(700, 700); R('undo(G())');                // punto scelto, poi annulla dell'ultimo passaggio: il punto non vale più
  who(D);                                         // dopo l'annulla il portatore è B (ricevitore del primo passaggio): B → D, senza coordinate
  assert.equal(cur().events.length, 2); assert.equal(cur().events[1].r, D); assert.equal(cur().events[1].c, undefined);
});

test('«Non ricordo» al passaggio: il disco resta nostro ma non si sa a chi; si chiede di nuovo chi ha il disco', APP_ONLY, () => {
  live();
  who(A); who('unk');
  assert.equal(cur().events[0].r, 'unk');
  who(B);                                         // chi ha il disco? B (scelto a mano)
  assert.equal(cur().events.length, 1); assert.equal(ui().h, B);
  who(C);                                         // B → C: il lanciatore non si ricava dal passaggio precedente (era «non ricordo») → si salva
  assert.deepEqual([cur().events[1].f, cur().events[1].r], [B, C]);
});

test('cambiare chi ha il disco: il passaggio dopo salva il lanciatore, e la catena segnala il passaggio mancante', APP_ONLY, () => {
  live();
  who(A); who(B); who(C);                         // A → B → C
  act('av_ch'); assert.equal(ui().ch, true);
  who(E_); assert.equal(ui().h, E_);              // in realtà il disco ce l'ha E (un passaggio non registrato)
  who(F_);
  const e = cur().events; assert.equal(e.length, 3); assert.deepEqual([e[2].f, e[2].r], [E_, F_]);
  assert.ok(app.call('issues', cur()).some(x => /lanciatore non è chi ha ricevuto/.test(x)));   // lo vede chi controlla la meta
  assert.equal(R('trkDisc(G().cur).h'), F_);
});

test('scegliere come portatore chi lo è già non crea nulla di strano', APP_ONLY, () => {
  live();
  who(A); who(B);
  act('av_ch'); who(B);                           // B è già il portatore (dai passaggi): nessuna scelta a mano da salvare
  assert.equal(ui().h, null); who(C);
  assert.equal(cur().events[1].f, undefined);
});

test('il disco non è nostro: i tocchi sui giocatori non registrano passaggi', APP_ONLY, () => {
  live({ type: 'D' });
  who(A); assert.equal(cur().events.length, 0); assert.equal(ui().h, null);
});

test('meta non tracciata (nessun `ra`) o tornata al semplice (`rz`): i comandi avanzati non fanno nulla', APP_ONLY, () => {
  live({ ra: null }); who(A); who(B); assert.equal(cur().events.length, 0);
  live({ ra: 0, extra: {} }); R('G().cur.rz=0'); who(A); who(B); assert.equal(cur().events.length, 0);
  live({ rec: 's', ra: null }); who(A); who(B); assert.equal(cur().events.length, 0);
  live({ rec: 's', ra: 0 }); who(A); who(B); assert.equal(cur().events.length, 0);   // partita tornata semplice ma la meta conserva `ra` (dati importati o vecchi): non si registrano passaggi
});

test('possesso già iniziato prima del passaggio ad avanzata: i suoi passaggi non si registrano; dal possesso dopo sì', APP_ONLY, () => {
  live({ rec: 's', ra: null, events: [{ t: 'ps', r: B, f: A }] });       // attacco già in corso quando si passa ad avanzata
  assert.equal(R('trkSwitch(G(),"a")'), 'Passaggi registrati dal prossimo possesso'); assert.equal(cur().ra, 1);
  assert.equal(R('trkDisc(G().cur).q.tr'), false);
  who(C); who(D);                                                          // i tocchi non registrano nulla in un possesso non tracciato
  assert.equal(cur().events.length, 1);
  R('UI.P={k:"g1"}'); pk(C); assert.equal(picker().k, 'g2');              // anche se un passaggio c'è (aggiunto a mano), in un possesso non tracciato l'assist si chiede come sempre
  R('UI.P=null');
  R('G().cur.events.push({t:"to",p:"' + B + '",k:"l"},{t:"def",p:"' + C + '",k:"n"})');   // turnover e recupero: nuovo possesso nostro
  assert.equal(R('trkDisc(G().cur).q.tr'), true);                          // il possesso aperto dalla difesa inizia da ra o dopo: tracciato
  who(D); who(E_);
  assert.equal(cur().events.length, 4); assert.equal(cur().events[3].f, D);
});

test('goal con il portatore noto: «Chi ha segnato?» → l\'assist è il portatore e si salta «Assist di chi?»; il tipo di assist si chiede come sempre', APP_ONLY, () => {
  live(); field(100, 500); who(A); field(400, 500); who(B);               // il disco è a B, in (400,500)
  R('UI.P={k:"g1"}'); pk(C);
  assert.deepEqual([picker().k, picker().s, picker().a], ['g3', C, B]);
  field(950, 480); pk('s');                                               // punto toccato = dove C prende il disco in meta; assist «di sparo»
  const e = game().points[0].events; assert.equal(e.length, 2);
  assert.deepEqual([e[1].t, e[1].s, e[1].a, e[1].k], ['goal', C, B, 's']);
  assert.deepEqual(dec(e[1].c), [950, 480]); assert.equal(e[1].q, 2); assert.deepEqual(thr0().find(t => t.kind === 'goal').c, [400, 500, 950, 480]);
  assert.deepEqual(game().points.length, 1);                              // il goal ha chiuso la meta
});

test('disco ricevuto nella end zone AVVERSARIA = meta: il tocco sul giocatore avvia il goal (marcatore = il giocatore toccato, assist = chi aveva il disco), non registra un passaggio', APP_ONLY, () => {
  live(); field(100, 500); who(A); field(700, 500); who(B);               // il disco è a B, in (700,500)
  field(900, 480); who(C);                                               // punto dentro la end zone avversaria (da x = 820) e C lo riceve
  assert.equal(cur().events.length, 1); assert.equal(cur().events[0].t, 'ps');   // nessun secondo passaggio: c'è solo A → B
  assert.deepEqual([picker().k, picker().s, picker().a], ['g3', C, B]);   // «tipo di assist», con C che segna e B che ha fatto l'assist
  pk('n');
  const e = game().points[0].events; assert.equal(e.length, 2);
  assert.deepEqual([e[1].t, e[1].s, e[1].a, e[1].k], ['goal', C, B, 'n']);
  assert.deepEqual(dec(e[1].c), [900, 480]); assert.equal(e[1].q, 2);
  assert.deepEqual(thr0().find(t => t.kind === 'goal').c, [700, 500, 900, 480]);   // il punto toccato è l'arrivo dell'assist
  assert.equal(game().points.length, 1);                                  // la meta è chiusa
});

test('end zone avversaria: il limite è la linea (820 su 1000 nel grass con end zone da 18 m); dentro si fa meta, fuori si passa; con altre misure del campo segue le misure', APP_ONLY, () => {
  live(); who(A); field(819, 500); who(B);                               // appena fuori dalla end zone: passaggio normale
  assert.deepEqual(cur().events.map(e => e.t), ['ps']); assert.equal(picker(), null);
  field(820, 500); who(C);                                               // sulla linea: è dentro
  assert.equal(cur().events.length, 1); assert.equal(picker().k, 'g3');
  live({ extra: { fld: { L: 100, W: 37, Z: 30 } } }); who(A); field(750, 500); who(B);   // end zone da 30 m: la linea è a 700
  assert.equal(cur().events.length, 0); assert.equal(picker().k, 'g3');
  live({ extra: { mode: 'beach' } }); who(A); field(850, 500); who(B);  // beach 75 × 25 m, end zone 15 m: la linea è a 800
  assert.equal(cur().events.length, 0); assert.equal(picker().k, 'g3');
});

test('nella PROPRIA end zone si passa normalmente (non è una meta); un lancio sbagliato o un turnover nella end zone avversaria non cambiano', APP_ONLY, () => {
  live(); field(500, 500); who(A); field(60, 500); who(B);               // passaggio indietro nella nostra end zone
  assert.deepEqual(cur().events.map(e => [e.t, e.f, e.r]), [['ps', A, B]]); assert.equal(picker(), null);
  field(950, 500); R('UI.P={k:"to1",tk:"l"}'); pk(B);         // lancio sbagliato che arriva nella end zone avversaria: turnover, non una meta
  assert.equal(game().points.length, 0); assert.equal(cur().events.at(-1).t, 'to');
});

test('end zone avversaria: se non si sa chi ha il disco il tocco avvia comunque la meta (assist di chi?); «Non ricordo» può segnare; la correzione «Chi ha il disco?» e i tocchi fuori campo non c\'entrano', APP_ONLY, () => {
  live(); field(900, 500); who(C);                                       // nessun portatore noto: C ha preso il disco nella end zone avversaria → meta
  assert.equal(cur().events.length, 0); assert.deepEqual([picker().k, picker().s], ['g2', C]);
  live(); field(100, 500); who(A); field(700, 500); who(B); field(900, 500); who('unk');   // chi ha ricevuto non si ricorda: segna «non ricordo»
  assert.deepEqual([picker().k, picker().s, picker().a], ['g3', 'unk', B]);
  live(); who(A); act('av_ch'); field(900, 500); who(C);                 // «Chi ha il disco?» attivo: è una correzione, non una meta
  assert.equal(picker(), null); assert.equal(ui().h, C); assert.equal(cur().events.length, 0);
  live({ rec: 's', ra: null }); field(900, 500); who(C); assert.equal(picker(), null);   // partita semplice: i comandi avanzati non fanno nulla
});

test('end zone avversaria: il punto diventa verde e la scheda dice che è meta; fuori dalla end zone nulla cambia', APP_ONLY, () => {
  live(); who(A); field(400, 500);
  assert.doesNotMatch(R('trkSvg(G(),G().cur)'), /class="fx fz"/); assert.doesNotMatch(R('trkCard(G())'), /End zone avversaria/);
  field(900, 500);
  assert.match(R('trkSvg(G(),G().cur)'), /class="fx fz"/); assert.match(R('trkCard(G())'), /End zone avversaria: tocca chi ha segnato/);
  act('av_cx'); assert.doesNotMatch(R('trkCard(G())'), /End zone avversaria/);                     // «Togli punto»: di nuovo come prima
});

test('goal: se chi segna è il portatore, o il portatore non si sa, si chiede l\'assist come sempre', APP_ONLY, () => {
  live(); who(A); who(B);
  R('UI.P={k:"g1"}'); pk(B); assert.equal(picker().k, 'g2');              // B ha il disco e segna: l'assist non può essere lui
  live(); R('UI.P={k:"g1"}'); pk(C); assert.equal(picker().k, 'g2');      // nessun portatore noto
  live({ ra: null }); R('UI.P={k:"g1"}'); pk(C); assert.equal(picker().k, 'g2');   // meta non tracciata
  live({ rec: 's', ra: null }); R('UI.P={k:"g1"}'); pk(C); assert.equal(picker().k, 'g2');   // partita semplice: tutto come prima
});

test('Callahan: il punto toccato è dove si prende il disco (un solo punto), senza assist', APP_ONLY, () => {
  live({ type: 'D', events: [{ t: 'pull', p: A, out: false, q: 1, d: 3 }], extra: { sq: 1 } });
  field(900, 300);
  R('UI.P={k:"g1"}'); pk(B); assert.equal(picker().k, 'cal'); pk('ok');
  const g = game(); assert.equal(g.points.length, 1);
  const e = g.points[0].events[1]; assert.deepEqual([e.t, e.s, e.a], ['goal', B, null]); assert.deepEqual(dec(e.c), [900, 300]);
});

test('turnover con il portatore noto: si salta «chi è coinvolto»; errore di lancio = il portatore, con le posizioni', APP_ONLY, () => {
  live(); field(100, 500); who(A); field(500, 500); who(B);
  R('UI.P=trkToP(G())'); assert.deepEqual(picker(), { k: 'to2', p: B, av: 1 });
  field(700, 600); pk('l');                                               // dove è finito il lancio (punto toccato): il tipo basta, nessun passo in più
  const e = cur().events[1]; assert.deepEqual([e.t, e.p, e.k], ['to', B, 'l']); assert.deepEqual(dec(e.c), [700, 600]); assert.equal(e.f, undefined); assert.deepEqual(thr().find(t => t.kind === 'to').c, [500, 500, 700, 600]);
  assert.equal(R('poss(G().cur)'), false);
});

test('turnover per errore di presa: si chiede CHI ha lasciato cadere il disco; `p` è il ricevitore, il lanciatore si ricava dai passaggi', APP_ONLY, () => {
  live(); who(A); who(B);
  R('UI.P=trkToP(G())'); pk('p');
  assert.equal(picker().k, 'to2r'); assert.equal(picker().p, B);          // si ricorda chi lanciava per non proporlo come ricevitore
  R('UI.P.tw="c"'); pk(C);                                               // il «dove» (facoltativo) è sullo stesso foglio
  const e = cur().events[1]; assert.deepEqual([e.t, e.p, e.k, e.loc], ['to', C, 'p', 'c']); assert.equal(e.f, undefined);   // il lanciatore (B) è il ricevitore del passaggio prima
  const th = app.call('trkThrows', cur()).find(t => t.kind === 'to'); assert.deepEqual([th.err, th.f, th.r], ['r', B, C]);
});

test('turnover senza portatore noto: come sempre; con errore di presa il lanciatore, se scelto a mano, si salva', APP_ONLY, () => {
  live(); R('UI.P=trkToP(G())'); assert.deepEqual(picker(), { k: 'to1' });
  live(); who(A); act('av_ch'); who(B);                                   // A ha ricevuto il disco in un modo non registrato: portatore a mano
  assert.equal(ui().h, B);
  R('UI.P=trkToP(G())'); assert.equal(picker().k, 'to2'); assert.equal(picker().p, B);
  pk('p'); pk(C);                                                         // C lascia cadere il disco lanciato da B (B non si ricava dai passaggi: era a mano)
  const e = cur().events.find(x => x.t === 'to'); assert.deepEqual([e.p, e.k, e.f], [C, 'p', B]);
});

test('stall: un solo punto, dove si tiene il disco (il punto toccato, o il disco se non si è toccato nulla)', APP_ONLY, () => {
  live(); field(100, 500); who(A); field(500, 400); who(B);
  R('UI.P=trkToP(G())'); pk('s');
  assert.deepEqual(dec(cur().events[1].c), [500, 400]);                    // nessun punto toccato → dove stava il disco
});

test('difesa, errore avversario, pull: ricevono il punto toccato (uno solo) e id/tempo; senza punto, nessuna coordinata', APP_ONLY, () => {
  live({ type: 'D' });
  field(800, 200); R('UI.P={k:"pl1"}'); pk(A);
  assert.deepEqual(dec(cur().events[0].c), [800, 200]); assert.equal(cur().events[0].q, 1);
  field(300, 700); R('UI.P={k:"d1"}'); pk(B);                    // difesa: recuperiamo il disco in (300,700)
  const d = cur().events[1]; assert.deepEqual([d.t, d.p], ['def', B]); assert.deepEqual(dec(d.c), [300, 700]);
  assert.deepEqual(J('trkDisc(G().cur).x'), [300, 700]);                  // il disco sta lì; chi lo prende non si sa
  assert.equal(R('trkDisc(G().cur).h'), null);
  who(C); who(D);                                                          // primo tocco: chi ha il disco; secondo: passaggio, partenza = dove è stato recuperato
  assert.equal(cur().events.length, 3); assert.deepEqual([cur().events[2].f, cur().events[2].r], [C, D]); assert.equal(cur().events[2].c, undefined);
  R('UI.P=trkToP(G())'); pk('l');                                         // turnover (nessun punto)
  R('G().cur.events.push({t:"def",p:"' + B + '",k:"n"})');
  R('G().cur.events.pop()');
  live({ type: 'D', events: [{ t: 'pull', p: A, out: false }] }); field(111, 222);
  R('__tap(g=>{g.cur.events.push({t:"opp"})})');
  assert.deepEqual(dec(cur().events[1].c), [111, 222]);
  R('__tap(g=>{g.cur.events.push({t:"them"})})');
  assert.equal(cur().events[2].c, undefined); assert.equal(cur().events[2].q, 2);   // «meta subita»: solo id e tempo
  live({ type: 'D', events: [{ t: 'pull', p: A, out: false }] });
  R('__tap(g=>{g.cur.events.push({t:"opp"})})');
  assert.equal(cur().events[1].c, undefined); assert.equal(cur().events[1].q, 1);
});

test('partita semplice: nessun id, tempo o posizione sugli eventi (stessi eventi di sempre, byte per byte)', APP_ONLY, () => {
  live({ rec: 's', ra: null, type: 'D' });
  R('UI.P={k:"pl1"}'); pk(A); R('UI.P={k:"d1"}'); pk(B); R('UI.P={k:"to1",tk:"l"}'); pk(C);   // valori di partenza: pull dentro, difesa normale
  R('UI.P={k:"d1",dk:"t"}'); pk(D); R('UI.P=trkToP(G())'); assert.deepEqual(picker(), { k: 'to1' }); R('UI.P={k:"to1",tk:"p",tw:"m"}'); pk(E_);   // «errore di presa» in meta: tutto sullo stesso foglio
  assert.deepEqual(cur().events, [{ t: 'pull', p: A, out: false }, { t: 'def', p: B, k: 'n' }, { t: 'to', p: C, k: 'l' }, { t: 'def', p: D, k: 't' }, { t: 'to', p: E_, k: 'p', loc: 'm' }]);
  assert.equal(game().rec, undefined); assert.equal(game().sq, undefined);
});

test('in «Modifica meta» non si assegnano id/tempo/posizioni: gli eventi aggiunti lì non hanno il tempo di adesso', APP_ONLY, () => {
  live({ type: 'D', events: [{ t: 'pull', p: A, out: false }] });
  R('UI.ED=0'); field(500, 500);                                          // fuori dalla meta in corso non si toccano punti
  R('__tap(g=>{g.cur.events.push({t:"opp"})})');
  assert.equal(cur().events[1].q, undefined); assert.equal(cur().events[1].d, undefined);
});

test('cambio di modalità: da semplice ad avanzata a metà meta (ra), ritorno (rz), un solo cambio per meta, tra una meta e l\'altra', APP_ONLY, () => {
  const g0 = live({ rec: 's', ra: null, events: [{ t: 'to', p: A, k: 'l' }] });
  assert.equal(R('trkSwitch(G(),"s")'), '');                               // già semplice: nulla da fare
  assert.equal(R('trkSwitch(G(),"a")'), 'Passaggi registrati dal prossimo possesso');
  assert.deepEqual([game().rec, game().rv, game().sq, cur().ra], ['a', 1, 0, 1]);
  assert.equal(R('trkSwitch(G(),"a")'), '');
  assert.equal(R('trkSwitch(G(),"s")'), 'Registrazione semplice');
  assert.deepEqual([game().rec, cur().ra, cur().rz], [undefined, 1, 1]);
  assert.match(R('trkSwitch(G(),"a")'), /Dalla prossima meta/);            // in questa meta si è già tornati al semplice
  assert.equal(game().rec, 'a'); assert.equal(R('trkLive(G())'), false);   // la meta in corso resta semplice
  R('G().cur=null');
  assert.equal(R('trkSwitch(G(),"s")'), 'Registrazione semplice'); assert.equal(R('trkSwitch(G(),"a")'), 'Dalla prossima meta');   // tra una meta e l'altra
  assert.equal(game().rec, 'a');
});

test('annulla riporta `ra`/`rz` dentro la meta; togliere o aggiungere un evento le sposta con gli eventi', APP_ONLY, () => {
  live({ rec: 's', ra: null, events: [{ t: 'to', p: A, k: 'l' }, { t: 'opp' }, { t: 'to', p: B, k: 'l' }] });
  R('trkSwitch(G(),"a")'); assert.equal(cur().ra, 3);
  R('undo(G())'); assert.equal(cur().ra, 2); R('undo(G())'); assert.equal(cur().ra, 1);
  live({ events: [{ t: 'to', p: A, k: 'l' }, { t: 'opp' }, { t: 'to', p: B, k: 'l' }], ra: 2 });
  R('trkShift(G().cur,0,-1)'); assert.equal(cur().ra, 1);                  // tolto un evento prima di `ra`
  R('trkShift(G().cur,1,-1)'); assert.equal(cur().ra, 1);                  // tolto proprio l'evento all'indice `ra`: resta
  R('trkShift(G().cur,0,1)'); assert.equal(cur().ra, 2);                   // inserito un evento prima
  R('G().cur.rz=2;trkShift(G().cur,1,-1)'); assert.deepEqual([cur().ra, cur().rz], [1, 1]);
  R('trkShift(G().cur,0,-1);trkShift(G().cur,0,-1);trkShift(G().cur,0,-1)'); assert.deepEqual([cur().ra, cur().rz], [0, 0]);   // mai negativi
});

test('modifica di un evento dalla scheda «Modifica meta»: id, tempo e posizioni restano; un evento nuovo non ne ha', APP_ONLY, () => {
  live({ type: 'D', events: [{ t: 'pull', p: A, out: false, q: 1, d: 5, c: R('trkEnc([800,300])') }, { t: 'def', p: B, k: 'n', q: 2, d: 30, c: R('trkEnc([400,400])') }], extra: { sq: 2 } });
  R('UI.ED=0;UI.P={k:"d1",dk:"t",ed:{pi:0,ei:1}}'); pk(C);              // cambia chi ha fatto la difesa e il tipo
  const d = cur().events[1]; assert.deepEqual([d.p, d.k, d.q, d.d], [C, 't', 2, 30]); assert.deepEqual(dec(d.c), [400, 400]);
  R('UI.P={k:"ps1",ed:{pi:0,ei:-1}}'); pk(D); pk('auto');                  // aggiunge un passaggio a mano
  const p = cur().events.find(e => e.t === 'ps'); assert.deepEqual([p.r, p.f, p.q, p.d, p.c], [D, undefined, 3, undefined, undefined]); assert.equal(game().sq, 3);
});

test('modifica di un passaggio: ricevitore e lanciatore (o «come il precedente»); id, tempo e posizioni restano', APP_ONLY, () => {
  live({ events: [{ t: 'ps', f: A, r: B, q: 1, d: 4, c: R('trkEnc([100,500,300,500])') }, { t: 'ps', r: C, q: 2, d: 9 }], extra: { sq: 2 } });
  R('UI.ED=0;UI.P={k:"ps1",ed:{pi:0,ei:0}}'); pk(D); pk(E_);              // ora E lancia a D
  const e = cur().events[0]; assert.deepEqual([e.f, e.r, e.q, e.d], [E_, D, 1, 4]); assert.deepEqual(dec(e.c), [100, 500, 300, 500]);
  assert.equal(R('trkThrows(G().cur)[1].f'), D);                           // il secondo passaggio parte da chi ha ricevuto il primo (ora D)
  R('UI.P={k:"ps1",ed:{pi:0,ei:0}}'); pk(D); pk('auto');
  assert.equal(cur().events[0].f, undefined);
});

test('scheda dei passaggi: stato, giocatori, il portatore non si può toccare di nuovo', APP_ONLY, () => {
  live(); who(A);
  const h = R('trkCard(G())');
  assert.match(h, /chi riceve il disco/); assert.match(h, /pill us">🥏 #1 Anna/); assert.match(h, /data-a="av_f"/); assert.equal((h.match(/data-a="av_p"/g) || []).length, 8);   // 7 in campo + «Non ricordo»
  assert.match(h, /class="on off"[^>]*data-why="Ha già il disco"/);        // il portatore è evidenziato e disattivato
  live({ type: 'D' }); assert.match(R('trkCard(G())'), /Pull da fare/);
  assert.equal((R('trkCard(G())').match(/data-a="av_p"/g) || []).length, 0);   // senza il disco non ci sono giocatori da toccare
  live({ events: [{ t: 'ps', f: A, r: B }], rec: 's', ra: null }); R('trkSwitch(G(),"a")');
  assert.match(R('trkCard(G())'), /Possesso già iniziato/);
});

test('campo: orientamento ruotato, il tocco sullo schermo diventa le stesse coordinate di dati', APP_ONLY, () => {
  live();
  for (const [o, fx, fy] of [['r', .25, .1], ['l', .75, .9], ['u', .1, .75], ['d', .9, .25]]) {
    R(`UI.T.o=${JSON.stringify(o)}`); field(fx * 1000, fy * 1000);
    assert.deepEqual(ui().x, [250, 100], 'orientamento ' + o);
  }
  act('av_fl'); assert.equal(ui().o, 'u'); act('av_vh'); assert.equal(ui().o, 'r');   // 'd' ↔ 'u' con «Cambia lato»; verticale ↔ orizzontale con «Verticale»
  act('av_vh'); assert.equal(ui().o, 'u'); act('av_fl'); assert.equal(ui().o, 'd');
  act('av_cx'); assert.equal(ui().x, null);
  const svg = R('trkSvg(G(),G().cur)'); assert.match(svg, /^<svg class="fld"/); assert.match(svg, /viewBox="0 0 37 100"/);   // verticale: 37 m di larghezza, 100 m di altezza
});

test('modalità dal pannello «dati partita»: i due pulsanti riflettono la modalità e l\'azione av_sw la cambia', APP_ONLY, () => {
  live({ rec: 's', ra: null });
  assert.match(R('metaInner(G())'), /data-a='av_sw' data-v='s' class='on'/);
  R('G().rec="a"'); assert.match(R('metaInner(G())'), /data-a='av_sw' data-v='a' class='on'/);
  assert.match(R('hdr(G())'), /🎯 Avanzata/);
  R('delete G().rec'); assert.doesNotMatch(R('hdr(G())'), /Avanzata/);
});

test('misure del campo e soglia huck: passi e limiti, ripristino delle misure standard; chi sceglie le misure toglie l\'avviso sul beach', APP_ONLY, () => {
  live();
  const set = v => R(`trkFldSet(G(),${JSON.stringify(v)})`);
  assert.equal(game().fld, undefined); assert.deepEqual(J('trkFld(G())'), { L: 100, W: 37, Z: 18, prov: 0 });
  set('L+'); assert.deepEqual(game().fld, { L: 105, W: 37, Z: 18 });
  set('Z+'); set('Z+'); set('W-'); assert.deepEqual(game().fld, { L: 105, W: 36, Z: 20 });
  for (let i = 0; i < 40; i++) set('L-'); assert.deepEqual(game().fld, { L: 20, W: 36, Z: 6 });   // l'end zone non supera un terzo della lunghezza
  for (let i = 0; i < 400; i++) set('L+'); assert.equal(game().fld.L, 200);
  for (let i = 0; i < 200; i++) set('W-'); assert.equal(game().fld.W, 10);
  for (let i = 0; i < 200; i++) set('Z-'); assert.equal(game().fld.Z, 0);
  assert.equal(game().hk, undefined); assert.equal(J('trkHuckM(G())'), 35);
  set('H+'); assert.equal(game().hk, 40); for (let i = 0; i < 40; i++) set('H-'); assert.equal(game().hk, 5); for (let i = 0; i < 40; i++) set('H+'); assert.equal(game().hk, 100);
  assert.deepEqual(J('trkFld(G())'), { L: 200, W: 10, Z: 0, prov: 0 });                       // anche i valori estremi sono accettati dal modello, senza ripiegare sul predefinito
  set('X'); set('?'); assert.equal(game().fld.L, 200);                                         // comandi sconosciuti non fanno nulla
  set('R'); assert.equal(game().fld, undefined); assert.equal(game().hk, undefined);
  live({ extra: { mode: 'beach' } });
  assert.deepEqual(J('trkFld(G())'), { L: 75, W: 25, Z: 15, prov: 0 }); assert.doesNotMatch(R('trkFldHtml(G())'), /provvisorie/);   // beach: 75 × 25 m scelti dall'utente, nessun avviso
  assert.match(R('trkFldHtml(G())'), /· 75 m</); assert.match(R('trkFldHtml(G())'), /· 25 m</);                                      // e le misure del pannello sono quelle
  R('TRK_FLD.beach.prov=1');                                                                                                     // il meccanismo dell'avviso c'è ancora, per un valore di partenza da confermare
  assert.match(R('trkFldHtml(G())'), /provvisorie/); set('W+'); assert.doesNotMatch(R('trkFldHtml(G())'), /provvisorie/); R('TRK_FLD.beach.prov=0');
});

test('le misure del campo si cambiano in ogni partita; soglia huck e le altre scelte della registrazione avanzata solo per quelle con registrazione avanzata (anche se poi si è tornati al semplice)', APP_ONLY, () => {
  live({ rec: 's', ra: null });                                                          // partita semplice: solo le misure (lunghezza, larghezza, mete) e «Misure standard»
  const semplice = R('trkFldHtml(G())'); assert.match(semplice, /data-a="av_fld" data-v="L\+"/); assert.match(semplice, /data-a="av_fld" data-v="Z\+"/); assert.match(semplice, /data-a='av_fld' data-v='R'/);
  assert.doesNotMatch(semplice, /Soglia huck|av_sl|av_ty|data-v=.H/);
  live(); assert.match(R('metaInner(G())'), /data-a="av_fld" data-v="L\+"/); assert.match(R('metaInner(G())'), /data-a='av_fld' data-v='R'/);
  live({ rec: 's', ra: 0 }); assert.match(R('trkFldHtml(G())'), /Soglia huck/);           // modalità tornata a semplice ma la partita ha dati avanzati
});

test('le misure cambiate si riflettono sul campo disegnato e sulle distanze (stesse posizioni, altro campo)', APP_ONLY, () => {
  live(); R('trkFldSet(G(),"L+")');
  assert.match(R('trkSvg(G(),G().cur)'), /viewBox="0 0 105 37"/);
  assert.equal(J('trkFwd(G(),[100,500,400,500])'), 31.5);                                   // 300/1000 × 105 m
});

test('modifica meta: un evento aggiunto prima di `ra` sposta `ra`; eliminarne uno lo riporta indietro (così i possessi tracciati non cambiano)', APP_ONLY, () => {
  live({ events: [{ t: 'ps', f: A, r: B }, { t: 'ps', r: C }, { t: 'goal', s: C, a: B, k: 'n' }], ra: 3, extra: { rec: undefined } });   // tutta la meta sta prima di `ra`: registrata in semplice, poi chiusa
  R('putEv(G().cur,{pi:0,ei:-1},{t:"inj",o:"p1",i:"p8",n:false})');                           // inserito prima dell'ultimo evento (il goal): indice 2 < ra
  assert.equal(cur().events.length, 4); assert.equal(cur().ra, 4);
  live({ events: [{ t: 'ps', f: A, r: B }, { t: 'ps', r: C }, { t: 'to', p: C, k: 'l' }], ra: 2 });
  R('UI.ED=0;act2({dataset:{a:"edel",i:"0"}})');                                              // elimina il primo passaggio dall\'elenco
  assert.equal(cur().events.length, 2); assert.equal(cur().ra, 1);
  R('act2({dataset:{a:"edel",i:"1"}})'); assert.equal(cur().ra, 1);                           // eliminato proprio l\'evento all\'indice `ra`: `ra` resta (ora punta all\'evento dopo)
});

test('modifica meta su partita avanzata: la scheda mostra i passaggi (con 📍 se hanno posizione) e il tasto per aggiungerne uno', APP_ONLY, () => {
  live({ events: [{ t: 'ps', f: A, r: B, c: R('trkEnc([100,500,300,400])') }, { t: 'ps', r: C }], ra: 0 }); R('UI.ED=0');
  const h = R('editHtml(G())');
  assert.match(h, /Passaggio/); assert.match(h, /📍/); assert.match(h, /data-a='eedit' data-i='0'/); assert.match(h, /data-a='eadd' data-v='ps'/);
  live({ rec: 's', ra: null, events: [{ t: 'to', p: A, k: 'l' }] }); R('UI.ED=0'); assert.doesNotMatch(R('editHtml(G())'), /data-v='ps'/);   // partita semplice: nessun tasto in più
});

test('tipo di lancio (facoltativo): si attiva per partita; la riga compare solo allora; si sceglie prima dell\'evento e vale per quello solo', APP_ONLY, () => {
  live(); who(A);
  assert.doesNotMatch(R('trkCard(G())'), /data-a="av_y"/);                                 // di norma nessuna domanda in più (né spazio sullo schermo)
  R('trkTySet(G(),"1")'); assert.equal(game().ty, 1);
  const h = R('trkCard(G())'); assert.equal((h.match(/data-a="av_y"/g) || []).length, 6); assert.match(h, /Backhand/); assert.match(h, /aria-pressed="false"/);
  act('av_y', 'fh'); assert.equal(ui().y, 'fh'); assert.match(R('trkCard(G())'), /class="chip on" data-a="av_y" data-v="fh" aria-pressed="true"/);
  act('av_y', 'fh'); assert.equal(ui().y, null);                                           // di nuovo lo stesso: si toglie
  act('av_y', 'zz'); assert.equal(ui().y, null);                                           // un tipo che non esiste non si accetta
  act('av_y', 'ha'); who(B);
  assert.equal(cur().events[0].y, 'ha'); who(C);
  assert.equal(cur().events[1].y, undefined);                                              // il tipo non resta per il passaggio dopo
  R('trkTySet(G(),"0")'); assert.equal(game().ty, undefined); assert.doesNotMatch(R('trkCard(G())'), /data-a="av_y"/);
});

test('tipo di lancio: arriva anche su assist e turnover (non su stall, pull, difesa); `y` non valido si toglie alla lettura; si legge nell\'elenco eventi', APP_ONLY, () => {
  live({ extra: { ty: 1 } }); who(A); who(B);
  act('av_y', 'sc'); R('UI.P={k:"g1"}'); pk(C); pk('n');
  assert.equal(game().points[0].events[1].y, 'sc');
  live({ extra: { ty: 1 } }); who(A); who(B);
  act('av_y', 'bl'); R('UI.P=trkToP(G())'); pk('l'); assert.equal(cur().events[1].y, 'bl');
  assert.equal(J('trkThrows(G().cur)')[1].y, 'bl');
  live({ extra: { ty: 1 } }); who(A); who(B);
  act('av_y', 'bl'); R('UI.P=trkToP(G())'); pk('p'); pk(C); assert.equal(J('trkThrows(G().cur)').find(t => t.kind === 'to').y, 'bl');   // errore di presa: il lancio c'è stato
  live({ extra: { ty: 1 } }); who(A); who(B);
  act('av_y', 'ot'); R('UI.P=trkToP(G())'); pk('s'); assert.equal(cur().events[1].y, undefined);
  live({ type: 'D', extra: { ty: 1 } }); act('av_y', 'bh');                                // tipo scelto senza avere il disco (non serve): non si attacca a nulla
  R('UI.P={k:"pl1"}'); pk(A); assert.equal(cur().events[0].y, undefined);
  assert.match(R('evText({t:"ps",r:"p2",y:"ha"})'), /passaggio.*· hammer/i); assert.doesNotMatch(R('evText({t:"ps",r:"p2",y:"zz"})'), /·/);
  const g = JSON.parse(JSON.stringify(game())); g.ty = 2; g.points.push({ players: [A], field: [A], events: [{ t: 'ps', r: B, y: 'zz' }], type: 'O', t0: 1 });
  app.setS({ roster, games: [g], events: [], teams: [], gid: 'g1' }); assert.equal(app.S().games[0].ty, undefined); assert.equal(app.S().games[0].points[0].events[0].y, undefined);
});

test('assist di sparo automatico: il lancio verso il goal avanza almeno 35 m (soglia di base) → k:\'s\' senza chiedere il tipo; sotto soglia o senza posizioni si chiede come prima', APP_ONLY, () => {
  live(); field(100, 500); who(A); field(400, 500); who(B);                // B ha il disco in (400,500)
  field(750, 500); R('UI.P={k:"g1"}'); pk(C);                                       // 35 m esatti di avanzamento (350/1000 di 100 m)
  assert.equal(picker(), null); const e = game().points[0].events.at(-1);
  assert.deepEqual([e.t, e.s, e.a, e.k], ['goal', C, B, 's']);
  live(); field(100, 500); who(A); field(400, 500); who(B);
  field(749, 500); R('UI.P={k:"g1"}'); pk(C); assert.equal(picker().k, 'g3');      // 34,9 m: si chiede il tipo (passaggio normale / sparo)
  live(); who(A); field(900, 500); R('UI.P={k:"g1"}'); pk(C); assert.equal(picker().k, 'g3');   // partenza ignota: non si può misurare
  live(); field(100, 500); who(A); field(300, 500); who(B); field(750, 500); who(C);    // meta con un tocco nell'end zone... a 45 m da B ma end zone da 820: qui no
  assert.equal(picker(), null); assert.equal(cur().events.length, 2);
  live({ extra: { hk: 20 } }); field(100, 500); who(A); field(400, 500); who(B); field(650, 500); R('UI.P={k:"g1"}'); pk(C);   // soglia della partita a 20 m
  assert.equal(game().points[0].events.at(-1).k, 's');
});

test('dove è finito il turnover, dal punto toccato: centro campo = c, qualunque end zone = m; senza punto c\'è la scelta facoltativa sullo stesso foglio (nessun passo in più)', APP_ONLY, () => {
  live(); field(100, 500); who(A); field(500, 500); R('UI.P=trkToP(G())'); pk('l');
  assert.equal(picker(), null); assert.deepEqual([cur().events.at(-1).k, cur().events.at(-1).loc], ['l', 'c']);
  live(); field(100, 500); who(A); field(900, 500); R('UI.P=trkToP(G())'); pk('l'); assert.equal(cur().events.at(-1).loc, 'm');   // end zone avversaria
  live(); field(100, 500); who(A); field(50, 500); R('UI.P=trkToP(G())'); pk('l'); assert.equal(cur().events.at(-1).loc, 'm');    // la nostra end zone
  live(); who(A); R('UI.P=trkToP(G())'); pk('l'); assert.equal(picker(), null); assert.equal(cur().events.at(-1).loc, undefined);   // niente punto e niente scelta: registrato senza «dove»
  live(); who(A); R('UI.P=trkToP(G())'); R('UI.P.tw="m"'); pk('l'); assert.equal(cur().events.at(-1).loc, 'm');                    // niente punto: il «dove» scelto sul foglio
  live({ type: 'O', rec: 's', ra: null }); R('UI.P={k:"to1",tk:"l",tw:"c"}'); pk(A); assert.equal(picker(), null); assert.deepEqual(cur().events.at(-1), { t: 'to', p: A, k: 'l', loc: 'c' });      // partita semplice: tipo, dove e giocatore in un foglio
  live({ type: 'O', rec: 's', ra: null }); R('UI.P={k:"to1"}'); pk(A); assert.equal(picker(), null); assert.deepEqual(cur().events, [{ t: 'to', p: A, k: null }]);   // senza tipo si registra lo stesso, da precisare
});

test('intercetto avversario: una causa di turnover in più (errore del lanciatore), contata a parte e leggibile nei testi', APP_ONLY, () => {
  live(); who(A); R('UI.P=trkToP(G())'); R('UI.P.tw="c"'); pk('i');
  const e = cur().events.at(-1); assert.deepEqual([e.t, e.p, e.k, e.loc], ['to', A, 'i', 'c']);
  assert.equal(J('teamNums(G())').ix, 1); assert.equal(J('teamNums(G())').tot, 1);
  assert.match(R('evText(G().cur.events[0])'), /intercetto avversario/);
  R("UI.LV='a';UI.LVS='to'"); assert.match(R('statsHtml(G())'), /Intercetto avversario<\/span><span class="brv"><b>1</); R("UI.LV='r'");
  assert.equal(J('trkThrows(G().cur)').filter(t => t.kind === 'to')[0].err, 't');   // è il lancio a essere sbagliato, non la presa
});

test('cambio campo: a ogni meta si cambia lato; dopo l\'half si riparte dalla metà opposta a quella d\'inizio partita (il lato cambia al passaggio dell\'half solo se l\'half cade dopo un numero dispari di mete)', APP_ONLY, () => {
  // applicazione all'orientamento del campo dal vivo: una sola volta per meta, anche verticale
  live(); R('G().points=[{players:[],field:[],events:[],type:"O"}];UI.T.o="r";UI.T.sd=null'); R('trkSideStart(G())'); assert.equal(ui().o, 'l');
  R('trkSideStart(G())'); assert.equal(ui().o, 'l');                  // inizio meta annullato e rifatto: non si cambia due volte
  live(); R('G().points=[{players:[],field:[],events:[],type:"O"}];UI.T.o="u";UI.T.sd=null'); R('trkSideStart(G())'); assert.equal(ui().o, 'd');
  live({ rec: 's', ra: null }); R('G().points=[{players:[],field:[],events:[],type:"O"}];UI.T.o="r";UI.T.sd=null'); R('trkSideStart(G())'); assert.equal(ui().o, 'r');   // partita semplice: nulla
  assert.deepEqual(['r', 'l', 'u', 'd'].map(o => R(`trkAnOri(${JSON.stringify(o)})`)), ['r', 'r', 'u', 'u']);   // le analisi restano nel riferimento d'attacco
});

test('cambio campo robusto: il lato si ricava dal numero di mete (ricaricamento, annulla), le correzioni a mano restano meta dopo meta, e il campo dice dove si segna', APP_ONLY, () => {
  const side = (n, o, half) => { live(); R(`G().points=Array.from({length:${n}},()=>({players:[],field:[],events:[],type:'O'}));G().half=${half == null ? 'null' : half};UI.T.o=${JSON.stringify(o)};UI.T.sd=null;UI.T.k=null`); R('trkPend(G())'); return ui().o; };
  assert.equal(side(0, 'r'), 'r'); assert.equal(side(1, 'r'), 'l'); assert.equal(side(2, 'r'), 'r'); assert.equal(side(3, 'r'), 'l');   // dopo un ricaricamento (nessun ricordo): dal numero di mete
  assert.equal(side(3, 'u'), 'd'); assert.equal(side(4, 'd'), 'u');                                                                      // anche in verticale
  assert.equal(side(7, 'r', 8), 'l'); assert.equal(side(8, 'r', 8), 'l'); assert.equal(side(9, 'r', 8), 'r');                           // half dopo 8 mete: la 8ª è a «l» (opposta all'inizio), la 9ª (dopo l'half) resta «l», poi si alterna
  // meta dopo meta: una correzione a mano con «Cambia lato» si porta avanti
  live(); R('G().points=[];UI.T.o="r";UI.T.sd=null;UI.T.k=null'); R('trkPend(G())'); assert.equal(ui().o, 'r');
  act('av_fl'); assert.equal(ui().o, 'l');                                                          // l'utente corregge: in realtà attaccavamo dall'altra parte
  R('G().points=[{players:[],field:[],events:[],type:"O"}]'); R('trkPend(G())'); assert.equal(ui().o, 'r');   // la meta dopo cambia da quella che si vede ora
  // annulla: si torna indietro di una meta (non in sequenza): il lato si ricalcola dal numero di mete
  R('G().points=[]'); R('trkPend(G())'); assert.equal(ui().o, 'r');
  // il campo scrive dove segniamo e dove difendiamo (una end zone per scritta, girate con il campo)
  live(); R('UI.T.o="r";UI.T.sd=null;UI.T.k=null'); let svg = R('trkSvg(G(),G().cur)');
  assert.match(svg, /class="fzt fzta"[^>]*transform="rotate\(-90[^"]*"[^>]*>SEGNIAMO</); assert.match(svg, /class="fzt fztd"[^>]*>DIFENDIAMO</);
  assert.match(svg, /aria-label="[^"]*Segniamo nella end zone a destra/);
  R('UI.T.o="l"'); assert.match(R('trkSvg(G(),G().cur)'), /Segniamo nella end zone a sinistra/);
  R('UI.T.o="u"'); svg = R('trkSvg(G(),G().cur)'); assert.match(svg, /Segniamo nella end zone in alto/); assert.doesNotMatch(svg, /rotate\(-90/);   // in verticale il testo sta dritto
  const xs = o => { R(`UI.T.o=${JSON.stringify(o)}`); const m = R('trkSvg(G(),G().cur)').match(/class="fzt fzta" x="([\d.]+)"/); return +m[1]; };
  assert.ok(xs('r') > 50 && xs('l') < 50, 'SEGNIAMO sta dalla parte della end zone che attacchiamo');
});

test('difesa: il disco riparte dal punto della difesa (anello sul campo) e il primo lancio parte da lì', APP_ONLY, () => {
  live({ type: 'D' });
  field(800, 300); R('UI.P={k:"pl1"}'); pk(A);                    // pull
  field(300, 700); R('UI.P={k:"d1"}'); pk(B);                      // difesa nel punto (300,700)
  assert.deepEqual(J('trkHold(G()).from'), [300, 700]);
  const svg = R('trkSvg(G(),G().cur)'); assert.match(svg, /class="fdr"/); assert.match(svg, /class="fdk"/);   // anello e disco
  assert.match(R('trkCard(G())'), /Il disco è nel punto giallo \(dove è stato difeso\): tocca chi lo ha preso/);
  who(C); field(500, 500); who(D);                                          // C prende il disco (senza toccare il campo), poi D riceve in (500,500)
  assert.deepEqual(dec(thr()[0].c ? R('trkEnc(' + JSON.stringify(thr()[0].c) + ')') : ''), [300, 700, 500, 500]);   // il lancio parte dal punto della difesa
});

test('difesa: un tocco sul campo non sposta il disco; «Sposta disco» lo sposta solo se chiesto (senza portatore e con il portatore scelto a mano)', APP_ONLY, () => {
  live({ type: 'D' });
  field(800, 300); R('UI.P={k:"pl1"}'); pk(A);
  field(300, 700); R('UI.P={k:"d1"}'); pk(B);                      // difesa in (300,700)
  field(100, 100);                                                          // un tocco qualunque: non deve spostare il disco
  assert.equal(ui().x, null); assert.deepEqual(J('trkHold(G()).from'), [300, 700]);
  assert.match(R('trkCard(G())'), /data-a="av_mv"/);                        // il comando c'è, ma non è il comportamento di base
  act('av_mv'); assert.equal(ui().mv, true); field(100, 100);               // adesso sì: il disco è altrove
  assert.deepEqual(ui().x, [100, 100]); assert.equal(ui().mv, false);
  who(C); assert.deepEqual(ui().s, [100, 100]); assert.deepEqual(J('trkHold(G()).from'), [100, 100]);   // C lo ha preso da lì
  act('av_mv'); field(400, 400);                                            // portatore scelto a mano: si può spostare anche così
  assert.deepEqual(ui().s, [400, 400]); assert.equal(ui().x, null);
  field(600, 600);                                                          // il mirino è l'arrivo del prossimo passaggio, il disco resta dov'è
  const svg = R('trkSvg(G(),G().cur)'); assert.match(svg, /class="fpv"/); assert.match(svg, /class="fdk"/);
  who(D); assert.deepEqual(dec(thr()[0].c ? R('trkEnc(' + JSON.stringify(thr()[0].c) + ')') : ''), [400, 400, 600, 600]);
});

test('lato di partenza scelto a inizio partita (g.sl): la prima meta segna a sinistra, poi si alterna; vale anche in verticale; si cambia dai dati partita e ripulisce i valori strani', APP_ONLY, () => {
  const side = (n, o, sl, half) => { live({ extra: sl ? { sl } : {} }); R(`G().points=Array.from({length:${n}},()=>({players:[],field:[],events:[],type:'O'}));G().half=${half == null ? 'null' : half};UI.T.o=${JSON.stringify(o)};UI.T.sd=null;UI.T.k=null`); R('trkPend(G())'); return ui().o; };
  assert.equal(side(0, 'r', null), 'r'); assert.equal(side(0, 'r', 'l'), 'l');                         // prima meta: a destra di base, a sinistra se scelto
  assert.equal(side(1, 'r', 'l'), 'r'); assert.equal(side(2, 'r', 'l'), 'l'); assert.equal(side(3, 'r', 'l'), 'r');   // poi si alterna
  assert.equal(side(0, 'u', 'l'), 'd'); assert.equal(side(1, 'u', 'l'), 'u');                          // in verticale: «l» è in basso
  assert.equal(side(7, 'r', 'l', 8), 'r'); assert.equal(side(8, 'r', 'l', 8), 'r');                   // half dopo 8 mete: la 8ª è a destra (opposta all'inizio, che era a sinistra) e la 9ª, dopo l'half, resta a destra
  assert.equal(side(9, 'r', 'l', 8), 'l');
  live(); R('G().points=[];UI.T.o="r";UI.T.sd=null;UI.T.k=null'); R('trkPend(G())'); assert.equal(ui().o, 'r');
  act('av_sl', 'l'); assert.equal(R('G().sl'), 'l'); R('trkPend(G())'); assert.equal(ui().o, 'l');   // dai dati partita: il campo riparte da lì
  act('av_sl', 'r'); assert.equal(R('G().sl'), undefined); R('trkPend(G())'); assert.equal(ui().o, 'r');
  assert.equal(R('(()=>{const g={rec:"a",points:[],sl:"x"};trkNormG(g);return g.sl})()'), undefined); assert.equal(R('(()=>{const g={rec:"a",points:[],sl:"l"};trkNormG(g);return g.sl})()'), 'l');
});

test('dentro la end zone che attacchiamo non si passa: chi riceve lì ha segnato (anche in correzione); un disco recuperato lì riparte dalla linea di meta; i dati con passaggi lì si segnalano', APP_ONLY, () => {
  // 1) correzione «chi ha il disco» con un tocco dentro la end zone che attacchiamo: il portatore sta sulla linea di meta (non si passa da dentro)
  live(); act('av_ch'); field(900, 500); who(B);
  assert.deepEqual(J('trkHold(G()).from'), [819, 500]); assert.equal(cur().events.length, 0);
  // 2) difesa DENTRO la end zone che attacchiamo: il disco riparte dalla linea di meta
  live({ type: 'D' });
  field(800, 300); R('UI.P={k:"pl1"}'); pk(A);
  field(900, 600); R('UI.P={k:"d1"}'); pk(B);                         // difesa a x = 900 (dentro la meta)
  const gx = R('trkGoalX(G())'); assert.equal(gx, 819);
  assert.deepEqual(J('trkHold(G()).from'), [819, 600]); assert.equal(J('trkHold(G()).d.ez'), true);
  assert.match(R('trkCard(G())'), /Disco recuperato dentro la end zone che attacchiamo: si riparte dalla linea di meta/);
  who(C); field(600, 600); who(D);
  assert.deepEqual(thr()[0].s, [819, 600]); assert.deepEqual(thr()[0].e, [600, 600]);                  // il lancio parte dalla linea, non da dentro la meta
  assert.deepEqual(J('trkIssues(G().cur,G())'), []);
  // 3) un recupero fuori dalla meta non cambia
  live({ type: 'D' }); field(800, 300); R('UI.P={k:"pl1"}'); pk(A); field(500, 500); R('UI.P={k:"d1"}'); pk(B);
  assert.deepEqual(J('trkHold(G()).from'), [500, 500]); assert.equal(J('trkHold(G()).d.ez'), false);
  // 4) dati già scritti con un passaggio da/dentro la end zone: si segnala (non si cambia nulla)
  const p = { players: [], field: [], type: 'O', ra: 0, events: [{ t: 'ps', f: A, r: B, c: R('trkEnc([700,500,900,500])'), q: 1 }, { t: 'ps', r: C, c: R('trkEnc([700,500])'), q: 2 }, { t: 'goal', s: D, a: C, k: 'n', c: R('trkEnc([950,500])'), q: 3 }] };
  R(`globalThis.__p=${JSON.stringify(p)}`); const iss = R('trkIssues(__p,{mode:"grass"}).join("|")');
  assert.match(iss, /Evento 1: passaggio con arrivo nella end zone che attacchiamo/); assert.match(iss, /Evento 2: lancio che parte dalla end zone che attacchiamo/);
});
