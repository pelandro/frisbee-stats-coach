/* ---- PWA: service worker per l'uso senza rete (solo su https o localhost) ---- */
/* APPVER (versione dell'app installata: i primi 8 caratteri del nome della copia in memoria) è dichiarata in 34-persistenza-cloud.js, perché la card Salvataggio può disegnarsi prima di questo file */
import {SYS} from './00a-stato.js';


/* istruzioni di avvio di questo file: eseguite da js/main.js dopo il caricamento di tutti i moduli, nell'ordine degli script originali */
export function init41(){
if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1')){
  addEventListener('load',()=>{navigator.serviceWorker.register('sw.js').then(reg=>{
   /* ogni volta che l'app torna in primo piano si controlla se c'è una versione nuova: così è già scaricata alla riapertura successiva */
   document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')reg.update().catch(()=>{})})}).catch(()=>{})});
  try{caches.keys().then(k=>{const v=k.find(x=>x.indexOf('fsc-')===0);if(v)SYS.APPVER=v.slice(4,12)}).catch(()=>{})}catch(e){}
  /* numero progressivo della versione (scritto dalla pubblicazione in build.json, precaricato: c'è anche senza rete) */
  try{fetch('build.json').then(r=>r.ok?r.json():null).then(j=>{if(j&&Number.isInteger(j.n)&&j.n>0&&j.n<1e6)SYS.BUILD=String(j.n)}).catch(()=>{})}catch(e){}}
}
