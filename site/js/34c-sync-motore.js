import {S, setS, SYS, UI} from './00a-stato.js';
import {KEY_STATE, persistLocal, SCHEMA, storedSafetyCopy} from './02a-archivio-base.js';
import {ARCH, archSched, archSnapshot} from './02b-archivio-copie.js';
import {docNewer, normS, pimg, TM} from './03-stato-dati.js';
import {score} from './06-regole-partita.js';
import {renderKeep} from './32-render.js';
import {lsRebuild} from './34-persistenza-cloud.js';
import {impClean, impOkId, linesAdd, linesClean} from './34a-backup-importa.js';
import {SY, syAuthed, syErr, syIn, syNextU, syOn, syOwnerSet, sySave} from './34b-sync-rete.js';
import {syRender} from './36b-sync-pannelli.js';

const syGid=id=>'g_'+id;
const syTs=g=>parseInt(String(g.id).replace(/\D/g,'').slice(0,13))||0;
const syIdOk=id=>/^(roster|g_[A-Za-z0-9_-]{1,64})$/.test(id);
const syHas=()=>S.games.length>0||S.roster.length>0;
function syLocal(){const L={};
 if(S.ru||S.roster.length||S.events.length||S.teams.length)L.roster={u:S.ru||0,del:false};
 S.games.forEach(g=>{const k=syGid(g.id);if(syIdOk(k)){L[k]={u:g.u||0,del:false};delete SY.del[k]}});   
 (S.dels||[]).forEach(id=>{const k=syGid(id);if(!syIdOk(k)||L[k])return;if(!SY.del[k])SY.del[k]=syNextU(0,k);L[k]={u:SY.del[k],del:true}});
 return L}
function syPlan(L,R,K){K=K||{};const pull=[],push=[],same=[],conf=[];
 new Set([...Object.keys(L),...Object.keys(R)]).forEach(id=>{const l=L[id],r=R[id],k=K[id];
  if(!r){if(l&&!l.del)push.push(id);return}        
  if(!l){if(!r.del)pull.push(id);return}           
  if(k==null){if(r.u>l.u)pull.push(id);else if(l.u>r.u)push.push(id);else same.push(id);return}   
  const lc=l.u>k,rc=r.u!==k;
  if(!lc&&!rc)same.push(id);else if(lc&&!rc)push.push(id);else if(!lc&&rc)pull.push(id);
  else if(l.del&&r.del)same.push(id);else conf.push(id)});
 return{pull,push,same,conf}}
export function syForget(){const L=syLocal();Object.keys(L).forEach(id=>{if(SY.known[id]>L[id].u)delete SY.known[id]});sySave()}
export const syPending=()=>{const L=syLocal();return Object.keys(L).filter(id=>L[id].u>(SY.known[id]||0))};
export const syFree=()=>{const c=new Set(SY.conf.map(x=>x.id));return syPending().filter(id=>!c.has(id))};
function syDoc(id){const L=syLocal()[id];if(!L)return null;
 if(L.del)return{id,u:L.u,deleted:true};
 if(id==='roster')return{id,u:L.u,data:Object.assign({list:S.roster,ev:S.events,tm:S.teams,u:L.u,sch:SCHEMA},S.lines?{ln:S.lines}:{})};   
 const g=S.games.find(x=>syGid(x.id)===id);return g?{id,u:L.u,data:Object.assign({},g,{sch:SCHEMA})}:null}

async function syList(){const out={};
 for(let off=0;;off+=1000){const rows=await syAuthed('GET','/rest/v1/docs?select=id,u,deleted&order=id.asc&limit=1000&offset='+off);
  if(!Array.isArray(rows))throw syErr(0,{msg:'risposta inattesa'});
  rows.forEach(r=>{if(r&&typeof r.id==='string'&&syIdOk(r.id))out[r.id]={u:+r.u||0,del:!!r.deleted}});
  if(rows.length<1000)break}
 return out}
async function syVers(ids){const out={};
 for(let i=0;i<ids.length;i+=15){const rows=await syAuthed('GET','/rest/v1/docs?select=id,u,deleted&id=in.('+ids.slice(i,i+15).join(',')+')');
  if(!Array.isArray(rows))throw syErr(0,{msg:'risposta inattesa'});rows.forEach(r=>{if(r&&typeof r.id==='string'&&syIdOk(r.id))out[r.id]={u:+r.u||0,del:!!r.deleted}})}
 return out}
async function syFetch(ids){const out=[];
 for(let i=0;i<ids.length;i+=15){const rows=await syAuthed('GET','/rest/v1/docs?select=id,u,deleted,data&id=in.('+ids.slice(i,i+15).join(',')+')');
  if(!Array.isArray(rows))throw syErr(0,{msg:'risposta inattesa'});rows.forEach(r=>{if(r&&typeof r.id==='string'&&syIdOk(r.id))out.push(r)})}
 return out}
function syKeepPhotos(list,old){let k=0;const by={};(old||[]).forEach(p=>{if(p&&p.id&&pimg(p))by[p.id]=p.img});
 list.forEach(p=>{if(p&&!Object.prototype.hasOwnProperty.call(p,'img')&&by[p.id]){p.img=by[p.id];k++}});return k}
function syCleanRoster(d){const st={fields:0},cl=a=>(Array.isArray(a)?a:[]).map(v=>impClean(v,'',0,st));
 const o={list:cl(d&&d.list).filter(impOkId),ev:cl(d&&d.ev).filter(impOkId),tm:cl(d&&d.tm).filter(t=>impOkId(t)&&Array.isArray(t.mem))};
 if(d&&Array.isArray(d.ln))o.ln=linesClean(d.ln);   
 return o}
function syCleanGame(d,id){const g=impClean(d,'',0,{fields:0});if(g)delete g.sch;return impOkId(g)&&syGid(g.id)===id&&Array.isArray(g.points)&&Array.isArray(g.roster)?g:null}
async function syBackupFirst(why){if(!syHas())return;
 if(ARCH.ok)try{await Promise.race([archSnapshot('prima-sync',why,JSON.stringify(S)),new Promise(r=>setTimeout(r,2500))])}catch(e){}
 else storedSafetyCopy('presync',JSON.stringify(S))}
async function syApply(rows,force){if(!rows.length)return 0;
 const pend=new Set(syPending());
 if(force||rows.some(r=>pend.has(r.id)))await syBackupFirst(force?'Prima di usare la versione online':'Prima di sincronizzare');
 let n=0,gamesTouched=false,photosKept=false;
 rows.forEach(r=>{
  if(!r.deleted&&docNewer(r.data)){SY.newer[r.id]=+r.u;return}   
  const lu=r.id==='roster'?S.ru||0:(S.games.find(x=>syGid(x.id)===r.id)||{u:SY.del[r.id]||0}).u||0;
  if(!force&&(lu>r.u||(SY.known[r.id]!=null&&lu>SY.known[r.id])))return;   
  if(r.id==='roster'){if(r.deleted||!r.data)return;const d=syCleanRoster(r.data);if(syKeepPhotos(d.list,S.roster))photosKept=true;S.roster=d.list;S.events=d.ev;S.teams=d.tm;if(d.ln)S.lines=d.ln;S.ru=r.u;SY.known.roster=r.u;n++;return}
  const gid=r.id.slice(2),i=S.games.findIndex(g=>g.id===gid);
  if(r.deleted){if(i>=0){S.games.splice(i,1);if(S.gid===gid){S.gid=null;S.tab='home';UI.P=null;UI.ED=null;SY.redraw=true}}
   if(!(S.dels||[]).includes(gid))(S.dels=S.dels||[]).push(gid);SY.del[r.id]=r.u;SY.known[r.id]=r.u;gamesTouched=true;n++;return}
  const g=syCleanGame(r.data,r.id);if(!g)return;g.u=r.u;
  if(i>=0)S.games[i]=g;else S.games.push(g);if(S.gid===gid){SY.redraw=true;UI.P=null;UI.ED=null}   
  S.dels=(S.dels||[]).filter(x=>x!==gid);delete SY.del[r.id];SY.known[r.id]=r.u;gamesTouched=true;n++});
 if(gamesTouched)S.games.sort((a,b)=>syTs(b)-syTs(a));
 normS();if(S.tm&&!TM(S.tm))S.tm=null;if(S.tf&&!TM(S.tf))S.tf=null;if(S.evId&&!S.events.some(e=>e.id===S.evId))S.evId=null;
 lsRebuild();if(photosKept)S.ru=syNextU(S.ru,'roster');   
 persistLocal();archSched();return n}

function syOwn(R){Object.keys(SY.sent).forEach(id=>{if(R[id]&&R[id].u===SY.sent[id]){SY.known[id]=R[id].u;delete SY.sent[id]}})}
async function syPush(ids,checked){let conflict=false;
 if(!checked&&ids.length){const V=await syVers(ids);syOwn(V);
  ids=ids.filter(id=>{const r=V[id];if(!r||r.u===(SY.known[id]||0))return true;conflict=true;return false})}
 const docs=ids.map(syDoc).filter(Boolean).map(d=>Object.assign(d,{base:SY.known[d.id]||0}));
 for(let i=0,chunk=[],size=0;i<=docs.length;i++){
  const d=docs[i],len=d?JSON.stringify(d).length:0;
  if(chunk.length&&(!d||chunk.length>=20||size+len>1500000)){
   chunk.forEach(c=>{SY.sent[c.id]=c.u});sySave();   
   const res=await syAuthed('POST','/rest/v1/rpc/put_docs',{p_docs:chunk});
   if(!Array.isArray(res))throw syErr(0,{msg:'risposta inattesa'});
   res.forEach(x=>{if(!x||typeof x.id!=='string')return;const mine=chunk.find(c=>c.id===x.id);delete SY.sent[x.id];
    if(mine&&(x.ok===true||+x.u===mine.u))SY.known[x.id]=mine.u;     
    else if(mine)conflict=true});   
   chunk=[];size=0}
  if(d){chunk.push(d);size+=len}}
 return conflict}

const syCanonV=v=>v&&typeof v==='object'?Array.isArray(v)?'['+v.map(syCanonV).join(',')+']':'{'+Object.keys(v).filter(k=>v[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+syCanonV(v[k])).join(',')+'}':JSON.stringify(v);
const syClone=d=>{try{return JSON.parse(JSON.stringify(d))}catch(e){return null}};
function syPure(id,d){   
 if(id==='roster')return d&&typeof d==='object'?syCleanRoster(syClone(d)):null;
 const g=syCleanGame(syClone(d),id);if(g)delete g.u;return g}
const syCanon=(id,d)=>{const p=syPure(id,d);return p?syCanonV(p):null};
function syInfo(id,d){const p=syPure(id,d);if(!p)return null;
 if(id==='roster')return{players:p.list.length,events:p.ev.length,teams:p.tm.length,pl:p.list.slice(0,200).map(x=>[String(x.id),String(x.name||'')])};
 let u=0,t=0;try{[u,t]=score(p)}catch(e){}
 return{name:String(p.name||'Partita'),date:String(p.date||''),points:p.points.length,us:u,them:t}}
async function syConflicts(ids,R){const out=[],need=[];
 ids.forEach(id=>{const l=syLocal()[id],prev=SY.conf.find(x=>x.id===id&&x.l.u===l.u&&x.r.u===R[id].u&&x.r.del===R[id].del);   
  if(prev)out.push(prev);else if(!R[id].del)need.push(id)});
 const rows={};if(need.length)(await syFetch(need)).forEach(r=>{rows[r.id]=r});
 let aligned=false;
 ids.forEach(id=>{if(out.some(x=>x.id===id))return;
  if(rows[id]&&docNewer(rows[id].data)){SY.newer[id]=R[id].u;return}   
  const d=syDoc(id),rdel=R[id].del,r=rows[id];if(!d)return;
  if(!d.deleted&&!rdel&&r&&syCanon(id,d.data)!==null&&syCanon(id,d.data)===syCanon(id,r.data)){   
   if(id==='roster')S.ru=R[id].u;else{const g=S.games.find(x=>syGid(x.id)===id);if(g)g.u=R[id].u}
   SY.known[id]=R[id].u;aligned=true;return}
  out.push({id,kind:id==='roster'?'roster':'game',l:{u:d.u,del:!!d.deleted,info:d.deleted?null:syInfo(id,d.data)},r:{u:R[id].u,del:rdel,info:rdel||!r?null:syInfo(id,r.data)}})});
 if(aligned)persistLocal();
 return out}
export const syConfName=c=>(c.l.info&&c.l.info.name)||(c.r.info&&c.r.info.name)||'Partita';
const syUnion=d=>{d.list.forEach(p=>{if(!S.roster.some(x=>x.id===p.id))S.roster.push(p)});d.ev.forEach(e=>{if(!S.events.some(x=>x.id===e.id))S.events.push(e)});
 d.tm.forEach(t=>{if(!S.teams.some(x=>x.id===t.id))S.teams.push(Object.assign({nums:{}},t))});linesAdd(d.ln);normS()};
export async function syResolve(id,choice){
 const c=SY.conf.find(x=>x.id===id);if(!c)return 'ok';
 if(SY.busy)return 'busy';
 SY.busy=true;
 try{
  const r=(await syFetch([id]))[0];
  if(!r||+r.u!==c.r.u){SY.conf=SY.conf.filter(x=>x.id!==id);return 'changed'}
  if(!r.deleted&&docNewer(r.data)){SY.conf=SY.conf.filter(x=>x.id!==id);SY.newer[id]=+r.u;return 'newer'}   
  await syBackupFirst('Prima di risolvere un conflitto');
  SY.known[id]=+r.u;                               
  const g=id==='roster'?null:S.games.find(x=>syGid(x.id)===id);
  if(choice==='theirs')await syApply([r],true);
  else{
   if(choice==='both'&&g&&!r.deleted){const cp=syCleanGame(r.data,id);
    if(cp){let nid='g'+Date.now();while(S.games.some(x=>x.id===nid))nid+='b';cp.id=nid;cp.name=(cp.name||'Partita')+' (versione online)';cp.u=syNextU(0,syGid(nid));
     S.games.push(cp);S.games.sort((a,b)=>syTs(b)-syTs(a))}}
   if(choice==='merge'&&id==='roster'&&!r.deleted)syUnion(syCleanRoster(r.data));
   if(id==='roster')S.ru=syNextU(S.ru,id);
   else if(g)g.u=syNextU(g.u,id);
   else SY.del[id]=syNextU(SY.del[id],id);     
  }
  SY.conf=SY.conf.filter(x=>x.id!==id);
  normS();lsRebuild();persistLocal();archSched();sySave();return 'ok'
 }finally{SY.busy=false}}

async function syFull(){
 const R=await syList(),L=syLocal();syOwn(R);
 if(!SY.linked){
  const rIds=Object.keys(R).filter(id=>!R[id].del),own=!!SY.owner&&SY.owner.uid===SY.uid;
  if(syHas()&&(!own||rIds.length)){
   const ro=R.roster&&!R.roster.del?(await syFetch(['roster']))[0]:null;
   SY.ask={local:{games:S.games.length,roster:S.roster.length},remote:{games:rIds.filter(id=>id[0]==='g').length,roster:ro&&ro.data&&Array.isArray(ro.data.list)?ro.data.list.length:0},own,owner:SY.owner?SY.owner.email:'',email:SY.email};
   UI.SHEET={k:'sylink',lock:1};syRender();return 'ask'}
  SY.linked=true;syOwnerSet()}
 const plan=syPlan(L,R,SY.known);
 Object.keys(SY.newer).forEach(id=>{if(!R[id]||R[id].u!==SY.newer[id])delete SY.newer[id]});   
 ['pull','push','conf'].forEach(k=>{plan[k]=plan[k].filter(id=>SY.newer[id]==null)});   
 { const risky=plan.push.filter(id=>R[id]&&!R[id].del&&SY.known[id]==null);   
   if(risky.length){(await syFetch(risky)).forEach(r=>{if(!r.deleted&&docNewer(r.data))SY.newer[r.id]=+r.u});plan.push=plan.push.filter(id=>SY.newer[id]==null)} }
 plan.same.forEach(id=>{SY.known[id]=R[id].u;if(L[id]&&L[id].del&&R[id].del)SY.del[id]=R[id].u});
 Object.keys(L).forEach(id=>{if(L[id].del&&!R[id])SY.known[id]=L[id].u});   
 SY.conf=plan.conf.length?await syConflicts(plan.conf,R):[];
 let again=false;
 if(plan.pull.length)await syApply(await syFetch(plan.pull));
 plan.push.forEach(id=>{if(R[id])SY.known[id]=R[id].u});   
 if(plan.push.length)again=await syPush(plan.push,true);
 return again?'again':'ok'}
const syRosterJoin=async()=>{const r=(await syFetch(['roster']))[0];
 if(r&&r.data&&!r.deleted&&docNewer(r.data))SY.newer.roster=+r.u;   
 else if(r&&r.data&&!r.deleted){syUnion(syCleanRoster(r.data));S.ru=Math.max(syNextU(S.ru,'roster'),(+r.u||0)+1)}}   
export async function syLinkMerge(){
 await syBackupFirst('Prima del primo collegamento online');
 await syRosterJoin();
 SY.linked=true;SY.ask=null;syOwnerSet();if(UI.SHEET&&UI.SHEET.k==='sylink')UI.SHEET=null;
 lsRebuild();S.games.forEach(g=>{if(!g.u)g.u=Date.now()});persistLocal();archSched()}
async function syShelve(why){const raw=JSON.stringify(S);
 if(ARCH.ok){try{if(await archSnapshot('prima-account',why,raw))return true}catch(e){}}
 try{localStorage.setItem(KEY_STATE+'.account',raw);return localStorage.getItem(KEY_STATE+'.account')===raw}catch(e){return false}}
export const SYDATA=['roster','games','events','teams','lines','exc','dels','ru','tm','tf','evId','gid','nf','tab'];
export async function syLinkNew(){
 if(!(await syShelve('Prima di cambiare archivio')))return false;
 const keep={};Object.keys(S).forEach(k=>{if(!SYDATA.includes(k))keep[k]=S[k]});
 setS(Object.assign(keep,{roster:[],games:[],events:[],teams:[],exc:[],dels:[],evId:null,gid:null,nf:null,tab:'home'}));
 normS();UI.P=null;UI.CFM=null;UI.MENU=null;
 SY.linked=true;SY.ask=null;SY.known={};SY.newer={};SY.del={};SY.sent={};SY.conf=[];syOwnerSet();if(UI.SHEET&&UI.SHEET.k==='sylink')UI.SHEET=null;
 lsRebuild();persistLocal();archSched();sySave();return true}

const syVisible=()=>typeof document==='undefined'||!document.visibilityState||document.visibilityState==='visible';
const syOnline=()=>typeof navigator==='undefined'||navigator.onLine!==false;
function syRedraw(force){if(SY.redraw){SY.redraw=false;force=true}try{if(force||(!S.gid&&!S.nf&&(S.tab==='home'||S.tab==='team'||S.tab==='set')&&!UI.P&&!UI.CFM&&!UI.SHEET))renderKeep()}catch(e){}}
function syStatus(){if(syOn()&&!syIn()){SYS.cloud='off';SYS.cloudErr=SY.expired?'accesso scaduto: accedi di nuovo':'accedi per attivarlo'}}   
export async function syncNow(mode){
 if(!syIn()||SYS.SAVELOCK||SY.ask)return;
 if(SY.busy){SY.again=SY.again==='full'||mode==='full'?'full':'push';return}
 if(!syOnline()){SYS.cloud='err';SYS.cloudErr='senza rete';return}
 SY.busy=true;SYS.cloud='sync';SYS.cloudErr='';clearTimeout(SY.retry);
 let res='ok';
 try{
  if(mode==='full'||!SY.linked){res=await syFull();if(res==='again')SY.again='full'}
  else if(syFree().length){if(await syPush(syFree()))SY.again='full'}
  if(res!=='ask'){SY.tries=0;SY.last=Date.now();SYS.cloud='ok';SYS.cloudErr=''}else{SYS.cloud='off';SYS.cloudErr='in attesa della tua scelta'}
 }catch(e){
  if(!syIn()){SY.expired=true;SYS.cloud='off';SYS.cloudErr='accesso scaduto: accedi di nuovo'}
  else{SYS.cloud='err';SYS.cloudErr=e.msg||'errore';
   if(syOnline())SY.retry=setTimeout(()=>syncNow(mode),Math.min(300000,5000*Math.pow(3,SY.tries++)))}}   
 finally{SY.busy=false;sySave();syRedraw()}
 if(SY.again){const m=SY.again;SY.again='';setTimeout(()=>syncNow(m),50)}}
export function schedSync(){if(!syIn())return;clearTimeout(SY.tm);SY.tm=setTimeout(()=>{if(syFree().length)syncNow('push')},800)}
export const syKick=()=>{if(syIn()&&syVisible())syncNow('full')};
export function syBoot(){syStatus();if(syIn())setTimeout(syKick,1500)}

export function init34c(){
document.addEventListener('visibilitychange',()=>{if(syVisible()){SY.tries=0;syKick()}});
addEventListener('online',()=>{SY.tries=0;syKick()});
setInterval(()=>{if(syIn()&&syVisible()&&!SY.busy&&!SYS.SAVELOCK&&syOnline())syncNow('full')},120000);
}
