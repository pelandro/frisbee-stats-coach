import {SYS} from './00a-stato.js';
import {RM} from './31-effetti.js';
import {svLevel} from './02b-archivio-copie.js';
import {META, metaWrite} from './02a-archivio-base.js';
const SVG=(b,v='0 0 24 24')=>`<svg viewBox="${v}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${b}</svg>`;
export const ICN={home:SVG('<path class="f" d="M7 3.8h10v5.4a5 5 0 0 1-10 0z"/><path d="M7 5.8H4.4a2.6 2.6 0 0 0 3 4.3M17 5.8h2.6a2.6 2.6 0 0 1-3 4.3M12 14.2v3.6M8.2 20.2h7.6M9.6 17.8h4.8"/>'),
 all:SVG('<path d="M4 4v16h16"/><path class="f" d="M7.5 15.5l3.6-4.2 3.2 2.6 4.6-6.2v12.2H7.5z" stroke="none"/><path d="M7.5 15.5l3.6-4.2 3.2 2.6 4.6-6.2"/>'),
 team:SVG('<circle class="f" cx="9" cy="8" r="3.4"/><path class="f" d="M2.8 19.6c0-3.6 2.8-6 6.2-6s6.2 2.4 6.2 6z"/><circle cx="16.8" cy="8.6" r="2.6"/><path d="M17.2 13.7c2.4.3 4.2 2.4 4.2 5.4"/>'),
 game:SVG('<circle class="f" cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="5.4"/><path d="M9.6 9.8a3.4 3.4 0 0 1 4.6-.2"/>'),
 stats:SVG('<rect class="f" x="4" y="12.5" width="3.8" height="7.5" rx="1.1"/><rect class="f" x="10.1" y="8" width="3.8" height="12" rx="1.1"/><rect class="f" x="16.2" y="3.8" width="3.8" height="16.2" rx="1.1"/>'),
 set:SVG('<path class="f" fill-rule="evenodd" d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z M15 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0z"/><circle cx="12" cy="12" r="3"/>')};
export const ICTROPHY=SVG('<path d="M7 3.8h10v5.4a5 5 0 0 1-10 0z" fill="currentColor"/><path d="M7 5.8H4.4a2.6 2.6 0 0 0 3 4.3M17 5.8h2.6a2.6 2.6 0 0 1-3 4.3M12 14.2v3.6M8.2 20.2h7.6" stroke-width="2"/>');
export const CHD='<svg class="cv" viewBox="0 0 14 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 1.5l5.5 5 5.5-5"/></svg>';
const SECX=[['sqh','Squadra'],['anh','Andamento'],['plh','Giocatori'],['mxh','Mixed'],['advtop','Avanzate'],['lnh','Linee'],['conh','Connection'],['noh','Note'],['exh','Esporta'],['rch','Recap']];
export const secx=h=>{const L=SECX.filter(([id])=>h.includes('id="'+id+'"'));return L.length>1?`<nav class="secx" aria-label="Vai a">${L.map(([id,l])=>`<button class="chip alt sm" data-a="go" data-v="${id}">${l}</button>`).join('')}</nav>`:''};
/* «Dettagli» è una pagina lunga: ogni blocco principale (titolo + ciò che segue fino al titolo successivo) si può chiudere con un tocco sul titolo; lo stato resta (META.fold).
   Di partenza è aperto tutto tranne il «Recap per meta», il più lungo. Nulla viene tolto: chiuso = nascosto (hidden), non rimosso. */
export const FOLD={sqh:1,anh:1,plh:1,mxh:1,noh:1,exh:1,rch:0};
export const foldOpen=id=>typeof META.fold[id]==='boolean'?META.fold[id]:!!FOLD[id];
export function foldToggle(id){if(!(id in FOLD))return;META.fold[id]=!foldOpen(id);metaWrite()}
export const foldSecs=h=>h.split(/(?=<h2[\s>])/).map(s=>{const m=s.match(/^<h2 id="(\w+)">([\s\S]*?)<\/h2>/);if(!m||!(m[1] in FOLD))return s;
 const id=m[1],op=foldOpen(id);
 return `<h2 id="${id}" class="fh"><button class="fhb" data-a="fold" data-v="${id}" aria-expanded="${op}" aria-controls="fb-${id}"><span>${m[2]}</span>${CHD}</button></h2><div id="fb-${id}" class="fb"${op?'':' hidden'}>${s.slice(m[0].length)}</div>`}).join('');
export function goSec(id){const t=document.getElementById(id);if(!t)return;const vb=document.querySelector('#app .vbar'),hd=document.querySelector('#app .hdr'),nb=document.getElementById('nb');const top=hd?hd.offsetHeight+(parseFloat(getComputedStyle(hd).top)||0):(nb?nb.offsetHeight:0);const sx=document.querySelector('#app .secx:not(.lvc)');window.scrollTo({top:t.getBoundingClientRect().top+scrollY-(top+(vb?vb.offsetHeight:0)+(sx?sx.offsetHeight:0)+8),behavior:RM()?'auto':'smooth'})}
export const CHEV='<svg class="chev" viewBox="0 0 8 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 1.5l5 5-5 5"/></svg>';
export const LSC={};


const ICP={target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/>',
 turn:'<path d="M20.5 12a8.5 8.5 0 1 1-2.5-6"/><path d="M20 3.5v5h-5"/>',
 shield:'<path d="M12 3l7.5 3v5.5c0 4.6-3.1 8-7.5 9.5-4.4-1.5-7.5-4.9-7.5-9.5V6z"/>',
 run:'<path d="M4.5 12h14"/><path d="M13 6l6 6-6 6"/>',
 med:'<rect x="3.5" y="7" width="17" height="12.5" rx="2.5"/><path d="M9 7V5.2c0-.7.5-1.2 1.2-1.2h3.6c.7 0 1.2.5 1.2 1.2V7M12 10.5v5.5M9.2 13.2h5.6"/>',
 xc:'<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>',
 disc:'<ellipse cx="12" cy="13.5" rx="9" ry="3.6"/><path d="M3 13.5C3.6 9.8 7.4 7.5 12 7.5s8.4 2.3 9 6"/>',
 undo:'<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H10"/>',
 pen:'<path d="M16.5 3.5l4 4L8 20H4v-4z"/><path d="M13.5 6.5l4 4"/>',
 save:'<path d="M5 3.5h10.5L20.5 8.5V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5z"/><path d="M7.5 3.5v5h7v-5M7 20.5v-6.5h10v6.5"/>',
 down:'<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
 up:'<path d="M12 20V9M7 13.5l5-5 5 5M5 4h14"/>',
 eye:'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
 copy:'<rect x="8.5" y="8.5" width="12" height="12" rx="2.5"/><path d="M5.5 15.5h-.5A1.5 1.5 0 0 1 3.5 14V5A1.5 1.5 0 0 1 5 3.5h9A1.5 1.5 0 0 1 15.5 5v.5"/>',
 chart:'<path d="M5 20v-8M12 20V5M19 20v-5"/>',
 trend:'<path d="M3.5 17l6-6 4 4 7-7"/><path d="M15 8h5.5v5.5"/>',
 leaf:'<path d="M5 19.5C5 11 10.5 5 20 4.5c0 9.5-6 15-14.5 15"/><path d="M5 19.5l7.5-7.5"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
 pause:'<path d="M9 5.5v13M15 5.5v13" stroke-width="2.6"/>',
 sync:'<path d="M20 11.5A8 8 0 0 0 6 6.5L4 8.5"/><path d="M4 3.5v5h5"/><path d="M4 12.5A8 8 0 0 0 18 17.5l2-2"/><path d="M20 20.5v-5h-5"/>',
 hash:'<path d="M4.5 9h15M4.5 15h15M10 4l-2 16M16 4l-2 16"/>',
 x:'<path d="M6 6l12 12M18 6L6 18"/>',
 check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><circle cx="12" cy="7.8" r=".6" fill="currentColor"/>',
 people:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 19.5c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17" cy="9" r="2.6"/><path d="M17.5 13.6c2.4.3 4 2.3 4 5"/>',
 cloud:'<path d="M7 18.5h10.5a4 4 0 0 0 .4-8 6 6 0 0 0-11.6 1.6A3.3 3.3 0 0 0 7 18.5z"/>',
 bolt:'<path d="M13 2.5L4.5 13.5H12l-1 8 8.5-11H12z"/>',
 spark:'<path d="M12 3.5l1.8 5.2 5.2 1.8-5.2 1.8L12 17.5l-1.8-5.2L5 10.5l5.2-1.8z"/><path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
 timer:'<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2M9.5 3h5"/>',
 zone:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 12h16M12 4v16"/>',
 hist:'<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5"/><path d="M3.5 3.8v4.7h4.7"/><path d="M12 7.5V12l3 2"/>',
 warn:'<path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.2" r=".6" fill="currentColor"/>',
 dots:'<circle cx="5.5" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.7" fill="currentColor" stroke="none"/>',
 trash:'<path d="M4.5 7h15"/><path d="M9.5 7V4.8h5V7"/><path d="M6.5 7l.8 12.2h9.4L17.5 7"/><path d="M10.2 10.5v5.5M13.8 10.5v5.5"/>',
 open:'<path d="M14 4.5h5.5V10"/><path d="M19.5 4.5L11 13"/><path d="M17.5 14v4.2a1.3 1.3 0 0 1-1.3 1.3H5.8a1.3 1.3 0 0 1-1.3-1.3V7.8a1.3 1.3 0 0 1 1.3-1.3H10"/>',
 unlink:'<circle cx="12" cy="12" r="8.5"/><path d="M8 12h8"/>',
 sliders:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
 camera:'<path d="M4 8.5h3l1.5-2.5h7L17 8.5h3a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.3" r="3.3"/>',
 pin:'<path d="M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
 wind:'<path d="M3 8.5h10.5a2.5 2.5 0 1 0-2.5-2.5M3 12.5h15.5a2.5 2.5 0 1 1-2.5 2.5M3 16.5h7a2.5 2.5 0 1 1-2.5 2.5"/>',
 person:'<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20c0-4 3.4-6.5 7.5-6.5s7.5 2.5 7.5 6.5"/>',
 map:'<path d="M3.5 6.5l5.5-2 6 2 5.5-2v13l-5.5 2-6-2-5.5 2z"/><path d="M9 4.5v13M15 6.5v13"/>',
 flame:'<path d="M12 3c.5 3.5 4.5 5.5 4.5 10a4.5 4.5 0 0 1-9 0c0-2 1-3.2 2-4.2.2 1.2.8 2 1.6 2.4C11 8.5 11 5.5 12 3z"/>',
 globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/>'};
const EMI2={'🖼':'camera','⚙':'sliders','☀':'sun','🏟':'zone','🎯':'target','↻':'turn','🛡':'shield','🏃':'run','🩹':'med','✖':'xc','🥏':'disc','↩':'undo','✏':'pen','✎':'pen','💾':'save','⬇':'down','⬆':'up','👁':'eye','📋':'copy','📊':'chart','📈':'trend','🌱':'leaf','🏖':'sun','⏸':'pause','🔄':'sync','🔢':'hash','✕':'x','✓':'check','ⓘ':'info','👥':'people','☁':'cloud','⚠':'warn','⚡':'bolt','✨':'spark','⏱':'timer','🔷':'zone','🕘':'hist','📍':'pin','💨':'wind','👤':'person','🌐':'globe','🗺':'map','🔥':'flame'};
/* le icone con un significato portano la loro classe: turnover arancio, difesa blu, meta subita rosso (i colori stanno nel CSS) */
const ICK={turn:' i-to',shield:' i-df',xc:' i-ko'};
export const svgI=k=>'<svg class="ic'+(ICK[k]||'')+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+ICP[k]+'</svg>';
const EMK=Object.keys(EMI2).join('|');
const EMRX=new RegExp('^\\s*('+EMK+')[\\uFE0E\\uFE0F]?\\s*','u'),EMG=new RegExp('('+EMK+')[\\uFE0E\\uFE0F]?\\s*','gu');
/* le emoji a metà riga (registro eventi, righe di stato, durate) diventano icone nei soli contenitori di testo dell'app; ⭐ e 💀 restano emoji perché sono volute */
const EMSEL='.nxh,.mu,.rcm,.rev,.pt,.pch>b,.hst,.hit,.pbg';
const CHV='<svg class="chv" viewBox="0 0 11 19" aria-hidden="true"><path d="M9.2 1.7L1.9 9.5l7.3 7.8" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export function iconize(root){if(!root)return;root.querySelectorAll('button.back,button.nbb').forEach(b=>{if(b.classList.contains('bkc'))return;const t=b.textContent.trim();if(t[0]!=='‹')return;b.setAttribute('aria-label',t.slice(1).trim()||'Indietro');b.innerHTML=CHV;b.classList.add('bkc')});root.querySelectorAll('button,h2,.pill,.cst,.hdb>span,button>span:first-child,.kt>.kl,.lnh,.flh>b,.sst').forEach(b=>{const n=b.firstChild;if(!n||n.nodeType!==3)return;const m=EMRX.exec(n.nodeValue);if(!m)return;const k=EMI2[m[1]];if(!k)return;
 n.nodeValue=n.nodeValue.slice(m[0].length);const t=document.createElement('template');t.innerHTML=svgI(k);b.insertBefore(t.content.firstChild,n);
 if(!n.nodeValue.trim()&&b.childNodes.length<=2){b.classList.add('icon-only');if(!b.getAttribute('aria-label'))b.setAttribute('aria-label',{x:'Elimina',check:'Fatto'}[k]||'')}});
 root.querySelectorAll(EMSEL).forEach(el=>{const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),L=[];for(let n;(n=w.nextNode());)if(n.parentElement&&!n.parentElement.closest('svg,option,textarea'))L.push(n);L.forEach(inl)})}
function inl(n){const v=n.nodeValue;EMG.lastIndex=0;if(!EMG.test(v))return;EMG.lastIndex=0;const f=document.createDocumentFragment();let i=0;for(let m;(m=EMG.exec(v));){if(m.index>i)f.append(v.slice(i,m.index));const t=document.createElement('template');t.innerHTML=svgI(EMI2[m[1]]);f.append(t.content.firstChild);i=m.index+m[0].length}if(i<v.length)f.append(v.slice(i));n.replaceWith(f)}
export const toISO=d=>{const m=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(d||'').trim());return m?m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0'):''};
export const fromISO=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||'');return m?m[3]+'/'+m[2]+'/'+m[1]:String(v||'').trim()};
export const cloudShort=()=>SYS.cloud==='ok'?'☁ Salvato online':SYS.cloud==='sync'?'☁ Salvataggio…':SYS.cloud==='err'?'⚠ Salvataggio online non riuscito: i dati restano sul dispositivo':SYS.localOk===false?(svLevel()==='retry'?'⏳ Salvataggio non riuscito: riprovo…':svLevel()==='copies'?'⚠ La memoria del dispositivo non salva: i dati sono nelle copie automatiche':'⚠ Nessun salvataggio attivo: scarica un backup da Impostazioni'):'☁ Salvato sul dispositivo';
