/* ---- Schermo sempre acceso mentre una partita è aperta (Screen Wake Lock API) ----
   Durante una meta il telefono resta fermo per minuti: senza questo l'iPhone si blocca e per segnare un goal servono sblocco e Face ID.
   Si tiene acceso solo con una partita NON finita aperta; si lascia andare tornando alle Partite o a partita finita. Spento da Impostazioni → Modalità campo
   (S.nwk = true, solo su questo dispositivo). Il blocco lo toglie il sistema quando la pagina va in secondo piano: al ritorno lo si richiede (visibilitychange).
   Senza supporto (browser vecchi) o con il permesso negato (batteria scarica) non succede nulla e non c'è nessun errore da mostrare. */
import {S} from './00a-stato.js';
import {G} from './05-helper-partita.js';
let SENT=null,WANT=false;
export const wlWanted=()=>{if(S.nwk||!S.gid)return false;const g=G();return !!g&&!g.tend};
export async function wlSync(){
 const w=wlWanted();if(w===WANT&&(!w||SENT))return;WANT=w;
 if(w){if(!navigator.wakeLock||SENT)return;try{const s=await navigator.wakeLock.request('screen');if(!WANT){s.release().catch(()=>{});return}SENT=s;s.addEventListener('release',()=>{if(SENT===s)SENT=null})}catch(e){SENT=null}}
 else if(SENT){const s=SENT;SENT=null;try{await s.release()}catch(e){}}}
export const wlActive=()=>!!SENT;
export function init31c(){document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')wlSync()})}
