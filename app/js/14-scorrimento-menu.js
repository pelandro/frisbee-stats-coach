/* ---- menu ⋯, righe a scorrimento, modalità Modifica ---- */
const EVN={to:['Turnover',0],goal:['Goal',0],pull:['Pull',0],def:['Difesa',1],inj:['Infortunio',0],opp:['Errore avversario',0],them:['Meta subita',1]};
const SWL=88;
const edmBtn=()=>`<button class="lnk edmb" data-a="edm">${EDM?'Fine':'Modifica'}</button>`;
function swp(sid,a,v,label,aria,inner,extra,ic,cls,card){return `<div class="swp${cls?' '+cls:''}" data-sid="${esc(sid)}"><button class="swpa" data-a="${a}"${v!=null?` data-v="${esc(v)}"`:''}${extra||''} aria-label="${esc(aria)}"><span>${svgI(ic||'trash')}${label}</span></button><div class="swpc">${card?'':`<button class="swpm" data-a="swo" data-v="${esc(sid)}" aria-label="Mostra ${esc(label)}"><i></i></button>`}${inner}</div></div>`}
function swSet(el,x){const c=el.querySelector('.swpc');c.style.transform=x?'translateX('+x.toFixed(1)+'px)':'';el.style.setProperty('--w',Math.max(0,-x).toFixed(1)+'px')}
function swClose(except){SWP=null;document.querySelectorAll('#app .swp.opn,#app .swp.shw').forEach(el=>{if(el===except||el.classList.contains('swd'))return;el.classList.remove('opn');swSet(el,0);setTimeout(()=>{if(!el.classList.contains('opn')&&!el.classList.contains('swd'))el.classList.remove('shw')},340)})}
function swOpen(el){swClose(el);SWP=el.dataset.sid;SWY=window.scrollY;el.classList.add('shw','opn');swSet(el,-SWL)}
function swToggle(sid){const el=[...document.querySelectorAll('#app .swp')].find(x=>x.dataset.sid===sid);if(!el)return;if(el.classList.contains('opn'))swClose();else swOpen(el)}
function swRestore(){document.body.classList.toggle('edm',!!EDM);if(!SWP)return;const el=[...document.querySelectorAll('#app .swp')].find(x=>x.dataset.sid===SWP);if(el){el.classList.add('shw','opn');swSet(el,-SWL)}else SWP=null}
function swStop(){document.removeEventListener('touchmove',swMove,{passive:false});SW=null}
function swMove(e){const d=SW;if(!d)return;const t=e.touches[0],dx=t.clientX-d.x0,dy=t.clientY-d.y0;
 if(!d.on){if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){swStop();return}
  if(Math.abs(dx)>12&&Math.abs(dx)>=1.5*Math.abs(dy)){d.on=true;d.sw.classList.add('shw','swd');clearTimeout(LPT);unPrs()}else return}
 if(e.cancelable)e.preventDefault();
 const now=performance.now();d.v=(t.clientX-d.lx)/Math.max(1,now-d.lt)*1000;d.lx=t.clientX;d.lt=now;
 let x=d.base+dx;const raw=x;if(x>0)x=0;if(x<-SWL)x=-SWL+(x+SWL)*.35;
 const full=-raw>d.w*.6;if(full&&!d.full)haptic(1);d.full=full;d.x=x;swSet(d.sw,x)}
function swEnd(){const d=SW;swStop();clearTimeout(LPT);if(LPD){LPD=false;LPX=performance.now()+400}if(!d||!d.on)return;
 d.sw.classList.remove('swd');void d.sw.offsetWidth;LOCKT=performance.now()+380;
 if(d.full){swClose();d.a.click();return}
 if(d.x<-44||(d.v<-450&&d.x<-16))swOpen(d.sw);else swClose()}
document.addEventListener('touchstart',e=>{const tg=e.target;if(!tg||!tg.closest||e.touches.length>1)return;
 const sw=tg.closest('#app .swp'),gc=tg.closest('#app .gc'),t=e.touches[0];
 if(SWP&&(!sw||sw.dataset.sid!==SWP))swClose();
 clearTimeout(LPT);
 if(gc&&!tg.closest('button')&&!typing()){const bt=gc.querySelector('.mre');LPS={x:t.clientX,y:t.clientY};LPT=setTimeout(()=>{if(bt&&!(SW&&SW.on)){LPD=true;menuOpen(bt,gc.dataset.v,true)}},450)}
 if(!sw||tg.closest('input,textarea,select,button,.swpa,.swpm')||typing())return;
 SW={sw,a:sw.querySelector('.swpa'),x0:t.clientX,y0:t.clientY,lx:t.clientX,lt:performance.now(),v:0,on:false,x:0,full:false,base:sw.classList.contains('opn')?-SWL:0,w:sw.offsetWidth};
 document.addEventListener('touchmove',swMove,{passive:false})},{passive:true});
document.addEventListener('touchmove',e=>{if(LPT&&LPS){const t=e.touches[0];if(Math.hypot(t.clientX-LPS.x,t.clientY-LPS.y)>8){clearTimeout(LPT);LPT=0}}},{passive:true});
document.addEventListener('touchend',swEnd,{passive:true});document.addEventListener('touchcancel',swEnd,{passive:true});
document.addEventListener('contextmenu',e=>{const gc=e.target.closest&&e.target.closest('#app .gc');if(gc){e.preventDefault();const bt=gc.querySelector('.mre');if(bt)menuOpen(bt,gc.dataset.v,false)}});
document.addEventListener('focusin',e=>{const a=e.target.closest&&e.target.closest('#app .swpa');if(a){const s=a.closest('.swp');if(s&&!s.classList.contains('opn')&&!s.classList.contains('swd'))swOpen(s)}});
document.addEventListener('focusout',e=>{if(e.target.closest&&e.target.closest('#app .swpa'))setTimeout(()=>{const ae=document.activeElement;if(!(ae&&ae.closest&&ae.closest('.swpa')))swClose()},0)});
function menuItems(id){const g=S.games.find(x=>x.id===id);if(!g)return[];
 const it=[{l:'Apri',a:'opg',v:id,ic:'open'}];
 if(S.evId&&g.ev===S.evId)it.push({l:'Togli dall’evento',a:'egx',v:id,ic:'unlink'});
 it.push({sep:1},{l:'Elimina partita',a:'delg',v:id,ic:'trash',d:true});return it}
function menuClose(){const m=document.getElementById('ctxm'),b=document.getElementById('ctxb');MENU=null;if(b)b.remove();if(m){m.removeAttribute('id');m.classList.remove('in');m.classList.add('out');setTimeout(()=>m.remove(),200)}}
function menuOpen(btn,id,lp){menuClose();const it=menuItems(id);if(!it.length||!btn)return;
 const bd=document.createElement('div');bd.id='ctxb';bd.setAttribute('data-a','mclose');
 const m=document.createElement('div');m.id='ctxm';m.className='ctxm';m.setAttribute('role','menu');m.setAttribute('aria-label','Azioni della partita');
 m.innerHTML=it.map(x=>x.sep?'<i class="msep" role="separator"></i>':`<button type="button" role="menuitem" class="mi${x.d?' dng':''}" data-a="${x.a}" data-v="${esc(x.v)}"><span>${x.l}</span>${svgI(x.ic)}</button>`).join('');
 document.body.appendChild(bd);document.body.appendChild(m);
 const r=btn.getBoundingClientRect(),w=Math.min(250,innerWidth-32);m.style.width=w+'px';
 const h=m.offsetHeight,left=Math.max(16,Math.min(innerWidth-16-w,r.right-w)),tb=document.getElementById('tabs'),lim=innerHeight-((tb&&tb.style.display!=='none'?tb.offsetHeight:0))-8;
 let top=r.bottom+6,up=false;if(top+h>lim){const t2=r.top-6-h;if(t2>=8){top=t2;up=true}else top=Math.max(8,lim-h)}
 m.style.left=left+'px';m.style.top=top+'px';m.style.transformOrigin=(up?'bottom':'top')+' right';
 MENU={id,y:window.scrollY};void m.offsetWidth;m.classList.add('in');
 if(lp)haptic(1);
 try{(m.querySelector('.mi')||m).focus({preventScroll:true})}catch(e){}}
function menuToggle(b,id){if(MENU&&MENU.id===id)menuClose();else menuOpen(b,id,false)}
