import {UI} from './00a-stato.js';
import {allPts, isEnd, last, poss, sc} from './05-helper-partita.js';
import {trkAssist, trkClamp, trkLoc, trkSparo} from './05a-avanzata-stato.js';
import {trkId} from './27a-avanzata-modello.js';
import {putEv, retype} from './36-regole-modifica.js';
export function score(g){const u=g.points.filter(sc).length;return[u,g.points.filter(p=>isEnd(p)&&!sc(p)).length]}
function startType(g){const n=g.points.length;if(n===0)return g.first||null;if(g.half===n)return g.first==='O'?'D':'O';return sc(g.points[n-1])?'D':'O'}
export const selType=g=>g.ov||startType(g);
export function endCheck(g){if(isEnd(g.cur)){g.cur.t1=Date.now();g.points.push(g.cur);g.cur=null;g.sel=[];const[u,t]=score(g);if(g.half==null&&(u>=Math.ceil((g.cap||15)/2)||t>=Math.ceil((g.cap||15)/2)))g.half=g.points.length}}
export function undoLabel(g){const L={goal:'Goal annullato',to:'Turnover annullato',def:'Difesa annullata',pull:'Pull annullato',inj:'Cambio per infortunio annullato',opp:'Errore avversario annullato',them:'Meta subita annullata',ps:'Passaggio annullato'};
 if(g.cur){const e=last(g.cur);return e?L[e.t]||'Azione annullata':'Inizio meta annullato: puoi cambiare la linea'}
 if(g.points.length){const e=last(g.points[g.points.length-1]);return (e&&L[e.t]||'Azione annullata')+': la meta '+g.points.length+' riprende'}return ''}
export function undo(g){
 if(g.cur){const e=g.cur.events.pop();if(!e){g.cur=null;return}
  if(e.t==='inj'){g.cur.field=g.cur.field.map(x=>x===e.i?e.o:x);if(e.n)g.cur.players=g.cur.players.filter(x=>x!==e.i)}}
 else if(g.points.length){g.cur=g.points.pop();delete g.cur.t1;g.cur.events.pop();if(g.half!=null&&g.half>g.points.length)g.half=null}
 if(g.cur)trkClamp(g.cur)
}
export function pick(g,v){if(!UI.P||UI.P.k==='mk'||UI.P.k==='help')return;const k=UI.P.k,ed=UI.P.ed,c=ed?allPts(g)[ed.pi]:g.cur;if(!c){UI.P=null;return}
 const nx=o=>{UI.P=Object.assign({ed},o)};
 const tp=(p,kd)=>{const l=ed?null:trkLoc(g);if(l)fin(Object.assign({t:'to',p,k:kd},{loc:l}));else nx({k:'to3',p,kd})};
 const fin=ev=>{if(ed){const was=isEnd(c)?sc(c):null;putEv(c,ed,ev);const now=isEnd(c)?sc(c):null;if(was!==now)retype(g);UI.P=null}else{c.events.push(ev);UI.P=null;if(ev.t==='goal')endCheck(g)}};
 if(k==='to1'){if(v==='opp')fin({t:'opp'});else if(v==='team'||v==='unk')tp(v,null);else nx({k:'to2',p:v})}
 else if(k==='to2'){if(UI.P.av&&v==='p')nx({k:'to2r',p:UI.P.p});else tp(UI.P.p,v)}
 else if(k==='to2r')tp(v,'p');
 else if(k==='to3')fin(Object.assign({t:'to',p:UI.P.p,k:UI.P.kd},v==='c'||v==='m'?{loc:v}:{}));
 else if(k==='g1'){if(ed||poss(c)){const h=ed?null:trkAssist(g,v);if(h&&trkSparo(g))fin({t:'goal',s:v,a:h,k:'s'});else if(h)nx({k:'g3',s:v,a:h});else nx({k:'g2',s:v})}else nx({k:'cal',s:v})}
 else if(k==='cal'){if(v==='ok')fin({t:'goal',s:UI.P.s,a:null,k:null});else nx({k:'g1'})}
 else if(k==='g2'){if(v==='none')fin({t:'goal',s:UI.P.s,a:null,k:null});else if(v==='unk')fin({t:'goal',s:UI.P.s,a:'unk',k:null});else nx({k:'g3',s:UI.P.s,a:v})}
 else if(k==='g3')fin({t:'goal',s:UI.P.s,a:UI.P.a,k:v});
 else if(k==='pl1')nx({k:'pl2',p:v});
 else if(k==='pl2')fin({t:'pull',p:UI.P.p,out:v==='out'});
 else if(k==='d1'){if(v==='unk')fin({t:'def',p:'unk',k:null});else nx({k:'d2',p:v})}
 else if(k==='d2')fin({t:'def',p:UI.P.p,k:v});
 else if(k==='ps1')nx({k:'ps2',r:v});
 else if(k==='ps2'){const e=Object.assign({t:'ps',r:UI.P.r},v==='auto'?{}:{f:v});if(ed&&ed.ei<0)trkId(g,e);fin(e)}
 else if(k==='in1')nx({k:'in2',o:v});
 else if(k==='in2'){if(ed){if(!c.players.includes(v))c.players.push(v);fin({t:'inj',o:UI.P.o,i:v,n:false})}else{const nw=!c.players.includes(v);c.field=c.field.map(x=>x===UI.P.o?v:x);if(nw)c.players.push(v);c.events.push({t:'inj',o:UI.P.o,i:v,n:nw});UI.P=null}}
}
