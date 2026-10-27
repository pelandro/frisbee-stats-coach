import {S} from './00a-stato.js';
import {G, isEnd, npSet, sc} from './05-helper-partita.js';
import {gOf} from './24-regole-mixed.js';
import {trkShift} from './05a-avanzata-stato.js';
import {trkIssues, trkKeep} from './27a-avanzata-modello.js';
export function putEv(c,ed,ev){if(ed.ei>=0)c.events[ed.ei]=trkKeep(c.events[ed.ei],ev);else{const at=isEnd(c)?c.events.length-1:c.events.length;c.events.splice(at,0,ev);trkShift(c,at,1)}}
export function retype(g){const op=g.first==='O'?'D':'O';g.points.forEach((p,i)=>{if(i>0)p.type=(g.half===i)?op:(sc(g.points[i-1])?'D':'O')});const n=g.points.length;if(g.cur&&n>0)g.cur.type=(g.half===n)?op:(sc(g.points[n-1])?'D':'O');npSet(g)}
export function issues(p){const o=[];let ps=p.type==='O',pulled=false;
 p.events.forEach((e,i)=>{const n='Evento '+(i+1)+': ';
  if(p.type==='D'&&!p.np&&!pulled&&e.t!=='pull'&&e.t!=='inj')o.push(n+'in difesa il pull deve essere il primo evento');
  if(e.t==='pull'&&p.maj&&gOf(e.p)&&gOf(e.p)!==p.maj)o.push(n+'pull fatto da un giocatore non della maggioranza di genere');
  if(e.t==='pull'){if(p.type!=='D')o.push(n+'pull in una meta in attacco');else if(pulled)o.push(n+'pull duplicato');pulled=true}
  if(e.t==='to'){if(!ps)o.push(n+'turnover senza avere il disco');ps=false}
  if(e.t==='def'){if(ps)o.push(n+'difesa avendo il disco');ps=true}
  if(e.t==='opp'){if(ps)o.push(n+'errore avversario avendo il disco');ps=true}
  if(e.t==='them'&&ps)o.push(n+'meta subita avendo il disco');
  if(e.t==='goal'){if(e.a&&!ps)o.push(n+'goal con assist senza avere il disco');if(!e.a&&ps)o.push(n+'goal senza assist (Callahan) avendo il disco');if(e.a&&e.a!=='unk'&&e.a===e.s)o.push(n+'chi segna e chi fa assist coincidono')}
  [e.p,e.s,e.a,e.f,e.r].forEach(x=>{if(x&&x!=='team'&&x!=='unk'&&!p.players.includes(x))o.push(n+'giocatore non in linea in questa meta')});
 });
 if(isEnd(p)&&p.events.slice(0,-1).some(e=>e.t==='goal'||e.t==='them'))o.push('Ci sono più esiti finali nella stessa meta');
 return o.concat(trkIssues(p,S.gid?G():undefined))}
