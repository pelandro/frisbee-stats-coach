/* ---- PWA: service worker per l'uso senza rete (solo su https o localhost) ---- */
/* APPVER (versione dell'app installata: i primi 8 caratteri del nome della copia in memoria) è dichiarata in 34-persistenza-cloud.js, perché la card Salvataggio può disegnarsi prima di questo file */
import {S, SYS} from './00a-stato.js';
import {G} from './05-helper-partita.js';
import {render} from './32-render.js';

/* AGGIORNAMENTO DELL'APP. Una versione nuova si scarica da sola in secondo piano e prende il posto della vecchia SENZA ricaricare la pagina aperta: una meta in corso non viene mai interrotta.
   updCheck (tasto «Aggiorna l'app») controlla se ce n'è una e dice com'è andata (SYS.upd); updGo ricarica la pagina, ma non durante una meta in corso. */
const fscKey=async()=>{try{return(await caches.keys()).find(x=>x.indexOf('fsc-')===0)||''}catch(e){return''}};
export async function updCheck(){
 if(!('serviceWorker' in navigator)){SYS.upd='err';render();return SYS.upd}
 SYS.upd='checking';render();
 try{
  const reg=await navigator.serviceWorker.getRegistration();if(!reg){SYS.upd='err';render();return SYS.upd}
  const before=await fscKey();await reg.update();
  for(let i=0;i<24&&SYS.upd==='checking';i++){   /* fino a 12 s per scaricare e attivare la versione nuova */
   const now=await fscKey();if(now&&now!==before){SYS.upd='ready';break}
   if(!reg.installing&&!reg.waiting&&i>=2)break;await new Promise(r=>setTimeout(r,500))}
  if(SYS.upd==='checking')SYS.upd='none'}
 catch(e){SYS.upd='err'}
 render();return SYS.upd}
/* ricarica per applicare la versione nuova; mai durante una meta in corso (si finisce la meta e si ricarica: i dati sono comunque salvati a ogni tocco) */
export function updGo(){const g=S.gid?G():null;
 if(g&&g.cur&&!g.tend)return false;
 location.reload();return true}


/* istruzioni di avvio di questo file: eseguite da js/main.js dopo il caricamento di tutti i moduli, nell'ordine degli script originali */
export function init41(){
/* una versione nuova diventa attiva (controllerchange) mentre l'app è aperta: lo si segnala con un avviso discreto, senza ricaricare */
try{if('serviceWorker' in navigator){const had=!!navigator.serviceWorker.controller;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had){SYS.upd='ready';try{render()}catch(e){}}})}}catch(e){}
if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1')){
  addEventListener('load',()=>{navigator.serviceWorker.register('sw.js').then(reg=>{
   /* ogni volta che l'app torna in primo piano si controlla se c'è una versione nuova: così è già scaricata alla riapertura successiva */
   document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')reg.update().catch(()=>{})})}).catch(()=>{})});
  try{caches.keys().then(k=>{const v=k.find(x=>x.indexOf('fsc-')===0);if(v)SYS.APPVER=v.slice(4,12)}).catch(()=>{})}catch(e){}
  /* numero progressivo della versione (scritto dalla pubblicazione in build.json, precaricato: c'è anche senza rete) */
  try{fetch('build.json').then(r=>r.ok?r.json():null).then(j=>{if(j&&Number.isInteger(j.n)&&j.n>0&&j.n<1e6)SYS.BUILD=String(j.n)}).catch(()=>{})}catch(e){}}
}
