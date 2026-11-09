import {windHtmlAll} from './38b-vento.js';
import {S, UI} from './00a-stato.js';
import {esc} from './01-util.js';
import {fmt, nPl, pct} from './05-helper-partita.js';
import {score} from './06-regole-partita.js';
import {teamNums} from './07-statistiche.js';
import {expCard, teamStats} from './12-vista-statistiche.js';
import {agg, catBar, conSection, curCat, inc, lineSection} from './16-aggregati-linee.js';
import {empty} from './17-stati-vuoti.js';
import {lvAnalysis, lvBar, lvSummary} from './27h-statistiche-livelli.js';
import {catOf} from './24-regole-mixed.js';
import {filtBar, viewBar} from './26-filtri.js';
import {advHtml} from './27-statistiche-avanzate.js';
import {foldSecs, secx} from './30-icone-navigazione.js';
import {ptable} from './35-vista-tabella-giocatori.js';
export let GRP=[];
export function grpRows(kind){
 const c=curCat(),L=S.games.filter(x=>catOf(x)===c&&(!S.tf||x.team===S.tf)&&x.points.length),M=new Map();
 L.forEach(x=>{let k,nmv;
  if(kind==='e'){const ev=x.ev&&S.events.find(e=>e.id===x.ev);k=ev?ev.id:'';nmv=ev?ev.name:'Senza evento'}
  else{const o=(x.name||'').trim().replace(/^vs\.?\s+/i,'').trim();if(!o||/^partita\s*\d*$/i.test(o))return;k=o.toLowerCase();nmv=o}
  if(!M.has(k))M.set(k,{name:nmv,gs:[],k});M.get(k).gs.push(x)});
 return [...M.values()].map(g=>{let w=0,l=0,gf=0,ga=0;const sc2=[];
  g.gs.forEach(x=>{const[u,t]=score(x);gf+=u;ga+=t;if(x.tend){u>t?w++:u<t&&l++}sc2.push(u+'-'+t)});
  const n=teamNums({points:[].concat(...g.gs.map(x=>x.points)),cur:null,tos:[]});
  return{key:g.k,name:g.name,ids:g.gs.map(x=>x.id),np:g.gs.length,w,l,gf,ga,sc:sc2.join(' · '),hold:pct(n.hold,n.no),brk:pct(n.brk,n.nd),cl:pct(n.cl,n.hold),n}}).sort((a,b)=>b.np-a.np||a.name.localeCompare(b.name))}
function grpHtml(){
 const cur=inc().map(x=>x.id).sort().join(','),mk=(t,kind,rows,note)=>{if(!rows.length)return '';
  return `<h2>${t}</h2><div class="card wrap" style="padding:6px 0"><table class="cmp grp"><tr><th></th><th>V–P</th><th>Mete</th><th>Hold</th><th>Break</th><th>Clean</th></tr>${rows.map(r=>{const i=GRP.push(r.ids)-1,on=r.ids.slice().sort().join(',')===cur;
   return `<tr><td class="pname${on?' sorted':''}" style="white-space:normal;min-width:84px"><button class="stx tdb" data-a="grp" data-v="${i}"${on?' aria-pressed="true"':''}>${esc(r.name)}<span class="mu" style="display:block;font-size:var(--fs-th);font-weight:500;color:var(--mu)">${kind==='o'&&r.sc?esc(r.sc):r.np+(r.np===1?' partita':' partite')}</span></button></td><td>${r.w}–${r.l}</td><td>${r.gf}–${r.ga}</td><td>${r.hold}</td><td>${r.brk}</td><td>${r.cl}</td></tr>`}).join('')}</table></div><div class="mu" style="font-size:var(--fs-cap);margin:-4px 4px 12px">${note}</div>`};
 GRP=[];const ev=grpRows('e'),op=grpRows('o');
 return (S.events.length?mk('Per evento','e',ev,'Tocca un nome per vedere le statistiche solo di quell’evento (con "Scegli partite" → Tutte torni a tutto). Mete = segnate–subite · Hold = mete segnate partendo in attacco · Break = mete segnate partendo in difesa · Clean = hold senza turnover.'):'')+mk('Per avversario','o',op,'Tocca un avversario per vedere le statistiche solo contro di lui. Sotto il nome trovi i punteggi degli scontri diretti.')}
function selCard(){const c=curCat(),L=S.games.filter(g=>catOf(g)===c&&(!S.tf||g.team===S.tf)),n=inc().length;
 return `<div class='card'><div style='display:flex;justify-content:space-between;align-items:center;gap:8px'><b>Partite incluse: ${n}/${L.length}</b><button data-a='selopen' style='min-height:38px;padding:4px 12px;flex:none'>${UI.SELOPEN?'Chiudi':'Scegli partite'}</button></div>${UI.SELOPEN?`<div class='row mt12'><button data-a='selall'>Tutte</button><button data-a='selnone'>Nessuna</button></div>${S.events.length?`<div class='mu mt8'>Solo un evento:</div><div class='chips'>${S.events.map(e=>`<button class='chip' data-a='exev' data-v='${e.id}'>${esc(e.name)}</button>`).join('')}</div>`:''}<div class="mt8">${L.map(g=>{const[u,t]=score(g),on=!(S.exc||[]).includes(g.id);return `<div class='pl'><span><b>${esc(g.name)}</b><div class='mu'>${esc(g.date||'')} · ${u}–${t}</div></span><button data-a='exct' data-v='${g.id}' class='${on?'on':''}' aria-pressed='${!!(on)}' style='min-width:92px'>${on?'Inclusa':'Esclusa'}</button></div>`}).join('')}</div>`:''}</div>`}
export function allHtml(){const L=inc(),g=agg();let w=0,l=0,k=0,tm=0;L.forEach(x=>{if(!x.points.length)return;k++;if(!x.tend)return;const[u,t]=score(x);u>t?w++:u<t&&l++;if(x.t0)tm+=(x.tend>1?x.tend:Date.now())-x.t0});
 if(!S.games.length)return empty('chart','Qui vedrai le statistiche','Appena registri la prima partita compaiono i dati di squadra e giocatori, divisi per evento e per avversario.',[['Vai alle partite','tab','home','pri']]);
 if(!k)return `${catBar()}${selCard()}${empty('chart',L.length?'Nessuna meta registrata':'Nessuna partita selezionata',L.length?'Registra almeno una meta nelle partite incluse per vedere le statistiche.':'Hai escluso tutte le partite: usa \u201cScegli partite\u201d per includerne qualcuna.',L.length?null:[['Includi tutte le partite','selall',null,'pri']],1)}`;
 const n=teamNums(g);
 const hdr=`<div class='card'><b>${k} ${k===1?'partita':'partite'}</b> · ${w} ${w===1?'vinta':'vinte'} · ${l} ${l===1?'persa':'perse'}${k-w-l?' · '+(k-w-l)+' in corso':''}<div class='mu'>${nPl(g.points.length,'meta','mete')} (${n.no} in attacco · ${n.nd} in difesa)${tm?' · ⏱ '+fmt(tm):''}</div></div>`,lv=UI.LV||'r';
 const top=`${catBar()}${selCard()}${lvBar()}${filtBar(null,lv==='d')}`;
 if(lv==='r')return `${top}${hdr}${lvSummary(g,agg(true),true)}`;
 if(lv==='a')return `${top}${lvAnalysis(g,agg(true))}`;
 const body=`${hdr}${teamStats(g)}<h2 id="plh">Per giocatore</h2>${ptable(g,true,true)}${viewBar()}${advHtml(g,true)}${lineSection(g)}${conSection()}${expCard('all',false,g)}`;
 return `${top}${grpHtml()}${windHtmlAll()}${secx(body)}${foldSecs(body)}`}
