import {windHtmlAll} from './38b-vento.js';
import {S, UI} from './00a-stato.js';
import {esc} from './01-util.js';
import {TM} from './03-stato-dati.js';
import {fmt, nPl, pct} from './05-helper-partita.js';
import {bilancio, bilTxt, score} from './06-regole-partita.js';
import {teamNums} from './07-statistiche.js';
import {expCard, teamStats} from './12-vista-statistiche.js';
import {agg, catBar, conSection, curCat, inc, incAll, lineSection} from './16-aggregati-linee.js';
import {empty} from './17-stati-vuoti.js';
import {lvAnalysis, lvBar, lvSummary} from './27h-statistiche-livelli.js';
import {catOf} from './24-regole-mixed.js';
import {filtBar, fv, viewBar} from './26-filtri.js';
import {advHtml} from './27-statistiche-avanzate.js';
import {foldSecs, secx} from './30-icone-navigazione.js';
import {ptable} from './35-vista-tabella-giocatori.js';
export let GRP=[];
/* vinte–perse, coi pareggi solo se ci sono: «3–1», «3–1 · 1 pari» */
export const vpTxt=(r,s)=>r.w+s+r.l+(r.d?' · '+r.d+' pari':'');
/* righe per evento ('e') o avversario ('o') sulle partite incluse (games: solo queste, per il PDF). Vittorie e risultati sono della partita intera; mete, hold, break e clean seguono i filtri */
export function grpRows(kind,games){
 const L=(games||incAll()).filter(x=>x.points.length),M=new Map();
 L.forEach(x=>{let k,nmv;
  if(kind==='e'){const ev=x.ev&&S.events.find(e=>e.id===x.ev);k=ev?ev.id:'';nmv=ev?ev.name:'Senza evento'}
  else{const o=(x.name||'').trim().replace(/^vs\.?\s+/i,'').trim();if(!o||/^partita\s*\d*$/i.test(o))return;k=o.toLowerCase();nmv=o}
  if(!M.has(k))M.set(k,{name:nmv,gs:[],k});M.get(k).gs.push(x)});
 return [...M.values()].map(g=>{let gf=0,ga=0;const sc2=[],{w,l,d}=bilancio(g.gs),F=g.gs.map(x=>fv(x));
  F.forEach(x=>{const[u,t]=score(x);gf+=u;ga+=t});g.gs.forEach(x=>sc2.push(score(x).join('-')));
  const n=teamNums({points:[].concat(...F.map(x=>x.points)),cur:null,tos:[]});
  return{key:g.k,name:g.name,ids:g.gs.map(x=>x.id),np:g.gs.length,w,l,d,gf,ga,sc:sc2.join(' · '),hold:pct(n.hold,n.no),brk:pct(n.brk,n.nd),cl:pct(n.cl,n.hold),n}}).sort((a,b)=>b.np-a.np||a.name.localeCompare(b.name))}
function grpHtml(){
 const cur=UI.GSEL?UI.GSEL.ids.slice().sort().join(','):null,flt=UI.PER!=='all'||UI.CTX!=='all'?' Con i filtri attivi Mete, Hold, Break e Clean contano solo le mete scelte; V–P e risultati sono della partita intera.':'',mk=(t,kind,rows,note)=>{if(!rows.length)return '';
  return `<h2>${t}</h2><div class="card wrap" style="padding:6px 0"><table class="cmp grp"><tr><th></th><th>V–P</th><th>Mete</th><th>Hold</th><th>Break</th><th>Clean</th></tr>${rows.map(r=>{const i=GRP.push({ids:r.ids,name:r.name})-1,on=r.ids.slice().sort().join(',')===cur;
   return `<tr><td class="pname${on?' sorted':''}" style="white-space:normal;min-width:84px"><button class="stx tdb" data-a="grp" data-v="${i}"${on?' aria-pressed="true"':''}>${esc(r.name)}<span class="mu" style="display:block;font-size:var(--fs-th);font-weight:500;color:var(--mu)">${kind==='o'&&r.sc?esc(r.sc):r.np+(r.np===1?' partita':' partite')}</span></button></td><td>${vpTxt(r,'–')}</td><td>${r.gf}–${r.ga}</td><td>${r.hold}</td><td>${r.brk}</td><td>${r.cl}</td></tr>`}).join('')}</table></div><div class="mu" style="font-size:var(--fs-cap);margin:-4px 4px 12px">${note}${flt}</div>`};
 GRP=[];const ev=grpRows('e'),op=grpRows('o');
 return (S.events.length?mk('Per evento','e',ev,'Tocca un nome per vedere le statistiche solo di quell’evento; toccalo di nuovo per tornare a tutto. Mete = segnate–subite · Hold = mete segnate partendo in attacco · Break = mete segnate partendo in difesa · Clean = hold senza turnover.'):'')+mk('Per avversario','o',op,'Tocca un avversario per vedere le statistiche solo contro di lui; toccalo di nuovo per tornare a tutto. Sotto il nome trovi i punteggi degli scontri diretti.')}
const pool=()=>S.games.filter(g=>catOf(g)===curCat()&&(!S.tf||g.team===S.tf));
/* la riga in cima a Generali: quante partite, di che tipo, con quali filtri. Tutte le scelte stanno dentro, in un posto solo */
function allBar(full){const cat=catBar(),n=inc().length,L=pool(),tl=S.teams.some(t=>(t.cat==='M'?'M':'O')===curCat()),sel=UI.GSEL;
 return filtBar(null,full,{t:nPl(n,'partita','partite')+(n<L.length?' su '+L.length:''),on:!!sel||incAll().length<L.length,
  s:[S.games.some(g=>g.cat==='M')?(curCat()==='M'?'Mixed':'Open'):'',S.tf&&TM(S.tf)?esc(TM(S.tf).name):tl?'tutte le squadre':'',sel?'solo '+esc(sel.name):''].filter(Boolean),body:cat+selCard(L)})}
function selCard(L){const n=incAll().length;
 return `<div class='fls'><div style='display:flex;justify-content:space-between;align-items:center;gap:8px'><b>Partite incluse: ${n}/${L.length}</b><button data-a='selopen' style='min-height:38px;padding:4px 12px;flex:none'>${UI.SELOPEN?'Chiudi':'Scegli partite'}</button></div>${UI.SELOPEN?`<div class='row mt12'><button data-a='selall'>Tutte</button><button data-a='selnone'>Nessuna</button></div>${S.events.length?`<div class='mu mt8'>Solo un evento:</div><div class='chips'>${S.events.map(e=>`<button class='chip' data-a='exev' data-v='${e.id}'>${esc(e.name)}</button>`).join('')}</div>`:''}<div class="mt8">${L.map(g=>{const[u,t]=score(g),on=!(S.exc||[]).includes(g.id);return `<div class='pl'><span><b>${esc(g.name)}</b><div class='mu'>${esc(g.date||'')} · ${u}–${t}</div></span><button data-a='exct' data-v='${g.id}' class='${on?'on':''}' aria-pressed='${!!(on)}' style='min-width:92px'>${on?'Inclusa':'Esclusa'}</button></div>`}).join('')}</div>`:''}</div>`}
export function allHtml(){const L=inc(),g=agg();let k=0,tm=0;const bl=bilancio(L),op=k=>k-bl.w-bl.l-bl.d;L.forEach(x=>{if(!x.points.length)return;k++;if(!x.tend)return;if(x.t0)tm+=(x.tend>1?x.tend:Date.now())-x.t0});
 if(!S.games.length)return empty('chart','Qui vedrai le statistiche','Appena registri la prima partita compaiono i dati di squadra e giocatori, divisi per evento e per avversario.',[['Vai alle partite','tab','home','pri']]);
 if(!k)return `${allBar(false)}${empty('chart',L.length?'Nessuna meta registrata':'Nessuna partita selezionata',L.length?'Registra almeno una meta nelle partite incluse per vedere le statistiche.':'Hai escluso tutte le partite: usa \u201cScegli partite\u201d per includerne qualcuna.',L.length?null:[['Includi tutte le partite','selall',null,'pri']],1)}`;
 const n=teamNums(g);
 const hdr=`<div class='card'><b>${k} ${k===1?'partita':'partite'}</b> · ${bilTxt(bl)}${op(k)?' · '+op(k)+' in corso':''}<div class='mu'>${nPl(g.points.length,'meta','mete')} (${n.no} in attacco · ${n.nd} in difesa)${tm?' · <span class="nwr">⏱ '+fmt(tm)+'</span>':''}</div></div>`,lv=UI.LV||'r';
 const top=`${lvBar()}${allBar(lv==='d')}`;
 if(lv==='r')return `${top}${hdr}${lvSummary(g,agg(true),true)}`;
 if(lv==='a')return `${top}${lvAnalysis(g,agg(true))}`;
 const body=`${hdr}${teamStats(g)}<h2 id="plh">Per giocatore</h2>${ptable(g,true,true)}${viewBar()}${advHtml(g,true)}${lineSection(g)}${conSection()}${expCard('all',false,g)}`;
 return `${top}${grpHtml()}${windHtmlAll()}${secx(body)}${foldSecs(body)}`}
