import {UI} from './00a-stato.js';
import {gelMove, haptic, RM} from './31-effetti.js';
/* ---- barra delle schede: premi e trascina (come la barra di iOS 26) ----
   Tenendo il dito su una scheda il «vetro» si solleva (lente) e segue il dito; al rilascio l'app va alla scheda sotto il dito.
   Il tocco semplice non cambia: lo gestisce il click di sempre (33-gestore-click.js). Grafica: .tbdrag in css/05-liquid-glass.css. */
const SOGLIA=8;   /* px di spostamento oltre i quali un tocco diventa trascinamento */
let D=null,SUP=0;   /* D: gesto in corso · SUP: fino a quando ignorare il click che il browser manda dopo un trascinamento */
const geo=()=>{const tb=document.querySelector('#tabs .tb'),p=document.getElementById('tpill'),bs=tb?[...tb.children].filter(b=>b.tagName==='BUTTON'):[];if(!tb||!p||!bs.length)return null;const r=tb.getBoundingClientRect();return{p,bs,x0:r.left,w:r.width,n:bs.length,pw:r.width/bs.length}};
const idx=(g,x)=>Math.max(0,Math.min(g.n-1,Math.floor((x-g.x0)/g.pw)));
const cur=g=>g.bs.findIndex(b=>b.classList.contains('act'));
function follow(g,x){const c=Math.max(g.pw/2,Math.min(g.w-g.pw/2,x-g.x0)),k=Math.min(.16,Math.abs(D.v)/9000);   /* il vetro si allunga con la velocità */
 D.pl=(c-g.pw/2)/g.w*100;g.p.style.left=D.pl+'%';g.p.style.transform=RM()?'':`scale(${(1.16+k).toFixed(3)},${(1.22-k*.7).toFixed(3)})`;
 const i=idx(g,x);g.bs.forEach((b,j)=>b.classList.toggle('hv',j===i));if(i!==D.i){if(D.i>=0)haptic(1);D.i=i}}
function down(e){if(D||!e.isPrimary||(e.pointerType==='mouse'&&e.button!==0))return;if(!e.target.closest||!e.target.closest('#tabs .tb>button'))return;
 D={id:e.pointerId,x:e.clientX,px:e.clientX,pt:performance.now(),v:0,i:-1,pl:0,drag:false}}
function move(e){if(!D||e.pointerId!==D.id)return;const g=geo();if(!g)return;
 if(!D.drag){if(Math.abs(e.clientX-D.x)<SOGLIA)return;D.drag=true;try{document.getElementById('tabs').setPointerCapture(e.pointerId)}catch(err){}
  document.getElementById('tabs').classList.add('tbdrag');g.p.getAnimations().forEach(a=>a.cancel())}
 const t=performance.now();D.v=D.v*.6+(e.clientX-D.px)/Math.max(1,t-D.pt)*400;D.px=e.clientX;D.pt=t;
 if(e.cancelable)e.preventDefault();follow(g,e.clientX)}
function end(e){if(!D||e.pointerId!==D.id)return;const d=D;D=null;if(!d.drag)return;   /* senza trascinamento è un tocco: ci pensa il click */
 const te=document.getElementById('tabs');te.classList.remove('tbdrag');try{te.releasePointerCapture(e.pointerId)}catch(err){}
 const g=geo();if(!g)return;g.bs.forEach(b=>b.classList.remove('hv'));g.p.style.transform='';
 const c=cur(g),to=e.type==='pointerup'?idx(g,e.clientX):c;
 if(to===c){const home=100/g.n*c;g.p.style.left=home+'%';if(!RM())gelMove(g.p,d.pl,100/g.n,home,100/g.n,'%');return}   /* resta dov'era: il vetro torna a posto */
 UI.PILL={k:g.bs.map(b=>b.dataset.v).join(),i:d.pl/(100/g.n)};   /* render() fa scivolare il vetro da dove si trova adesso */
 g.bs[to].click();SUP=performance.now()+500}
const clk=e=>{if(performance.now()<SUP){e.stopPropagation();e.preventDefault()}};   /* il click che segue un trascinamento non deve scegliere un'altra scheda */

/* istruzioni di avvio di questo file: eseguite da js/main.js dopo il caricamento di tutti i moduli, nell'ordine degli script originali */
export function init31a(){const te=document.getElementById('tabs');if(!te)return;
 te.addEventListener('pointerdown',down);te.addEventListener('pointermove',move);te.addEventListener('pointerup',end);te.addEventListener('pointercancel',end);te.addEventListener('click',clk,true)}
