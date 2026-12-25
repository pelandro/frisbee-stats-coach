import {S, SYS, UI} from './00a-stato.js';
import {h53, SV, SV_MAXRETRY} from './02a-archivio-base.js';
import {render} from './32-render.js';
import {syKick} from './34c-sync-motore.js';

const IDB_NAME='frisbee-stats';
const SNAPMAX={avvio:3,giorno:7,prima:5};   
let SNAPBYTES=40e6;                            
export const ARCH={ok:false,ready:false,snaps:[],cur:null,q:Promise.resolve(),tm:0,lastH:null,err:'',offer:null,offerK:'',boot:null};
export const STOR={persisted:null,usage:null};
export function svLevel(){
 if(SYS.localOk!==false)return 'ok';
 if(SV.retries<SV_MAXRETRY)return 'retry';
 const c=ARCH.cur;
 return ARCH.ok&&!ARCH.err&&c&&c.t>=SV.since?'copies':'critical'}   
let ARCHDB={db:null,
 open(){return new Promise(res=>{try{const r=indexedDB.open(IDB_NAME,1);
  r.onupgradeneeded=()=>{const d=r.result;['kv','snaps','snapdata'].forEach(n=>{if(!d.objectStoreNames.contains(n))d.createObjectStore(n)})};
  r.onsuccess=()=>{this.db=r.result;this.db.onversionchange=()=>{try{this.db.close()}catch(e){}this.db=null};res(true)};
  r.onerror=r.onblocked=()=>res(false)}catch(e){res(false)}})},
 tx(stores,mode,fn){return new Promise((res,rej)=>{if(!this.db)return rej(new Error('archivio del browser chiuso'));
  try{const t=this.db.transaction(stores,mode);let out;const q=fn(t);if(q)q.onsuccess=()=>{out=q.result};
   t.oncomplete=()=>res(out);t.onabort=t.onerror=()=>rej(t.error||new Error('scrittura non riuscita'))}catch(e){rej(e)}})},
 getCur(){return this.tx('kv','readonly',t=>t.objectStore('kv').get('current'))},
 putCur(v){return this.tx('kv','readwrite',t=>{t.objectStore('kv').put(v,'current')})},
 snaps(){return this.tx('snaps','readonly',t=>t.objectStore('snaps').getAll())},
 snapData(id){return this.tx('snapdata','readonly',t=>t.objectStore('snapdata').get(id))},
 putSnap(id,meta,json){return this.tx(['snaps','snapdata'],'readwrite',t=>{t.objectStore('snapdata').put(json,id);t.objectStore('snaps').put(meta,id)})},   
 delSnap(id){return this.tx(['snaps','snapdata'],'readwrite',t=>{t.objectStore('snaps').delete(id);t.objectStore('snapdata').delete(id)})}};
function archRun(fn){const p=ARCH.q.then(fn);ARCH.q=p.catch(e=>{ARCH.err=String(e&&e.message||e)});return p}
const archIdle=()=>ARCH.q;
export const archEmpty=()=>!((S.games&&S.games.length)||(S.roster&&S.roster.length));
const archClass=k=>k==='avvio'?'avvio':k==='giorno'?'giorno':'prima';
const archDay=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const archSig=o=>h53(JSON.stringify([o.roster,o.games,o.events,o.teams].concat(o.lines?[o.lines]:[])));   
const archData=()=>archSig(S);
async function archPutCur(){if(archEmpty())return false;const t0=Date.now(),json=JSON.stringify(S),h=h53(json),lok=SYS.localOk!==false;if(h===ARCH.lastH&&ARCH.cur&&ARCH.cur.lok===lok)return false;
 const rec={t:Date.now(),h,json,games:S.games.length,roster:S.roster.length,lok,hd:archData()};ARCH.ms=Date.now()-t0;await ARCHDB.putCur(rec);ARCH.lastH=h;ARCH.cur={t:rec.t,h,games:rec.games,roster:rec.roster,lok,hd:rec.hd};return true}
async function archSnapNow(kind,why,json){if(!ARCH.ok)return null;
 const j=json!=null?json:JSON.stringify(S),h=h53(j),last=ARCH.snaps.find(s=>s.kind===kind);if(last&&last.h===h)return last.id;
 let o;try{o=JSON.parse(j)}catch(e){return null}
 const t=Date.now(),id=t.toString(36)+'-'+kind+'-'+h.toString(36).slice(0,6);
 const meta={id,t,kind,why:why||'',h,hd:archSig(o),games:(o.games||[]).length,roster:(o.roster||[]).length,size:j.length,day:archDay(t)};
 try{await ARCHDB.putSnap(id,meta,j)}
 catch(e){const old=ARCH.snaps.filter(s=>archClass(s.kind)!=='prima').slice(-1)[0];if(!old)throw e;   
  await ARCHDB.delSnap(old.id);ARCH.snaps=ARCH.snaps.filter(x=>x.id!==old.id);await ARCHDB.putSnap(id,meta,j)}
 ARCH.snaps.unshift(meta);ARCH.snaps.sort((a,b)=>b.t-a.t);
 await archPrune(id);return id}
async function archPrune(keepId){
 const by={};ARCH.snaps.forEach(s=>{(by[archClass(s.kind)]=by[archClass(s.kind)]||[]).push(s)});
 for(const c in by)for(const s of by[c].slice(SNAPMAX[c]||5)){await ARCHDB.delSnap(s.id);ARCH.snaps=ARCH.snaps.filter(x=>x.id!==s.id)}
 let tot=ARCH.snaps.reduce((a,s)=>a+(s.size||0),0);
 for(const s of ARCH.snaps.slice().reverse()){if(tot<=SNAPBYTES)break;if(s.id===keepId||archClass(s.kind)==='prima')continue;await ARCHDB.delSnap(s.id);ARCH.snaps=ARCH.snaps.filter(x=>x.id!==s.id);tot-=s.size||0}}
export function archList(){const L=(ARCH.cur?[Object.assign({id:'current',kind:'current'},ARCH.cur)]:[]).concat(ARCH.snaps),seen=new Set();
 return L.filter(m=>{const k=m.hd||m.h;if(seen.has(k))return false;seen.add(k);return true})}
export const archSnapshot=(kind,why,json)=>archRun(()=>archSnapNow(kind,why,json));   
async function archAuto(){if(archEmpty())return;await archPutCur();
 await archSnapNow('avvio','Inizio sessione');
 if(!ARCH.snaps.some(s=>s.kind==='giorno'&&s.day===archDay(Date.now())))await archSnapNow('giorno','Copia del giorno')}
export const archWait=()=>Math.max(1500,Math.min(15000,40*(ARCH.ms||0)));
export function archSched(){if(!ARCH.ok||!ARCH.ready||SYS.SAVELOCK||ARCH.tm)return;ARCH.tm=setTimeout(archFlush,archWait())}
export function archFlush(){clearTimeout(ARCH.tm);ARCH.tm=0;if(!ARCH.ok||!ARCH.ready||SYS.SAVELOCK)return ARCH.q;
 return archRun(async()=>{await archPutCur();if(!archEmpty()&&!ARCH.snaps.some(s=>s.kind==='giorno'&&s.day===archDay(Date.now())))await archSnapNow('giorno','Copia del giorno')}).catch(()=>{})}
export async function archLoadJson(id){try{
 if(id==='current'){const r=await ARCHDB.getCur();return r&&typeof r.json==='string'&&h53(r.json)===r.h?r.json:null}
 const m=ARCH.snaps.find(s=>s.id===id);if(!m)return null;const j=await ARCHDB.snapData(id);return typeof j==='string'&&h53(j)===m.h?j:null}catch(e){return null}}
async function archBest(){const c=[];
 if(ARCH.cur&&(ARCH.cur.games||ARCH.cur.roster))c.push({id:'current',kind:'current',t:ARCH.cur.t,games:ARCH.cur.games,roster:ARCH.cur.roster});
 ARCH.snaps.forEach(s=>{if(s.games||s.roster)c.push(s)});c.sort((a,b)=>b.t-a.t);
 for(const x of c)if(await archLoadJson(x.id))return x;return null}
export function archResume(){ARCH.ready=true;ARCH.offer=null;ARCH.offerK='';try{setTimeout(()=>{if(typeof syKick==='function')syKick()},0)}catch(e){}if(!ARCH.ok||SYS.SAVELOCK)return Promise.resolve();return archRun(async()=>{if(!archEmpty()){await storPersist();await storRefresh()}await archAuto()}).catch(()=>{})}
export async function storPersist(){try{const s=navigator.storage;if(s&&s.persist&&!STOR.persisted)STOR.persisted=!!(await s.persist())}catch(e){}}
export async function storRefresh(){try{const s=navigator.storage;if(!s)return;if(s.persisted)STOR.persisted=!!(await s.persisted());if(s.estimate){const e=await s.estimate();STOR.usage=e&&e.usage>0?e.usage:null}}catch(e){}}
export async function archBoot(){
 try{ARCH.ok=await ARCHDB.open()}catch(e){ARCH.ok=false}
 if(!ARCH.ok){ARCH.ready=true;return}
 try{
  ARCH.snaps=((await ARCHDB.snaps())||[]).filter(m=>m&&m.id&&m.t).sort((a,b)=>b.t-a.t);
  await archRun(()=>archPrune(null));   
  const r=await ARCHDB.getCur();ARCH.cur=r&&typeof r.json==='string'&&h53(r.json)===r.h?{t:r.t,h:r.h,games:r.games||0,roster:r.roster||0,lok:r.lok!==false,hd:r.hd||null}:null;
  if(ARCH.cur)ARCH.lastH=ARCH.cur.h;
  if(SYS.BOOTST==='none'||SYS.RECOVER){const b=await archBest();
   if(b){ARCH.offer=b;ARCH.offerK=SYS.RECOVER?'rcv':'rcvi';SYS.SAVELOCK=true;if(SYS.RECOVER)SYS.RECOVER.copy=b;else UI.SHEET={k:'rcvi',lock:1};try{render()}catch(e){}return}}   
  else if(SYS.BOOTST==='ok'&&ARCH.cur&&ARCH.cur.lok===false&&ARCH.cur.hd&&ARCH.cur.hd!==archData()&&(ARCH.cur.games||ARCH.cur.roster)){
   ARCH.offer=Object.assign({id:'current',kind:'current'},ARCH.cur);ARCH.offerK='rcvn';SYS.SAVELOCK=true;UI.SHEET={k:'rcvn',lock:1};try{render()}catch(e){}return}
 }catch(e){ARCH.err=String(e&&e.message||e)}
 await archResume()}

export function init02b(){
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')archFlush()});
addEventListener('pagehide',()=>{archFlush()});
}
