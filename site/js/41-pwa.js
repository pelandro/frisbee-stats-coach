import {S, SYS} from './00a-stato.js';
import {G} from './05-helper-partita.js';
import {render} from './32-render.js';

const fscKey=async()=>{try{return(await caches.keys()).find(x=>x.indexOf('fsc-')===0)||''}catch(e){return''}};
export async function updCheck(){
 if(!('serviceWorker' in navigator)){SYS.upd='err';render();return SYS.upd}
 SYS.upd='checking';render();
 try{
  const reg=await navigator.serviceWorker.getRegistration();if(!reg){SYS.upd='err';render();return SYS.upd}
  const before=await fscKey();await reg.update();
  for(let i=0;i<24&&SYS.upd==='checking';i++){   
   const now=await fscKey();if(now&&now!==before){SYS.upd='ready';break}
   if(!reg.installing&&!reg.waiting&&i>=2)break;await new Promise(r=>setTimeout(r,500))}
  if(SYS.upd==='checking')SYS.upd='none'}
 catch(e){SYS.upd='err'}
 render();return SYS.upd}
export function updGo(){const g=S.gid?G():null;
 if(g&&g.cur&&!g.tend)return false;
 location.reload();return true}


export function init41(){
try{if('serviceWorker' in navigator){const had=!!navigator.serviceWorker.controller;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had){SYS.upd='ready';try{render()}catch(e){}}})}}catch(e){}
if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1')){
  addEventListener('load',()=>{navigator.serviceWorker.register('sw.js').then(reg=>{
   document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')reg.update().catch(()=>{})})}).catch(()=>{})});
  try{caches.keys().then(k=>{const v=k.find(x=>x.indexOf('fsc-')===0);if(v)SYS.APPVER=v.slice(4,12)}).catch(()=>{})}catch(e){}
  try{fetch('build.json').then(r=>r.ok?r.json():null).then(j=>{if(j&&Number.isInteger(j.n)&&j.n>0&&j.n<1e6)SYS.BUILD=String(j.n)}).catch(()=>{})}catch(e){}}
}
