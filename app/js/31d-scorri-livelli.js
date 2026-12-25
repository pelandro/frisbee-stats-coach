import {S,UI} from './00a-stato.js';
import {curLv, LV_NAMES} from './27h-statistiche-livelli.js';
/* ---- Statistiche: uno scorrimento orizzontale del dito cambia livello (Riepilogo ↔ Analisi ↔ Giocatori ↔ Mete) ----
   Serve a usare l'app con una mano: la barra dei livelli sta in alto, il pollice no. Il gesto fa lo stesso di un tocco sul livello
   (click sul bottone, così scorrimento e posizione restano quelli di sempre) e parte solo se è chiaramente orizzontale e veloce;
   non parte da: bordi dello schermo (gesto «indietro» di iOS), campi di testo, grafici, tabelle e liste che scorrono di lato, fogli aperti. */
const MIN=72,MAXY=60,MAXT=700,EDGE=24;
let SWD=null;
/** Direzione dello scorrimento: +1 = livello successivo (dito verso sinistra), −1 = precedente, 0 = non è un cambio di livello. */
export const swipeDir=(dx,dy,dt)=>Math.abs(dx)>=MIN&&Math.abs(dy)<=MAXY&&Math.abs(dy)<=Math.abs(dx)*.5&&dt<=MAXT?(dx<0?1:-1):0;
/** Livello che segue (dir=1) o precede (dir=−1) quello attuale; null ai due estremi. */
export const lvNext=(cur,dir)=>{const i=LV_NAMES.findIndex(([k])=>k===cur)+dir;return i<0||i>=LV_NAMES.length?null:LV_NAMES[i][0]};
const SKIP='input,textarea,select,svg,.swp,.sheet,.modal,#tabs,#nb,#rep,[data-noswipe]';
function scrollsX(t){for(let el=t;el&&el.nodeType===1&&el.id!=='app';el=el.parentElement){const o=getComputedStyle(el).overflowX;if((o==='auto'||o==='scroll')&&el.scrollWidth>el.clientWidth+1)return true}return false}
const onStats=()=>!!S.gid&&S.tab==='stats'&&!!document.querySelector('#app .vbar [data-a=lv]');
export function init31d(){
 document.addEventListener('touchstart',e=>{SWD=null;const t=e.touches[0],tg=e.target;
  if(e.touches.length!==1||!t||!tg||!tg.closest||!onStats()||t.clientX<EDGE||t.clientX>innerWidth-EDGE||tg.closest(SKIP)||scrollsX(tg))return;
  SWD={x:t.clientX,y:t.clientY,t:performance.now()}},{passive:true});
 document.addEventListener('touchmove',e=>{if(SWD&&e.touches.length>1)SWD=null},{passive:true});
 document.addEventListener('touchcancel',()=>{SWD=null},{passive:true});
 document.addEventListener('touchend',e=>{const g=SWD;SWD=null;if(!g||!e.changedTouches.length)return;
  const t=e.changedTouches[0],d=swipeDir(t.clientX-g.x,t.clientY-g.y,performance.now()-g.t);if(!d||UI.MENU)return;
  const k=lvNext(curLv(),d),b=k&&document.querySelector(`#app .vbar [data-a=lv][data-v=${k}]`);if(b)b.click()},{passive:true});
}
