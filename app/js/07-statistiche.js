import {unaVolta} from './01-util.js';
import {allPts, bcOf, evs, isEnd, sc} from './05-helper-partita.js';
import {dn} from './24-regole-mixed.js';
import {cnt} from './39-gestori-input.js';
/* la squadra con il giocatore in campo: no/ho = mete concluse partite in attacco / segnate (hold), nd/bd = in difesa / segnate (break).
   Sotto ONF mete la percentuale non si mostra (hp/bp = −1): con pochi casi ingannerebbe */
export const ONF=5;
export const stats=g=>unaVolta('stats',g,statsDi).slice();
function statsDi(g){const m={};g.roster.forEach(p=>m[p.id]={id:p.id,name:dn(p),num:p.num,gen:p.gen||null,pt:0,g:0,a:0,sp:0,to:0,st:0,sk:0,pl:0,pin:0,df:0,tf:0,pa:0,pd:0,cal:0,toc:0,tom:0,sd:0,no:0,ho:0,nd:0,bd:0});
 allPts(g).forEach(p=>{const en=isEnd(p),w=en&&sc(p);p.players.forEach(id=>{const r=m[id];if(r){r.pt++;if(p.type==='O'){r.pa++;if(en){r.no++;if(w)r.ho++}}else if(p.type==='D'){r.pd++;if(en){r.nd++;if(w)r.bd++}}}});
  Object.entries(p.marks||{}).forEach(([id,l])=>{if(m[id]){m[id].st+=cnt(l,'star');m[id].sk+=cnt(l,'skull')}});
  p.events.forEach(e=>{
   if(e.t==='goal'){if(m[e.s])m[e.s].g++;if(e.a&&m[e.a]){m[e.a].a++;if(e.k==='s')m[e.a].sp++}else if(!e.a&&m[e.s]){m[e.s].a++;m[e.s].cal++}}
   if(e.t==='to'&&m[e.p]){m[e.p].to++;if(e.loc==='c')m[e.p].toc++;else if(e.loc==='m')m[e.p].tom++}
   if(e.t==='def'&&m[e.p]){m[e.p].df++;if(e.k==='t')m[e.p].tf++;else if(e.k==='s')m[e.p].sd++}
   if(e.t==='pull'&&m[e.p]){m[e.p].pl++;if(!e.out)m[e.p].pin++}})});
 return Object.values(m).map(r=>(r.gp=g.gm?g.gm.filter(x=>allPts(x).some(q=>q.players.includes(r.id))).length:(r.pt?1:0),r.mpg=r.gp?r.pt/r.gp:0,r.ga=r.g+r.a,r.gam=r.pt?r.ga/r.pt:0,r.pm=r.g+r.a+r.df-r.to,r.hp=r.no<ONF?-1:r.ho/r.no,r.bp=r.nd<ONF?-1:r.bd/r.nd,r))}
/* possessi nostri nelle mete CONCLUSE (si ricavano dagli eventi, in semplice come in avanzata): un possesso comincia con il disco a inizio meta in attacco, oppure quando lo recuperiamo (difesa o errore avversario);
   finisce con un nostro goal o con un nostro turnover. Il Callahan è un possesso preso e chiuso in goal nello stesso gesto (non è un «recupero»).
   np = possessi · go = chiusi in goal · to = chiusi in turnover · rec = possessi cominciati con un recupero · recG = di questi, chiusi in goal · recDf / recOe = recuperi per difesa / per errore avversario.
   np può superare go + to solo se mancano turnover registrati (dati incompleti): l'efficienza è sempre go / np. */
export function possNums(g){const r={np:0,go:0,to:0,rec:0,recG:0,recDf:0,recOe:0};
 g.points.forEach(p=>{let has=p.type==='O',fromRec=false;if(has)r.np++;
  p.events.forEach(e=>{
   if(e.t==='def'||e.t==='opp'){if(!has){has=true;fromRec=true;r.np++;r.rec++;if(e.t==='def')r.recDf++;else r.recOe++}}
   else if(e.t==='to'){if(has){has=false;fromRec=false;r.to++}}
   else if(e.t==='goal'){if(has){r.go++;if(fromRec)r.recG++}else{r.np++;r.go++}}})});
 return r}
/* i turnover di un giocatore divisi per causa: l = errore di lancio, p = errore di presa (drop), o = altri (grande difesa avversaria, intercetto, stall, tipo non registrato); l + p + o = to di stats() */
export function toKinds(g,id){const o={l:0,p:0,o:0};allPts(g).forEach(p=>p.events.forEach(e=>{if(e.t==='to'&&e.p===id){if(e.k==='l')o.l++;else if(e.k==='p')o.p++;else o.o++}}));return o}
export const teamNums=g=>unaVolta('squadra',g,teamDi);
function teamDi(g){const Q=g.points,O=Q.filter(p=>p.type==='O'),D=Q.filter(p=>p.type==='D');let l=0,pr=0,d=0,ix=0,so=0,oe=0,pl=0,pin=0,tot=0,df=0,tf=0,sd=0,gu=0,au=0,tu=0,dun=0,pu=0;
 allPts(g).forEach(p=>p.events.forEach(e=>{if(e.t==='goal'){if(e.s==='unk')gu++;if(e.a==='unk')au++}if(e.t==='to'){tot++;if(e.p==='unk')tu++;if(e.k==='l')l++;else if(e.k==='p')pr++;else if(e.k==='d')d++;else if(e.k==='i')ix++;else if(e.k==='s')so++}if(e.t==='pull'&&!e.x){pl++;if(e.p==='unk')pu++;if(!e.out)pin++}if(e.t==='opp')oe++;if(e.t==='def'){df++;if(e.p==='unk')dun++;if(e.k==='t')tf++;else if(e.k==='s')sd++}}));
 const du=Q.filter(p=>p.t1).map(p=>p.t1-p.t0);
 return{brk:D.filter(sc).length,nd:D.length,bc:D.reduce((s,p)=>s+bcOf(p),0),bcp:D.filter(p=>bcOf(p)>0).length,hold:O.filter(sc).length,cl:O.filter(p=>sc(p)&&!evs(p,'to').length).length,no:O.length,l,pr,d,ix,so,oe,pl,pin,tot,df,tf,sd,gu,au,tu,dun,pu,avg:du.length?du.reduce((a,b)=>a+b,0)/du.length:0}}
/* Come nascono le mete: ogni meta CONCLUSA sta in una e una sola voce, quindi le parti sommano sempre al totale.
   Partite in attacco: ho = segnate senza turnover · ht = segnate dopo almeno un turnover · bs = break subiti.
   Partite in difesa: bf = break fatti · bw = disco recuperato almeno una volta ma meta subita · bn = meta subita senza mai recuperare il disco.
   Punti nostri = ho + ht + bf · punti loro = bs + bw + bn */
export function scoreParts(g){const r={ho:0,ht:0,bs:0,bf:0,bw:0,bn:0};
 g.points.forEach(p=>{if(!isEnd(p))return;const w=sc(p);if(p.type==='D')r[w?'bf':bcOf(p)?'bw':'bn']++;else r[w?(evs(p,'to').length?'ht':'ho'):'bs']++});
 return r}
