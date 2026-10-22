/* ---- sincronizzazione online (2/2): motore ----
   Il telefono è la fonte primaria; online c'è una copia, che serve anche a passare i dati fra dispositivi. L'app non aspetta mai la rete.
   Documenti (come nell'originale): 'roster' (rosa, eventi, squadre) e 'g_<id>' (una partita). Ognuno ha una data di modifica `u`
   (ms) e per ciascuno vince la modifica più recente. Differenze rispetto all'originale: le eliminazioni si propagano (lapidi),
   e prima di sostituire qualcosa che ha modifiche non ancora inviate si salva una copia di sicurezza.
   SY.known[id] = versione (u) con cui questo dispositivo è allineato online. Una modifica è "in attesa" se u locale > known. */
import {S, SYS, UI} from './00a-stato.js';
import {persistLocal, storedSafetyCopy} from './02a-archivio-base.js';
import {ARCH, archSched, archSnapshot} from './02b-archivio-copie.js';
import {normS, TM} from './03-stato-dati.js';
import {renderKeep} from './32-render.js';
import {lsRebuild} from './34-persistenza-cloud.js';
import {impClean, impOkId} from './34a-backup-importa.js';
import {SY, syAuthed, syErr, syIn, syOn, sySave} from './34b-sync-rete.js';
import {syRender} from './36b-sync-pannelli.js';

const syGid=id=>'g_'+id;
const syTs=g=>parseInt(String(g.id).replace(/\D/g,'').slice(0,13))||0;
const syIdOk=id=>/^(roster|g_[A-Za-z0-9_-]{1,64})$/.test(id);
const syHas=()=>S.games.length>0||S.roster.length>0;
/* documenti di questo dispositivo, senza i dati: {id:{u, del}} */
function syLocal(){const L={};
 if(S.ru||S.roster.length||S.events.length||S.teams.length)L.roster={u:S.ru||0,del:false};
 S.games.forEach(g=>{const k=syGid(g.id);if(syIdOk(k))L[k]={u:g.u||0,del:false}});
 (S.dels||[]).forEach(id=>{const k=syGid(id);if(!syIdOk(k)||L[k])return;if(!SY.del[k])SY.del[k]=Date.now();L[k]={u:SY.del[k],del:true}});
 return L}
/* cosa fare: pull = scaricare, push = inviare, same = già allineati. L = documenti locali, R = documenti online ({id:{u,del}}). */
function syPlan(L,R){const pull=[],push=[],same=[];
 new Set([...Object.keys(L),...Object.keys(R)]).forEach(id=>{const l=L[id],r=R[id];
  if(!r){if(l&&!l.del)push.push(id);return}        /* online non c'è: si invia (una lapide per ciò che online non esiste non serve) */
  if(!l){if(!r.del)pull.push(id);return}           /* qui non c'è: si scarica (se online è eliminato, non c'è nulla da fare) */
  if(r.u>l.u)pull.push(id);else if(l.u>r.u)push.push(id);else same.push(id)});
 return{pull,push,same}}
export const syPending=()=>{const L=syLocal();return Object.keys(L).filter(id=>L[id].u>(SY.known[id]||0))};
/* corpo di un documento da inviare */
function syDoc(id){const L=syLocal()[id];if(!L)return null;
 if(L.del)return{id,u:L.u,deleted:true};
 if(id==='roster')return{id,u:L.u,data:{list:S.roster,ev:S.events,tm:S.teams,u:L.u}};
 const g=S.games.find(x=>syGid(x.id)===id);return g?{id,u:L.u,data:g}:null}

/* ---- scaricare e applicare ---- */
async function syList(){const out={};
 for(let off=0;;off+=1000){const rows=await syAuthed('GET','/rest/v1/docs?select=id,u,deleted&order=id.asc&limit=1000&offset='+off);
  if(!Array.isArray(rows))throw syErr(0,{msg:'risposta inattesa'});
  rows.forEach(r=>{if(r&&typeof r.id==='string'&&syIdOk(r.id))out[r.id]={u:+r.u||0,del:!!r.deleted}});
  if(rows.length<1000)break}
 return out}
async function syFetch(ids){const out=[];
 for(let i=0;i<ids.length;i+=15){const rows=await syAuthed('GET','/rest/v1/docs?select=id,u,deleted,data&id=in.('+ids.slice(i,i+15).join(',')+')');
  if(!Array.isArray(rows))throw syErr(0,{msg:'risposta inattesa'});rows.forEach(r=>{if(r&&typeof r.id==='string'&&syIdOk(r.id))out.push(r)})}
 return out}
/* i dati arrivati dal servizio passano dalla stessa pulizia dei file importati */
function syCleanRoster(d){const st={fields:0},cl=a=>(Array.isArray(a)?a:[]).map(v=>impClean(v,'',0,st));
 return{list:cl(d&&d.list).filter(impOkId),ev:cl(d&&d.ev).filter(impOkId),tm:cl(d&&d.tm).filter(t=>impOkId(t)&&Array.isArray(t.mem))}}
function syCleanGame(d,id){const g=impClean(d,'',0,{fields:0});return impOkId(g)&&syGid(g.id)===id&&Array.isArray(g.points)&&Array.isArray(g.roster)?g:null}
async function syBackupFirst(why){if(!syHas())return;
 if(ARCH.ok)try{await Promise.race([archSnapshot('prima-sync',why,JSON.stringify(S)),new Promise(r=>setTimeout(r,2500))])}catch(e){}
 else storedSafetyCopy('presync',JSON.stringify(S))}
/* applica i documenti scaricati. Prima di sostituire qualcosa che ha modifiche non ancora inviate si salva una copia. */
async function syApply(rows){if(!rows.length)return 0;
 const pend=new Set(syPending());
 if(rows.some(r=>pend.has(r.id)))await syBackupFirst('Prima di sincronizzare');
 let n=0,gamesTouched=false;
 rows.forEach(r=>{
  const lu=r.id==='roster'?S.ru||0:(S.games.find(x=>syGid(x.id)===r.id)||{u:SY.del[r.id]||0}).u||0;
  if(lu>r.u)return;   /* è stato modificato qui mentre si scaricava: resta com'è e verrà inviato */
  if(r.id==='roster'){if(r.deleted||!r.data)return;const d=syCleanRoster(r.data);S.roster=d.list;S.events=d.ev;S.teams=d.tm;S.ru=r.u;SY.known.roster=r.u;n++;return}
  const gid=r.id.slice(2),i=S.games.findIndex(g=>g.id===gid);
  if(r.deleted){if(i>=0){S.games.splice(i,1);if(S.gid===gid){S.gid=null;S.tab='home'}}
   if(!(S.dels||[]).includes(gid))(S.dels=S.dels||[]).push(gid);SY.del[r.id]=r.u;SY.known[r.id]=r.u;gamesTouched=true;n++;return}
  const g=syCleanGame(r.data,r.id);if(!g)return;g.u=r.u;
  if(i>=0)S.games[i]=g;else S.games.push(g);S.dels=(S.dels||[]).filter(x=>x!==gid);delete SY.del[r.id];SY.known[r.id]=r.u;gamesTouched=true;n++});
 if(gamesTouched)S.games.sort((a,b)=>syTs(b)-syTs(a));
 normS();if(S.tm&&!TM(S.tm))S.tm=null;if(S.tf&&!TM(S.tf))S.tf=null;if(S.evId&&!S.events.some(e=>e.id===S.evId))S.evId=null;
 lsRebuild();persistLocal();archSched();return n}

/* ---- inviare ---- */
async function syPush(ids){let conflict=false;
 const docs=ids.map(syDoc).filter(Boolean);
 for(let i=0,chunk=[],size=0;i<=docs.length;i++){
  const d=docs[i],len=d?JSON.stringify(d).length:0;
  if(chunk.length&&(!d||chunk.length>=20||size+len>1500000)){
   const res=await syAuthed('POST','/rest/v1/rpc/put_docs',{p_docs:chunk});
   if(!Array.isArray(res))throw syErr(0,{msg:'risposta inattesa'});
   res.forEach(x=>{if(!x||typeof x.id!=='string')return;const mine=chunk.find(c=>c.id===x.id);
    if(mine&&(x.ok===true||+x.u===mine.u))SY.known[x.id]=mine.u;     /* scritto, o online c'era già la stessa versione */
    else if(mine&&+x.u>mine.u)conflict=true});   /* online c'è di meglio: la nostra resta "in attesa" finché non si scarica quella online (con una copia di sicurezza) */
   chunk=[];size=0}
  if(d){chunk.push(d);size+=len}}
 return conflict}

/* ---- un giro completo: elenco online → scarica ciò che è più nuovo → invia ciò che è più nuovo qui ---- */
async function syFull(){
 const R=await syList(),L=syLocal();
 if(!SY.linked){
  const remoteHas=Object.keys(R).some(id=>!R[id].del);
  if(syHas()&&remoteHas){   /* primo collegamento con dati da entrambe le parti: si chiede */
   const ro=R.roster&&!R.roster.del?(await syFetch(['roster']))[0]:null;
   SY.ask={local:{games:S.games.length,roster:S.roster.length},remote:{games:Object.keys(R).filter(id=>id[0]==='g'&&!R[id].del).length,roster:ro&&ro.data&&Array.isArray(ro.data.list)?ro.data.list.length:0}};
   UI.SHEET={k:'sylink',lock:1};syRender();return 'ask'}
  SY.linked=true}
 const plan=syPlan(L,R);
 plan.same.forEach(id=>{SY.known[id]=R[id].u});
 Object.keys(L).forEach(id=>{if(L[id].del&&!R[id])SY.known[id]=L[id].u});   /* eliminata qui una partita che online non c'è mai stata: niente da inviare, non è "in attesa" */
 let again=false;
 if(plan.pull.length)await syApply(await syFetch(plan.pull));
 if(plan.push.length)again=await syPush(plan.push);
 return again?'again':'ok'}
/* primo collegamento, scelta «Unisci»: prima una copia; rosa/eventi/squadre si uniscono per id (non vince una parte sola), poi il giro normale */
export async function syLinkMerge(){
 await syBackupFirst('Prima del primo collegamento online');
 const rows=await syFetch(['roster']),r=rows[0];
 if(r&&r.data&&!r.deleted){const d=syCleanRoster(r.data);
  d.list.forEach(p=>{if(!S.roster.some(x=>x.id===p.id))S.roster.push(p)});d.ev.forEach(e=>{if(!S.events.some(x=>x.id===e.id))S.events.push(e)});
  d.tm.forEach(t=>{if(!S.teams.some(x=>x.id===t.id))S.teams.push(Object.assign({nums:{}},t))});
  normS();S.ru=Math.max(Date.now(),(r.u||0)+1)}   /* l'unione è la versione più recente: viene inviata */
 SY.linked=true;SY.ask=null;if(UI.SHEET&&UI.SHEET.k==='sylink')UI.SHEET=null;
 lsRebuild();S.games.forEach(g=>{if(!g.u)g.u=Date.now()});persistLocal();archSched()}

/* ---- quando e come ---- */
const syVisible=()=>typeof document==='undefined'||!document.visibilityState||document.visibilityState==='visible';
const syOnline=()=>typeof navigator==='undefined'||navigator.onLine!==false;
function syRedraw(force){try{if(force||(!S.gid&&!S.nf&&(S.tab==='home'||S.tab==='team'||S.tab==='set')&&!UI.P&&!UI.CFM&&!UI.SHEET))renderKeep()}catch(e){}}
function syStatus(){if(syOn()&&!syIn()){SYS.cloud='off';SYS.cloudErr=SY.expired?'accesso scaduto: accedi di nuovo':'accedi per attivarlo'}}   /* testi di stato già esistenti (cloud/cloudErr) */
export async function syncNow(mode){
 if(!syIn()||SYS.SAVELOCK||SY.ask)return;
 if(SY.busy){SY.again=SY.again==='full'||mode==='full'?'full':'push';return}
 if(!syOnline()){SYS.cloud='err';SYS.cloudErr='senza rete';return}
 SY.busy=true;SYS.cloud='sync';SYS.cloudErr='';clearTimeout(SY.retry);
 let res='ok';
 try{
  if(mode==='full'||!SY.linked){res=await syFull();if(res==='again')SY.again='full'}
  else if(syPending().length){if(await syPush(syPending()))SY.again='full'}
  if(res!=='ask'){SY.tries=0;SY.last=Date.now();SYS.cloud='ok';SYS.cloudErr=''}else{SYS.cloud='off';SYS.cloudErr='in attesa della tua scelta'}
 }catch(e){
  if(!syIn()){SY.expired=true;SYS.cloud='off';SYS.cloudErr='accesso scaduto: accedi di nuovo'}
  else{SYS.cloud='err';SYS.cloudErr=e.msg||'errore';
   if(syOnline())SY.retry=setTimeout(()=>syncNow(mode),Math.min(300000,5000*Math.pow(3,SY.tries++)))}}   /* nuovi tentativi: 5 s, 15 s, 45 s… fino a 5 minuti */
 finally{SY.busy=false;sySave();syRedraw()}
 if(SY.again){const m=SY.again;SY.again='';setTimeout(()=>syncNow(m),50)}}
/* chiamata a ogni salvataggio: invia (dopo un attimo, per raggruppare i tocchi) solo se ci sono modifiche in attesa */
export function schedSync(){if(!syIn())return;clearTimeout(SY.tm);SY.tm=setTimeout(()=>{if(syPending().length)syncNow('push')},800)}
export const syKick=()=>{if(syIn()&&syVisible())syncNow('full')};
export function syBoot(){syStatus();if(syIn())setTimeout(syKick,1500)}

/* istruzioni di avvio di questo file: eseguite da js/main.js dopo il caricamento di tutti i moduli, nell'ordine degli script originali */
export function init34c(){
document.addEventListener('visibilitychange',()=>{if(syVisible()){SY.tries=0;syKick()}});
addEventListener('online',()=>{SY.tries=0;syKick()});
setInterval(()=>{if(syIn()&&syVisible()&&!SY.busy&&!SYS.SAVELOCK&&syOnline())syncNow('full')},120000);
}
