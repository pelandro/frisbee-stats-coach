/* ---- sincronizzazione online (2/2): motore ----
   Il telefono è la fonte primaria; online c'è una copia, che serve anche a passare i dati fra dispositivi. L'app non aspetta mai la rete.
   Documenti (come nell'originale): 'roster' (rosa, eventi, squadre) e 'g_<id>' (una partita). Ognuno ha una versione `u`: un numero che
   a ogni modifica SALE (mai più basso della precedente o di quella online già nota, anche con l'orologio del telefono sbagliato).
   SY.known[id] = versione con cui questo dispositivo è allineato online. Una modifica è "in attesa" se u locale > known.
   Chi ha cambiato cosa dopo l'ultimo allineamento: locale (u > known) e/o online (u ≠ known). Cambiato da una parte sola → si invia o si scarica.
   Cambiato da ENTRAMBE e con contenuti diversi → CONFLITTO (SY.conf): niente viene sovrascritto finché l'utente non sceglie.
   Il servizio rifiuta una scrittura se online c'è una versione diversa da quella che il dispositivo conosceva (campo `base`, vedi schema.sql).
   Le eliminazioni si propagano (lapidi); prima di sostituire qualcosa che ha modifiche non ancora inviate si salva una copia di sicurezza. */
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
/* documenti di questo dispositivo, senza i dati: {id:{u, del}} */
function syLocal(){const L={};
 if(S.ru||S.roster.length||S.events.length||S.teams.length)L.roster={u:S.ru||0,del:false};
 S.games.forEach(g=>{const k=syGid(g.id);if(syIdOk(k)){L[k]={u:g.u||0,del:false};delete SY.del[k]}});   /* c'è: un'eventuale eliminazione di prima non vale più, la prossima avrà una versione nuova */
 (S.dels||[]).forEach(id=>{const k=syGid(id);if(!syIdOk(k)||L[k])return;if(!SY.del[k])SY.del[k]=syNextU(0,k);L[k]={u:SY.del[k],del:true}});
 return L}
/* cosa fare: pull = scaricare, push = inviare, same = già allineati, conf = cambiati da entrambe le parti (da confrontare).
   L = documenti locali, R = documenti online ({id:{u,del}}), K = versioni con cui si era allineati (SY.known). */
function syPlan(L,R,K){K=K||{};const pull=[],push=[],same=[],conf=[];
 new Set([...Object.keys(L),...Object.keys(R)]).forEach(id=>{const l=L[id],r=R[id],k=K[id];
  if(!r){if(l&&!l.del)push.push(id);return}        /* online non c'è: si invia (una lapide per ciò che online non esiste non serve) */
  if(!l){if(!r.del)pull.push(id);return}           /* qui non c'è: si scarica (se online è eliminato, non c'è nulla da fare) */
  if(k==null){if(r.u>l.u)pull.push(id);else if(l.u>r.u)push.push(id);else same.push(id);return}   /* mai allineato (primo collegamento): nessuna storia in comune, vale la più recente */
  const lc=l.u>k,rc=r.u!==k;
  if(!lc&&!rc)same.push(id);else if(lc&&!rc)push.push(id);else if(!lc&&rc)pull.push(id);
  else if(l.del&&r.del)same.push(id);else conf.push(id)});
 return{pull,push,same,conf}}
/* i dati di qui sono stati rimessi da una copia più vecchia dell'ultimo allineamento: per quei documenti l'allineamento non vale più, il prossimo giro confronta le versioni e tiene la più recente */
export function syForget(){const L=syLocal();Object.keys(L).forEach(id=>{if(SY.known[id]>L[id].u)delete SY.known[id]});sySave()}
export const syPending=()=>{const L=syLocal();return Object.keys(L).filter(id=>L[id].u>(SY.known[id]||0))};
/* in attesa e NON in conflitto: solo queste partono da sole */
export const syFree=()=>{const c=new Set(SY.conf.map(x=>x.id));return syPending().filter(id=>!c.has(id))};
/* corpo di un documento da inviare */
function syDoc(id){const L=syLocal()[id];if(!L)return null;
 if(L.del)return{id,u:L.u,deleted:true};
 if(id==='roster')return{id,u:L.u,data:Object.assign({list:S.roster,ev:S.events,tm:S.teams,u:L.u,sch:SCHEMA},S.lines?{ln:S.lines}:{})};   /* sch = schema di chi scrive: un'app più vecchia lo riconosce e non lo sovrascrive */
 const g=S.games.find(x=>syGid(x.id)===id);return g?{id,u:L.u,data:Object.assign({},g,{sch:SCHEMA})}:null}

/* ---- scaricare e applicare ---- */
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
/* FOTO. Una rosa scaricata senza il campo `img` di un giocatore (la manda una versione dell'app che non conosce le foto, o è stata salvata prima) NON cancella la foto che c'è qui:
   la foto si toglie solo se arriva `img: null` (è quello che scrive «Rimuovi foto»). Ritorna quante foto sono state tenute. */
function syKeepPhotos(list,old){let k=0;const by={};(old||[]).forEach(p=>{if(p&&p.id&&pimg(p))by[p.id]=p.img});
 list.forEach(p=>{if(p&&!Object.prototype.hasOwnProperty.call(p,'img')&&by[p.id]){p.img=by[p.id];k++}});return k}
/* i dati arrivati dal servizio passano dalla stessa pulizia dei file importati */
function syCleanRoster(d){const st={fields:0},cl=a=>(Array.isArray(a)?a:[]).map(v=>impClean(v,'',0,st));
 const o={list:cl(d&&d.list).filter(impOkId),ev:cl(d&&d.ev).filter(impOkId),tm:cl(d&&d.tm).filter(t=>impOkId(t)&&Array.isArray(t.mem))};
 if(d&&Array.isArray(d.ln))o.ln=linesClean(d.ln);   /* assente = rosa scritta da una versione che non conosce le linee: quelle di qui restano */
 return o}
function syCleanGame(d,id){const g=impClean(d,'',0,{fields:0});if(g)delete g.sch;return impOkId(g)&&syGid(g.id)===id&&Array.isArray(g.points)&&Array.isArray(g.roster)?g:null}
async function syBackupFirst(why){if(!syHas())return;
 if(ARCH.ok)try{await Promise.race([archSnapshot('prima-sync',why,JSON.stringify(S)),new Promise(r=>setTimeout(r,2500))])}catch(e){}
 else storedSafetyCopy('presync',JSON.stringify(S))}
/* applica i documenti scaricati. Prima di sostituire qualcosa che ha modifiche non ancora inviate si salva una copia. */
async function syApply(rows,force){if(!rows.length)return 0;
 const pend=new Set(syPending());
 if(force||rows.some(r=>pend.has(r.id)))await syBackupFirst(force?'Prima di usare la versione online':'Prima di sincronizzare');
 let n=0,gamesTouched=false,photosKept=false;
 rows.forEach(r=>{
  if(!r.deleted&&docNewer(r.data)){SY.newer[r.id]=+r.u;return}   /* scritto da una versione più recente dell'app: non si scarica (la riscriverei perdendo ciò che questa versione non conosce) */
  const lu=r.id==='roster'?S.ru||0:(S.games.find(x=>syGid(x.id)===r.id)||{u:SY.del[r.id]||0}).u||0;
  if(!force&&(lu>r.u||(SY.known[r.id]!=null&&lu>SY.known[r.id])))return;   /* è stato modificato qui mentre si scaricava: resta com'è; il prossimo invio trova online una versione diversa e la confronta (vale anche se l'orologio di qui è indietro) */
  if(r.id==='roster'){if(r.deleted||!r.data)return;const d=syCleanRoster(r.data);if(syKeepPhotos(d.list,S.roster))photosKept=true;S.roster=d.list;S.events=d.ev;S.teams=d.tm;if(d.ln)S.lines=d.ln;S.ru=r.u;SY.known.roster=r.u;n++;return}
  const gid=r.id.slice(2),i=S.games.findIndex(g=>g.id===gid);
  if(r.deleted){if(i>=0){S.games.splice(i,1);if(S.gid===gid){S.gid=null;S.tab='home';UI.P=null;UI.ED=null;SY.redraw=true}}
   if(!(S.dels||[]).includes(gid))(S.dels=S.dels||[]).push(gid);SY.del[r.id]=r.u;SY.known[r.id]=r.u;gamesTouched=true;n++;return}
  const g=syCleanGame(r.data,r.id);if(!g)return;g.u=r.u;
  if(i>=0)S.games[i]=g;else S.games.push(g);if(S.gid===gid){SY.redraw=true;UI.P=null;UI.ED=null}   /* è la partita aperta: la schermata si rifà, e una modifica a metà (che contava su posizioni di prima) si chiude */
  S.dels=(S.dels||[]).filter(x=>x!==gid);delete SY.del[r.id];SY.known[r.id]=r.u;gamesTouched=true;n++});
 if(gamesTouched)S.games.sort((a,b)=>syTs(b)-syTs(a));
 normS();if(S.tm&&!TM(S.tm))S.tm=null;if(S.tf&&!TM(S.tf))S.tf=null;if(S.evId&&!S.events.some(e=>e.id===S.evId))S.evId=null;
 lsRebuild();if(photosKept)S.ru=syNextU(S.ru,'roster');   /* le foto tenute qui mancavano online: la rosa torna in invio, così le ritrovano tutti */
 persistLocal();archSched();return n}

/* ---- inviare ---- */
/* online c'è proprio la versione che questo dispositivo stava inviando quando ha perso la risposta: è la nostra, da lì si riparte (altrimenti sembrerebbe una modifica fatta altrove) */
function syOwn(R){Object.keys(SY.sent).forEach(id=>{if(R[id]&&R[id].u===SY.sent[id]){SY.known[id]=R[id].u;delete SY.sent[id]}})}
/* checked = l'elenco online è appena stato letto (giro completo): niente controllo in più.
   Altrimenti, prima di scrivere, si guardano le versioni online dei soli documenti da inviare: se qualcuno le ha cambiate dopo l'ultimo allineamento
   non si sovrascrive niente e si passa dal giro completo, che confronta i contenuti. Il servizio fa lo stesso controllo (`base`) nel momento della scrittura. */
async function syPush(ids,checked){let conflict=false;
 if(!checked&&ids.length){const V=await syVers(ids);syOwn(V);
  ids=ids.filter(id=>{const r=V[id];if(!r||r.u===(SY.known[id]||0))return true;conflict=true;return false})}
 const docs=ids.map(syDoc).filter(Boolean).map(d=>Object.assign(d,{base:SY.known[d.id]||0}));
 for(let i=0,chunk=[],size=0;i<=docs.length;i++){
  const d=docs[i],len=d?JSON.stringify(d).length:0;
  if(chunk.length&&(!d||chunk.length>=20||size+len>1500000)){
   chunk.forEach(c=>{SY.sent[c.id]=c.u});sySave();   /* si segna PRIMA di inviare: se la risposta si perde si sa che cosa era partito */
   const res=await syAuthed('POST','/rest/v1/rpc/put_docs',{p_docs:chunk});
   if(!Array.isArray(res))throw syErr(0,{msg:'risposta inattesa'});
   res.forEach(x=>{if(!x||typeof x.id!=='string')return;const mine=chunk.find(c=>c.id===x.id);delete SY.sent[x.id];
    if(mine&&(x.ok===true||+x.u===mine.u))SY.known[x.id]=mine.u;     /* scritto, o online c'era già la stessa versione */
    else if(mine)conflict=true});   /* online c'è altro (cambiato da un altro dispositivo): la nostra resta "in attesa" e il giro completo la confronta */
   chunk=[];size=0}
  if(d){chunk.push(d);size+=len}}
 return conflict}

/* ---- conflitti: stesso documento cambiato su due dispositivi ---- */
/* testo di un documento in forma «canonica» (chiavi in ordine, senza la versione): serve a capire se due copie sono la stessa cosa. Il servizio non conserva l'ordine delle chiavi. */
const syCanonV=v=>v&&typeof v==='object'?Array.isArray(v)?'['+v.map(syCanonV).join(',')+']':'{'+Object.keys(v).filter(k=>v[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+syCanonV(v[k])).join(',')+'}':JSON.stringify(v);
const syClone=d=>{try{return JSON.parse(JSON.stringify(d))}catch(e){return null}};
function syPure(id,d){   /* il documento com'è dopo la pulizia che subisce ogni dato in arrivo, oppure null se non è valido */
 if(id==='roster')return d&&typeof d==='object'?syCleanRoster(syClone(d)):null;
 const g=syCleanGame(syClone(d),id);if(g)delete g.u;return g}
const syCanon=(id,d)=>{const p=syPure(id,d);return p?syCanonV(p):null};
/* riassunto di un documento da mostrare nella scelta: solo numeri */
function syInfo(id,d){const p=syPure(id,d);if(!p)return null;
 if(id==='roster')return{players:p.list.length,events:p.ev.length,teams:p.tm.length,pl:p.list.slice(0,200).map(x=>[String(x.id),String(x.name||'')])};
 let u=0,t=0;try{[u,t]=score(p)}catch(e){}
 return{name:String(p.name||'Partita'),date:String(p.date||''),points:p.points.length,us:u,them:t}}
/* ids = documenti cambiati da entrambe le parti. Quelli che hanno lo stesso contenuto si allineano da soli; gli altri diventano conflitti. */
async function syConflicts(ids,R){const out=[],need=[];
 ids.forEach(id=>{const l=syLocal()[id],prev=SY.conf.find(x=>x.id===id&&x.l.u===l.u&&x.r.u===R[id].u&&x.r.del===R[id].del);   /* già visto e invariato: niente da riscaricare */
  if(prev)out.push(prev);else if(!R[id].del)need.push(id)});
 const rows={};if(need.length)(await syFetch(need)).forEach(r=>{rows[r.id]=r});
 let aligned=false;
 ids.forEach(id=>{if(out.some(x=>x.id===id))return;
  if(rows[id]&&docNewer(rows[id].data)){SY.newer[id]=R[id].u;return}   /* online c'è una versione più recente dell'app: nessuna scelta da proporre, non si tocca niente */
  const d=syDoc(id),rdel=R[id].del,r=rows[id];if(!d)return;
  if(!d.deleted&&!rdel&&r&&syCanon(id,d.data)!==null&&syCanon(id,d.data)===syCanon(id,r.data)){   /* stesso contenuto: basta allineare la versione */
   if(id==='roster')S.ru=R[id].u;else{const g=S.games.find(x=>syGid(x.id)===id);if(g)g.u=R[id].u}
   SY.known[id]=R[id].u;aligned=true;return}
  out.push({id,kind:id==='roster'?'roster':'game',l:{u:d.u,del:!!d.deleted,info:d.deleted?null:syInfo(id,d.data)},r:{u:R[id].u,del:rdel,info:rdel||!r?null:syInfo(id,r.data)}})});
 if(aligned)persistLocal();
 return out}
/* nome di una partita eliminata (per il testo della scelta): lo si ricava dall'altra parte */
export const syConfName=c=>(c.l.info&&c.l.info.name)||(c.r.info&&c.r.info.name)||'Partita';
const syUnion=d=>{d.list.forEach(p=>{if(!S.roster.some(x=>x.id===p.id))S.roster.push(p)});d.ev.forEach(e=>{if(!S.events.some(x=>x.id===e.id))S.events.push(e)});
 d.tm.forEach(t=>{if(!S.teams.some(x=>x.id===t.id))S.teams.push(Object.assign({nums:{}},t))});linesAdd(d.ln);normS()};
/* scelta dell'utente su un conflitto. mine = vale questo telefono · theirs = vale online · both = (partite) tengo la mia e l'online diventa una partita a parte · merge = (rosa) unione.
   Risposta: 'ok' · 'changed' (online è cambiato ancora: si ricalcola) · 'busy' (sta già sincronizzando). Prima si salva sempre una copia di sicurezza. */
export async function syResolve(id,choice){
 const c=SY.conf.find(x=>x.id===id);if(!c)return 'ok';
 if(SY.busy)return 'busy';
 SY.busy=true;
 try{
  const r=(await syFetch([id]))[0];
  if(!r||+r.u!==c.r.u){SY.conf=SY.conf.filter(x=>x.id!==id);return 'changed'}
  if(!r.deleted&&docNewer(r.data)){SY.conf=SY.conf.filter(x=>x.id!==id);SY.newer[id]=+r.u;return 'newer'}   /* né «mia» né «online»: scritto da una versione più recente */
  await syBackupFirst('Prima di risolvere un conflitto');
  SY.known[id]=+r.u;                               /* da qui sappiamo com'è online: ciò che si sceglie sta «sopra» */
  const g=id==='roster'?null:S.games.find(x=>syGid(x.id)===id);
  if(choice==='theirs')await syApply([r],true);
  else{
   if(choice==='both'&&g&&!r.deleted){const cp=syCleanGame(r.data,id);
    if(cp){let nid='g'+Date.now();while(S.games.some(x=>x.id===nid))nid+='b';cp.id=nid;cp.name=(cp.name||'Partita')+' (versione online)';cp.u=syNextU(0,syGid(nid));
     S.games.push(cp);S.games.sort((a,b)=>syTs(b)-syTs(a))}}
   if(choice==='merge'&&id==='roster'&&!r.deleted)syUnion(syCleanRoster(r.data));
   if(id==='roster')S.ru=syNextU(S.ru,id);
   else if(g)g.u=syNextU(g.u,id);
   else SY.del[id]=syNextU(SY.del[id],id);     /* la nostra scelta è l'eliminazione */
  }
  SY.conf=SY.conf.filter(x=>x.id!==id);
  normS();lsRebuild();persistLocal();archSched();sySave();return 'ok'
 }finally{SY.busy=false}}

/* ---- un giro completo: elenco online → scarica ciò che è più nuovo → invia ciò che è più nuovo qui ---- */
async function syFull(){
 const R=await syList(),L=syLocal();syOwn(R);
 if(!SY.linked){
  const rIds=Object.keys(R).filter(id=>!R[id].del),own=!!SY.owner&&SY.owner.uid===SY.uid;
  /* dati su questo telefono e (l'archivio è di un altro account, o mai collegato, oppure online c'è già qualcosa): niente parte prima della scelta */
  if(syHas()&&(!own||rIds.length)){
   const ro=R.roster&&!R.roster.del?(await syFetch(['roster']))[0]:null;
   SY.ask={local:{games:S.games.length,roster:S.roster.length},remote:{games:rIds.filter(id=>id[0]==='g').length,roster:ro&&ro.data&&Array.isArray(ro.data.list)?ro.data.list.length:0},own,owner:SY.owner?SY.owner.email:'',email:SY.email};
   UI.SHEET={k:'sylink',lock:1};syRender();return 'ask'}
  SY.linked=true;syOwnerSet()}
 const plan=syPlan(L,R,SY.known);
 Object.keys(SY.newer).forEach(id=>{if(!R[id]||R[id].u!==SY.newer[id])delete SY.newer[id]});   /* se online è cambiato di nuovo si ricontrolla */
 ['pull','push','conf'].forEach(k=>{plan[k]=plan[k].filter(id=>SY.newer[id]==null)});   /* documenti di una versione più recente: né scaricati né sovrascritti */
 { const risky=plan.push.filter(id=>R[id]&&!R[id].del&&SY.known[id]==null);   /* mai allineati e già online: prima di sovrascrivere si guarda chi li ha scritti */
   if(risky.length){(await syFetch(risky)).forEach(r=>{if(!r.deleted&&docNewer(r.data))SY.newer[r.id]=+r.u});plan.push=plan.push.filter(id=>SY.newer[id]==null)} }
 plan.same.forEach(id=>{SY.known[id]=R[id].u;if(L[id]&&L[id].del&&R[id].del)SY.del[id]=R[id].u});
 Object.keys(L).forEach(id=>{if(L[id].del&&!R[id])SY.known[id]=L[id].u});   /* eliminata qui una partita che online non c'è mai stata: niente da inviare, non è "in attesa" */
 SY.conf=plan.conf.length?await syConflicts(plan.conf,R):[];
 let again=false;
 if(plan.pull.length)await syApply(await syFetch(plan.pull));
 plan.push.forEach(id=>{if(R[id])SY.known[id]=R[id].u});   /* la versione online che stiamo per sostituire: il servizio controlla che sia ancora quella */
 if(plan.push.length)again=await syPush(plan.push,true);
 return again?'again':'ok'}
/* le due possibilità del primo collegamento che non buttano via niente */
const syRosterJoin=async()=>{const r=(await syFetch(['roster']))[0];
 if(r&&r.data&&!r.deleted&&docNewer(r.data))SY.newer.roster=+r.u;   /* rosa online di una versione più recente: non la tocco */
 else if(r&&r.data&&!r.deleted){syUnion(syCleanRoster(r.data));S.ru=Math.max(syNextU(S.ru,'roster'),(+r.u||0)+1)}}   /* l'unione è la versione più recente: viene inviata */
/* primo collegamento, scelta «Unisci»/«Collega»: prima una copia; rosa/eventi/squadre si uniscono per id (non vince una parte sola), poi il giro normale */
export async function syLinkMerge(){
 await syBackupFirst('Prima del primo collegamento online');
 await syRosterJoin();
 SY.linked=true;SY.ask=null;syOwnerSet();if(UI.SHEET&&UI.SHEET.k==='sylink')UI.SHEET=null;
 lsRebuild();S.games.forEach(g=>{if(!g.u)g.u=Date.now()});persistLocal();archSched()}
/* mette da parte i dati di questo telefono: true solo se la copia è davvero stata scritta (altrimenti non si tocca niente) */
async function syShelve(why){const raw=JSON.stringify(S);
 if(ARCH.ok){try{if(await archSnapshot('prima-account',why,raw))return true}catch(e){}}
 try{localStorage.setItem(KEY_STATE+'.account',raw);return localStorage.getItem(KEY_STATE+'.account')===raw}catch(e){return false}}
export const SYDATA=['roster','games','events','teams','lines','exc','dels','ru','tm','tf','evId','gid','nf','tab'];
/* primo collegamento, scelta «Archivio separato» / «Usa solo i dati online»: i dati di questo telefono vanno in una copia di sicurezza (se non riesce, non cambia nulla),
   l'archivio riparte vuoto per questo account e il giro normale scarica quello che c'è online */
export async function syLinkNew(){
 if(!(await syShelve('Prima di cambiare archivio')))return false;
 const keep={};Object.keys(S).forEach(k=>{if(!SYDATA.includes(k))keep[k]=S[k]});
 setS(Object.assign(keep,{roster:[],games:[],events:[],teams:[],exc:[],dels:[],evId:null,gid:null,nf:null,tab:'home'}));
 normS();UI.P=null;UI.CFM=null;UI.MENU=null;
 SY.linked=true;SY.ask=null;SY.known={};SY.newer={};SY.del={};SY.sent={};SY.conf=[];syOwnerSet();if(UI.SHEET&&UI.SHEET.k==='sylink')UI.SHEET=null;
 lsRebuild();persistLocal();archSched();sySave();return true}

/* ---- quando e come ---- */
const syVisible=()=>typeof document==='undefined'||!document.visibilityState||document.visibilityState==='visible';
const syOnline=()=>typeof navigator==='undefined'||navigator.onLine!==false;
function syRedraw(force){if(SY.redraw){SY.redraw=false;force=true}try{if(force||(!S.gid&&!S.nf&&(S.tab==='home'||S.tab==='team'||S.tab==='set')&&!UI.P&&!UI.CFM&&!UI.SHEET))renderKeep()}catch(e){}}
function syStatus(){if(syOn()&&!syIn()){SYS.cloud='off';SYS.cloudErr=SY.expired?'accesso scaduto: accedi di nuovo':'accedi per attivarlo'}}   /* testi di stato già esistenti (cloud/cloudErr) */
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
   if(syOnline())SY.retry=setTimeout(()=>syncNow(mode),Math.min(300000,5000*Math.pow(3,SY.tries++)))}}   /* nuovi tentativi: 5 s, 15 s, 45 s… fino a 5 minuti */
 finally{SY.busy=false;sySave();syRedraw()}
 if(SY.again){const m=SY.again;SY.again='';setTimeout(()=>syncNow(m),50)}}
/* chiamata a ogni salvataggio: invia (dopo un attimo, per raggruppare i tocchi) solo se ci sono modifiche in attesa */
export function schedSync(){if(!syIn())return;clearTimeout(SY.tm);SY.tm=setTimeout(()=>{if(syFree().length)syncNow('push')},800)}
export const syKick=()=>{if(syIn()&&syVisible())syncNow('full')};
export function syBoot(){syStatus();if(syIn())setTimeout(syKick,1500)}

/* istruzioni di avvio di questo file: eseguite da js/main.js dopo il caricamento di tutti i moduli, nell'ordine degli script originali */
export function init34c(){
document.addEventListener('visibilitychange',()=>{if(syVisible()){SY.tries=0;syKick()}});
addEventListener('online',()=>{SY.tries=0;syKick()});
setInterval(()=>{if(syIn()&&syVisible()&&!SY.busy&&!SYS.SAVELOCK&&syOnline())syncNow('full')},120000);
}
