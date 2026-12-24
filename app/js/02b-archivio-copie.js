/* ---- seconda copia dei dati nel browser (IndexedDB): ultimo salvataggio + copie automatiche ----
   L'archivio principale resta localStorage. Qui c'è una copia indipendente: se l'archivio principale si rovina o sparisce
   se ne può recuperare il contenuto, e le copie automatiche permettono di tornare indietro dopo un errore.
   Tutto è facoltativo: se IndexedDB non c'è (navigazione privata, browser vecchi) l'app funziona come prima. */
import {S, SYS, UI} from './00a-stato.js';
import {h53, SV, SV_MAXRETRY} from './02a-archivio-base.js';
import {render} from './32-render.js';
import {syKick} from './34c-sync-motore.js';

const IDB_NAME='frisbee-stats';
const SNAPMAX={avvio:3,giorno:7,prima:5};   /* quante copie si tengono per tipo (le più recenti) */
let SNAPBYTES=40e6;                            /* tetto allo spazio delle copie (caratteri): superato, si tolgono le automatiche più vecchie */
export const ARCH={ok:false,ready:false,snaps:[],cur:null,q:Promise.resolve(),tm:0,lastH:null,err:'',offer:null,offerK:'',boot:null};
export const STOR={persisted:null,usage:null};
/* LIVELLO DEL SALVATAGGIO LOCALE, in parole che l'interfaccia può usare:
   'ok'       la memoria del telefono salva
   'retry'    ha appena fallito: si sta riprovando da sola (errore temporaneo): niente allarmi
   'copies'   la memoria principale non salva da un po', ma le copie automatiche (IndexedDB) hanno i dati più recenti
   'critical' non salva da nessuna parte: l'unica salvezza è scaricare un backup adesso */
export function svLevel(){
 if(SYS.localOk!==false)return 'ok';
 if(SV.retries<SV_MAXRETRY)return 'retry';
 const c=ARCH.cur;
 return ARCH.ok&&!ARCH.err&&c&&c.t>=SV.since?'copies':'critical'}   /* stato dell'archiviazione del browser: protetta dalla cancellazione? quanto spazio si usa? */
/* Contenitore: 3 depositi senza chiave interna. kv['current'] = ultimo salvataggio · snaps[id] = descrizione · snapdata[id] = testo JSON.
   È un oggetto a parte perché i test lo sostituiscono con uno in memoria. */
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
 putSnap(id,meta,json){return this.tx(['snaps','snapdata'],'readwrite',t=>{t.objectStore('snapdata').put(json,id);t.objectStore('snaps').put(meta,id)})},   /* una sola operazione: o tutte e due o nessuna */
 delSnap(id){return this.tx(['snaps','snapdata'],'readwrite',t=>{t.objectStore('snaps').delete(id);t.objectStore('snapdata').delete(id)})}};
/* le operazioni vanno in fila, una alla volta, così l'ordine è sempre quello giusto; un errore si annota e non blocca le successive */
function archRun(fn){const p=ARCH.q.then(fn);ARCH.q=p.catch(e=>{ARCH.err=String(e&&e.message||e)});return p}
const archIdle=()=>ARCH.q;
export const archEmpty=()=>!((S.games&&S.games.length)||(S.roster&&S.roster.length));
const archClass=k=>k==='avvio'?'avvio':k==='giorno'?'giorno':'prima';
const archDay=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
/* impronta dei soli dati (rosa, partite, eventi, squadre): serve a capire se il telefono e la copia hanno gli stessi dati */
const archSig=o=>h53(JSON.stringify([o.roster,o.games,o.events,o.teams].concat(o.lines?[o.lines]:[])));   /* le linee salvate contano solo se ce ne sono: le copie fatte prima restano confrontabili */
const archData=()=>archSig(S);
/* ultimo salvataggio: si riscrive solo se il contenuto è cambiato; uno stato vuoto non sostituisce mai uno con dati.
   lok = la memoria del telefono funzionava quando si è scritto (se no, la copia è più recente di ciò che il telefono ha). */
async function archPutCur(){if(archEmpty())return false;const t0=Date.now(),json=JSON.stringify(S),h=h53(json),lok=SYS.localOk!==false;if(h===ARCH.lastH&&ARCH.cur&&ARCH.cur.lok===lok)return false;
 const rec={t:Date.now(),h,json,games:S.games.length,roster:S.roster.length,lok,hd:archData()};ARCH.ms=Date.now()-t0;await ARCHDB.putCur(rec);ARCH.lastH=h;ARCH.cur={t:rec.t,h,games:rec.games,roster:rec.roster,lok,hd:rec.hd};return true}
/* copia con nome: kind = avvio | giorno | prima-… ; json = testo da conservare (di default lo stato attuale). Due copie di fila identiche non si duplicano. */
async function archSnapNow(kind,why,json){if(!ARCH.ok)return null;
 const j=json!=null?json:JSON.stringify(S),h=h53(j),last=ARCH.snaps.find(s=>s.kind===kind);if(last&&last.h===h)return last.id;
 let o;try{o=JSON.parse(j)}catch(e){return null}
 const t=Date.now(),id=t.toString(36)+'-'+kind+'-'+h.toString(36).slice(0,6);
 const meta={id,t,kind,why:why||'',h,hd:archSig(o),games:(o.games||[]).length,roster:(o.roster||[]).length,size:j.length,day:archDay(t)};
 try{await ARCHDB.putSnap(id,meta,j)}
 catch(e){const old=ARCH.snaps.filter(s=>archClass(s.kind)!=='prima').slice(-1)[0];if(!old)throw e;   /* spazio pieno: si libera la copia automatica più vecchia e si riprova una volta */
  await ARCHDB.delSnap(old.id);ARCH.snaps=ARCH.snaps.filter(x=>x.id!==old.id);await ARCHDB.putSnap(id,meta,j)}
 ARCH.snaps.unshift(meta);ARCH.snaps.sort((a,b)=>b.t-a.t);
 await archPrune(id);return id}
/* si tengono le più recenti di ogni tipo, poi si rispetta il tetto di spazio (mai la copia appena fatta né quelle "di sicurezza") */
async function archPrune(keepId){
 const by={};ARCH.snaps.forEach(s=>{(by[archClass(s.kind)]=by[archClass(s.kind)]||[]).push(s)});
 for(const c in by)for(const s of by[c].slice(SNAPMAX[c]||5)){await ARCHDB.delSnap(s.id);ARCH.snaps=ARCH.snaps.filter(x=>x.id!==s.id)}
 let tot=ARCH.snaps.reduce((a,s)=>a+(s.size||0),0);
 for(const s of ARCH.snaps.slice().reverse()){if(tot<=SNAPBYTES)break;if(s.id===keepId||archClass(s.kind)==='prima')continue;await ARCHDB.delSnap(s.id);ARCH.snaps=ARCH.snaps.filter(x=>x.id!==s.id);tot-=s.size||0}}
/* elenco per l'utente: copie con gli stessi dati (rosa, partite, eventi, squadre) compaiono una volta sola, la più recente */
export function archList(){const L=(ARCH.cur?[Object.assign({id:'current',kind:'current'},ARCH.cur)]:[]).concat(ARCH.snaps),seen=new Set();
 return L.filter(m=>{const k=m.hd||m.h;if(seen.has(k))return false;seen.add(k);return true})}
export const archSnapshot=(kind,why,json)=>archRun(()=>archSnapNow(kind,why,json));   /* da fuori si passa dalla fila; dentro la fila si usa archSnapNow (altrimenti si aspetterebbe se stessi) */
/* copie "di routine": una a ogni apertura (se i dati sono cambiati) e una al giorno */
async function archAuto(){if(archEmpty())return;await archPutCur();
 await archSnapNow('avvio','Inizio sessione');
 if(!ARCH.snaps.some(s=>s.kind==='giorno'&&s.day===archDay(Date.now())))await archSnapNow('giorno','Copia del giorno')}
/* scrittura posticipata: dopo un salvataggio si aspetta un attimo per raggruppare i tocchi; si scrive subito quando la pagina va in secondo piano.
   Con un archivio grande prepararla costa (ARCH.ms, il tempo dell'ultima volta): si aspetta in proporzione, al massimo 15 secondi, così non rallenta i tocchi. L'archivio principale resta scritto a ogni tocco. */
export const archWait=()=>Math.max(1500,Math.min(15000,40*(ARCH.ms||0)));
export function archSched(){if(!ARCH.ok||!ARCH.ready||SYS.SAVELOCK||ARCH.tm)return;ARCH.tm=setTimeout(archFlush,archWait())}
export function archFlush(){clearTimeout(ARCH.tm);ARCH.tm=0;if(!ARCH.ok||!ARCH.ready||SYS.SAVELOCK)return ARCH.q;
 return archRun(async()=>{await archPutCur();if(!archEmpty()&&!ARCH.snaps.some(s=>s.kind==='giorno'&&s.day===archDay(Date.now())))await archSnapNow('giorno','Copia del giorno')}).catch(()=>{})}
/* testo di una copia, solo se integro (l'impronta deve coincidere) */
export async function archLoadJson(id){try{
 if(id==='current'){const r=await ARCHDB.getCur();return r&&typeof r.json==='string'&&h53(r.json)===r.h?r.json:null}
 const m=ARCH.snaps.find(s=>s.id===id);if(!m)return null;const j=await ARCHDB.snapData(id);return typeof j==='string'&&h53(j)===m.h?j:null}catch(e){return null}}
/* la copia integra più recente che contiene dati */
async function archBest(){const c=[];
 if(ARCH.cur&&(ARCH.cur.games||ARCH.cur.roster))c.push({id:'current',kind:'current',t:ARCH.cur.t,games:ARCH.cur.games,roster:ARCH.cur.roster});
 ARCH.snaps.forEach(s=>{if(s.games||s.roster)c.push(s)});c.sort((a,b)=>b.t-a.t);
 for(const x of c)if(await archLoadJson(x.id))return x;return null}
/* l'archivio principale è a posto (o si è scelto cosa farne): da qui si scrive anche la seconda copia */
export function archResume(){ARCH.ready=true;ARCH.offer=null;ARCH.offerK='';try{setTimeout(()=>{if(typeof syKick==='function')syKick()},0)}catch(e){}if(!ARCH.ok||SYS.SAVELOCK)return Promise.resolve();return archRun(async()=>{if(!archEmpty()){await storPersist();await storRefresh()}await archAuto()}).catch(()=>{})}
/* archiviazione persistente: il browser non cancella i dati se manca spazio (se lo concede; su iPhone con l'app installata di solito sì) */
export async function storPersist(){try{const s=navigator.storage;if(s&&s.persist&&!STOR.persisted)STOR.persisted=!!(await s.persist())}catch(e){}}
export async function storRefresh(){try{const s=navigator.storage;if(!s)return;if(s.persisted)STOR.persisted=!!(await s.persisted());if(s.estimate){const e=await s.estimate();STOR.usage=e&&e.usage>0?e.usage:null}}catch(e){}}
/* all'avvio: apre il contenitore e, se sul telefono non c'è più nulla di leggibile ma qui c'è una copia, la propone */
export async function archBoot(){
 try{ARCH.ok=await ARCHDB.open()}catch(e){ARCH.ok=false}
 if(!ARCH.ok){ARCH.ready=true;return}
 try{
  ARCH.snaps=((await ARCHDB.snaps())||[]).filter(m=>m&&m.id&&m.t).sort((a,b)=>b.t-a.t);
  await archRun(()=>archPrune(null));   /* se i limiti sono cambiati, le copie in più spariscono */
  const r=await ARCHDB.getCur();ARCH.cur=r&&typeof r.json==='string'&&h53(r.json)===r.h?{t:r.t,h:r.h,games:r.games||0,roster:r.roster||0,lok:r.lok!==false,hd:r.hd||null}:null;
  if(ARCH.cur)ARCH.lastH=ARCH.cur.h;
  if(SYS.BOOTST==='none'||SYS.RECOVER){const b=await archBest();
   if(b){ARCH.offer=b;ARCH.offerK=SYS.RECOVER?'rcv':'rcvi';SYS.SAVELOCK=true;if(SYS.RECOVER)SYS.RECOVER.copy=b;else UI.SHEET={k:'rcvi',lock:1};try{render()}catch(e){}return}}   /* niente scritture finché non si sceglie */
  /* l'archivio del telefono si legge, ma l'ultima volta non è riuscito a salvare e la copia ha dati diversi (più recenti): si propone la copia */
  else if(SYS.BOOTST==='ok'&&ARCH.cur&&ARCH.cur.lok===false&&ARCH.cur.hd&&ARCH.cur.hd!==archData()&&(ARCH.cur.games||ARCH.cur.roster)){
   ARCH.offer=Object.assign({id:'current',kind:'current'},ARCH.cur);ARCH.offerK='rcvn';SYS.SAVELOCK=true;UI.SHEET={k:'rcvn',lock:1};try{render()}catch(e){}return}
 }catch(e){ARCH.err=String(e&&e.message||e)}
 await archResume()}

/* istruzioni di avvio di questo file: eseguite da js/main.js dopo il caricamento di tutti i moduli, nell'ordine degli script originali */
export function init02b(){
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')archFlush()});
addEventListener('pagehide',()=>{archFlush()});
}
