import {S, setS, SYS, UI} from './00a-stato.js';
import {KEY_STATE, PAGE, storedForeign, storedQuarantine, stateUnpack} from './02a-archivio-base.js';
import {archSched} from './02b-archivio-copie.js';
import {newerThanApp, normS} from './03-stato-dati.js';
import {renderKeep} from './32-render.js';
import {lsRebuild} from './34-persistenza-cloud.js';
import {SY, syLoad} from './34b-sync-rete.js';

const NAV=['tab','gid','evId','tm','nf'];
const ownerNow=()=>{try{const o=JSON.parse(localStorage.getItem('ult-owner')||'null');return o&&typeof o.uid==='string'?o.uid:''}catch(e){return ''}};
const otherAccount=()=>ownerNow()!==(SY.owner?SY.owner.uid:'');
const reload=()=>{SYS.SAVELOCK=true;try{location.reload()}catch(e){}};   

function readOther(raw){let o;
 try{o=stateUnpack(raw);if(!o||typeof o!=='object'||Array.isArray(o))throw new Error('forma inattesa')}catch(e){storedQuarantine(raw);return null}
 const nw=newerThanApp(o);if(nw){SYS.NEWER={schema:nw.schema,rv:nw.rv,raw};SYS.SAVELOCK=true;UI.SHEET={k:'schnew',lock:1};return null}
 return o}
function settle(){const g=S.gid&&S.games.find(x=>x.id===S.gid);
 if(S.gid&&!g){S.gid=null;S.tab='home'}
 if(S.evId&&!S.events.some(e=>e.id===S.evId))S.evId=null;if(S.tm&&!S.teams.some(t=>t.id===S.tm))S.tm=null}

export function tabAdopt(){
 if(SYS.SAVELOCK)return false;
 if(otherAccount()){reload();return false}
 const raw=storedForeign();if(raw==null)return false;
 const o=readOther(raw);if(!o){draw();return false}
 const nav={},was=S.gid&&S.games.find(x=>x.id===S.gid);NAV.forEach(k=>{nav[k]=S[k]});
 setS(Object.assign(o,nav));normS();settle();PAGE.raw=raw;SYS.stored=raw.length;
 const now=S.gid&&S.games.find(x=>x.id===S.gid);
 if(was&&(!now||now.u!==was.u)){UI.P=null;UI.ED=null}   
 lsRebuild();if(!SY.busy){SY.sess=null;syLoad()}
 archSched();draw();return true}
const draw=()=>{try{renderKeep()}catch(e){}};

export function tabMerge(raw){
 if(otherAccount()){reload();return false}
 const o=readOther(raw);if(!o)return !SYS.SAVELOCK;
 const their=Array.isArray(o.games)?o.games:[],del=new Set([...(S.dels||[]),...(o.dels||[])]),mine=new Map(S.games.map(g=>[g.id,g]));
 const both=their.filter(g=>g&&(mine.has(g.id)||!(S.dels||[]).includes(g.id))).map(g=>{const m=mine.get(g.id);return m&&(m.u||0)>=(g.u||0)?m:g});
 const ids=new Set(both.map(g=>g.id)),only=S.games.filter(g=>!ids.has(g.id)&&!(o.dels||[]).includes(g.id));
 S.games=only.concat(both);S.games.forEach(g=>del.delete(g.id));S.dels=[...del];
 if((o.ru||0)>(S.ru||0)){['roster','events','teams'].forEach(k=>{S[k]=o[k]});if(o.lines)S.lines=o.lines;S.ru=o.ru}
 normS();settle();lsRebuild();return true}

export function init34e(){
PAGE.meet=tabMerge;
addEventListener('storage',e=>{if(e.key===KEY_STATE||e.key==='ult-owner')tabAdopt()});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')tabAdopt()});
addEventListener('pageshow',e=>{if(e.persisted)tabAdopt()});
}
