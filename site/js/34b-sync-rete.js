/* ---- sincronizzazione online (1/2): collegamento al servizio e accesso con email + codice ----
   Parla con Supabase usando solo fetch (nessuna libreria): accesso (/auth/v1) e archivio (/rest/v1). Il resto dell'app non sa nulla di questi dettagli:
   tutto passa da SYNET(), che nei test viene sostituita da un servizio finto. */

const KEY_AUTH='ult-auth',KEY_SYNC='ult-sync';
export const SY={expired:false,cfg:null,sess:null,busy:false,again:'',tm:0,retry:0,tries:0,last:0,err:'',linked:false,known:{},del:{},uid:'',email:'',ask:null};
export const SYUI={email:'',pw:'',code:'',err:'',busy:false,stage:'syin'};   /* testi del foglio di accesso (restano se la pagina si ridisegna) */
const syCfg=()=>{const c=window.FSC_SYNC||{};return c.url&&c.key&&/^https:\/\/[a-z0-9.-]+$/i.test(String(c.url).replace(/\/+$/,''))?{url:String(c.url).replace(/\/+$/,''),key:String(c.key)}:null};
export const syOn=()=>!!SY.cfg;                 /* il servizio è configurato */
export const syIn=()=>!!(SY.cfg&&SY.sess&&SY.sess.refresh_token);   /* c'è un accesso su questo dispositivo */
/* errore di rete/servizio: e.net = senza rete · e.status · e.msg (testo semplice per l'utente) */
export function syErr(status,body,net){const e=new Error(net?'rete':'servizio');e.net=!!net;e.status=status||0;
 const b=body&&typeof body==='object'?body:{};const raw=String(b.msg||b.message||b.error_description||b.error||'').slice(0,200),code=String(b.error_code||b.code||'');
 e.code=code;e.raw=raw;
 e.msg=net?'senza rete':/invalid_credentials|invalid login credentials/i.test(raw+code)?'email o password errate':/email_not_confirmed|email not confirmed/i.test(raw+code)?'account non confermato':/otp_expired|expired or is invalid|invalid.*token|token.*invalid/i.test(raw+code)&&!/jwt/i.test(raw)?'codice errato o scaduto':
  status===401||/jwt/i.test(raw)||code==='PGRST301'?'accesso scaduto':status===429||code==='over_email_send_rate_limit'||code==='over_request_rate_limit'?'troppi tentativi: riprova tra qualche minuto':
  /orologio/i.test(raw)?'l\u2019orologio del telefono non è corretto':/signups? not allowed|email_provider_disabled|otp_disabled/i.test(raw+code)?'accesso con email non abilitato nel servizio':
  /invalid.*email|email_address_invalid|validation_failed/i.test(raw+code)?'indirizzo email non valido':status>=500?'il servizio non risponde':'errore ('+(status||'?')+')';
 return e}
/* un'unica funzione per tutte le richieste: {status, json}. Qui sotto la versione vera; nei test viene sostituita. */
let SYNET=async(method,path,{token,body}={})=>{const c=SY.cfg;let r;
 try{r=await fetch(c.url+path,{method,headers:Object.assign({apikey:c.key},token?{Authorization:'Bearer '+token}:{},body!==undefined?{'Content-Type':'application/json'}:{}),body:body!==undefined?JSON.stringify(body):undefined,cache:'no-store',signal:typeof AbortSignal!=='undefined'&&AbortSignal.timeout?AbortSignal.timeout(25000):undefined})}
 catch(e){throw syErr(0,null,true)}
 let j=null;try{j=await r.json()}catch(e){}
 return{status:r.status,json:j}};
async function syReq(method,path,o){const r=await SYNET(method,path,o);if(r.status>=200&&r.status<300)return r.json;throw syErr(r.status,r.json)}

/* ---- sessione e dati di sincronizzazione sul dispositivo (fuori dai dati dell'app) ---- */
function syLoad(){SY.cfg=syCfg();
 try{const a=JSON.parse(localStorage.getItem(KEY_AUTH)||'null');if(a&&typeof a==='object'&&typeof a.refresh_token==='string'&&a.user&&typeof a.user.id==='string')SY.sess=a}catch(e){}
 try{const m=JSON.parse(localStorage.getItem(KEY_SYNC)||'null');
  if(m&&typeof m==='object'&&SY.sess&&m.uid===SY.sess.user.id){SY.linked=!!m.linked;SY.last=+m.last||0;SY.known=m.known&&typeof m.known==='object'?m.known:{};SY.del=m.del&&typeof m.del==='object'?m.del:{}}}catch(e){}
 SY.uid=SY.sess?SY.sess.user.id:'';SY.email=SY.sess&&SY.sess.user.email||''}
export function sySave(){try{if(SY.sess)localStorage.setItem(KEY_AUTH,JSON.stringify(SY.sess));else localStorage.removeItem(KEY_AUTH)}catch(e){}
 try{if(SY.sess)localStorage.setItem(KEY_SYNC,JSON.stringify({uid:SY.uid,linked:SY.linked,last:SY.last,known:SY.known,del:SY.del}));else localStorage.removeItem(KEY_SYNC)}catch(e){}}
function sySet(j){const s={access_token:j.access_token,refresh_token:j.refresh_token,expires_at:j.expires_at||Math.floor(Date.now()/1000)+(+j.expires_in||3600),user:{id:j.user&&j.user.id,email:j.user&&j.user.email||SY.email}};
 if(!s.access_token||!s.refresh_token||!s.user.id)throw syErr(0,{msg:'risposta inattesa'});
 if(s.user.id!==SY.uid){SY.linked=false;SY.known={};SY.del={};SY.last=0}   /* un altro utente: si riparte da zero */
 SY.sess=s;SY.uid=s.user.id;SY.email=s.user.email;sySave()}

/* ---- accesso: email → codice → sessione ---- */
export const syEmailOk=e=>/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(e)&&e.length<=254;
/* accesso con email e password (l'account si crea una volta nel pannello di Supabase: Authentication → Users). La password non si salva: resta solo la sessione. */
export async function syLoginPw(email,pw){const j=await syReq('POST','/auth/v1/token?grant_type=password',{body:{email,password:pw}});SY.email=email;sySet(j)}
export const syOtpOn=()=>!!(window.FSC_SYNC&&window.FSC_SYNC.otp);
export async function sySendCode(email){return syReq('POST','/auth/v1/otp',{body:{email,create_user:true}})}
export async function syVerify(email,code){const j=await syReq('POST','/auth/v1/verify',{body:{type:'email',email,token:code}});SY.email=email;sySet(j)}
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
export async function syLogout(){const t=SY.sess&&SY.sess.access_token;SY.sess=null;SY.linked=false;SY.known={};SY.del={};SY.last=0;SY.uid='';SY.email='';sySave();
 try{if(t&&SY.cfg)await SYNET('POST','/auth/v1/logout',{token:t,body:{}})}catch(e){}}

/* istruzioni di avvio di questo file: eseguite da js/main.js dopo il caricamento di tutti i moduli, nell'ordine degli script originali */
export function init34b(){
syLoad();
}
