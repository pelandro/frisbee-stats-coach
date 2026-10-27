import {S, UI} from './00a-stato.js';
import {SPR} from './02-molle-ios.js';
import {sheetClosable} from './02a-archivio-base.js';
import {dupMsg, dupSig, gnum, IMG_OK, rosDup, TM} from './03-stato-dati.js';
import {applyGlass, glassLbl} from './04-tema.js';
import {G, save} from './05-helper-partita.js';
import {menuClose} from './14-scorrimento-menu.js';
import {toast} from './21-avvisi.js';
import {DRAFT} from './26-filtri.js';
import {fixNums} from './29-regole-varie.js';
import {fromISO} from './30-icone-navigazione.js';
import {RM} from './31-effetti.js';
import {render, renderKeep, typing} from './32-render.js';
import {fixTies} from './37-vista-modifica.js';
export const cnt=(l,k)=>l.filter(x=>x===k).length;
let GLT=0;
/* luce al tocco: il vetro si illumina dove appoggi il dito */
let PRS=null;
export const unPrs=()=>{if(PRS){const b=PRS;PRS=null;b.classList.remove('prs')}};
/* pannelli: trascina verso il basso per chiudere, con elastico */
let SDR=null;
function sdMove(e){const d=SDR;if(!d)return;const t=e.touches[0],dy=t.clientY-d.y0,dx=t.clientX-d.x0;
 if(!d.on){if(Math.abs(dx)>Math.abs(dy)&&Math.abs(dx)>8){sdStop();return}if(dy>6&&d.sh.scrollTop<=0&&(!d.sc||d.sc.scrollTop<=0)){d.on=true;d.sh.classList.add('drag');unPrs()}else if(dy<-6){sdStop();return}else return}
 if(e.cancelable)e.preventDefault();const now=performance.now();d.v=(t.clientY-d.ly)/Math.max(1,now-d.lt)*1000;d.ly=t.clientY;d.lt=now;d.dy=dy;
 const off=dy>0?dy:-14*(1-Math.exp(dy/50));d.sh.style.transform='translateY('+off.toFixed(1)+'px)';
 const p=Math.max(0,Math.min(1,dy/(d.sh.offsetHeight||400)));d.md.style.backgroundColor='rgba(0,0,0,'+(.22*(1-p)).toFixed(3)+')'}
function sdStop(){document.removeEventListener('touchmove',sdMove,{passive:false});SDR=null}
function sdEnd(){const d=SDR;sdStop();if(!d||!d.on)return;d.sh.classList.remove('drag');UI.LOCKT=performance.now()+380;const h=d.sh.offsetHeight||400;
 if(d.dy>Math.min(150,h*.32)||(d.v>650&&d.dy>24)){UI.P=null;UI.CFM=null;if(sheetClosable())UI.SHEET=null;render();return}
 const from=d.sh.style.transform||'translateY(0px)';d.sh.style.transform='';d.md.style.backgroundColor='';
 try{d.sh.animate([{transform:from},{transform:'translateY(0px)'}],{duration:SPR.bouncyD,easing:SPR.bouncy})}catch(e){}}

/* istruzioni di avvio di questo file: eseguite da js/main.js dopo il caricamento di tutti i moduli, nell'ordine degli script originali */
export function init39(){
if(fixNums()+fixTies())save();
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&UI.MENU){const o=UI.MENU.id;menuClose();try{const el=document.querySelector('#app [data-a="menu"][data-v="'+o+'"]');if(el)el.focus({preventScroll:true})}catch(x){}return}
 if(UI.MENU&&e.key==='Tab'){menuClose();return}
 if(UI.MENU&&(e.key==='ArrowDown'||e.key==='ArrowUp')){const it=[...document.querySelectorAll('#ctxm .mi')],k=it.indexOf(document.activeElement);e.preventDefault();if(it.length)it[e.key==='ArrowDown'?(k+1)%it.length:(k-1+it.length)%it.length].focus();return}
 if((e.key==='Enter'||e.key===' ')&&e.target&&e.target.matches&&e.target.matches('#app .gc,#app .pinl')){e.preventDefault();e.target.click();return}
 if(e.key==='Escape'&&(UI.P||UI.CFM||sheetClosable())&&document.querySelector('#app .modal')){UI.P=null;UI.CFM=null;if(sheetClosable())UI.SHEET=null;UI.LOCKT=performance.now()+260;render();return}
 /* tasti rapidi dal computer: durante una partita G goal · T turnover · D difesa · M meta subita · P pull · U annulla */
 if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&S.tab==='game'&&S.gid&&!UI.P&&!UI.CFM&&!UI.SHEET&&!typing()&&!(e.target&&e.target.matches&&e.target.matches('input,textarea,select'))){const A={g:'goal',t:'to',d:'def',m:'them',p:'pull',u:'undo'}[String(e.key).toLowerCase()];if(A){const b=document.querySelector('#app button[data-a="'+A+'"]');if(b&&!b.disabled&&!b.classList.contains('off')){e.preventDefault();b.click();return}}}
 if(e.key==='Tab'||e.key.indexOf('Arrow')===0)document.body.classList.add('kbd');
 if(e.key==='Tab'){const sh=document.querySelector('#app .modal .sheet');if(!sh)return;
  const f=[...sh.querySelectorAll('button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter(x=>x.getClientRects().length),i=f.indexOf(document.activeElement);
  if(!f.length){e.preventDefault();sh.focus({preventScroll:true})}
  else if(e.shiftKey&&i<=0){e.preventDefault();f[f.length-1].focus()}
  else if(!e.shiftKey&&(i<0||i===f.length-1)){e.preventDefault();f[0].focus()}}});
document.addEventListener('pointerdown',()=>document.body.classList.remove('kbd'),{passive:true});
document.addEventListener('input',ev=>{const t=ev.target;if(t&&t.id==='glassr'){S.glass=+t.value;t.style.setProperty('--rv',t.value+'%');applyGlass();const l=document.getElementById('glassv');if(l)l.textContent=glassLbl();clearTimeout(GLT);GLT=setTimeout(save,350);return}if(t&&t.id&&t.type!=='file'&&t.type!=='password'&&t.closest&&t.closest('#app'))DRAFT[t.id]=t.value});   /* le password non si tengono nelle bozze */
document.addEventListener('pointerdown',e=>{const b=e.target&&e.target.closest&&e.target.closest('button');if(!b||b.disabled||b.classList.contains('off'))return;const r=b.getBoundingClientRect();b.style.setProperty('--px',(e.clientX-r.left).toFixed(1)+'px');b.style.setProperty('--py',(e.clientY-r.top).toFixed(1)+'px');if(PRS&&PRS!==b)PRS.classList.remove('prs');b.classList.add('prs');PRS=b},{passive:true});
['pointerup','pointercancel'].forEach(t=>document.addEventListener(t,unPrs,{passive:true}));
document.addEventListener('touchstart',e=>{const sh=e.target&&e.target.closest&&e.target.closest('#app .modal .sheet');if(!sh||e.touches.length>1||RM())return;const t=e.touches[0];
 SDR={sh,sc:e.target.closest('.hlpb'),md:sh.parentElement,y0:t.clientY,x0:t.clientX,ly:t.clientY,lt:performance.now(),on:false,dy:0,v:0};document.addEventListener('touchmove',sdMove,{passive:false})},{passive:true});
document.addEventListener('touchend',sdEnd,{passive:true});
document.addEventListener('touchcancel',sdEnd,{passive:true});
/* foto del giocatore: si ritaglia al centro in un quadrato e si riduce a 128 px (JPEG): pesa pochi KB, quindi sta nel salvataggio, nelle copie e nel backup */
const PIMG=128;
async function pimgFrom(f){const u=URL.createObjectURL(f);try{const im=new Image();await new Promise((ok,ko)=>{im.onload=ok;im.onerror=ko;im.src=u});const s=Math.min(im.naturalWidth,im.naturalHeight);if(!s)throw new Error('vuota');
 const c=document.createElement('canvas');c.width=c.height=PIMG;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,PIMG,PIMG);x.drawImage(im,(im.naturalWidth-s)/2,(im.naturalHeight-s)/2,s,s,0,0,PIMG,PIMG);return c.toDataURL('image/jpeg',.72)}finally{URL.revokeObjectURL(u)}}
document.getElementById('pimgin').addEventListener('change',async e=>{const f=e.target.files&&e.target.files[0],id=UI.PIMG||UI.PLY;UI.PIMG=null;e.target.value='';if(!f||!id)return;
 try{const d=await pimgFrom(f),p=S.roster.find(x=>x.id===id);if(!p||!IMG_OK.test(d))throw new Error('foto');p.img=d;save();toast('Foto salvata ✓');renderKeep()}catch(err){toast('Non riesco a leggere questa foto: prova con un\'altra')}});
document.addEventListener('change',ev=>{const t=ev.target;if(!t||!t.id)return;
 if(t.id==='gnote'){const g=S.gid&&G();if(g){g.notes=t.value;save()}}
 else if(t.id==='gd2'||t.id==='gt2'){const g=S.gid&&G();if(g){const v=String(t.value||'').trim();if(t.id==='gd2')g.date=fromISO(v);else g.time=v||null;delete DRAFT[t.id];save();toast('Dati partita salvati ✓');renderKeep()}}
 else if(t.id==='tmn'){const T=TM(S.tm),nv=String(t.value||'').trim();if(T&&nv){T.name=nv;delete DRAFT.tmn;save();renderKeep()}else if(T)t.value=T.name}
 else if(t.id.indexOf('rnm_')===0){const p=S.roster.find(x=>'rnm_'+x.id===t.id),nv=String(t.value||'').trim();if(p&&nv){p.name=nv;S.games.forEach(g=>g.roster.forEach(r=>{if(r.id===p.id)r.name=nv}));delete DRAFT[t.id];save()}else if(p)t.value=p.name}
 else if(t.id.indexOf('rn_')===0){const p=S.roster.find(x=>'rn_'+x.id===t.id);if(p){const DUP0=rosDup();const v=String(t.value||'').trim(),T=TM(S.tm);if(T){if(v==='')delete T.nums[p.id];else T.nums[p.id]=+v}else p.num=v===''?null:+v;S.games.forEach(g=>g.roster.forEach(r=>{if(r.id===p.id)r.num=gnum(g,p)}));delete DRAFT[t.id];const D1=rosDup(),dm=v===''?'':dupMsg(D1.filter(([k])=>+k===+v));if(dm)toast(dm);if((T&&v==='')||dupSig(D1)!==dupSig(DUP0))renderKeep();save()}}});
}
