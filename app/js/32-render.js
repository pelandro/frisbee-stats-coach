import {S, UI} from './00a-stato.js';
import {esc} from './01-util.js';
import {MV, SPR} from './02-molle-ios.js';
import {applyAcc, applyGlass} from './04-tema.js';
import {applyField} from './31b-vetro.js';
import {wlSync} from './31c-schermo-acceso.js';
import {G} from './05-helper-partita.js';
import {hdr, homeX} from './08-vista-home.js';
import {teamHtml} from './09-vista-squadra.js';
import {newHtml} from './10-vista-nuova-partita.js';
import {gameHtml} from './11-vista-partita.js';
import {statsHtml} from './12-vista-statistiche.js';
import {menuClose, swClose, swRestore} from './14-scorrimento-menu.js';
import {cfmHtml, cfmOk, focusSync, pickerHtml} from './15-conferme-selettori.js';
import {allHtml} from './19-vista-generali.js';
import {repHtml} from './20-report.js';
import {DRAFT} from './26-filtri.js';
import {fixP} from './29-regole-varie.js';
import {ICN, iconize} from './30-icone-navigazione.js';
import {animUi, gelMove, haptic, numFx, RM} from './31-effetti.js';
import {lookCard, saveCard, svAlerts} from './34-persistenza-cloud.js';
import {SV} from './02a-archivio-base.js';
import {toast, toastFit} from './21-avvisi.js';
import {sheetHtml} from './36a-archivio-pannelli.js';
import {editHtml, playerHtml} from './37-vista-modifica.js';
export const typing=()=>{const ae=document.activeElement;return !!(ae&&/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)&&ae.type!=='file'&&ae.closest&&ae.closest('#app'))};
export function renderKeep(){if(typing()){UI.PENDR=true;return}render()}
let RZW=innerWidth,RZH=innerHeight,RZT=0;
export function shakeEl(el){if(RM()||!el.animate)return;const x=4;try{el.animate([{transform:'translateX(0)'},{transform:'translateX(-'+x+'px)'},{transform:'translateX('+x+'px)'},{transform:'translateX(-'+x+'px)'},{transform:'translateX('+x+'px)'},{transform:'translateX(-'+x+'px)'},{transform:'translateX(0)'}],{duration:MV.fx,easing:'ease-in-out'})}catch(e){}}
let RSK='';
/* confronta il nodo attuale con quello nuovo: uguali = non si tocca; stessa forma (stesso tag, stessi attributi, stesso numero di figli) = si scende nei figli; altrimenti si sostituisce il solo nodo.
   Così, per esempio, aprendo una mappa si cambia solo la sua scheda: le altre restano com'erano (e con loro le dimensioni già calcolate da content-visibility, che altrimenti fanno «saltare» la pagina) */
/* la classe «scl» (tabella scorsa di lato) la mette lo scorrimento, non la vista: non conta come differenza, così una tabella scorsa non torna a sinistra a ogni ridisegno */
const clsOf=e=>(e.getAttribute('class')||'').split(/\s+/).filter(t=>t&&t!=='scl').join(' ');
function morph(o,n){
 if(o.isEqualNode(n))return;
 if(o.nodeType===1&&n.nodeType===1&&o.nodeName===n.nodeName&&o.attributes.length===n.attributes.length&&[...n.attributes].every(a=>a.name==='class'?clsOf(o)===clsOf(n):o.getAttribute(a.name)===a.value)){
  /* figli: quelli in comune si confrontano uno a uno; quelli in più si aggiungono o si tolgono in coda (così una riga che compare sotto una tabella non fa ricreare la tabella e non la riporta a sinistra) */
  const oc=o.childNodes,nc=n.childNodes,k=Math.min(oc.length,nc.length),add=[...nc].slice(k);
  for(let i=k-1;i>=0;i--)morph(oc[i],nc[i]);
  while(o.childNodes.length>k)o.removeChild(o.lastChild);
  add.forEach(x=>o.appendChild(x));return}
 o.parentNode.replaceChild(n,o)}
/* tastiera: se il pulsante col focus è stato sostituito dal ridisegno (cambia aria-pressed/aria-expanded, quindi il nodo non è «uguale»), il focus passa al suo gemello nuovo: chi usa Tab non perde il punto */
function focusKey(app){const a=document.activeElement;if(!a||!app.contains(a)||!a.dataset||!a.dataset.a)return null;return{a:a.dataset.a,v:a.dataset.v,i:a.dataset.i}}
function focusBack(app,k){if(!k)return;const a=document.activeElement;if(a&&a!==document.body&&app.contains(a))return;
 try{const sel='[data-a="'+k.a+'"]'+(k.v!=null?'[data-v="'+String(k.v).replace(/["\\]/g,'\\$&')+'"]':'')+(k.i!=null?'[data-i="'+k.i+'"]':''),el=app.querySelector(sel);if(el&&el.focus)el.focus({preventScroll:true})}catch(e){}}
/* ridisegno mirato: a schermata invariata (e senza transizione di pagina) si sostituiscono solo i pezzi cambiati e la posizione di scorrimento resta quella di prima (le altre istruzioni di scorrimento, se ci sono, vengono dopo) */
function paint(app,h){
 const k=[S.tab,S.gid,S.nf?1:0,S.evId,UI.ED,UI.PLY].join('|'),same=k===RSK&&!UI.NAV;RSK=k;
 if(same){const y=window.scrollY,t=document.createElement('template');t.innerHTML=h;iconize(t.content);const nn=t.content.childNodes,oo=app.childNodes;   /* icone già al loro posto anche nel nuovo: altrimenti ogni nodo con un'emoji risulta «diverso», viene ricreato e la pagina si riassesta dopo il controllo dello scorrimento */
  if(nn.length===oo.length){for(let i=nn.length-1;i>=0;i--)morph(oo[i],nn[i]);if(Math.abs(window.scrollY-y)>1)window.scrollTo({top:y,left:0,behavior:'instant'});return}}
 app.innerHTML=h}
export function render(){
 applyAcc();applyGlass();applyField();wlSync();
 let g=S.gid?G():null;if(S.gid&&!g){S.gid=null;S.tab='home';g=null}
 if(UI.CFM&&!cfmOk())UI.CFM=null;
 fixP(g);
 const tb=S.nf?[]:g?[['game','Partita'],['stats','Statistiche']]:[['home','Partite'],['all','Generali'],['team','Squadra'],['set','Impostazioni']];
 const te=document.getElementById('tabs');te.style.display=tb.length?'':'none';
 {const n=tb.length,ai=tb.findIndex(x=>x[0]===S.tab),tk=tb.map(x=>x[0]).join();te.classList.toggle('two',n===2);
  te.innerHTML=`<div class="tb">${ai>=0?`<i id="tpill" style="left:${100/n*ai}%;width:${100/n}%"></i>`:''}${tb.map(([k,l])=>`<button data-a="tab" data-v="${k}" class="${S.tab===k?'act':''}${S.tab===k&&UI.NAV==='fade'?' tpop':''}" aria-current="${S.tab===k?'page':'false'}">${ICN[k]||''}<span>${l}</span></button>`).join('')}</div>`;
  if(ai>=0&&UI.PILL&&UI.PILL.k===tk&&UI.PILL.i!==ai&&!RM()){const p=document.getElementById('tpill');if(p)gelMove(p,100/n*UI.PILL.i,100/n,100/n*ai,100/n,'%')}
  UI.PILL=ai>=0?{k:tk,i:ai}:null}
 let h=UI.PLY?playerHtml():S.nf?newHtml():g?(hdr(g)+(UI.ED!==null?editHtml(g):S.tab==='stats'?statsHtml(g):gameHtml(g))):S.tab==='team'?teamHtml():S.tab==='set'?lookCard()+saveCard():S.tab==='all'?allHtml():homeX();
 if(!(g&&!UI.PLY&&!S.nf))h=svAlerts(false)+h;   /* senza intestazione della partita: avvisi sui dati in cima alla pagina (nella partita stanno nell'intestazione) */
 const LT=UI.PLY?null:S.nf?'Nuova partita':g?null:S.tab==='team'?'Squadra':S.tab==='set'?'Impostazioni':S.tab==='all'?'Generali':(S.evId&&S.events.some(e=>e.id===S.evId))?null:'Partite';
 if(LT)h=(S.nf&&!UI.PLY?'<button class="back" data-a="nfx">Annulla</button>':'')+(LT==='Squadra'?`<div class="lt ltr" data-t="Squadra"><span>Squadra</span><button data-a="edm">${UI.EDM?'Fine':'Modifica'}</button></div>`:`<div class="lt">${LT}</div>`)+h;
 if(UI.P&&g)h+=pickerHtml(g);else if(UI.CFM)h+=cfmHtml();else if(UI.SHEET)h+=sheetHtml();
 const app=document.getElementById('app'),fk=focusKey(app),om=app.querySelector('.modal'),ob=om?[...om.querySelectorAll('.sheet .row>b')].map(x=>x.textContent):null,osh=om&&om.querySelector('.sheet'),oh=osh?osh.getBoundingClientRect().height:0;paint(app,h);UI.PENDR=false;
 if(UI.NAVY!=null){const y=UI.NAVY,sm=UI.NAVSM;UI.NAVY=null;UI.NAVSM=false;window.scrollTo({top:y,behavior:sm&&!RM()?'smooth':'auto'})}
 if(om&&!app.querySelector('.modal')){om.classList.remove('in');om.classList.add('closing');const sh=om.querySelector('.sheet');if(sh)sh.classList.add('out');om.style.pointerEvents='none';om.querySelectorAll('[data-a]').forEach(x=>x.removeAttribute('data-a'));document.body.appendChild(om);setTimeout(()=>om.remove(),200)}
 const lt=app.querySelector('.lt'),nb=document.getElementById('nb');{const ttl=lt?(lt.dataset.t!=null?lt.dataset.t:lt.textContent):'',pv=lt&&lt.previousElementSibling,bk=pv&&pv.classList.contains('back')?pv:null;const ed=lt&&lt.querySelector('button[data-a=edm]');nb.innerHTML=ttl?(bk?`<button class="nbb${bk.classList.contains('bkc')?' bkc':''}" data-a="${bk.dataset.a}"${bk.dataset.v!=null?` data-v="${esc(bk.dataset.v)}"`:''}${bk.getAttribute('aria-label')?` aria-label="${esc(bk.getAttribute('aria-label'))}"`:''}>${bk.innerHTML}</button>`:'')+`<span>${esc(ttl)}</span>`+(ed?`<button class="nbb nbr" data-a="edm">${esc(ed.textContent)}</button>`:''):'';nb.classList.toggle('hasb',!!(ttl&&bk));nb.classList.toggle('hasr',!!(ttl&&ed));iconize(nb)}navBar();
 const md=app.querySelector('.modal'),pk=md&&UI.P?UI.P.k+'|'+(UI.P.ed?1:0):null;if(md&&!UI.MODAL)md.classList.add('in');
 else if(md&&oh&&pk!==UI.PKEY&&!RM()){const sh=md.querySelector('.sheet'),nh=sh.getBoundingClientRect().height;
  if(Math.abs(nh-oh)>2){sh.style.overflow='hidden';const an=sh.animate([{height:oh+'px'},{height:nh+'px'}],{duration:SPR.sheetD,easing:SPR.sheet}),done=()=>{sh.style.overflow=''};an.onfinish=done;an.oncancel=done}
  sh.querySelectorAll(':scope>h3,:scope>.grid').forEach((el,j)=>el.animate([{opacity:0,transform:'translateX(18px)'},{opacity:1,transform:'none'}],{duration:MV.base,delay:j*20,easing:'cubic-bezier(.2,.8,.3,1)',fill:'backwards'}))}
 if(md&&ob&&pk===UI.PKEY)md.querySelectorAll('.sheet .row>b').forEach((b,i)=>{if(ob[i]!=null&&ob[i]!==b.textContent)numFx(b,+ob[i],+b.textContent)});
 UI.MODAL=!!md;UI.PKEY=pk;focusSync(md,om);swRestore();if(!md)focusBack(app,fk);
 if(UI.NAV){app.classList.remove('push','pop','fade','enter','rise');void app.offsetWidth;if(UI.NAV!=='vt')app.classList.add(UI.NAV);app.classList.add('enter');if(UI.NAV==='fade')app.classList.add('rise');UI.NAV=null;UI.ENTNEW=true;clearTimeout(UI.ENT);UI.ENT=setTimeout(()=>app.classList.remove('enter','rise'),500)}else app.classList.remove('enter','rise');
 iconize(app);toastFit();
 animUi(app,g);
 if(UI.XPD)UI.XPD=null;
 if(UI.LVDIR){const d=UI.LVDIR;UI.LVDIR=0;const lb=app.querySelector('.lvb');if(lb&&!RM())lb.animate([{opacity:0,transform:'translateX('+d*18+'px)'},{opacity:1,transform:'none'}],{duration:MV.base,easing:'cubic-bezier(.2,.8,.3,1)'})}   /* nell'Analisi la sezione nuova arriva dal lato verso cui si è scelta */
 if(UI.SELFX){UI.SELFX=false;if(!RM())app.querySelectorAll('.ptile.on').forEach((el,j)=>el.animate([{transform:'scale(.9)'},{transform:'scale(1)'}],{duration:MV.fast,delay:j*20,easing:'ease-out',fill:'backwards'}))}
 if(UI.ENDFX){UI.ENDFX=false;const bn=app.querySelector('.banner');if(bn){haptic(2);if(!RM())bn.animate([{transform:'scale(.94) translateY(6px)',opacity:0},{transform:'none',opacity:1}],{duration:MV.fx,easing:'cubic-bezier(.2,.8,.3,1)'})}}
 {const h=app.querySelector('.hdr'),v=h?'calc(env(safe-area-inset-top,0px) + '+h.offsetHeight+'px)':(document.getElementById('nb').offsetHeight||0)+'px';if(app.style.getPropertyValue('--stk')!==v)app.style.setProperty('--stk',v)}   /* solo se cambia: un nuovo valore ricalcola gli stili di tutta la pagina */
 if(UI.ADVGO){UI.ADVGO=false;const w=app.querySelector('.advwrap');if(w){if(!RM())w.classList.add('drop');const t=document.getElementById('advtop'),vb=app.querySelector('.vbar');if(t){const off=(vb?vb.offsetHeight:0)+(app.querySelector('.hdr')?app.querySelector('.hdr').offsetHeight:document.getElementById('nb').offsetHeight)+8,tt=t.getBoundingClientRect().top;if(tt>innerHeight*.85||tt<off)window.scrollTo({top:tt+scrollY-off,behavior:RM()?'auto':'smooth'})}}}
 if(UI.MOREGO){const t=document.getElementById(UI.MOREGO),vb=app.querySelector('.vbar');UI.MOREGO=null;if(t){const off=(vb?vb.offsetHeight:0)+(app.querySelector('.hdr')?app.querySelector('.hdr').offsetHeight:document.getElementById('nb').offsetHeight)+8,tt=t.getBoundingClientRect().top;if(tt<off)window.scrollTo({top:tt+scrollY-off,behavior:'auto'})}}
 if(UI.BASEGO){UI.BASEGO=false;const t=document.getElementById('plh'),vb=app.querySelector('.vbar');if(t){const off=(vb?vb.offsetHeight:0)+(app.querySelector('.hdr')?app.querySelector('.hdr').offsetHeight:document.getElementById('nb').offsetHeight)+8;window.scrollTo({top:t.getBoundingClientRect().top+scrollY-off,behavior:'auto'})}}Object.keys(DRAFT).forEach(k=>{const i=document.getElementById(k);if(i)i.value=DRAFT[k]});document.getElementById('rep').innerHTML=UI.REP?repHtml():'';iconize(document.getElementById('rep'))}

function navBar(){const nb=document.getElementById('nb');if(nb)nb.classList.toggle('show',!!nb.textContent&&window.scrollY>48)}
let TBY=0,TBM=false,SCRQ=0;
function onScroll(){if(SCRQ)return;SCRQ=requestAnimationFrame(()=>{SCRQ=0;const y=window.scrollY;navBar();if(UI.MENU&&Math.abs(y-UI.MENU.y)>4)menuClose();if(UI.SWP&&Math.abs(y-UI.SWY)>6)swClose();
 const lt=document.querySelector('#app .lt');if(lt)lt.style.transform=y<0&&!RM()?'scale('+(1+Math.min(.14,-y/560)).toFixed(4)+')':'';
 const te=document.getElementById('tabs');if(!te||te.style.display==='none')return;const dy=y-TBY;let m=TBM;
 if(y<90||document.querySelector('#app .modal'))m=false;else if(dy>14)m=true;else if(dy<-14)m=false;
 if(m!==TBM){TBM=m;te.classList.toggle('tbmin',m);document.body.classList.toggle('tbm',m)}
 if(Math.abs(dy)>14||y<90)TBY=y})}

/* istruzioni di avvio di questo file: eseguite da js/main.js dopo il caricamento di tutti i moduli, nell'ordine degli script originali */
export function init32(){
/* esito del salvataggio locale: se cambia il quadro (errore, nuovo tentativo, ripristino) la pagina si ridisegna; la conferma «ripristinato» arriva solo dopo che il testo salvato è stato riletto (vedi persistLocal) */
SV.hook=ev=>{try{if(ev==='recovered')toast('Salvataggio ripristinato ✓');render()}catch(e){}};
document.addEventListener('focusout',()=>{if(UI.PENDR)setTimeout(()=>{if(UI.PENDR&&!typing())render()},450)});
addEventListener('resize',()=>{if(UI.MENU)menuClose();if(Math.abs(innerWidth-RZW)<30&&Math.abs(innerHeight-RZH)<150)return;RZW=innerWidth;RZH=innerHeight;clearTimeout(RZT);RZT=setTimeout(()=>{const ae=document.activeElement;if(document.querySelector('#app .modal')||(ae&&/INPUT|TEXTAREA|SELECT/.test(ae.tagName)))return;render()},200)});
window.addEventListener('scroll',onScroll,{passive:true});
document.addEventListener('scroll',e=>{const w=e.target;if(w&&w.classList&&w.classList.contains('wrap'))w.classList.toggle('scl',w.scrollLeft>1)},true);
document.getElementById('app').addEventListener('animationend',e=>{if(e.target.id==='app')e.target.classList.remove('push','pop','fade')});
}
