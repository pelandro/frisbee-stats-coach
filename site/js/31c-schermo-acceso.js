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
