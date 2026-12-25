import {UI} from './00a-stato.js';
import {esc} from './01-util.js';
import {svgI} from './30-icone-navigazione.js';

export function toastHide(){const t=document.getElementById('toast');if(!t)return;clearTimeout(t._h);clearTimeout(t._h2);t.classList.remove('in');t._h2=setTimeout(()=>{t.style.display='none'},320)}
function toastPlace(t){const h=document.querySelector('#app .hdr'),top=h?Math.round(h.getBoundingClientRect().bottom+8):(t.style.top='calc(env(safe-area-inset-top,0px) + 10px)',t.offsetTop),H=t.offsetHeight,W=t.offsetWidth,x=(innerWidth-W)/2;
 const B=[...document.querySelectorAll('#app button,#app input,#app textarea,#app select')].map(e=>e.getBoundingClientRect()).filter(r=>r.width&&r.height&&r.right>x&&r.left<x+W&&r.bottom>top&&r.top<top+72+H);
 let y=0;while(y<=72&&B.some(r=>r.bottom>top+y&&r.top<top+y+H))y+=4;
 t.style.top=top+(y<=72?y:0)+'px'}
export const toastFit=()=>{const t=document.getElementById('toast');if(t&&t.classList.contains('in'))toastPlace(t)};
export function toast(m,o){o=o||{};let t=document.getElementById('toast');
 if(!t){t=document.createElement('div');t.id='toast';t.style.cssText='position:fixed;z-index:50';t.setAttribute('role','status');t.setAttribute('aria-live','polite');document.body.appendChild(t);
  t.addEventListener('click',e=>{if(!e.target.closest('button'))toastHide()});   
  t.addEventListener('pointerdown',()=>clearTimeout(t._h));['pointerup','pointercancel'].forEach(n=>t.addEventListener(n,()=>{if(t.classList.contains('in')&&t.classList.contains('und')){clearTimeout(t._h);t._h=setTimeout(toastHide,t._ms||5000)}}))}
 clearTimeout(t._h);clearTimeout(t._h2);UI.TOASTUNDO=o.undo||null;
 t.classList.toggle('why',!!o.why);t.classList.toggle('und',!!o.undo);t.classList.toggle('err',!!o.err);t.setAttribute('role',o.err?'alert':'status');t.setAttribute('aria-live',o.err?'assertive':'polite');   
 t.innerHTML=(o.why||o.err?svgI('info'):'')+'<span class="tt">'+esc(m)+'</span>'+(o.undo?'<i class="tsep"></i><button class="tund" data-a="tundo">'+(o.label||'Annulla')+'</button>':'');
 const was=t.style.display==='flex'&&t.classList.contains('in');t.style.display='flex';toastPlace(t);if(!was)void t.offsetWidth;
 requestAnimationFrame(()=>{toastPlace(t);t.classList.add('in')});   
 const ms=o.undo?5000:o.why?2400:o.err?5000:3600;t._ms=ms;t._h=setTimeout(toastHide,ms)}
