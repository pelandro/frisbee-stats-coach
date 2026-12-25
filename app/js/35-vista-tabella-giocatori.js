import {S, UI} from './00a-stato.js';
import {dec, esc, fpm} from './01-util.js';
import {G, pct} from './05-helper-partita.js';
import {ONF, stats, teamNums} from './07-statistiche.js';
import {per10} from './12a-componenti-dati.js';
import {empty} from './17-stati-vuoti.js';
import {OPEN} from './26-filtri.js';
import {trkStatAll} from './27b-avanzata-statistiche.js';
import {trkLegend, trkPlayersHtml} from './27c-avanzata-vista-statistiche.js';
import {CHD} from './30-icone-navigazione.js';
export const srt=r=>{if(!UI.SORT.k)return r;
 if(UI.SORT.k==='name')return r.slice().sort((a,b)=>{const x=a.num==null||a.num===''?1e6:+a.num,y=b.num==null||b.num===''?1e6:+b.num;return((x-y)||a.name.localeCompare(b.name))*UI.SORT.d});const k=UI.SORT.k,f=x=>k==='name'?x.name.toLowerCase():k==='pl'?x.pl*1000+x.pin:x[k];return r.slice().sort((a,b)=>{const x=f(a),y=f(b);return(typeof x==='string'?x.localeCompare(y):x-y)*UI.SORT.d})};
export const skey=()=>{const g=S.gid?G():null;return [S.tab,S.gid,S.nf?1:0,S.evId,UI.ED,UI.PLY,UI.P?UI.P.k:'',UI.CFM?UI.CFM.k:'',UI.SHEET?UI.SHEET.k:'',UI.REP||'',g?(g.cur?1:0)+'.'+g.points.length+'.'+(g.tend?1:0):''].join('|')};
const PC=[['name','Giocatore',r=>`<td class='pname${UI.SORT.k==='name'?' sorted':''}'><button class='stx tdb' data-a='pl' data-v='${r.id}'>${esc(r.name)}</button></td>`],['pt','Mete',r=>r.pt],['g','Goal',r=>r.g],['a','Ass',r=>r.a],['df','Dif',r=>r.df],['to','TO',r=>r.to],['pm','+/−',r=>fpm(r.pm)],['pa','M.Att',r=>r.pa],['pd','M.Dif',r=>r.pd],['hp','Hold',r=>r.hp<0?'–':pct(r.ho,r.no)],['bp','Break',r=>r.bp<0?'–':pct(r.bd,r.nd)],['mpg','A partita',r=>r.gp?dec(r.mpg,1):'–',2],['ga','G+A',r=>r.ga],['gam','G+A/10',r=>per10(r.ga,r.pt)],['st','⭐',r=>r.st],['sk','💀',r=>r.sk],['pl','Pull',r=>r.pl?r.pin+'/'+r.pl:'–']];   /* 2 = solo nelle statistiche generali (più partite) */
/* Le colonne si guardano a gruppi, ognuno largo quanto un telefono: niente resta nascosto di lato. «Tutte» le mette in fila (schermi larghi, confronto completo).
   k = chiavi della tabella base · t = chiavi della tabella dei passaggi (solo con possessi registrati in modo avanzato) */
const COLG=[{id:'p',l:'Principali',k:['pt','g','a','df','to','pm']},{id:'i',l:'Impiego',k:['pt','pa','pd','hp','bp','mpg']},{id:'r',l:'Altro',k:['ga','gam','st','sk','pl']},{id:'t',l:'Passaggi',t:['tc','uso','lt','cmp','sa']},{id:'c',l:'Ricezioni',t:['mp','rc','rd','pre']},{id:'m',l:'Metri',t:['hn','adv','mtl','mtr','mtt']},{id:'x',l:'Tutte'}];
const LEG={pt:'Mete = mete giocate',g:'Goal: il Callahan vale come goal e come assist',a:'Ass = assist',df:'Dif = difese',to:'TO = turnover',pm:'+/− = goal + assist + difese − turnover',pa:'M.Att / M.Dif = mete partite in attacco / in difesa',hp:'Hold / Break = quanto la squadra ha segnato con il giocatore in campo, partendo in attacco / in difesa (sotto le '+ONF+' mete c’è «–»)',mpg:'A partita = mete giocate in media nelle partite in cui era presente',ga:'G+A = goal + assist',gam:'G+A/10 = goal + assist ogni 10 mete giocate',st:'⭐ / 💀 = giocate spettacolari / da dimenticare',pl:'Pull = dentro / totali'};
/* nome esteso delle colonne abbreviate: tooltip col mouse e nome per VoiceOver (che comincia con il testo visibile) */
export const COLN={name:'Giocatore',pt:'Mete giocate',pa:'Mete giocate partendo in attacco',pd:'Mete giocate partendo in difesa',g:'Goal',a:'Assist',ga:'Goal più assist',gam:'Goal più assist ogni 10 mete giocate',pm:'Goal + assist + difese − turnover',to:'Turnover',df:'Difese',hp:'Hold della squadra con il giocatore in campo',bp:'Break della squadra con il giocatore in campo',st:'Giocate spettacolari',sk:'Giocate da dimenticare',pl:'Pull dentro su totali',mpg:'Mete giocate per partita'};
const TH=cs=>'<tr>'+cs.map(([k,l])=>`<th class='thc${UI.SORT.k===k?' sorted':''}'${UI.SORT.k===k?` aria-sort='${UI.SORT.d>0?'ascending':'descending'}'`:''}><button class='stx tdb' data-a='sort' data-v='${k}'${COLN[k]&&COLN[k]!==l?` title='${COLN[k]}' aria-label='${l}: ${COLN[k]}'`:''}>${l}${UI.SORT.k===k?(UI.SORT.d>0?' ▲':' ▼'):''}</button></th>`).join('')+'</tr>';
const BESTK=['g','a','ga','gam','pm','df','st'];
const prow=(r,cs,mx)=>'<tr>'+cs.map(c=>{const v=c[2](r);if(c[0]==='name')return v;const cl=(UI.SORT.k===c[0]?'sorted':'')+(mx&&mx[c[0]]!=null&&r[c[0]]===mx[c[0]]?' best':'');return `<td${cl.trim()?` class='${cl.trim()}'`:''}>${v}</td>`}).join('')+'</tr>';
/* la media della squadra, per leggere le colonne Hold e Break: gli stessi conteggi del Riepilogo */
const onf=g=>{const n=teamNums(g);return n.no>=ONF||n.nd>=ONF?`<div class='mu fs12 mt8'>Media della squadra: hold ${pct(n.hold,n.no)}, break ${pct(n.brk,n.nd)}.</div>`:''};
const legOf=ks=>Object.keys(LEG).filter(k=>ks.includes(k)).map(k=>LEG[k]).join(' · ');
/* il gruppo di colonne scelto; se la colonna con cui si ordinava non c'è più, l'ordine torna quello della rosa */
export function tbSet(v){UI.TB=v;const g=COLG.find(x=>x.id===v)||COLG[0];if(g.k&&UI.SORT.k!=='name'&&!g.k.includes(UI.SORT.k))UI.SORT={k:null,d:1}}
export function ptable(g,only,gen){const T=trkStatAll(g.gm||[g]),trk=T.T.cov.tr>0,GS=COLG.filter(x=>!x.t||trk),cur=GS.find(x=>x.id===UI.TB)||GS[0],all=cur.id==='x';
 const chips=`<div class="chips tbg" role="group" aria-label="Colonne della tabella">${GS.map(x=>`<button class="chip ${x===cur?'on':'alt'} sm" data-a="tbc" data-v="${x.id}" aria-pressed="${x===cur}">${x.l}</button>`).join('')}</div>`;
 const leg=t=>`<div class='lgr'><button class='lgb' data-a='open' data-v='leg' aria-expanded="${!!OPEN.leg}">ⓘ Legenda${CHD}</button><span class='mu fs12'>Tocca un’intestazione per ordinare, un nome per la scheda</span></div>${OPEN.leg?`<div class='legend mu'>${t}</div>`:''}`;
 if(cur.t)return `${chips}${trkPlayersHtml(T.P,cur.t)}${leg(trkLegend(cur.t))}`;
 const cs=PC.filter(c=>(!c[3]||gen)&&(all||c[0]==='name'||cur.k.includes(c[0]))),ge=g.cat==='M'?UI.GEN:'all',rs=srt((only?stats(g).filter(r=>r.pt):stats(g)).filter(r=>ge==='all'||r.gen===ge)),mx={},ks=cs.map(c=>c[0]);
 if(rs.length>1)cs.forEach(c=>{if(BESTK.includes(c[0])){const m=Math.max(...rs.map(r=>+r[c[0]]||0));if(m>0)mx[c[0]]=m}});
 return `${chips}<div class='card wrap pw${all?'':' fit'}' style='padding:6px 10px' id="plh">${rs.length?`<table class='ptab'>${TH(cs)}${rs.map(r=>prow(r,cs,mx)).join('')}</table>`:empty('team','Nessun giocatore in campo','Le statistiche per giocatore compaiono dopo la prima meta.',null,'in')}</div>${leg(legOf(ks))}${ks.includes('hp')?onf(g):''}${all&&trk?trkPlayersHtml(T.P):''}`}
