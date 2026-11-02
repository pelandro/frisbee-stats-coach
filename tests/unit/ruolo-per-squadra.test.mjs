// Ruolo e linea di un giocatore PER SQUADRA (funzioni pure in 03-stato-dati.js): il predefinito è quello del giocatore, t.ov[id] lo cambia solo per quella squadra.
// I tocchi sui tasti (Squadra → Modifica) sono provati nel browser dallo scenario golden s17-ruolo-per-squadra.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './helpers/load-original.mjs';
const APP_ONLY = { skip: process.env.APP_TARGET === 'app' ? false : 'riguarda l\'app, non l\'originale' };
const app = loadApp();
const setup = () => app.setS({
  roster: [{ id: 'a', name: 'Anna', num: 1, role: 'H', line: 'O', gen: 'F' }, { id: 'b', name: 'Bruno', num: 2, role: null, line: null, gen: 'M' }],
  teams: [{ id: 't1', name: 'Open A', cat: 'O', mem: ['a', 'b'], nums: {}, ov: { a: { role: 'C' }, b: { line: '' } } }, { id: 't2', name: 'Open B', cat: 'O', mem: ['a'], nums: {}, ov: {} }],
  games: [], events: [], tm: null, tab: 'team'
});
const J = e => JSON.parse(app.ev(`JSON.stringify(${e})`));

test('tattr: l\'eccezione della squadra vince, «» = nessuno in quella squadra, senza eccezione vale il predefinito', APP_ONLY, () => {
  setup();
  assert.equal(J("tattr(TM('t1'),S.roster[0],'role')"), 'C');           // Anna in Open A: Cutter (predefinito Handler)
  assert.equal(J("tattr(TM('t1'),S.roster[0],'line')"), 'O');           // la linea non ha eccezione: predefinito
  assert.equal(J("tattr(TM('t2'),S.roster[0],'role')"), 'H');           // un'altra squadra: predefinito
  assert.equal(J("tattr(null,S.roster[0],'role')"), 'H');               // senza squadra: predefinito
  assert.equal(J("tattr(TM('t1'),S.roster[1],'line')"), null);          // eccezione vuota: nessuna linea in questa squadra
  assert.equal(J("tattr(TM('t1'),{id:'z',role:undefined},'role')"), null);   // giocatore senza ruolo: null, non undefined
});
test('tv (giocatore visto da una squadra) e gattr (partita di una squadra) seguono le eccezioni; il numero resta come prima', APP_ONLY, () => {
  setup();
  const v = J("tv(S.roster[0],TM('t1'))"); assert.deepEqual([v.role, v.line, v.num], ['C', 'O', 1]);
  assert.equal(J("gattr({team:'t1'},S.roster[0],'role')"), 'C'); assert.equal(J("gattr({team:'t2'},S.roster[0],'role')"), 'H'); assert.equal(J("gattr({team:null},S.roster[0],'role')"), 'H');
  assert.equal(J("tv(S.roster[0],null).role"), 'H');
});
test('normS: ogni squadra ha sempre ov (anche i dati vecchi senza); un valore non valido diventa vuoto', APP_ONLY, () => {
  app.ev("S.teams=[{id:'t1',name:'A',mem:[],nums:{}},{id:'t2',name:'B',mem:[],nums:{},ov:[1]},{id:'t3',name:'C',mem:[],nums:{},ov:{a:{role:'C'}}}];normS()");
  assert.deepEqual(J('S.teams.map(t=>t.ov)'), [{}, {}, { a: { role: 'C' } }]);
});
