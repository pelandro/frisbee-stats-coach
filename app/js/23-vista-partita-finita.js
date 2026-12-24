import {S} from './00a-stato.js';
import {esc} from './01-util.js';
import {allPts, dur, pct} from './05-helper-partita.js';
import {esito, score} from './06-regole-partita.js';
import {teamNums} from './07-statistiche.js';
import {tOf} from './08-vista-home.js';
import {trendHtml} from './25-vista-recap.js';
import {notesCard} from './37-vista-modifica.js';
export function finishedHtml(g){
 const[u,t]=score(g),n=teamNums(g),A=allPts(g);
 const[res,col,col2]={l:['SCONFITTA','#d0362a','#a8261b'],d:['PAREGGIO','#4a5a6a','#33404d']}[esito(g)]||['VITTORIA','#17845b','#0e6545'];
 const evn=g.ev?(S.events.find(e=>e.id===g.ev)||{name:''}).name:'';
 const sub=[evn,g.day?'Day '+g.day:'',g.date||'',tOf(g)?'ore '+tOf(g):'',g.t0?'durata '+dur(g):'',A.length+' mete'].filter(Boolean).map(esc).join(' · ');
 const tile=(l,v,sb)=>`<div class="kt"><div class="kl">${l}</div><div class="kv"><b>${v}</b></div>${sb?`<div class="ks">${sb}</div>`:''}</div>`;
 /* quattro numeri chiave; il resto (break chance, clean hold, pull dentro, durata delle mete…) è in Statistiche */
 const tiles=[tile('⚡ Break',n.brk+'/'+n.nd,pct(n.brk,n.nd)+' delle mete partite in difesa'),tile('🏃 Hold',n.hold+'/'+n.no,pct(n.hold,n.no)+' delle mete in attacco'),tile('↻ Turnover',n.tot,'lancio '+n.l+(n.ix?' · intercetto '+n.ix:'')+' · presa '+n.pr+' · stall '+n.so),tile('🛡 Difese',n.df,'tuffo '+n.tf+' · stall '+n.sd+' · err. avv. '+n.oe)].join('');
 return `<div class="banner" style="background:linear-gradient(135deg,${col},${col2})"><div class="bt">${res}</div><div class="bs">${u} – ${t}</div><div class="bi">${sub}</div></div>
 <div class="card"><div class="kts">${tiles}</div></div>
 <h2>Andamento gara</h2><div class="card">${trendHtml(g)}</div>
 ${notesCard(g)}<button class="big pri" data-a="pdf" data-v="${g.id}">⬇ Scarica PDF</button><button class="big mt8" data-a="img" data-v="${g.id}">🖼 Immagine per la chat</button><button class="big mt8" data-a="tab" data-v="stats">📊 Statistiche complete e modifica</button><button class="big mt8" data-a="reopen">Riapri partita</button>`}
