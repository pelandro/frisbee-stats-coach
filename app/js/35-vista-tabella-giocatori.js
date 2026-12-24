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
const PC=[['name','Giocatore',r=>`<td class='pname${UI.SORT.k==='name'?' sorted':''}'><button class='stx tdb' data-a='pl' data-v='${r.id}'>${esc(r.name)}</button></td>`],['pt','Mete',r=>r.pt],['pa','M.Att',r=>r.pa],['pd','M.Dif',r=>r.pd],['g','Goal',r=>r.g],['a','Ass',r=>r.a],['ga','G+A',r=>r.ga],['gam','G+A/meta',r=>r.pt?dec(r.gam,2):'–'],['pm','+/−',r=>fpm(r.pm)],['to','TO',r=>r.to],['df','Dif',r=>r.df],['st','⭐',r=>r.st],['sk','💀',r=>r.sk],['pl','Pull',r=>r.pl?r.pin+'/'+r.pl:'–'],
 ['mpg','Mete/partita',r=>r.gp?dec(r.mpg,1):'–',2]];   /* 2 = solo nelle statistiche generali (più partite) */
const LEG='Mete = mete giocate (M.Att / M.Dif = mete partite in attacco / in difesa) · Ass = assist (il Callahan vale come goal e come assist) · G+A = goal + assist · G+A/meta = goal + assist per meta giocata · +/− = goal + assist + difese − turnover · TO = turnover · Dif = difese · ⭐ / 💀 = giocate spettacolari / giocate da dimenticare · Pull = dentro / totali · Mete/partita (solo nelle generali) = media delle mete giocate nelle partite in cui il giocatore era presente · Nei recap: ↻ = turnover · 🩹 = infortunio';
/* nome esteso delle colonne abbreviate: tooltip col mouse e nome per VoiceOver (che comincia con il testo visibile) */
export const COLN={name:'Giocatore',pt:'Mete giocate',pa:'Mete giocate partendo in attacco',pd:'Mete giocate partendo in difesa',g:'Goal',a:'Assist',ga:'Goal più assist',gam:'Goal più assist per meta giocata',pm:'Goal + assist + difese − turnover',to:'Turnover',df:'Difese',st:'Giocate spettacolari',sk:'Giocate da dimenticare',pl:'Pull dentro su totali',mpg:'Mete giocate per partita'};
const TH=cs=>'<tr>'+cs.map(([k,l])=>`<th class='thc${UI.SORT.k===k?' sorted':''}'${UI.SORT.k===k?` aria-sort='${UI.SORT.d>0?'ascending':'descending'}'`:''}><button class='stx tdb' data-a='sort' data-v='${k}'${COLN[k]&&COLN[k]!==l?` title='${COLN[k]}' aria-label='${l}: ${COLN[k]}'`:''}>${l}${UI.SORT.k===k?(UI.SORT.d>0?' ▲':' ▼'):''}</button></th>`).join('')+'</tr>';
const BESTK=['g','a','ga','gam','pm','df','st'];
const prow=(r,cs,mx)=>'<tr>'+cs.map(c=>{const v=c[2](r);if(c[0]==='name')return v;const cl=(UI.SORT.k===c[0]?'sorted':'')+(mx&&mx[c[0]]!=null&&r[c[0]]===mx[c[0]]?' best':'');return `<td${cl.trim()?` class='${cl.trim()}'`:''}>${v}</td>`}).join('')+'</tr>';
/* tutte le colonne sempre visibili (scorrono di lato, il nome resta fermo): niente «altre colonne». Sparo, tuffo, stall e Callahan non sono più colonne (restano nei dati, nei recap e nella scheda del giocatore). */
export function ptable(g,only,gen){const cs=PC.filter(c=>!c[3]||gen),ge=g.cat==='M'?UI.GEN:'all',rs=srt((only?stats(g).filter(r=>r.pt):stats(g)).filter(r=>ge==='all'||r.gen===ge)),mx={};
 if(rs.length>1)cs.forEach(c=>{if(BESTK.includes(c[0])){const m=Math.max(...rs.map(r=>+r[c[0]]||0));if(m>0)mx[c[0]]=m}});
 return `<div class='card wrap pw' style='padding:6px 10px'>${rs.length?`<table class='ptab'>${TH(cs)}${rs.map(r=>prow(r,cs,mx)).join('')}</table>`:empty('team','Nessun giocatore in campo','Le statistiche per giocatore compaiono dopo la prima meta.',null,'in')}</div><div class='lgr'><button class='lgb' data-a='open' data-v='leg' aria-expanded="${!!OPEN.leg}">ⓘ Legenda${CHD}</button><span class='mu fs12'>Tocca un’intestazione per ordinare · un nome per la scheda · scorri di lato per le altre colonne</span></div>${OPEN.leg?`<div class='legend mu'>${LEG}</div>`:''}`}
