import {S} from './00a-stato.js';
import {persistLocal} from './02a-archivio-base.js';
import {archSched} from './02b-archivio-copie.js';
import {dn} from './24-regole-mixed.js';
import {stamp} from './34-persistenza-cloud.js';
import {schedSync} from './34c-sync-motore.js';
export const save=()=>{stamp();persistLocal();archSched();schedSync()};
export const G=()=>S.games.find(g=>g.id===S.gid);
export const nm=id=>id==='team'?'Non attribuibile':id==='unk'?'Non ricordo':dn((((G()||{}).roster||[]).find(p=>p.id===id)||S.roster.find(p=>p.id===id)||[].concat(...S.games.map(x=>x.roster)).find(p=>p.id===id)||{name:'?'}));
/* giocatori sempre nello stesso ordine: per numero, poi chi non ha numero, per nome. Così ognuno sta sempre nello stesso posto, in qualunque ordine sia stata scelta la linea */
export function byNum(ids){const g=G(),f=id=>((g||{}).roster||[]).find(p=>p.id===id)||S.roster.find(p=>p.id===id)||{},n=p=>p.num==null||p.num===''?1e6:+p.num,m=new Map(ids.map(id=>[id,f(id)]));
 return ids.slice().sort((a,b)=>n(m.get(a))-n(m.get(b))||String(m.get(a).name||'').localeCompare(String(m.get(b).name||''),'it'))}
export const last=p=>p.events[p.events.length-1];
export const isEnd=p=>{const e=last(p);return !!e&&(e.t==='goal'||e.t==='them')};
export const sc=p=>{const e=last(p);return !!e&&e.t==='goal'};
export const allPts=g=>g.cur?g.points.concat([g.cur]):g.points;
export const evs=(p,t)=>p.events.filter(e=>e.t===t);
export const np=(g,id)=>allPts(g).filter(p=>p.players.includes(id)).length;
export const poss=c=>{let p=c.type==='O';c.events.forEach(e=>{if(e.t==='to')p=false;if(e.t==='def'||e.t==='opp')p=true});return p};
export const locked=c=>c.type==='D'&&!c.np&&!evs(c,'pull').length;
/* continuous play (partita personalizzata con `cont`): il pull c'è solo alla primissima meta; dalle successive il disco resta a terra e chi ha subìto la meta lo raccoglie, quindi la meta in difesa parte senza pull (`np`) */
export const npSet=g=>allPts(g).forEach((p,i)=>{if(g.cont&&g.mode==='custom'&&i>0)p.np=1;else delete p.np});
export const bcOf=p=>p.type==='D'?p.events.filter(e=>e.t==='def'||e.t==='opp'||(e.t==='goal'&&!e.a)).length:0;
export const bk=p=>!isEnd(p)?'':(p.type==='D'&&sc(p))?'f':(p.type==='O'&&!sc(p))?'s':'';
export const pct=(a,b)=>b?Math.round(a/b*100)+'%':'–';
const pad=n=>String(n).padStart(2,'0');
/* numero + parola al singolare o al plurale: nPl(1,'meta','mete') → «1 meta» */
export const nPl=(n,s,p)=>n+' '+(n===1?s:p);
export const fmt=ms=>{const s=Math.max(0,Math.round(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60);return(h?h+':'+pad(m):m)+':'+pad(s%60)};
export const dur=g=>fmt((g.tend>1?g.tend:Date.now())-g.t0);
/* di un turnover si sa chi ma non ancora come (registrato in due tocchi) */
export const toOpen=e=>!!e&&e.t==='to'&&!e.k&&e.p!=='unk'&&e.p!=='team';
export const KL={l:'errore di lancio',p:'errore di presa',d:'grande difesa avversaria',i:'intercetto avversario',s:'stall out'};
export const typ=p=>p.type==='D'?'🛡 Difesa':p.type==='O'?'🏃 Attacco':'';
