import {S, setS, SYS, UI} from './00a-stato.js';
import {esc} from './01-util.js';
import {fmtTmax} from './01a-formati.js';
import {KEY_STATE, SCHEMA, storedQuarantine, storedRead, storedSafetyCopy} from './02a-archivio-base.js';
import {TRK_RV, trkNormG, trkNormP} from './27a-avanzata-modello.js';
function normP(p){p.players=Array.isArray(p.players)?p.players.filter(Boolean):[];p.field=Array.isArray(p.field)?p.field.filter(Boolean):p.players.slice();p.events=Array.isArray(p.events)?p.events.filter(e=>e&&typeof e==='object'&&e.t):[];if(p.type!=='O'&&p.type!=='D')p.type='O';if(p.marks&&typeof p.marks!=='object')delete p.marks;return trkNormP(p)}
/* vento facoltativo della partita (vedi 38b-vento.js): forma valida o null; qui perché il caricamento dei dati non deve dipendere dalle viste */
/* COMPATIBILITÀ FRA VERSIONI. Dati scritti da una versione PIÙ RECENTE dell'app (schema più alto, o partite avanzate con una versione di registrazione più alta) non si possono
   leggere e riscrivere senza rischiare di perdere ciò che questa versione non conosce: si rilevano PRIMA di qualunque scrittura. null = compatibili. */
export const newerThanApp=o=>{if(!o||typeof o!=='object')return null;
 if(+o.schema>SCHEMA)return{schema:+o.schema,rv:0};
 const g=(Array.isArray(o.games)?o.games:[]).find(x=>x&&+x.rv>TRK_RV);
 return g?{schema:SCHEMA,rv:+g.rv}:null};
/* un documento scaricato o importato (partita o rosa) scritto da una versione più recente: `sch` = schema di chi l'ha scritto (messo dalla sincronizzazione), `rv` = versione della registrazione avanzata */
export const docNewer=d=>!!d&&typeof d==='object'&&(+d.sch>SCHEMA||+d.rv>TRK_RV);
export const windOk=w=>!!w&&typeof w==='object'&&isFinite(w.s)&&w.s>=0&&w.s<=200;
export function windNorm(w){if(!windOk(w))return null;const o={s:Math.round(w.s)};if(w.d!=null&&isFinite(w.d))o.d=((Math.round(w.d)%360)+360)%360;o.src=w.src==='o'?'o':'m';if(w.t!=null&&isFinite(w.t)&&w.t>0)o.t=Math.round(w.t);return o}
function normG(g){if(!g||typeof g!=='object'||!g.id)return null;
 g.roster=Array.isArray(g.roster)?g.roster.filter(p=>p&&p.id):[];g.points=(Array.isArray(g.points)?g.points:[]).filter(p=>p&&typeof p==='object').map(normP);
 g.cur=g.cur&&typeof g.cur==='object'?normP(g.cur):null;g.tos=Array.isArray(g.tos)?g.tos.filter(x=>x&&(x.team==='us'||x.team==='them')&&typeof x.pt==='number'):[];
 if(!g.cur)g.tos.forEach(x=>{if(x.pt>=g.points.length&&x.e>=0)x.e=-1});   /* timeout rimasti legati a una meta scartata (partite salvate prima della correzione, copie importate): vedi tmoFree in 06 */
 g.sel=Array.isArray(g.sel)?g.sel.filter(id=>g.roster.some(p=>p.id===id)):[];if(g.tmax==null||isNaN(+g.tmax))g.tmax=2;if(!g.name)g.name='Partita';
 if(g.half!=null&&(typeof g.half!=='number'||g.half<1))g.half=null;
 if(g.wind!=null){const w=windNorm(g.wind);if(w)g.wind=w;else delete g.wind}return trkNormG(g)}
/* foto del giocatore: solo un JPEG piccolo (data URL) fatto dall'app stessa; qualunque altro testo in `img` non è una foto e si toglie (finisce dentro un attributo HTML) */
export const IMG_OK=/^data:image\/jpeg;base64,[A-Za-z0-9+\/]{16,60000}={0,2}$/;
export const pimg=p=>p&&typeof p.img==='string'&&IMG_OK.test(p.img)?p.img:null;
export function normS(){['roster','games','events','teams'].forEach(k=>{if(!Array.isArray(S[k]))S[k]=[]});
 S.roster=S.roster.filter(p=>p&&p.id);S.roster.forEach(p=>{if(p.img!=null&&!pimg(p))delete p.img});S.games=S.games.map(normG).filter(Boolean);S.events=S.events.filter(e=>e&&e.id);
 S.teams=S.teams.filter(t=>t&&t.id).map(t=>{t.mem=Array.isArray(t.mem)?t.mem:[];t.nums=t.nums&&typeof t.nums==='object'?t.nums:{};t.ov=t.ov&&typeof t.ov==='object'&&!Array.isArray(t.ov)?t.ov:{};return t});
 if(S.lines!=null)S.lines=(Array.isArray(S.lines)?S.lines:[]).filter(l=>l&&l.id&&typeof l.name==='string'&&Array.isArray(l.ids)).slice(0,20);
 if(!Array.isArray(S.exc))S.exc=[];if(!Array.isArray(S.dels))S.dels=[];if(!['home','all','team','set','game','stats'].includes(S.tab))S.tab='home'}
export const TM=id=>id?S.teams.find(t=>t.id===id)||null:null;
export const dupNums=(L,f)=>{const m={};L.forEach(p=>{const v=f(p);if(v==null||v==='')return;(m[+v]=m[+v]||[]).push(p)});return Object.keys(m).filter(k=>m[k].length>1).map(k=>[k,m[k]])};
export const dupSig=D=>D.map(([k,a])=>k+':'+a.map(p=>p.id).sort().join(',')).join('|');
const nameList=a=>{const n=a.map(p=>esc(p.name));return n.length>1?n.slice(0,-1).join(', ')+' e '+n[n.length-1]:n[0]};
export const dupBox=D=>D.length?`<div class="card warnc dupn" role="status"><b>⚠︎ ${D.length>1?'Numeri ripetuti':'Numero ripetuto'}</b><div class="mu fs13">${D.map(([k,a])=>`Il ${k} è di ${nameList(a)}`).join(' · ')}. Puoi continuare così e correggere dopo.</div></div>`:'';
export const dupMsg=D=>D.length?'Numero '+D.map(([k,a])=>k+' già usato da '+a.map(p=>p.name).join(' e ')).join(' · ')+' · puoi sistemarlo dopo':'';
export const rosDup=()=>{const T=S.tm?TM(S.tm):null;if(!T&&S.teams.length)return [];return dupNums(T?S.roster.filter(p=>T.mem.includes(p.id)):S.roster,p=>T?tnum(T,p):p.num)};
export const tnum=(t,p)=>t&&t.nums&&t.nums[p.id]!=null&&t.nums[p.id]!==''?t.nums[p.id]:p.num;
/* ruolo (role) e linea (line) di un giocatore PER SQUADRA: il valore predefinito è quello del giocatore; t.ov[id] = {role?, line?} lo cambia solo per quella squadra ('' = nessuno in quella squadra, chiave assente = come il predefinito) */
export const tattr=(t,p,f)=>{const o=t&&t.ov&&t.ov[p.id];if(o&&Object.prototype.hasOwnProperty.call(o,f))return o[f]===''?null:o[f]||null;return p[f]||null};
export const tv=(p,t)=>Object.assign({},p,{num:tnum(t,p),role:tattr(t,p,'role'),line:tattr(t,p,'line')});
export const gnum=(g,p)=>tnum(TM(g.team),p);
export const gattr=(g,p,f)=>tattr(TM(g.team),p,f);
export const tmName=g=>{const t=TM(g.team);return t?t.name:''};
export const applyTm=(f,t)=>{if(!t)return;if(t.cat)f.cat=t.cat;if(t.mode){f.mode=t.mode;f.tmax=fmtTmax(t.mode)}f.sel=t.mem.slice()};

let preV;   /* versione dei dati letti, prima di qualunque migrazione */
/* versione dello schema: prima di aggiornare dati di una versione precedente se ne tiene una copia di sicurezza */

/* istruzioni di avvio di questo file: eseguite da js/main.js dopo il caricamento di tutti i moduli, nell'ordine degli script originali */
export function init03(){
{const st=storedRead();SYS.BOOTST=st.status;
if(st.status==='corrupt'){SYS.RECOVER={raw:st.raw,key:storedQuarantine(st.raw),err:st.err};SYS.SAVELOCK=true}
else try{
 if(st.status==='ok'){const nw=newerThanApp(st.state);if(nw){SYS.NEWER={schema:nw.schema,rv:nw.rv,raw:localStorage.getItem(KEY_STATE)};SYS.SAVELOCK=true}   /* scritto da una versione più recente: si legge ma non si riscrive niente, nemmeno migrando */
  setS(Object.assign(S,st.state))}
 else{const o=JSON.parse(localStorage.getItem('ult-stats')||'null');
  if(o){S.roster=o.roster||[];
   const mg=(x,k)=>({id:x.id||'g'+Date.now()+k,name:x.name||'Partita',date:x.date||'',roster:x.roster||o.roster||[],first:x.first||'O',half:x.half==null?null:x.half,ov:null,sel:[],points:(x.points||[]).map(p=>Object.assign({field:p.players},p)),cur:null,tmax:2,tos:[],t0:null,tend:1});
   (o.games||[]).forEach((x,k)=>S.games.push(mg(x,k)));
   if((o.points||[]).length)S.games.unshift(mg({name:'Partita precedente',points:o.points,first:o.first,half:o.half},99))}}
}catch(e){}
}
try{normS()}catch(e){if(!SYS.RECOVER){const raw=JSON.stringify(S);SYS.RECOVER={raw,key:storedQuarantine(raw),err:String(e&&e.message||e)};SYS.SAVELOCK=true}setS({roster:[],games:[],events:[],evId:null,gid:null,tab:'home',nf:null});normS()}
delete S.pf;   /* campo ritirato: colore e logo del PDF non esistono più */
S.teams=S.teams||[];
preV=S.schema||(S.tmv?2:1);
if(!S.tmv){S.games.forEach(g=>{if(g.tmax===1)g.tmax=2});S.events.forEach(e=>{if(e.tmax===1)e.tmax=2});S.tmv=1}
if((S.schema||0)<SCHEMA){if(S.games.length||S.roster.length){try{storedSafetyCopy('premig-v'+preV,localStorage.getItem(KEY_STATE))}catch(e){}}S.schema=SCHEMA}
if(SYS.RECOVER)UI.SHEET={k:'rcv',lock:1};else if(SYS.NEWER)UI.SHEET={k:'schnew',lock:1};
}
