/* ---- archivio dei dati: chiavi, versione dello schema, lettura protetta ----
   Regola d'oro: un archivio che non si riesce a leggere NON viene mai sovrascritto: si mette da parte e si chiede all'utente cosa fare. */
import {S, SYS, UI} from './00a-stato.js';
import {zDec, zEnc} from './02c-archivio-compresso.js';

export const KEY_STATE='ult-stats2',KEY_LEGACY='ult-stats',KEY_META='ult-meta';
export const SCHEMA=3;  /* versione dello schema dei dati. 1: senza `tmv` · 2: con `tmv` (timeout per squadra) · 3: con `schema` (questa versione) */
   /* SAVELOCK: finché non si decide cosa fare dell'archivio illeggibile non si scrive · SHEET: pannello aperto {k,lock?,...} · BOOTST: esito della lettura all'avvio */
export const SHEETKEEP=['rcvno','rcvraw','sybk','fld','svretry','updchk','noop','bkdl'];            /* azioni che gestiscono da sole il pannello (le altre lo chiudono) */
export const sheetClosable=()=>!!UI.SHEET&&!UI.SHEET.lock;   /* i pannelli con lock chiedono una scelta: non si chiudono toccando fuori */
/* hash veloce non crittografico (cyrb53): controllo di integrità e identificativi, non sicurezza */
/* m e n locali: l'app iPhone esegue il codice senza compilazione veloce (JIT) e qui si passa su milioni di caratteri a ogni copia automatica */
export const h53=(s,seed=0)=>{const m=Math.imul,n=s.length;let a=0xdeadbeef^seed,b=0x41c6ce57^seed;for(let i=0,c;i<n;i++){c=s.charCodeAt(i);a=m(a^c,2654435761);b=m(b^c,1597334677)}
 a=m(a^(a>>>16),2246822507)^m(b^(b>>>13),3266489909);b=m(b^(b>>>16),2246822507)^m(a^(a>>>13),3266489909);return 4294967296*(2097151&b)+(a>>>0)};
/* PIÙ SCHEDE APERTE sullo stesso sito: ognuna tiene i dati in memoria e, salvando, riscrive tutto l'archivio. PAGE.raw = il testo che questa scheda sa essere nell'archivio (letto o scritto da lei):
   se lì c'è altro, l'ha scritto un'altra scheda e non si copre. PAGE.meet(testo) = che cosa fare (lo imposta 34e-altre-schede.js); risponde false se non si deve scrivere. */
export const PAGE={raw:null,meet:null};
export function storedForeign(){try{const r=localStorage.getItem(KEY_STATE);return r!=null&&r!==PAGE.raw?r:null}catch(e){return null}}
export function storedRead(){let raw=null;try{raw=localStorage.getItem(KEY_STATE)}catch(e){return{status:'unavailable'}}
 if(raw==null)return{status:'none'};
 try{const o=stateUnpack(raw);if(!o||typeof o!=='object'||Array.isArray(o))throw new Error('forma inattesa');SYS.stored=raw.length;PAGE.raw=raw;return{status:'ok',state:o,raw}}
 catch(e){return{status:'corrupt',raw,err:String(e&&e.message||e)}}}
/* copia del valore illeggibile sotto una chiave che dipende dal contenuto: ripetere l'operazione non crea duplicati.
   Con la memoria quasi piena la copia può non riuscire: storedKept dice se c'è davvero (senza, l'originale non si sostituisce) */
export function storedQuarantine(raw){const k=KEY_STATE+'.corrupt-'+h53(raw).toString(36);try{if(localStorage.getItem(k)==null)localStorage.setItem(k,raw)}catch(e){}return k}
export const storedKept=r=>{try{return !!r&&localStorage.getItem(r.key)===r.raw}catch(e){return false}};
/* una sola copia per etichetta (sovrascritta): ultima copia prima di una migrazione, di un'importazione, ecc. */
export function storedSafetyCopy(tag,raw){if(!raw)return;try{localStorage.setItem(KEY_STATE+'.'+tag,raw)}catch(e){}}
/* ---- formato dell'archivio principale ----
   Fino a ZMIN caratteri è JSON in chiaro, identico a sempre. Oltre, le partite SENZA UNA META IN CORSO si salvano compresse (circa 7 volte più corte) dentro lo stesso JSON,
   con il prefisso «FSZ1:»: così il limite di circa 5 MB del localStorage non si raggiunge con tante partite avanzate. Una partita con una meta in corso resta in chiaro
   (cambia a ogni tocco; a fine meta si comprime). Ogni blocco compresso porta l'impronta del testo originale e viene riletto subito dopo la compressione: se qualcosa non torna,
   quella partita resta in chiaro. Il prefisso rende il valore NON leggibile come JSON: una versione precedente dell'app lo tratterebbe come «dati illeggibili»,
   lo metterebbe da parte e non lo sovrascriverebbe (la seconda copia in IndexedDB resta in chiaro). */
export const ZPRE='FSZ1:',ZMIN=1000000,ZGAME=2000;
export const ZC={on:false,map:new Map(),enc:0,dec:0};   /* on: l'ultimo salvataggio era compresso · map: testo della partita → blocco compresso già pronto (le partite non modificate non si ricomprimono) · enc/dec: contatori per i test */
export function statePack(St){
 if(!ZC.on){const plain=JSON.stringify(St);if(plain.length<=ZMIN)return plain;ZC.on=true}
 try{const next=new Map();let tot=0;
  const games=St.games.map(g=>{const j=JSON.stringify(g);tot+=j.length;if(g.cur||j.length<ZGAME)return g;
   let b=ZC.map.get(j);if(!b){const z=zEnc(j);ZC.enc++;if(z==null||zDec(z)!==j)return g;b={fsz:z,h:h53(j)}}
   next.set(j,b);return b});
  ZC.map=next;if(tot<ZMIN/2)ZC.on=false;
  return ZPRE+JSON.stringify(Object.assign({},St,{games}))}
 catch(e){ZC.on=false;return JSON.stringify(St)}}
/* il contrario: testo salvato (in chiaro o compresso) → oggetto; qualunque difetto → eccezione (l'archivio risulta «illeggibile» e non si sovrascrive) */
export function stateUnpack(raw){
 if(raw.slice(0,ZPRE.length)!==ZPRE)return JSON.parse(raw);
 const o=JSON.parse(raw.slice(ZPRE.length));if(!o||typeof o!=='object'||Array.isArray(o))throw new Error('forma inattesa');
 const next=new Map();
 if(Array.isArray(o.games))o.games=o.games.map(b=>{if(!b||typeof b!=='object'||typeof b.fsz!=='string')return b;
  const j=zDec(b.fsz);ZC.dec++;if(j==null||h53(j)!==b.h)throw new Error('partita compressa non valida');next.set(j,{fsz:b.fsz,h:b.h});return JSON.parse(j)});
 ZC.map=next;ZC.on=true;return o}
/* scrive tutto lo stato sul dispositivo, tranne se l'archivio precedente era illeggibile e non si è ancora deciso cosa farne */
/* spazio: il localStorage regge circa 5 MB per sito (su Safari forse 2,5 milioni di caratteri): per prudenza si ragiona su quest'ultimo valore. Sopra il 70 % compare l'invito a esportare e archiviare le stagioni vecchie. */
export const SPACECAP=2500000,SPACEWARN=70;
export const spacePct=()=>Math.round((SYS.stored||0)/SPACECAP*100);
/* ESITO DEL SALVATAGGIO LOCALE (usato da persistLocal e dal banner/foglio «Salvataggio»).
   SV.fails = errori di fila · SV.retries = nuovi tentativi già fatti · SV.since = quando è cominciato l'errore · SV.err = motivo (testo breve) · SV.hook(evento) = chi ridisegna (impostato da 33).
   Durante la registrazione non si dice nulla finché un nuovo tentativo può ancora andare a buon fine (errore temporaneo): se il problema dura, vedi svLevel in 02b. */
export const SV={fails:0,retries:0,since:0,err:'',tm:0,okAt:0,hook:null},SV_MAXRETRY=3;
const svErrTxt=e=>{const n=String(e&&e.name||'Errore'),m=String(e&&e.message||'');return(/quota/i.test(n+m)?'memoria piena (QuotaExceededError)':n)+(m&&!/quota/i.test(n+m)?': '+m.slice(0,100):'')};
const svRetry=()=>{if(SV.tm||SV.retries>=SV_MAXRETRY)return;
 SV.tm=setTimeout(()=>{SV.tm=0;SV.retries++;persistLocal(true);if(SV.hook)SV.hook('retry')},1500*Math.pow(2,SV.retries))};   /* dopo 1,5 s, 3 s, 6 s */
/* verify = dopo la scrittura si rilegge: il successo si dichiara solo se il testo salvato è proprio quello (Riprova, Salva ora, primo salvataggio dopo un errore) */
export function persistLocal(verify){if(SYS.SAVELOCK)return false;
 if(PAGE.meet){const other=storedForeign();if(other!=null&&PAGE.meet(other)===false)return false}
 let ok=false;
 try{const v=statePack(S);localStorage.setItem(KEY_STATE,v);if((verify||SV.fails)&&localStorage.getItem(KEY_STATE)!==v)throw new Error('verifica non riuscita: il testo letto è diverso');SYS.stored=v.length;PAGE.raw=v;ok=true}
 catch(e){SV.err=svErrTxt(e)}
 const was=SYS.localOk;SYS.localOk=ok;
 if(ok){if(SV.fails||SV.tm){clearTimeout(SV.tm);SV.tm=0;SV.fails=0;SV.retries=0;SV.since=0;SV.err='';if(was===false&&SV.hook)SV.hook('recovered')}SV.okAt=Date.now()}
 else{if(!SV.fails)SV.since=Date.now();SV.fails++;svRetry();if(SV.hook&&SV.fails===1)SV.hook('fail')}
 return ok}
/* informazioni sul dispositivo (non fanno parte dei dati): per ora la data dell'ultimo backup scaricato */
export const META={lb:0,fold:{}};   /* lb = ultimo backup scaricato; fold = sezioni di «Dettagli» aperte (true) o chiuse (false): solo preferenze di questo telefono, non fanno parte dei dati né dei backup */
function metaRead(){try{const o=JSON.parse(localStorage.getItem(KEY_META)||'null');if(o&&typeof o==='object'){if(typeof o.lb==='number'&&isFinite(o.lb))META.lb=o.lb;if(o.fold&&typeof o.fold==='object')Object.keys(o.fold).forEach(k=>{if(typeof o.fold[k]==='boolean'&&/^\w{1,12}$/.test(k))META.fold[k]=o.fold[k]})}}catch(e){}}
export function metaWrite(){try{localStorage.setItem(KEY_META,JSON.stringify({lb:META.lb,fold:META.fold}))}catch(e){}}

/* istruzioni di avvio di questo file: eseguite da js/main.js dopo il caricamento di tutti i moduli, nell'ordine degli script originali */
export function init02a(){
metaRead();
}
