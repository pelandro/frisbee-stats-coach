import {S, UI} from './00a-stato.js';
import {MV, SPR} from './02-molle-ios.js';
import {G, last} from './05-helper-partita.js';
import {score} from './06-regole-partita.js';
import {LSC} from './30-icone-navigazione.js';
let TAP=null,STARTOK=null;
/* riscontro visivo + aptico quando si registra un evento */
let HPT=null;
const FXC={goal:'22,160,104',to:'245,158,11',def:'59,130,246',them:'239,68,68',pull:'22,160,104',inj:'142,142,147',tmo:'94,92,230',undo:'142,142,147'};
export function fxN(g){if(!g||S.tab!=='game'||UI.ED!==null||UI.PLY||g.tend)return null;return{e:(g.cur?g.cur.events.length:0)+g.points.reduce((s,p)=>s+p.events.length,0),t:g.tos.length}}
export function haptic(n){try{if(navigator.vibrate){navigator.vibrate(n>1?[14,60,14]:14);return}
 if(!HPT){const l=document.createElement('label'),i=document.createElement('input');i.type='checkbox';i.setAttribute('switch','');i.tabIndex=-1;l.setAttribute('aria-hidden','true');l.style.cssText='position:fixed;left:-40px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden';l.appendChild(i);document.body.appendChild(l);HPT=l}
 HPT.click();if(n>1)setTimeout(()=>{try{HPT.click()}catch(e){}},110)}catch(e){}}
export function fxAfter(f0){if(!f0)return;const g=S.gid&&G(),f1=fxN(g);if(!f1)return;let k=null,v=null;
 if(f1.t>f0.t){k='tmo';v=g.tos[g.tos.length-1].team}
 else if(f1.e>f0.e){const e=g.cur&&g.cur.events.length?last(g.cur):g.points.length?last(g.points[g.points.length-1]):null;if(e)k={goal:'goal',to:'to',opp:'to',def:'def',them:'them',pull:'pull',inj:'inj'}[e.t]||null}
 else if(f1.e<f0.e||f1.t<f0.t)k='undo';   /* Annulla: un anello grigio sul tasto e la targhetta del possesso, come per gli altri eventi */
 if(!k)return;
 const rgb=FXC[k],strong=k==='goal'||k==='them';
 let el=null;try{el=document.querySelector('#app [data-a="'+k+'"]'+(k==='tmo'?'[data-v="'+v+'"]':''))}catch(e){}
 haptic(strong?2:1);
 /* niente onde a tutto schermo: un anello breve sul tasto toccato; il cambio di possesso si vede sulla targhetta «Disco nostro / avversario» */
 if(el&&!RM())el.animate([{boxShadow:`0 0 0 0 rgba(${rgb},.5)`},{boxShadow:`0 0 0 12px rgba(${rgb},0)`}],{duration:MV.fx,easing:'ease-out'});
 if(!RM()&&(k==='to'||k==='def'||k==='opp'||k==='goal'||k==='them'||k==='undo')){const pl=document.querySelector('#app .pch .pill');if(pl)pl.animate([{transform:'scale(1.22)',boxShadow:`0 0 0 0 rgba(${rgb},.6)`},{transform:'none',boxShadow:`0 0 0 10px rgba(${rgb},0)`}],{duration:MV.base,easing:'cubic-bezier(.2,.8,.3,1)'})}
 if(!RM()){const nw=k==='goal'||k==='them'?document.querySelector('#app .recaps .rc'):k==='tmo'?null:document.querySelector('#app .lvC .pt:last-child');
  if(nw)nw.animate([{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'none'}],{duration:MV.base,easing:'cubic-bezier(.2,.8,.3,1)'})}
}
/* movimento ridotto: impostazione del sistema oppure «Riduci trasparenze e animazioni» (modalità campo) */
export const RM=()=>!!S.fxr||!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
export function gelMove(el,x0,w0,x1,w1,u){u=u||'px';const r=x1>x0,a0=x0,b0=x0+w0,a1=x1,b1=x1+w1,am=r?a0+(a1-a0)*.32:a0+(a1-a0)*.86,bm=r?b0+(b1-b0)*.86:b0+(b1-b0)*.32;
 try{return el.animate([{left:a0+u,width:w0+u,transform:'scale(1,1)'},{left:am+u,width:Math.max(0,bm-am)+u,transform:'scale(1,.88)',offset:.38},{left:a1+u,width:w1+u,transform:'scale(1,1)'}],{duration:Math.max(460,SPR.gelD),easing:SPR.gel})}catch(e){return null}}
export function numFx(el,from,to){if(!el)return;if(RM()){el.classList.add('bump');return}if(getComputedStyle(el).position==='static')el.style.position='relative';
 el.innerHTML=`<span class="nv">${to}</span><span class="ng" aria-hidden="true">${from}</span>`;const nv=el.firstChild,ng=el.lastChild,d=to>from?1:-1;
 nv.animate([{transform:`translateY(${45*d}%) scale(.88)`,opacity:0},{transform:'none',opacity:1}],{duration:MV.base,easing:'cubic-bezier(.2,.8,.3,1)'});
 const a=ng.animate([{transform:'none',opacity:1,filter:'blur(0px)'},{transform:`translateY(${-45*d}%) scale(.88)`,opacity:0}],{duration:MV.fast,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards'});a.onfinish=()=>ng.remove()}
const tapSel=b=>'[data-a="'+b.dataset.a+'"]'+(b.dataset.v!=null?'[data-v="'+CSS.escape(b.dataset.v)+'"]':'')+(b.dataset.r!=null?'[data-r="'+CSS.escape(b.dataset.r)+'"]':'');
export function preTap(b){TAP=null;if(!b||!b.dataset||!b.closest('#app'))return;const t={sel:tapSel(b)},grp=b.parentElement;
 if(grp&&grp.matches('.segc,.seg,.seg2')){const on=grp.querySelector(':scope>.on'),gr=grp.getBoundingClientRect();if(on){const r=on.getBoundingClientRect();t.seg={x:r.left-gr.left,w:r.width}}}
 TAP=t}
function postTap(app){const t=TAP;TAP=null;if(!t||RM())return;let el;try{el=app.querySelector(t.sel)}catch(e){return}if(!el)return;
 const grp=el.parentElement;
 if(t.seg&&grp&&grp.matches('.segc,.seg,.seg2')&&el.classList.contains('on')){const gr=grp.getBoundingClientRect(),r=el.getBoundingClientRect(),nx=r.left-gr.left;
  if(Math.abs(nx-t.seg.x)>2){const cs=getComputedStyle(el),th=document.createElement('i');th.className='segth';th.style.cssText=`top:${r.top-gr.top}px;height:${r.height}px;left:${nx}px;width:${r.width}px;border-radius:${cs.borderRadius}`;
   grp.classList.add('segfx');grp.appendChild(th);
   const an=gelMove(th,t.seg.x,t.seg.w,nx,r.width,'px')||{};
   const done=()=>{th.remove();grp.classList.remove('segfx')};an.onfinish=done;an.oncancel=done;setTimeout(done,Math.max(460,SPR.gelD)+120);return}}
 if(el.matches('.ptile,.chip,.grid>button,.seg2>button,.li,.pl button,[data-a=exct]'))el.animate([{transform:'scale(.95)'},{transform:'scale(1)'}],{duration:MV.fast,easing:'ease-out'})}
function countUp(app){if(RM())return;app.querySelectorAll('.kv b').forEach(b=>{const m=/^(\d+)(%?)$/.exec(b.textContent.trim());if(!m)return;const to=+m[1],suf=m[2];if(to<2)return;const t0=performance.now(),D=350;
 const st=n=>{const k=Math.min(1,(n-t0)/D),e=1-Math.pow(1-k,3);b.textContent=Math.round(to*e)+suf;if(k<1&&b.isConnected)requestAnimationFrame(st)};b.textContent='0'+suf;requestAnimationFrame(st)})}
export function animUi(app,g){
 postTap(app);
 if(UI.ENTNEW){UI.ENTNEW=false;countUp(app)}
 const sb=app.querySelector('[data-a=start]');if(sb){const ok=!sb.classList.contains('off');if(ok&&STARTOK===false&&!RM())sb.classList.add('ready');STARTOK=ok}else STARTOK=null;
 if(UI.OPA){const b=app.querySelector('[data-a="open"][data-v="'+UI.OPA+'"],[data-a="'+UI.OPA+'"]');if(b){let n=b.nextElementSibling;if(!n&&b.parentElement)n=b.parentElement.nextElementSibling;while(n){n.classList.add('drop');n=n.nextElementSibling}}UI.OPA=null}
 if(g){const sc=score(g),pv=LSC[g.id],sp=app.querySelectorAll('.hscore>span');if(pv&&sp.length===2)[0,1].forEach(i=>{if(sc[i]!==pv[i])numFx(sp[i],pv[i],sc[i])});LSC[g.id]=sc}}
