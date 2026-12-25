import {S, SYS, UI} from './00a-stato.js';
import {zDec, zEnc} from './02c-archivio-compresso.js';

export const KEY_STATE='ult-stats2',KEY_LEGACY='ult-stats',KEY_META='ult-meta';
export const SCHEMA=3;  
export const SHEETKEEP=['rcvno','rcvraw','sybk','fld','svretry','updchk','noop','bkdl'];            
export const sheetClosable=()=>!!UI.SHEET&&!UI.SHEET.lock;   
export const h53=(s,seed=0)=>{const m=Math.imul,n=s.length;let a=0xdeadbeef^seed,b=0x41c6ce57^seed;for(let i=0,c;i<n;i++){c=s.charCodeAt(i);a=m(a^c,2654435761);b=m(b^c,1597334677)}
 a=m(a^(a>>>16),2246822507)^m(b^(b>>>13),3266489909);b=m(b^(b>>>16),2246822507)^m(a^(a>>>13),3266489909);return 4294967296*(2097151&b)+(a>>>0)};
export const PAGE={raw:null,meet:null};
export function storedForeign(){try{const r=localStorage.getItem(KEY_STATE);return r!=null&&r!==PAGE.raw?r:null}catch(e){return null}}
export function storedRead(){let raw=null;try{raw=localStorage.getItem(KEY_STATE)}catch(e){return{status:'unavailable'}}
 if(raw==null)return{status:'none'};
 try{const o=stateUnpack(raw);if(!o||typeof o!=='object'||Array.isArray(o))throw new Error('forma inattesa');SYS.stored=raw.length;PAGE.raw=raw;return{status:'ok',state:o,raw}}
 catch(e){return{status:'corrupt',raw,err:String(e&&e.message||e)}}}
export function storedQuarantine(raw){const k=KEY_STATE+'.corrupt-'+h53(raw).toString(36);try{if(localStorage.getItem(k)==null)localStorage.setItem(k,raw)}catch(e){}return k}
export const storedKept=r=>{try{return !!r&&localStorage.getItem(r.key)===r.raw}catch(e){return false}};
export function storedSafetyCopy(tag,raw){if(!raw)return;try{localStorage.setItem(KEY_STATE+'.'+tag,raw)}catch(e){}}
export const ZPRE='FSZ1:',ZMIN=1000000,ZGAME=2000;
export const ZC={on:false,map:new Map(),enc:0,dec:0};   
export function statePack(St){
 if(!ZC.on){const plain=JSON.stringify(St);if(plain.length<=ZMIN)return plain;ZC.on=true}
 try{const next=new Map();let tot=0;
  const games=St.games.map(g=>{const j=JSON.stringify(g);tot+=j.length;if(g.cur||j.length<ZGAME)return g;
   let b=ZC.map.get(j);if(!b){const z=zEnc(j);ZC.enc++;if(z==null||zDec(z)!==j)return g;b={fsz:z,h:h53(j)}}
   next.set(j,b);return b});
  ZC.map=next;if(tot<ZMIN/2)ZC.on=false;
  return ZPRE+JSON.stringify(Object.assign({},St,{games}))}
 catch(e){ZC.on=false;return JSON.stringify(St)}}
export function stateUnpack(raw){
 if(raw.slice(0,ZPRE.length)!==ZPRE)return JSON.parse(raw);
 const o=JSON.parse(raw.slice(ZPRE.length));if(!o||typeof o!=='object'||Array.isArray(o))throw new Error('forma inattesa');
 const next=new Map();
 if(Array.isArray(o.games))o.games=o.games.map(b=>{if(!b||typeof b!=='object'||typeof b.fsz!=='string')return b;
  const j=zDec(b.fsz);ZC.dec++;if(j==null||h53(j)!==b.h)throw new Error('partita compressa non valida');next.set(j,{fsz:b.fsz,h:b.h});return JSON.parse(j)});
 ZC.map=next;ZC.on=true;return o}
export const SPACECAP=2500000,SPACEWARN=70;
export const spacePct=()=>Math.round((SYS.stored||0)/SPACECAP*100);
export const SV={fails:0,retries:0,since:0,err:'',tm:0,okAt:0,hook:null},SV_MAXRETRY=3;
const svErrTxt=e=>{const n=String(e&&e.name||'Errore'),m=String(e&&e.message||'');return(/quota/i.test(n+m)?'memoria piena':n)+(m&&!/quota/i.test(n+m)?': '+m.slice(0,100):'')};
const svRetry=()=>{if(SV.tm||SV.retries>=SV_MAXRETRY)return;
 SV.tm=setTimeout(()=>{SV.tm=0;SV.retries++;persistLocal(true);if(SV.hook)SV.hook('retry')},1500*Math.pow(2,SV.retries))};   
export function persistLocal(verify){if(SYS.SAVELOCK)return false;
 if(PAGE.meet){const other=storedForeign();if(other!=null&&PAGE.meet(other)===false)return false}
 let ok=false;
 try{const v=statePack(S);localStorage.setItem(KEY_STATE,v);if((verify||SV.fails)&&localStorage.getItem(KEY_STATE)!==v)throw new Error('verifica non riuscita: il testo letto è diverso');SYS.stored=v.length;PAGE.raw=v;ok=true}
 catch(e){SV.err=svErrTxt(e)}
 const was=SYS.localOk;SYS.localOk=ok;
 if(ok){if(SV.fails||SV.tm){clearTimeout(SV.tm);SV.tm=0;SV.fails=0;SV.retries=0;SV.since=0;SV.err='';if(was===false&&SV.hook)SV.hook('recovered')}SV.okAt=Date.now()}
 else{if(!SV.fails)SV.since=Date.now();SV.fails++;svRetry();if(SV.hook&&SV.fails===1)SV.hook('fail')}
 return ok}
export const META={lb:0};   
function metaRead(){try{const o=JSON.parse(localStorage.getItem(KEY_META)||'null');if(o&&typeof o==='object'&&typeof o.lb==='number'&&isFinite(o.lb))META.lb=o.lb}catch(e){}}
export function metaWrite(){try{localStorage.setItem(KEY_META,JSON.stringify({lb:META.lb}))}catch(e){}}

export function init02a(){
metaRead();
}
