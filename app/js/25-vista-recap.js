import {UI} from './00a-stato.js';
import {esc} from './01-util.js';
import {bcOf, bk, evs, fmt, isEnd, last, nm, nPl, sc} from './05-helper-partita.js';
import {chips, evText} from './08-vista-home.js';
import {CHD} from './30-icone-navigazione.js';
import {issues} from './36-regole-modifica.js';
/* ---- la cronologia: una riga per meta, che si apre con un tocco ----
   Chiusa: numero, esito, chi ha segnato (o quanti turnover, se l'abbiamo subita) e punteggio. Aperta: tutti gli eventi, chi era in campo (⭐/💀) e «Modifica meta».
   Una sola aperta alla volta. UI.MO = {n, i}: la meta aperta (i = null: nessuna) finché il numero di mete non cambia; poi vale di nuovo quella proposta dalla pagina. */
const who=id=>`<span class="nwr">${id==='unk'?'non ricordo':esc(nm(id))}</span>`;
function brief(p){const e=last(p),to=evs(p,'to').length;
 return e&&e.t==='goal'?(e.a?who(e.s)+(e.a==='unk'?'':' · <span class="nwr">assist '+(esc(nm(e.a)))+'</span>'):who(e.s)+' · Callahan'):to?nPl(to,'turnover','turnover')+(to===1?' nostro':' nostri'):isEnd(p)?(p.type==='D'&&!bcOf(p)?'disco mai recuperato':'nessun turnover nostro'):''}
export const recapOpen=(g,dflt)=>UI.MO&&UI.MO.n===g.points.length?UI.MO.i:dflt;
export function recapCard(g,p,i,open){
 const end=isEnd(p),win=end&&sc(p),b=bk(p);
 let u=0,t=0;g.points.slice(0,i+1).forEach(q=>{if(isEnd(q)){sc(q)?u++:t++}});
 const tag=!end?'IN CORSO':win?(p.type==='D'?'BREAK':'GOAL'):(p.type==='O'?'BREAK SUBITO':'SUBITA'),cls=!end?'live':win?'win':'loss';
 const det=p.events.filter(e=>['pull','to','opp','def','inj','goal'].includes(e.t)),tm=g.tos.filter(x=>x.pt===i),bc=bcOf(p),bf=brief(p),iss=issues(p);
 const ico=p.type==='D'?'🛡':'🏃',info=`${p.type==='D'?'🛡 Difesa':'🏃 Attacco'}${p.z?' · 🔷 zona':''}`;
 return `<div class="rc ${cls}${b?' brk':''}${open?' op':''}"><button class="rch" data-a="mop" data-v="${i}" aria-expanded="${!!open}"><span class="rcb">${i+1}</span><span class="rcm"><span class="rtag">${tag}</span>${iss.length?' <span class="red" role="img" aria-label="da controllare">⚠</span>':''}<span class="mu">${open?info+(p.maj?' · '+(p.maj==='M'?'più uomini':'più donne'):'')+(p.t1?' · ⏱ '+fmt(p.t1-p.t0):'')+(bc?' · '+nPl(bc,'break chance','break chance'):''):ico+' '+(p.z?'🔷 zona · ':'')+(bf||(p.type==='D'?'Difesa':'Attacco'))}</span></span>${end?`<span class="rsc">${u}<i>–</i>${t}</span>`:''}${CHD}</button>${open?`${det.length?`<div class="rev">${det.map(e=>`<div>${evText(e)}</div>`).join('')}</div>`:''}${tm.length?`<div class="mu mt6">${tm.map(x=>'⏸ timeout '+(x.team==='us'?'noi':'loro')).join(' · ')}</div>`:''}${iss.length?`<div class="mu mt6">⚠ Da controllare: ${iss.map(esc).join('; ')}</div>`:''}<div class="chips">${chips(p,i)}</div><button data-a="ed" data-i="${i}" class="rce">✏ Modifica meta</button>`:''}</div>`}
/* durante la partita: dalla più recente, che è già aperta (si controlla quello che si è appena registrato) */
export function recapSection(g){const A=g.points;if(!A.length)return '';const o=recapOpen(g,A.length-1);return `<h2>Recap per meta</h2><div class="recaps">${A.map((p,i)=>recapCard(g,p,i,i===o)).reverse().join('')}</div>`}
