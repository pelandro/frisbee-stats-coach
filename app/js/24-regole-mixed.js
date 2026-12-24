import {S} from './00a-stato.js';
import {G} from './05-helper-partita.js';
import {score, selType} from './06-regole-partita.js';
export const dn=p=>(p.num!=null&&p.num!==''?'#'+p.num+' ':'')+p.name;
export const isMx=g=>g.cat==='M',catOf=g=>g.cat==='M'?'M':'O';
export const gOf=id=>{const f=r=>r&&r.find(p=>p.id===id),q=f((G()||{}).roster)||f(S.roster)||[].concat(...S.games.map(x=>x.roster)).find(p=>p.id===id);return q&&q.gen||null};
const ratio=g=>{const n=g.maxp||5,b=Math.ceil(n/2);return[b,n-b]};
const suggMaj=g=>{if(!g.A)return null;const i=g.points.length%4;return(i===0||i===3)?g.A:(g.A==='M'?'F':'M')};
export const effMaj=g=>g.mj||suggMaj(g);
function gcount(g){let m=0,f=0,x=0;g.sel.forEach(id=>{const r=g.roster.find(p=>p.id===id);if(r&&r.gen==='M')m++;else if(r&&r.gen==='F')f++;else x++});return{m,f,x}}
export function mxOk(g){if(!isMx(g)||needN(g)<(g.maxp||5))return{ok:true};
 const mj=effMaj(g);if(!mj)return{ok:false,msg:'Scegli quale maggioranza gioca questa meta'};
 const[b,sm]=ratio(g),c=gcount(g),wm=mj==='M'?b:sm,wf=mj==='M'?sm:b;
 if(c.x)return{ok:false,msg:'Ci sono giocatori senza genere: impostalo nella tab Squadra',wm,wf,c,mj};
 return{ok:c.m===wm&&c.f===wf,msg:c.m===wm&&c.f===wf?'':'Servono '+wm+' uomini e '+wf+' donne',wm,wf,c,mj}}
/* quota già raggiunta per un genere (solo con la maggioranza nota e i giocatori tutti con genere): serve a spegnere i nomi che non si possono più aggiungere */
export const genFull=g=>{const r=mxOk(g);return r.c&&!r.c.x?{M:r.c.m>=r.wm,F:r.c.f>=r.wf,wm:r.wm,wf:r.wf}:{}};
/* ABBA: la maggioranza si sceglie liberamente fino alla fine della prima meta; poi la sequenza è fissa */
export const majLocked=g=>isMx(g)&&!!g.A&&g.points.length>0;
/* dalla seconda meta la maggioranza è decisa dall'ABBA: basta una riga dentro «Meta N» (null = serve la scheda intera: maggioranza da scegliere o giocatori senza genere) */
export function mixLine(g){if(!majLocked(g))return null;const r=mxOk(g);if(!r.c||r.c.x)return null;return{maj:r.mj==='M'?'Più uomini':'Più donne',m:r.c.m,wm:r.wm,f:r.c.f,wf:r.wf}}
export function mixCard(g){if(!isMx(g))return '';const r=mxOk(g),sg=suggMaj(g),[b,sm]=ratio(g),mj=effMaj(g),lk=majLocked(g);
 const bt=(v,l)=>`<button data-a="maj" data-v="${v}" class="${mj===v?'on':''}" aria-pressed="${!!(mj===v)}">${l}</button>`;
 const cnt=r.c?`<div class="mu mt12">In campo: <b style="color:${r.c.m===r.wm?'var(--ac)':'var(--rd)'}">Uomini ${r.c.m}/${r.wm}</b> · <b style="color:${r.c.f===r.wf?'var(--ac)':'var(--rd)'}">Donne ${r.c.f}/${r.wf}</b></div>`:'';
 if(mixLine(g))return '';
 const head=`<div class="pch"><b>Mixed · rapporto ${b}-${sm}</b>${sg?`<span class="pill">ABBA · ${lk?'fissa':'suggerita'}: ${sg==='M'?'uomini':'donne'}</span>`:''}</div>`;
 const pick=lk?`<div class="mu" style="margin:4px 0 8px">Maggioranza in campo in questa meta: <b>${sg==='M'?'più uomini':'più donne'}</b> (${b}-${sm}). L’ABBA si può cambiare solo durante la prima meta.</div>`
  :`<div class="mu" style="margin:4px 0 8px">${g.points.length||g.A?'Maggioranza in campo in questa meta':'Prima meta: scegli la maggioranza (poi l’app propone A-B-B-A). Si può cambiare solo fino alla fine della prima meta.'}</div><div class="row segc">${bt('M','Più uomini ('+b+'-'+sm+')')}${bt('F','Più donne ('+b+'-'+sm+')')}</div>`;
 return `<div class="card">${head}${pick}${cnt}${r.ok||r.c&&!r.c.x&&r.c.m+r.c.f<r.wm+r.wf?'':`<p class="red mt8 fs14">${r.msg}</p>`}</div>`}

export const needN=g=>Math.min(g.maxp||5,g.roster.length);
/* ---- STATO DELLA FORMAZIONE (partita «creata» o «pronta») ----
   Una partita si può creare anche con la formazione incompleta, ma una meta non comincia finché la linea non rispetta le regole di sempre:
   numero giusto di giocatori (needN), rapporto uomini/donne nel Mixed (mxOk), tipo di meta scelto. Qui si dice a che punto si è e cosa manca, con le stesse regole del tasto «Inizia meta».
   Ritorna {need, have, missing, lineOk (numero e Mixed a posto), ready (si può iniziare), items (cosa manca, in italiano)}. */
export function lineState(g){const need=needN(g),have=g.sel.length,missing=Math.max(0,need-have),mx=mxOk(g),items=[];
 if(missing)items.push(have+'/'+need+' giocatori selezionati: '+(missing===1?'ne manca 1':'ne mancano '+missing));
 else if(have>need)items.push(have+'/'+need+' giocatori selezionati: ne hai scelti '+(have-need)+' in più');
 if(!mx.ok){const c=mx.c;items.push(!c?mx.msg.charAt(0).toLowerCase()+mx.msg.slice(1):c.x?'ci sono giocatori senza genere: impostalo in Squadra':'Mixed: servono '+mx.wm+' uomini e '+mx.wf+' donne (ora '+c.m+' e '+c.f+')')}
 const lineOk=have===need&&mx.ok,type=selType(g),cap=score(g).some(x=>x>=(g.cap||15));
 if(lineOk&&!type&&!cap)items.push('scegli se si inizia in attacco o in difesa');
 return{need,have,missing,lineOk,ready:lineOk&&!!type&&!cap,items}}
/* che cosa fare adesso per poter iniziare la meta, detto come un'azione («Scegli ancora 1 uomo e 2 donne»). '' = si può iniziare. È la scritta del tasto «Inizia meta» finché è spento */
export function startWhy(g){const need=needN(g),have=g.sel.length,mx=mxOk(g),c=mx.c&&!mx.c.x?mx.c:null,q=(n,a,b)=>n+' '+(n===1?a:b);
 if(score(g).some(x=>x>=(g.cap||15)))return 'Punteggio massimo raggiunto';
 if(isMx(g)&&!mx.ok&&!mx.c)return 'Scegli la maggioranza di questa meta';
 if(c){const L=[[mx.wm-c.m,'uomo','uomini'],[mx.wf-c.f,'donna','donne']],f=s=>L.filter(x=>x[0]*s>0).map(x=>q(Math.abs(x[0]),x[1],x[2])).join(' e '),add=f(1),rem=f(-1);
  if(rem)return 'Togli '+rem+(add?', scegli '+add:'');
  if(add)return 'Scegli ancora '+add}
 if(have!==need)return have<need?'Scegli ancora '+q(need-have,'giocatore','giocatori'):'Togli '+q(have-need,'giocatore','giocatori');
 if(!mx.ok)return 'Giocatori senza genere: impostalo in Squadra';
 return selType(g)?'':'Scegli se si inizia in attacco o in difesa'}
/* tra i presenti si può formare una linea Mixed valida? n = giocatori in campo; gens = i generi dei presenti ('M', 'F' o altro = senza genere) */
export function mixFeasible(n,gens){let m=0,f=0,x=0;gens.forEach(q=>{if(q==='M')m++;else if(q==='F')f++;else x++});const b=Math.ceil(n/2),sm=n-b;
 return{m,f,x,b,sm,ok:(m>=b&&f>=sm)||(m>=sm&&f>=b)}}
