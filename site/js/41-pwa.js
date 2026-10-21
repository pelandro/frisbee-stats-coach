/* ---- PWA: service worker per l'uso senza rete (solo su https o localhost) ---- */
if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1')){
  addEventListener('load',()=>{navigator.serviceWorker.register('sw.js').catch(()=>{})})}
