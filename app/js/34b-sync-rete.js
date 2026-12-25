/* ---- sincronizzazione online (1/2): collegamento al servizio e accesso con email + codice ----
   Parla con Supabase usando solo fetch (nessuna libreria): accesso (/auth/v1) e archivio (/rest/v1). Il resto dell'app non sa nulla di questi dettagli:
   tutto passa da SYNET(), che nei test viene sostituita da un servizio finto. */

const KEY_AUTH='ult-auth',KEY_SYNC='ult-sync',KEY_OWNER='ult-owner';
export const SY={expired:false,cfg:null,sess:null,busy:false,again:'',tm:0,retry:0,tries:0,last:0,err:'',linked:false,known:{},del:{},sent:{},uid:'',email:'',ask:null,owner:null,conf:[],newer:{}};   /* newer: documenti online scritti da una versione più recente dell'app {id: versione online}: non si scaricano né si sovrascrivono */
/* sent = documenti di cui si è cominciato l'invio senza avere ancora la risposta {id: versione}: se la risposta si perde (rete, app chiusa) e online c'è proprio quella versione, l'ha scritta questo dispositivo: non è un conflitto */
/* owner = a quale account è collegato l'archivio di QUESTO telefono ({uid,email}, resta anche dopo l'uscita); conf = documenti modificati su due dispositivi, in attesa di una scelta */
export const SYUI={email:'',pw:'',err:'',busy:false};   /* testi del foglio di accesso (restano se la pagina si ridisegna) */
const syCfg=()=>{const c=window.FSC_SYNC||{};return c.url&&c.key&&/^https:\/\/[a-z0-9.-]+$/i.test(String(c.url).replace(/\/+$/,''))?{url:String(c.url).replace(/\/+$/,''),key:String(c.key)}:null};
/* versione di un documento: sempre maggiore della precedente e di quella online già nota, anche se l'orologio del telefono è indietro (altrimenti la sua modifica sembrerebbe «vecchia» e perderebbe) */
export const syNextU=(prev,id)=>Math.max(Date.now(),(prev||0)+1,(SY.known[id]||0)+1);
export const syOn=()=>!!SY.cfg;                 /* il servizio è configurato */
export const syIn=()=>!!(SY.cfg&&SY.sess&&SY.sess.refresh_token);   /* c'è un accesso su questo dispositivo */
/* errore di rete/servizio: e.net = senza rete · e.status · e.msg (testo semplice per l'utente) */
export function syErr(status,body,net){const e=new Error(net?'rete':'servizio');e.net=!!net;e.status=status||0;
 const b=body&&typeof body==='object'?body:{};const raw=String(b.msg||b.message||b.error_description||b.error||'').slice(0,200),code=String(b.error_code||b.code||'');
 e.code=code;e.raw=raw;
 e.msg=net?'senza rete':/invalid_credentials|invalid login credentials/i.test(raw+code)?'email o password errate':/email_not_confirmed|email not confirmed/i.test(raw+code)?'account non confermato':/otp_expired|expired or is invalid|invalid.*token|token.*invalid/i.test(raw+code)&&!/jwt/i.test(raw)?'codice errato o scaduto':
  status===401||/jwt/i.test(raw)||code==='PGRST301'?'accesso scaduto':status===429||code==='over_email_send_rate_limit'||code==='over_request_rate_limit'?'troppi tentativi: riprova tra qualche minuto':
  /orologio/i.test(raw)?'l\u2019orologio del telefono non è corretto':/signups? not allowed|email_provider_disabled|otp_disabled/i.test(raw+code)?'accesso con email non abilitato nel servizio':
  /invalid.*email|email_address_invalid|validation_failed/i.test(raw+code)?'indirizzo email non valido':status===507?'lo spazio online è finito':status>=500?'il servizio non risponde':'errore ('+(status||'?')+')';
 return e}
/* un'unica funzione per tutte le richieste: {status, json}. Qui sotto la versione vera; nei test viene sostituita. */
let SYNET=async(method,path,{token,body}={})=>{const c=SY.cfg;let r;
 try{r=await fetch(c.url+path,{method,headers:Object.assign({apikey:c.key},token?{Authorization:'Bearer '+token}:{},body!==undefined?{'Content-Type':'application/json'}:{}),body:body!==undefined?JSON.stringify(body):undefined,cache:'no-store',signal:typeof AbortSignal!=='undefined'&&AbortSignal.timeout?AbortSignal.timeout(25000):undefined})}
 catch(e){throw syErr(0,null,true)}
 let j=null;try{j=await r.json()}catch(e){}
 return{status:r.status,json:j}};
async function syReq(method,path,o){const r=await SYNET(method,path,o);if(r.status>=200&&r.status<300)return r.json;throw syErr(r.status,r.json)}

/* ---- sessione e dati di sincronizzazione sul dispositivo (fuori dai dati dell'app) ---- */
export function syLoad(){SY.cfg=syCfg();
 try{const a=JSON.parse(localStorage.getItem(KEY_AUTH)||'null');if(a&&typeof a==='object'&&typeof a.refresh_token==='string'&&a.user&&typeof a.user.id==='string')SY.sess=a}catch(e){}
 let m=null;try{m=JSON.parse(localStorage.getItem(KEY_SYNC)||'null')}catch(e){}
 /* i dati di allineamento restano anche se la sessione è scaduta: al prossimo accesso con lo stesso account si sa ancora cosa era già allineato */
 if(m&&typeof m==='object'&&typeof m.uid==='string'&&m.uid&&(!SY.sess||m.uid===SY.sess.user.id)){SY.uid=m.uid;SY.linked=!!m.linked;SY.last=+m.last||0;SY.known=m.known&&typeof m.known==='object'?m.known:{};SY.del=m.del&&typeof m.del==='object'?m.del:{};SY.sent=m.sent&&typeof m.sent==='object'?m.sent:{}}
 if(SY.sess)SY.uid=SY.sess.user.id;
 SY.email=SY.sess&&SY.sess.user.email||'';
 try{const o=JSON.parse(localStorage.getItem(KEY_OWNER)||'null');if(o&&typeof o==='object'&&typeof o.uid==='string'&&o.uid)SY.owner={uid:o.uid,email:String(o.email||'').slice(0,254)}}catch(e){}
 if(!SY.owner&&SY.linked&&SY.uid){SY.owner={uid:SY.uid,email:SY.email};syOwnerSave()}}   /* chi era già collegato prima di questa versione: l'archivio è di quell'account */
export function syOwnerSave(){try{if(SY.owner)localStorage.setItem(KEY_OWNER,JSON.stringify(SY.owner));else localStorage.removeItem(KEY_OWNER)}catch(e){}}
/* l'archivio di questo telefono appartiene all'account con cui si è fatto l'accesso (si chiama solo quando il collegamento è deciso) */
export function syOwnerSet(){if(!SY.uid)return;SY.owner={uid:SY.uid,email:SY.email};syOwnerSave()}
export function sySave(){try{if(SY.sess)localStorage.setItem(KEY_AUTH,JSON.stringify(SY.sess));else localStorage.removeItem(KEY_AUTH)}catch(e){}
 try{if(SY.uid)localStorage.setItem(KEY_SYNC,JSON.stringify({uid:SY.uid,linked:SY.linked,last:SY.last,known:SY.known,del:SY.del,sent:SY.sent}));else localStorage.removeItem(KEY_SYNC)}catch(e){}}
function sySet(j){const s={access_token:j.access_token,refresh_token:j.refresh_token,expires_at:j.expires_at||Math.floor(Date.now()/1000)+(+j.expires_in||3600),user:{id:j.user&&j.user.id,email:j.user&&j.user.email||SY.email}};
 if(!s.access_token||!s.refresh_token||!s.user.id)throw syErr(0,{msg:'risposta inattesa'});
 if(s.user.id!==SY.uid){SY.linked=false;SY.known={};SY.newer={};SY.del={};SY.sent={};SY.last=0;SY.conf=[];SY.ask=null}   /* un altro account: si riparte da zero (i dati di questo telefono NON passano all'altro account da soli: lo decide la scelta del primo collegamento) */
 SY.sess=s;SY.uid=s.user.id;SY.email=s.user.email;sySave()}

/* ---- accesso: email e password → sessione ---- */
export const syEmailOk=e=>/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(e)&&e.length<=254;
/* accesso con email e password (l'account si crea una volta nel pannello di Supabase: Authentication → Users). La password non si salva: resta solo la sessione. */
/* ganci per i più account sullo stesso telefono (li imposta 34d-account-multipli.js): before(uid,email) gira PRIMA di applicare l'accesso (se lancia, l'accesso non avviene e niente cambia),
   after(uid,email) subito dopo (qui si cambia l'archivio del telefono con quello dell'account che entra) */
export const syHooks={before:null,after:null};
export async function syLoginPw(email,pw){const j=await syReq('POST','/auth/v1/token?grant_type=password',{body:{email,password:pw}}),uid=j&&j.user&&j.user.id;
 if(uid&&syHooks.before)await syHooks.before(uid,email);
 SY.email=email;sySet(j);
 if(uid&&syHooks.after)syHooks.after(uid,email)}
let syRefreshing=null;
async function syRefresh(){   /* una sola richiesta alla volta */
 if(syRefreshing)return syRefreshing;
 return syRefreshing=(async()=>{try{const j=await syReq('POST','/auth/v1/token?grant_type=refresh_token',{body:{refresh_token:SY.sess.refresh_token}});sySet(j)}
  catch(e){if(!e.net&&e.status>=400&&e.status<500){SY.sess=null;SY.expired=true;sySave()}throw e}   /* il rinnovo è stato rifiutato: bisogna accedere di nuovo (i dati restano sul telefono) */
  finally{syRefreshing=null}})()}
/* richiesta con accesso: rinnova il token prima che scada o se viene rifiutato (una volta sola) */
export async function syAuthed(method,path,body){
 if(!syIn())throw syErr(401,{msg:'accesso richiesto'});
 if(SY.sess.expires_at-Math.floor(Date.now()/1000)<90)await syRefresh();
 try{return await syReq(method,path,{token:SY.sess.access_token,body})}
 catch(e){if(e.status!==401||e.retried)throw e;await syRefresh();try{return await syReq(method,path,{token:SY.sess.access_token,body})}catch(e2){e2.retried=true;throw e2}}}
export async function syLogout(){const t=SY.sess&&SY.sess.access_token;SY.sess=null;SY.linked=false;SY.known={};SY.newer={};SY.del={};SY.sent={};SY.last=0;SY.uid='';SY.email='';SY.conf=[];SY.ask=null;sySave();
 try{if(t&&SY.cfg)await SYNET('POST','/auth/v1/logout',{token:t,body:{}})}catch(e){}}

/* istruzioni di avvio di questo file: eseguite da js/main.js dopo il caricamento di tutti i moduli, nell'ordine degli script originali */
export function init34b(){
syLoad();
}
