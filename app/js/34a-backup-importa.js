/* ---- backup (formato 2) e importazione sicura ----
   Il backup è un file .json con rosa, eventi, squadre, partite e alcune impostazioni.
   Formato 2 = formato 1 + un'intestazione e un controllo di integrità: le chiavi di prima sono rimaste dov'erano,
   quindi anche le versioni precedenti dell'app (e l'originale) lo leggono. */
import {S, SYS, UI} from './00a-stato.js';
import {TMO_MAX} from './01a-formati.js';
import {saveFile} from './00-piattaforma-file.js';
import {h53, META, metaWrite, SCHEMA, stateUnpack, storedSafetyCopy} from './02a-archivio-base.js';
import {ARCH, archEmpty, archSnapshot, storPersist, storRefresh} from './02b-archivio-copie.js';
import {IMG_OK, newerThanApp, normS} from './03-stato-dati.js';
import {applyGlass} from './04-tema.js';
import {save} from './05-helper-partita.js';
import {toast} from './21-avvisi.js';
import {fixNums} from './29-regole-varie.js';
import {render} from './32-render.js';
import {restamp, versionsOf} from './34-persistenza-cloud.js';

const BK_FORMAT='frisbee-stats-backup';
   /* importazione che aspetta una scelta (Unisci / Ripristina tutto): {c: dati ripuliti, bad: file non validi, sum: file danneggiati} */
const impSum=o=>h53(JSON.stringify([o.roster,o.events,o.teams,o.pf,o.games,o.settings])).toString(36);
/* src = i dati da salvare (di norma lo stato attuale); sch = lo schema da dichiarare. Con i dati di una versione più recente (SYS.NEWER) si esportano quelli LETTI dall'archivio, intatti, col LORO schema. */
function backupBuild(src,sch){src=src||S;sch=sch||SCHEMA;
 const settings={};['glass','cat','tf'].forEach(k=>{if(src[k]!=null)settings[k]=src[k]});settings.exc=(src.exc||[]).slice();
 const body={roster:src.roster||[],events:src.events||[],teams:src.teams||[],games:(src.games||[]).map(g=>Object.assign({},g,{cur:null,sel:[],ov:null})),settings};
 if(src.lines)body.lines=src.lines;   /* fuori dal controllo di integrità: le versioni precedenti, che non conoscono le linee, devono poter leggere il file */
 return Object.assign({v:2,format:BK_FORMAT,version:2,app:'Ultimate Stats',schema:sch,exportedAt:new Date().toISOString(),counts:{games:body.games.length,roster:body.roster.length,events:body.events.length,teams:body.teams.length},checksum:impSum(body)},body)}
/* cosa si salva nel backup: di norma lo stato attuale; con dati di una versione più recente, quelli letti dall'archivio (intatti) col loro schema */
export function backupSrc(){const nw=SYS.NEWER;if(!nw)return{src:S,sch:SCHEMA,nw:false};const o=stateUnpack(nw.raw);return{src:o,sch:+o.schema||nw.schema,nw:true}}
/* la meta in corso non entra nel file (si salva solo ciò che è concluso): lo si dice */
const bkMsg=src=>'Backup pronto ✓'+((src.games||[]).some(g=>g&&g.cur)?' Senza la meta in corso: rifallo a meta conclusa.':'');
export async function backupDl(){try{const b=backupSrc(),blob=new Blob([JSON.stringify(backupBuild(b.src,b.sch))],{type:'application/json'});const r=await saveFile('ultimate-backup-'+(b.nw?'dati-piu-recenti-':'')+new Date().toISOString().slice(0,10)+'.json',blob);if(r.status==='declined')return 'Download annullato';META.lb=Date.now();metaWrite();storPersist().then(storRefresh);return bkMsg(b.src)}catch(e){return 'Errore nel backup'}}

/* ---- pulizia dei dati letti da file ----
   Nell'HTML gli identificativi finiscono dentro attributi senza escape: un file costruito ad arte potrebbe inserire elementi nella pagina.
   Regola: solo i testi liberi veri e propri — i nomi e le note — restano come sono (dai nomi si tolgono i segni < e >, che in un nome non servono
   e sono quelli che servono a inserire elementi; le note vanno in un campo di testo e restano intere). Ogni altro testo (id, riferimenti,
   data, ora, numero di maglia, valori come 'goal' o 'O') deve usare solo lettere, cifre e pochi segni, altrimenti viene tolto.
   Una partita senza id valido si scarta. Come ulteriore difesa la pagina ha una Content-Security-Policy che non esegue script inseriti nell'HTML. */
const IMP_SAFE=/^[A-Za-z0-9_ .,:+#\/@-]{0,200}$/,IMP_ID=/^[A-Za-z0-9_-]{1,64}$/;
const IMP_FREE={name:500,notes:100000};   /* testo libero → lunghezza massima (le note possono essere lunghe) */
const IMP_CAP={games:5000,roster:2000,events:2000,teams:1000,arr:2000,depth:14};
export function impClean(v,key,d,st){
 if(d>IMP_CAP.depth){st.fields++;return undefined}
 if(v===null||typeof v==='boolean')return v;
 if(typeof v==='number')return isFinite(v)?v:(st.fields++,undefined);
 if(typeof v==='string'){if(key==='img')return IMG_OK.test(v)?v:(st.fields++,undefined);if(Object.prototype.hasOwnProperty.call(IMP_FREE,key)){const m=IMP_FREE[key];if(key==='name'&&/[<>]/.test(v)){st.fields++;v=v.replace(/[<>]/g,'')}if(v.length>m){st.fields++;return v.slice(0,m)}return v}return IMP_SAFE.test(v)?v:(st.fields++,undefined)}
 if(Array.isArray(v)){const out=[];v.slice(0,IMP_CAP.arr).forEach(x=>{const c=impClean(x,key,d+1,st);if(c!==undefined)out.push(c)});if(v.length>IMP_CAP.arr)st.fields++;return out}
 if(typeof v==='object'){const o={};Object.keys(v).forEach(k=>{
   if(k==='__proto__'||k==='constructor'||k==='prototype'||!IMP_SAFE.test(k)){st.fields++;return}   /* anche i nomi dei campi finiscono nell'HTML (es. gli id nelle note dei giocatori) */
   const c=impClean(v[k],k,d+1,st);if(c!==undefined)o[k]=c});return o}
 return undefined}
const impObj=x=>x&&typeof x==='object'&&!Array.isArray(x);
export const impOkId=x=>impObj(x)&&typeof x.id==='string'&&IMP_ID.test(x.id);
/* linee salvate: {id, name, ids} con soli identificativi validi; le altre si tolgono */
export const linesClean=a=>a.slice(0,20).map(l=>impClean(l,'',0,{fields:0})).filter(l=>impOkId(l)&&typeof l.name==='string'&&Array.isArray(l.ids)).map(l=>({id:l.id,name:l.name.slice(0,40),ids:l.ids.filter(i=>typeof i==='string'&&IMP_ID.test(i))}));
/* aggiunge le linee che mancano (unione di due archivi o di un file) */
export const linesAdd=a=>{if(a&&a.length){S.lines=S.lines||[];a.forEach(l=>{if(!S.lines.some(x=>x.id===l.id))S.lines.push(l)})}};
/* pul: {o, pdf} letto da impRead → dati puliti + quanto è stato scartato. Le regole di validità sono quelle di sempre (id, punti e rosa per le partite, membri per le squadre). */
function impPrepare(p){const st={fields:0},disc={games:0,roster:0,events:0,teams:0},o=p.o||{};
 const pick=(a,cap,ok,k)=>{const L=Array.isArray(a)?a:[];if(L.length>cap)disc[k]+=L.length-cap;const out=[];
  L.slice(0,cap).forEach(x=>{const f0=st.fields,c=impClean(x,'',0,st);if(ok(c))out.push(c);else{disc[k]++;st.fields=f0}});   /* un elemento scartato conta una volta sola, non anche per i suoi campi */
  return out};
 const roster=p.pdf?[]:pick(o.roster,IMP_CAP.roster,impOkId,'roster');
 const events=p.pdf?[]:pick(o.events,IMP_CAP.events,impOkId,'events');
 const teams=p.pdf?[]:pick(o.teams,IMP_CAP.teams,t=>impOkId(t)&&Array.isArray(t.mem),'teams');
 const lines=p.pdf||!Array.isArray(o.lines)?null:linesClean(o.lines);
 const games=pick(o.games,IMP_CAP.games,g=>impOkId(g)&&Array.isArray(g.points)&&Array.isArray(g.roster),'games').map(g=>Object.assign({},g,{cur:null,sel:[],ov:null,tos:g.tos||[],tmax:g.tmax==null?2:Math.max(0,Math.min(TMO_MAX,g.tmax))}));
 games.forEach(g=>{if(g.evo&&!impOkId(g.evo))delete g.evo});
 const sx=impObj(o.settings)?impClean(o.settings,'settings',0,st):{},settings={};
 if(typeof sx.glass==='number')settings.glass=Math.max(0,Math.min(100,sx.glass));
 if(sx.cat==='M'||sx.cat==='O')settings.cat=sx.cat;
 if(typeof sx.tf==='string'&&IMP_ID.test(sx.tf))settings.tf=sx.tf;
 if(Array.isArray(sx.exc))settings.exc=sx.exc.filter(x=>typeof x==='string'&&IMP_ID.test(x));
 return{roster,events,teams,lines,games,settings,full:!p.pdf,exportedAt:typeof o.exportedAt==='string'&&/^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(o.exportedAt)?Date.parse(o.exportedAt):null,disc,fields:st.fields,dropped:disc.games+disc.roster+disc.events+disc.teams}}
/* Il tipo di file si riconosce dal CONTENUTO (un PDF comincia con %PDF), non dal nome o dal tipo dichiarato: iPhone e app di File possono
   cambiare estensione (es. .json.txt) o tipo. Errori: 'json' = non si legge come backup · 'pdf' = PDF senza i dati dell'app · 'sum' = integrità · 'big'. */
async function impRead(f){
 if(f.size>60e6)throw new Error('big');
 const b=new Uint8Array(await f.arrayBuffer());
 if(!(b.length>=4&&b[0]===0x25&&b[1]===0x50&&b[2]===0x44&&b[3]===0x46)){
  let o;try{o=JSON.parse(new TextDecoder().decode(b))}catch(e){throw new Error(/\.pdf$/i.test(f.name)?'pdf':'json')}
  if(!impObj(o))throw new Error('json');
  if(o.format===BK_FORMAT&&o.checksum&&impSum(o)!==o.checksum)throw new Error('sum');   /* file modificato o danneggiato */
  if(newerThanApp(o))throw new Error('newer');   /* creato da una versione più recente: prima di scrivere qualunque cosa si ferma l'importazione */
  return{o,pdf:false}}
 let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode.apply(null,b.subarray(i,i+8192));
 const m=s.match(/FRISBEESTATS1:([A-Za-z0-9+\/=]+)/);if(!m)throw new Error('pdf');
 let o;try{o=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1]),c=>c.charCodeAt(0))))}catch(e){throw new Error('pdf')}
 if(newerThanApp(o))throw new Error('newer');
 return{o,pdf:true}}

/* Unisci: aggiunge solo ciò che manca (è ciò che l'importazione ha sempre fatto). Ritorna {add, dup} = partite aggiunte / già presenti. */
function impMerge(c){let add=0,dup=0;
 c.roster.forEach(r=>{if(!S.roster.some(x=>x.id===r.id))S.roster.push(r)});
 c.events.forEach(e=>{if(!S.events.some(x=>x.id===e.id))S.events.push(e)});
 c.teams.forEach(t=>{if(!S.teams.some(x=>x.id===t.id))S.teams.push(Object.assign({nums:{}},t))});
 linesAdd(c.lines);
 c.games.forEach(g0=>{const g=Object.assign({},g0);if(S.games.some(x=>x.id===g.id))dup++;else{S.dels=(S.dels||[]).filter(x=>x!==g.id);if(g.evo&&!S.events.some(e=>e.id===g.evo.id))S.events.push(g.evo);delete g.evo;S.games.unshift(g);add++}});
 return{add,dup}}
/* Ripristina tutto: i dati diventano quelli del file. Le partite che c'erano e non sono nel file risultano eliminate (S.dels). */
function impRestore(c){const ver=versionsOf(),was=S.games.map(g=>g.id),now=c.games.map(g=>g.id);
 S.roster=c.roster.slice();S.events=c.events.slice();S.teams=c.teams.map(t=>Object.assign({nums:{}},t));
 if(c.lines)S.lines=c.lines.slice();else delete S.lines;
 S.games=c.games.map(g=>{const x=Object.assign({},g);delete x.evo;return x});
 S.dels=(S.dels||[]).filter(x=>!now.includes(x)).concat(was.filter(x=>!now.includes(x)&&!(S.dels||[]).includes(x)));
 S.tm=null;S.evId=null;S.nf=null;S.tf=null;S.exc=[];
 const st=c.settings;if(st.glass!=null)S.glass=st.glass;if(st.cat)S.cat=st.cat;if(st.tf&&S.teams.some(t=>t.id===st.tf))S.tf=st.tf;if(st.exc)S.exc=st.exc.filter(id=>now.includes(id));
 restamp(ver);return{games:S.games.length,roster:S.roster.length}}
/* k = file non importati per motivo: {pdf, json, sum, nogames, big}; mrg = cosa è stato unito senza partite {roster, events, teams} */
const impMsg=(add,dup,k,drop,fields,mrg)=>{let m;k=k||{};const bad=(k.pdf||0)+(k.json||0)+(k.sum||0)+(k.nogames||0)+(k.big||0)+(k.newer||0);
 if(add)m='Importate '+add+(add===1?' partita':' partite')+(dup?' ('+dup+' già presenti)':'')+(bad?' · '+bad+(bad===1?' file non valido':' file non validi'):'');
 else if(k.newer&&!dup)m='Il file è stato creato da una versione più recente dell’app: aggiorna l’app e riprova. Non ho cambiato nessun dato.';
 else if(dup)m='Partite già presenti: nessuna importata.';
 else if(k.sum)m='Backup danneggiato: il controllo di integrità non è superato.';
 else if(drop)m='Nessuna partita importata';
 else if(k.json)m='Il file non è un backup valido: non si riesce a leggerlo.';
 else if(k.big)m='File troppo grande.';
 else if(k.nogames){const x=mrg||{},p=[];if(x.roster)p.push(x.roster+(x.roster===1?' giocatore':' giocatori'));if(x.events)p.push(x.events+(x.events===1?' evento':' eventi'));if(x.teams)p.push(x.teams+(x.teams===1?' squadra':' squadre'));
  m='Il backup non contiene partite'+(p.length?': aggiunti '+p.join(', '):': non c’è nulla da aggiungere')}
 else m='PDF non valido: servono i PDF scaricati da questa app (dopo questo aggiornamento).';
 return m+(drop?' · '+drop+(drop===1?' scartata':' scartate'):'')+(fields?' · '+fields+(fields===1?' valore non valido rimosso':' valori non validi rimossi'):'')};
const impAfter=()=>{S.tab='home';S.gid=null;normS();fixNums();save()};
/* prima di cambiare i dati con un'importazione se ne conserva una copia: nelle copie automatiche, o (se non ci sono) nella memoria del telefono */
async function impBackupFirst(){if(archEmpty())return;
 if(ARCH.ok)try{await Promise.race([archSnapshot('prima-import','Prima di un’importazione',JSON.stringify(S)),new Promise(r=>setTimeout(r,2500))])}catch(e){}   /* se il browser si blocca non si resta in attesa */
 else storedSafetyCopy('preimport',JSON.stringify(S))}
export async function impApply(mode){const m=SYS.IMP;SYS.IMP=null;if(!m)return;await impBackupFirst();let msg;
 if(mode==='restore'){const r=impRestore(m.c);impAfter();try{applyGlass()}catch(e){}
  msg='Backup ripristinato: '+r.games+(r.games===1?' partita':' partite')+' · '+r.roster+(r.roster===1?' giocatore':' giocatori')+(m.c.dropped?' · '+m.c.dropped+' scartati':'')+(m.c.fields?' · '+m.c.fields+(m.c.fields===1?' valore non valido rimosso':' valori non validi rimossi'):'')}
 else{const r=impMerge(m.c);impAfter();msg=impMsg(r.add,r.dup,m.k,m.c.disc.games,m.c.fields)}
 render();toast(msg)}
/* file scelti dall'utente (PDF dell'app o backup .json) */
async function impFiles(fs){const k={},cs=[];
 if(SYS.NEWER){toast('I dati di questo dispositivo sono di una versione più recente: prima aggiorna l’app (non importo niente)',{err:1});return}
 for(const f of fs){try{cs.push(impPrepare(await impRead(f)))}catch(err){const e=err&&err.message;k[e]=(k[e]||0)+1}}
 /* un solo backup completo in un archivio che ha già dei dati: si chiede se unire o ripristinare */
 if(fs.length===1&&cs.length===1&&cs[0].full&&cs[0].games.length&&!archEmpty()){SYS.IMP={c:cs[0],k};UI.SHEET={k:'imp'};render();return}
 await impBackupFirst();
 let add=0,dup=0,drop=0,fl=0;const mrg={roster:0,events:0,teams:0};
 cs.forEach(c=>{const n=[S.roster.length,S.events.length,S.teams.length],r=impMerge(c);add+=r.add;dup+=r.dup;drop+=c.disc.games;fl+=c.fields;
  if(!c.games.length){k.nogames=(k.nogames||0)+1;mrg.roster+=S.roster.length-n[0];mrg.events+=S.events.length-n[1];mrg.teams+=S.teams.length-n[2]}});   /* senza partite valide il file non conta come importato, ma rosa/eventi/squadre restano uniti, come sempre */
 impAfter();render();
 toast(impMsg(add,dup,k,drop,fl,mrg))}

/* istruzioni di avvio di questo file: eseguite da js/main.js dopo il caricamento di tutti i moduli, nell'ordine degli script originali */
export function init34a(){
document.getElementById('pdfin').addEventListener('change',e=>{const fs=[...e.target.files];e.target.value='';impFiles(fs)});
}
