import {S, setS, SYS, UI} from './00a-stato.js';
import {persistLocal, stateUnpack, statePack} from './02a-archivio-base.js';
import {archSched} from './02b-archivio-copie.js';
import {normS, TM} from './03-stato-dati.js';
import {lsRebuild} from './34-persistenza-cloud.js';
import {SY, SYUI, syHooks, syOwnerSave, sySave} from './34b-sync-rete.js';
import {SYDATA} from './34c-sync-motore.js';

const KP='ult-acct.',LOCAL='local';
const idOk=u=>typeof u==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(u);
function slotRead(uid){if(!idOk(uid))return null;
 try{const r=JSON.parse(localStorage.getItem(KP+uid)||'null');return r&&typeof r==='object'&&r.v===1&&r.uid===uid&&typeof r.state==='string'?r:null}catch(e){return null}}
function slim(uid,rec){if(rec)slotWrite(uid,Object.assign({},rec,{state:'',games:0,roster:0,sess:null}))}
function slotWrite(uid,rec){try{const raw=JSON.stringify(rec);localStorage.setItem(KP+uid,raw);return localStorage.getItem(KP+uid)===raw}catch(e){return false}}
export function acctDrop(uid){if(idOk(uid))try{localStorage.removeItem(KP+uid)}catch(e){}}
export function acctList(){const out=[];
 try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.slice(0,KP.length)===KP){const r=slotRead(k.slice(KP.length));
  if(r&&r.state)out.push({uid:r.uid,email:String(r.email||''),t:+r.t||0,games:+r.games||0,roster:+r.roster||0,sess:!!r.sess})}}}catch(e){}
 return out.sort((a,b)=>b.t-a.t)}
export const acctOthers=()=>acctList().filter(a=>!SY.owner||a.uid!==SY.owner.uid);
const hasData=()=>!!(S.games.length||S.roster.length||S.events.length||S.teams.length);

export function acctSave(keepSess,force,metaOnly){
 const o=SY.owner,uid=o?o.uid:LOCAL;
 if(!o&&!(force&&hasData()))return true;
 const live=!!o&&SY.uid===uid,prev=slotRead(uid);
 const sync=live?{linked:SY.linked,last:SY.last,known:SY.known,del:SY.del,sent:SY.sent}:(prev&&prev.sync)||null;
 return slotWrite(uid,{v:1,uid,email:o?o.email:'',t:Date.now(),games:metaOnly?0:S.games.length,roster:metaOnly?0:S.roster.length,sync,sess:live&&keepSess&&SY.sess?SY.sess:null,state:metaOnly?'':statePack(S)})}

function activate(uid,email,rec){
 const data=rec?stateUnpack(rec.state):{};   
 const tab=S.tab,keep={};Object.keys(S).forEach(k=>{if(!SYDATA.includes(k))keep[k]=S[k]});
 const d={roster:[],games:[],events:[],teams:[],exc:[],dels:[],ru:0,tm:null,tf:null,evId:null};
 Object.keys(d).forEach(k=>{if(data[k]!==undefined)d[k]=data[k]});
 setS(Object.assign(keep,d,{gid:null,nf:null,tab:tab==='set'?'set':'home'}));
 normS();if(S.tm&&!TM(S.tm))S.tm=null;if(S.tf&&!TM(S.tf))S.tf=null;if(S.evId&&!S.events.some(e=>e.id===S.evId))S.evId=null;
 UI.P=null;UI.CFM=null;UI.MENU=null;UI.PLY=null;UI.SHEET=null;
 SY.owner=uid===LOCAL?null:{uid,email:String(email||'').slice(0,254)};syOwnerSave();
 SY.conf=[];SY.ask=null;
 lsRebuild();persistLocal();archSched()}
function restoreSync(m){if(m&&typeof m==='object'){SY.linked=!!m.linked;SY.last=+m.last||0;SY.known=m.known&&typeof m.known==='object'?m.known:{};SY.del=m.del&&typeof m.del==='object'?m.del:{};SY.sent=m.sent&&typeof m.sent==='object'?m.sent:{}}
 else{SY.linked=false;SY.last=0;SY.known={};SY.newer={};SY.del={};SY.sent={}}}

export function acctSwitch(uid){
 if(SY.busy||SYS.SAVELOCK||SY.ask)return 'busy';
 if(SY.owner&&SY.owner.uid===uid)return 'same';
 const rec=slotRead(uid);if(!rec)return 'none';
 try{stateUnpack(rec.state)}catch(e){return 'bad'}
 if(!acctSave(true,true))return 'space';
 activate(uid,rec.email,rec);slim(uid,rec);
 SY.expired=false;
 if(rec.sess&&uid!==LOCAL){SY.sess=rec.sess;SY.uid=uid;SY.email=rec.email||rec.sess.user&&rec.sess.user.email||'';restoreSync(rec.sync)}
 else{SY.sess=null;SY.uid='';SY.email='';restoreSync(null)}
 sySave();
 SYS.cloud=SY.sess?'sync':'off';SYS.cloudErr=SY.sess?'':'accedi per attivarlo';
 if(!SY.sess&&uid!==LOCAL){SYUI.email=rec.email||'';SYUI.err='';SYUI.pw='';UI.SHEET={k:'syin'}}   
 return 'ok'}
export function acctRemove(uid){if(SY.owner&&SY.owner.uid===uid)return false;if(!slotRead(uid))return false;acctDrop(uid);return true}
export function acctOnLogout(){if(SY.owner&&SY.uid===SY.owner.uid)acctSave(false,false,true)}

async function before(uid){const o=SY.owner;if(!o||o.uid===uid)return;
 if(!acctSave(true)){const e=new Error('spazio');e.msg='non c’è abbastanza spazio sul dispositivo per tenere separati i dati dei due account';throw e}}
function after(uid,email){const o=SY.owner;if(!o)return;   
 const rec=slotRead(uid);
 if(o.uid===uid){if(rec)restoreSync(rec.sync);sySave();return}
 try{activate(uid,email,rec)}catch(e){activate(uid,email,null)}
 restoreSync(rec&&rec.sync);slim(uid,rec);sySave()}

export function init34d(){
syHooks.before=before;syHooks.after=after;
}
