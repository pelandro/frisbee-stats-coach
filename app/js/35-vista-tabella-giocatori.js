import {S, UI} from './00a-stato.js';
import {dec, esc, fpm} from './01-util.js';
import {G} from './05-helper-partita.js';
import {stats} from './07-statistiche.js';
import {empty} from './17-stati-vuoti.js';
import {OPEN} from './26-filtri.js';
import {CHD} from './30-icone-navigazione.js';
export const srt=r=>{if(!UI.SORT.k)return r;
 if(UI.SORT.k==='name')return r.slice().sort((a,b)=>{const x=a.num==null||a.num===''?1e6:+a.num,y=b.num==null||b.num===''?1e6:+b.num;return((x-y)||a.name.localeCompare(b.name))*UI.SORT.d});const k=UI.SORT.k,f=x=>k==='name'?x.name.toLowerCase():k==='pl'?x.pl*1000+x.pin:x[k];return r.slice().sort((a,b)=>{const x=f(a),y=f(b);return(typeof x==='string'?x.localeCompare(y):x-y)*UI.SORT.d})};
export const skey=()=>{const g=S.gid?G():null;return [S.tab,S.gid,S.nf?1:0,S.evId,UI.ED,UI.PLY,UI.P?UI.P.k:'',UI.CFM?UI.CFM.k:'',UI.SHEET?UI.SHEET.k:'',UI.REP||'',g?(g.cur?1:0)+'.'+g.points.length+'.'+(g.tend?1:0):''].join('|')};
const PC=[['name','Giocatore',r=>`<td data-a='pl' data-v='${r.id}' class='pname${UI.SORT.k==='name'?' sorted':''}'>${esc(r.name)}</td>`],['pt','Mete',r=>r.pt],['pa','M.Att',r=>r.pa],['pd','M.Dif',r=>r.pd],['g','Goal',r=>r.g],['a','Ass',r=>r.a],['ga','G+A',r=>r.ga],['pm','+/−',r=>fpm(r.pm)],['to','TO',r=>r.to],['df','Dif',r=>r.df],['st','⭐',r=>r.st],['sk','💀',r=>r.sk],['pl','Pull',r=>r.pl?r.pin+'/'+r.pl:'–'],
 ['mpg','Mete/partita',r=>r.gp?dec(r.mpg,1):'–',2],['gam','G+A/meta',r=>r.pt?dec(r.gam,2):'–',1],['sp','Sp',r=>r.sp,1],['tf','Tf',r=>r.tf,1],['sd','Stall',r=>r.sd,1],['toc','TO centro',r=>r.toc,1],['tom','TO meta',r=>r.tom,1],['cal','Callahan',r=>r.cal,1]];
const LEG='Mete = mete giocate (M.Att / M.Dif = mete partite in attacco / in difesa) · Ass = assist (il Callahan vale come goal e come assist) · G+A = goal + assist · +/− = goal + assist + difese − turnover · TO = turnover · Dif = difese · ⭐ / 💀 = giocate spettacolari / dio porco · Pull = dentro / totali · Nei recap: ↻ = turnover · 🩹 = infortunio';
const LEGX='Mete, G+A e +/− sono ripetute qui per confrontarle subito con le avanzate · Mete/partita = media delle mete giocate nelle partite in cui il giocatore era presente · G+A/meta = goal + assist per meta giocata · Sp = assist di sparo · Tf = difese in tuffo · Stall = difese con stall out · TO centro / TO meta = turnover a centro campo / in meta · Callahan = goal segnati su Callahan';
const TH=cs=>'<tr>'+cs.map(([k,l])=>`<th data-a='sort' data-v='${k}' class='${UI.SORT.k===k?'sorted':''}'>${l}${UI.SORT.k===k?(UI.SORT.d>0?' ▲':' ▼'):''}</th>`).join('')+'</tr>';
const BESTK=['g','a','ga','gam','pm','df','tf','st'];
const prow=(r,cs,mx)=>'<tr>'+cs.map(c=>{const v=c[2](r);if(c[0]==='name')return v;const cl=(UI.SORT.k===c[0]?'sorted':'')+(mx&&mx[c[0]]!=null&&r[c[0]]===mx[c[0]]?' best':'');return `<td${cl.trim()?` class='${cl.trim()}'`:''}>${v}</td>`}).join('')+'</tr>';
export function ptable(g,only,adv,gen){const cs=PC.filter(c=>c[0]==='name'||(adv?(c[3]&&(c[3]!==2||gen))||['pt','ga','pm'].includes(c[0]):!c[3])),k=adv?'legx':'leg',ge=g.cat==='M'?UI.GEN:'all',rs=srt((only?stats(g).filter(r=>r.pt):stats(g)).filter(r=>ge==='all'||r.gen===ge)),mx={};
 if(rs.length>1)cs.forEach(c=>{if(BESTK.includes(c[0])){const m=Math.max(...rs.map(r=>+r[c[0]]||0));if(m>0)mx[c[0]]=m}});
 return `<div class='card wrap pw' style='padding:6px 10px'>${rs.length?`<table class='ptab'>${TH(cs)}${rs.map(r=>prow(r,cs,mx)).join('')}</table>`:empty('team','Nessun giocatore in campo','Le statistiche per giocatore compaiono dopo la prima meta.',null,'in')}</div><div class='lgr'><button class='lgb' data-a='open' data-v='${k}' aria-expanded="${!!OPEN[k]}">ⓘ Legenda${CHD}</button>${adv?'':`<span class='mu fs12'>Tocca un’intestazione per ordinare · un nome per la scheda</span>`}</div>${OPEN[k]?`<div class='legend mu'>${adv?LEGX:LEG}</div>`:''}`}
