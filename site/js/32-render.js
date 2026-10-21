const typing=()=>{const ae=document.activeElement;return !!(ae&&/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)&&ae.type!=='file'&&ae.closest&&ae.closest('#app'))};
function renderKeep(){if(typing()){PENDR=true;return}render()}
document.addEventListener('focusout',()=>{if(PENDR)setTimeout(()=>{if(PENDR&&!typing())render()},450)});
let RZW=innerWidth,RZH=innerHeight,RZT=0;addEventListener('resize',()=>{if(MENU)menuClose();if(Math.abs(innerWidth-RZW)<30&&Math.abs(innerHeight-RZH)<150)return;RZW=innerWidth;RZH=innerHeight;clearTimeout(RZT);RZT=setTimeout(()=>{const ae=document.activeElement;if(document.querySelector('#app .modal')||(ae&&/INPUT|TEXTAREA|SELECT/.test(ae.tagName)))return;render()},200)});
function shakeEl(el){if(RM()||!el.animate)return;const x=4;try{el.animate([{transform:'translateX(0)'},{transform:'translateX(-'+x+'px)'},{transform:'translateX('+x+'px)'},{transform:'translateX(-'+x+'px)'},{transform:'translateX('+x+'px)'},{transform:'translateX(-'+x+'px)'},{transform:'translateX(0)'}],{duration:300,easing:'ease-in-out'})}catch(e){}}
function render(){
 applyPf();applyGlass();
 let g=S.gid?G():null;if(S.gid&&!g){S.gid=null;S.tab='home';g=null}
 if(CFM&&!cfmOk())CFM=null;
 fixP(g);
 const tb=S.nf?[]:g?[['game','Partita'],['stats','Statistiche']]:[['home','Partite'],['all','Generali'],['team','Squadra']];
 const te=document.getElementById('tabs');te.style.display=tb.length?'':'none';
 {const n=tb.length,ai=tb.findIndex(x=>x[0]===S.tab),tk=tb.map(x=>x[0]).join();te.classList.toggle('two',n===2);
  te.innerHTML=`<div class="tb">${ai>=0?`<i id="tpill" style="left:${100/n*ai}%;width:${100/n}%"></i>`:''}${tb.map(([k,l])=>`<button data-a="tab" data-v="${k}" class="${S.tab===k?'act':''}${S.tab===k&&NAV==='fade'?' tpop':''}" aria-current="${S.tab===k?'page':'false'}">${ICN[k]||''}<span>${l}</span></button>`).join('')}</div>`;
  if(ai>=0&&PILL&&PILL.k===tk&&PILL.i!==ai&&!RM()){const p=document.getElementById('tpill');if(p)gelMove(p,100/n*PILL.i,100/n,100/n*ai,100/n,'%')}
  PILL=ai>=0?{k:tk,i:ai}:null}
 let h=PLY?playerHtml():S.nf?newHtml():g?(hdr(g)+(ED!==null?editHtml(g):S.tab==='stats'?statsHtml(g):gameHtml(g))):S.tab==='team'?teamHtml()+lookCard()+saveCard():S.tab==='all'?allHtml():homeX();
 const LT=PLY?null:S.nf?'Nuova partita':g?null:S.tab==='team'?'Squadra':S.tab==='all'?'Generali':(S.evId&&S.events.some(e=>e.id===S.evId))?null:'Partite';
 if(LT)h=(S.nf&&!PLY?'<button class="back" data-a="nfx">Annulla</button>':'')+(LT==='Squadra'?`<div class="lt ltr" data-t="Squadra"><span>Squadra</span><button data-a="edm">${EDM?'Fine':'Modifica'}</button></div>`:`<div class="lt">${LT}</div>`)+h;
 if(P&&g)h+=pickerHtml(g);else if(CFM)h+=cfmHtml();else if(SHEET)h+=sheetHtml();
 const app=document.getElementById('app'),om=app.querySelector('.modal'),ob=om?[...om.querySelectorAll('.sheet .row>b')].map(x=>x.textContent):null,osh=om&&om.querySelector('.sheet'),oh=osh?osh.getBoundingClientRect().height:0;app.innerHTML=h;PENDR=false;
 if(NAVY!=null){const y=NAVY,sm=NAVSM;NAVY=null;NAVSM=false;window.scrollTo({top:y,behavior:sm&&!RM()?'smooth':'auto'})}
 if(om&&!app.querySelector('.modal')){om.classList.remove('in');om.classList.add('closing');const sh=om.querySelector('.sheet');if(sh)sh.classList.add('out');om.style.pointerEvents='none';om.querySelectorAll('[data-a]').forEach(x=>x.removeAttribute('data-a'));document.body.appendChild(om);setTimeout(()=>om.remove(),340)}
 const lt=app.querySelector('.lt'),nb=document.getElementById('nb');{const ttl=lt?(lt.dataset.t!=null?lt.dataset.t:lt.textContent):'',pv=lt&&lt.previousElementSibling,bk=pv&&pv.classList.contains('back')?pv:null;nb.innerHTML=ttl?(bk?`<button class="nbb" data-a="${bk.dataset.a}"${bk.dataset.v!=null?` data-v="${esc(bk.dataset.v)}"`:''}>${bk.innerHTML}</button>`:'')+`<span>${esc(ttl)}</span>`:'';nb.classList.toggle('hasb',!!(ttl&&bk));iconize(nb)}navBar();
 const md=app.querySelector('.modal'),pk=md&&P?P.k+'|'+(P.ed?1:0):null;if(md&&!MODAL)md.classList.add('in');
 else if(md&&oh&&pk!==PKEY&&!RM()){const sh=md.querySelector('.sheet'),nh=sh.getBoundingClientRect().height;
  if(Math.abs(nh-oh)>2){sh.style.overflow='hidden';const an=sh.animate([{height:oh+'px'},{height:nh+'px'}],{duration:SPR.sheetD,easing:SPR.sheet}),done=()=>{sh.style.overflow=''};an.onfinish=done;an.oncancel=done}
  sh.querySelectorAll(':scope>h3,:scope>.grid').forEach((el,j)=>el.animate([{opacity:0,transform:'translateX(22px)',filter:'blur(2px)'},{opacity:1,transform:'none',filter:'blur(0px)'}],{duration:SPR.smoothD,delay:j*35,easing:SPR.smooth,fill:'backwards'}))}
 if(md&&ob&&pk===PKEY)md.querySelectorAll('.sheet .row>b').forEach((b,i)=>{if(ob[i]!=null&&ob[i]!==b.textContent)numFx(b,+ob[i],+b.textContent)});
 MODAL=!!md;PKEY=pk;focusSync(md,om);swRestore();
 if(NAV){app.classList.remove('push','pop','fade','enter','rise');void app.offsetWidth;if(NAV!=='vt')app.classList.add(NAV);app.classList.add('enter');if(NAV==='fade')app.classList.add('rise');NAV=null;ENTNEW=true;clearTimeout(ENT);ENT=setTimeout(()=>app.classList.remove('enter','rise'),900)}else app.classList.remove('enter','rise');
 iconize(app);
 animUi(app,g);
 if(XPD)XPD=null;
 if(SELFX){SELFX=false;if(!RM())app.querySelectorAll('.ptile.on').forEach((el,j)=>el.animate([{transform:'scale(.9)'},{transform:'scale(1)'}],{duration:SPR.bouncyD,delay:j*45,easing:SPR.bouncy,fill:'backwards'}))}
 if(ENDFX){ENDFX=false;const bn=app.querySelector('.banner');if(bn){haptic(2);if(!RM())bn.animate([{transform:'scale(.86) translateY(10px)',opacity:0,filter:'blur(6px)'},{transform:'none',opacity:1,filter:'blur(0px)'}],{duration:SPR.gelD,easing:SPR.gel})}}
 {const h=app.querySelector('.hdr');app.style.setProperty('--stk',h?'calc(env(safe-area-inset-top,0px) + '+h.offsetHeight+'px)':(document.getElementById('nb').offsetHeight||0)+'px')}
 if(ADVGO){ADVGO=false;const w=app.querySelector('.advwrap');if(w){if(!RM())w.classList.add('drop');const t=document.getElementById('advtop'),vb=app.querySelector('.vbar');if(t){const off=(vb?vb.offsetHeight:0)+(app.querySelector('.hdr')?app.querySelector('.hdr').offsetHeight:document.getElementById('nb').offsetHeight)+8,tt=t.getBoundingClientRect().top;if(tt>innerHeight*.85||tt<off)window.scrollTo({top:tt+scrollY-off,behavior:RM()?'auto':'smooth'})}}}
 if(MOREGO){const t=document.getElementById(MOREGO),vb=app.querySelector('.vbar');MOREGO=null;if(t){const off=(vb?vb.offsetHeight:0)+(app.querySelector('.hdr')?app.querySelector('.hdr').offsetHeight:document.getElementById('nb').offsetHeight)+8,tt=t.getBoundingClientRect().top;if(tt<off)window.scrollTo({top:tt+scrollY-off,behavior:'auto'})}}
 if(BASEGO){BASEGO=false;const t=document.getElementById('plh'),vb=app.querySelector('.vbar');if(t){const off=(vb?vb.offsetHeight:0)+(app.querySelector('.hdr')?app.querySelector('.hdr').offsetHeight:document.getElementById('nb').offsetHeight)+8;window.scrollTo({top:t.getBoundingClientRect().top+scrollY-off,behavior:'auto'})}}Object.keys(DRAFT).forEach(k=>{const i=document.getElementById(k);if(i)i.value=DRAFT[k]});document.getElementById('rep').innerHTML=REP?repHtml():'';iconize(document.getElementById('rep'))}

function navBar(){const nb=document.getElementById('nb');if(nb)nb.classList.toggle('show',!!nb.textContent&&window.scrollY>48)}
let TBY=0,TBM=false,SCRQ=0;
function onScroll(){if(SCRQ)return;SCRQ=requestAnimationFrame(()=>{SCRQ=0;const y=window.scrollY;navBar();if(MENU&&Math.abs(y-MENU.y)>4)menuClose();if(SWP&&Math.abs(y-SWY)>6)swClose();
 const lt=document.querySelector('#app .lt');if(lt)lt.style.transform=y<0&&!RM()?'scale('+(1+Math.min(.14,-y/560)).toFixed(4)+')':'';
 const te=document.getElementById('tabs');if(!te||te.style.display==='none')return;const dy=y-TBY;let m=TBM;
 if(y<90||document.querySelector('#app .modal'))m=false;else if(dy>14)m=true;else if(dy<-14)m=false;
 if(m!==TBM){TBM=m;te.classList.toggle('tbmin',m);document.body.classList.toggle('tbm',m)}
 if(Math.abs(dy)>14||y<90)TBY=y})}
window.addEventListener('scroll',onScroll,{passive:true});
document.addEventListener('scroll',e=>{const w=e.target;if(w&&w.classList&&w.classList.contains('wrap'))w.classList.toggle('scl',w.scrollLeft>1)},true);
document.getElementById('app').addEventListener('animationend',e=>{if(e.target.id==='app')e.target.classList.remove('push','pop','fade')});
