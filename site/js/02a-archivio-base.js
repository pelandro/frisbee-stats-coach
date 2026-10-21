/* ---- archivio dei dati: chiavi, versione dello schema, lettura protetta ----
   Regola d'oro: un archivio che non si riesce a leggere NON viene mai sovrascritto: si mette da parte e si chiede all'utente cosa fare. */
const KEY_STATE='ult-stats2',KEY_LEGACY='ult-stats',KEY_META='ult-meta';
const SCHEMA=3;  /* versione dello schema dei dati. 1: senza `tmv` · 2: con `tmv` (timeout per squadra) · 3: con `schema` (questa versione) */
let SAVELOCK=false,RECOVER=null,SHEET=null,BOOTST='none';   /* SAVELOCK: finché non si decide cosa fare dell'archivio illeggibile non si scrive · SHEET: pannello aperto {k,lock?,...} · BOOTST: esito della lettura all'avvio */
const SHEETKEEP=['rcvno','rcvraw','sybk'];            /* azioni che gestiscono da sole il pannello (le altre lo chiudono) */
const sheetClosable=()=>!!SHEET&&!SHEET.lock;   /* i pannelli con lock chiedono una scelta: non si chiudono toccando fuori */
/* hash veloce non crittografico (cyrb53): controllo di integrità e identificativi, non sicurezza */
const h53=(s,seed=0)=>{let a=0xdeadbeef^seed,b=0x41c6ce57^seed;for(let i=0,c;i<s.length;i++){c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}
 a=Math.imul(a^(a>>>16),2246822507)^Math.imul(b^(b>>>13),3266489909);b=Math.imul(b^(b>>>16),2246822507)^Math.imul(a^(a>>>13),3266489909);return 4294967296*(2097151&b)+(a>>>0)};
function storedRead(){let raw=null;try{raw=localStorage.getItem(KEY_STATE)}catch(e){return{status:'unavailable'}}
 if(raw==null)return{status:'none'};
 try{const o=JSON.parse(raw);if(!o||typeof o!=='object'||Array.isArray(o))throw new Error('forma inattesa');return{status:'ok',state:o,raw}}
 catch(e){return{status:'corrupt',raw,err:String(e&&e.message||e)}}}
/* copia del valore illeggibile sotto una chiave che dipende dal contenuto: ripetere l'operazione non crea duplicati */
function storedQuarantine(raw){const k=KEY_STATE+'.corrupt-'+h53(raw).toString(36);try{if(localStorage.getItem(k)==null)localStorage.setItem(k,raw)}catch(e){}return k}
/* una sola copia per etichetta (sovrascritta): ultima copia prima di una migrazione, di un'importazione, ecc. */
function storedSafetyCopy(tag,raw){if(!raw)return;try{localStorage.setItem(KEY_STATE+'.'+tag,raw)}catch(e){}}
/* scrive tutto lo stato sul dispositivo, tranne se l'archivio precedente era illeggibile e non si è ancora deciso cosa farne */
function persistLocal(){if(SAVELOCK)return false;try{localStorage.setItem(KEY_STATE,JSON.stringify(S));localOk=true}catch(e){localOk=false}return localOk}
/* informazioni sul dispositivo (non fanno parte dei dati): per ora la data dell'ultimo backup scaricato */
const META={lb:0};
function metaRead(){try{const o=JSON.parse(localStorage.getItem(KEY_META)||'null');if(o&&typeof o==='object'&&typeof o.lb==='number'&&isFinite(o.lb))META.lb=o.lb}catch(e){}}
function metaWrite(){try{localStorage.setItem(KEY_META,JSON.stringify({lb:META.lb}))}catch(e){}}
metaRead();
