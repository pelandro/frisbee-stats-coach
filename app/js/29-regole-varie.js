import {S, UI} from './00a-stato.js';
import {gnum} from './03-stato-dati.js';
import {allPts, locked, poss} from './05-helper-partita.js';
import {fillOk} from './36c-completa.js';
export function fixNums(){let c=0;
 const f=p=>{if(!p||typeof p.name!=='string')return;const m=p.name.match(/^\s*#\s*(\d{1,3})\s*[-–:.·]?\s*(.+)$/);if(m&&m[2].trim()){p.num=+m[1];p.name=m[2].trim();c++}};
 S.roster.forEach(f);S.games.forEach(g=>g.roster.forEach(f));
 S.games.forEach(g=>g.roster.forEach(r=>{const p=S.roster.find(x=>x.id===r.id);if(p&&gnum(g,p)!=null&&(r.num==null||r.num===''))r.num=gnum(g,p)}));
 return c}
export const tmoH=(g,pt)=>g.half!=null&&pt>=g.half?2:1;
/* perché questo timeout non sarebbe previsto dalle regole ('' = tutto regolare). È un avviso, non un divieto. ed = si aggiunge da «Modifica meta»: chi aveva il disco non si controlla */
export function tmoWhy(g,t,pt,ed){
 const m=g.tos.filter(x=>x.team===t),hx=x=>g.half==null||x.pt<g.half?1:x.pt>g.half?2:(x.h||1);
 if(m.length>=g.tmax)return g.tmax?'Timeout finiti ('+m.length+'/'+g.tmax+')':'Timeout non previsti in questa partita';
 if(g.tmax===2&&m.some(x=>hx(x)===tmoH(g,pt)))return 'Timeout già usato in questo tempo';
 if(!ed&&!tmoOk(g,t))return t==='us'?'Il timeout si chiama solo quando avete il disco':'Il timeout avversario si chiama solo quando hanno il disco';
 return ''}
function tmoOk(g,t){const c=g.cur;return !c||locked(c)||(c.type==='O'&&!c.events.length)||(t==='us'?poss(c):!poss(c))}
export function fixP(g){if(!UI.P)return;if(!g){UI.P=null;return}const ok=UI.P.k==='help'?true:UI.P.k==='fil'?fillOk(g):UI.P.ed?!!allPts(g)[UI.P.ed.pi]:UI.P.k==='mk'?!!allPts(g)[UI.P.i]:!!g.cur;if(!ok)UI.P=null}
