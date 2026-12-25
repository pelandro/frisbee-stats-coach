import {S} from './00a-stato.js';
import {dec, esc} from './01-util.js';
import {allPts, dur, nPl} from './05-helper-partita.js';
import {esito, score} from './06-regole-partita.js';
import {teamNums} from './07-statistiche.js';
import {tOf} from './08-vista-home.js';
import {kpi, tile, tiles} from './12a-componenti-dati.js';
import {matchTrend} from './18-vista-andamento.js';
import {fillList} from './36c-completa.js';
import {notesCard} from './37-vista-modifica.js';
export function finishedHtml(g){
 const[u,t]=score(g),n=teamNums(g),A=allPts(g);
 const[res,col,col2]={l:['SCONFITTA','#d0362a','#a8261b'],d:['PAREGGIO','#4a5a6a','#33404d']}[esito(g)]||['VITTORIA','#17845b','#0e6545'];
 const evn=g.ev?(S.events.find(e=>e.id===g.ev)||{name:''}).name:'';
 const sub=[evn,g.day?'Giorno '+g.day:'',g.date||'',tOf(g)?'ore '+tOf(g):'',g.t0?'durata '+dur(g):'',A.length+' mete'].filter(Boolean).map(esc).join(' · ');
 const m=n.no+n.nd,todo=fillList(g.id).length;
 /* quattro numeri, nel formato di tutta l'app (percentuale e «x su N»); come è nato il risultato e chi ha inciso sono in Statistiche */
 const T=tiles(kpi('⚡ Break',n.brk,n.nd)+kpi('🏃 Hold',n.hold,n.no)+tile('↻ Turnover',n.tot,m?dec(n.tot/m,2)+' per meta':'')+tile('🛡 Difese',n.df,nPl(n.oe,'errore avversario','errori avversari')));
 return `<div class="banner" style="background:linear-gradient(135deg,${col},${col2})"><div class="bt">${res}</div><div class="bs">${u} – ${t}</div><div class="bi">${sub}</div></div>
 <div class="card">${T}</div>
 <button class="big pri" data-a="tab" data-v="stats">📊 Apri le statistiche</button>${todo?`<button class="big mt8" data-a="fill">✏ Completa ${nPl(todo,'turnover','turnover')} <small class="mu">tipo e posizione</small></button>`:''}
 ${matchTrend(g)}
 ${notesCard(g)}<h2>Condividi</h2><div class="card"><button class="big" data-a="pdf" data-v="${g.id}">⬇ Scarica PDF</button><button class="big mt8" data-a="img" data-v="${g.id}">🖼 Immagine per la chat</button></div><button class="big mt8" data-a="reopen">Riapri partita</button>`}
