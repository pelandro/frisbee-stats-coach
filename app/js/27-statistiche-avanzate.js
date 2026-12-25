import {dec} from './01-util.js';
import {allPts, fmt, pct} from './05-helper-partita.js';
import {teamNums} from './07-statistiche.js';
import {LOW, mete} from './12a-componenti-dati.js';
import {gOf} from './24-regole-mixed.js';
export function cmpData(nc){const pts=nc.points;if(!pts.some(p=>p.z))return [];
 const sub=f=>teamNums(Object.assign({},nc,{points:pts.filter(f),cur:null}));
 const ao=sub(p=>p.type==='O'&&!p.z),az=sub(p=>p.type==='O'&&p.z),dm=sub(p=>p.type==='D'&&!p.z),dz=sub(p=>p.type==='D'&&p.z);
 const q=(a,b)=>b>=LOW?a/b:null,r2=(a,b)=>b?dec(a/b,2):'–',pc=(a,b)=>b?pct(a,b)+' ('+a+' su '+b+')':'–',av=n=>n.avg?fmt(n.avg):'–';
 const row=(l,x,y,vx,vy,dir)=>{let a=x,b=y;if(dir&&vx!=null&&vy!=null&&vx!==vy){if((vx>vy)===(dir>0))a='<b>'+x+'</b>';else b='<b>'+y+'</b>'}return[l,a,b]};
 const o=[],fr=(a,b)=>b?r2(a,b)+' ('+a+' in '+mete(b)+')':'–',ty=(l,k)=>ao[k]||az[k]?[row(l,ao[k],az[k])]:[];
 if(pts.some(p=>p.type==='O'&&p.z))o.push({t:'Il nostro attacco: contro uomo e contro zona',h:['Vs uomo','Vs zona'],r:[row('Mete giocate',ao.no,az.no),row('Hold',pc(ao.hold,ao.no),pc(az.hold,az.no),q(ao.hold,ao.no),q(az.hold,az.no),1),row('Hold senza turnover',pc(ao.cl,ao.no),pc(az.cl,az.no),q(ao.cl,ao.no),q(az.cl,az.no),1),row('Turnover per meta',fr(ao.tot,ao.no),fr(az.tot,az.no),q(ao.tot,ao.no),q(az.tot,az.no),-1),...ty('Errori di lancio','l'),...ty('Errori di presa','pr'),...ty('Intercetti avversari','ix'),...ty('Stall out','so'),row('Durata media meta',av(ao),av(az))]});
 if(pts.some(p=>p.type==='D'&&p.z))o.push({t:'La nostra difesa: a uomo e a zona',h:['Noi a uomo','Noi a zona'],n:'In verde il valore migliore, solo con almeno '+LOW+' casi per parte. Dischi recuperati = difese + errori avversari. La durata media in difesa è quanto dura l’attacco avversario.',r:[row('Mete giocate',dm.nd,dz.nd),row('Break',pc(dm.brk,dm.nd),pc(dz.brk,dz.nd),q(dm.brk,dm.nd),q(dz.brk,dz.nd),1),row('Break chance per meta',fr(dm.bc,dm.nd),fr(dz.bc,dz.nd),q(dm.bc,dm.nd),q(dz.bc,dz.nd),1),row('Dischi recuperati per meta',fr(dm.df+dm.oe,dm.nd),fr(dz.df+dz.oe,dz.nd),q(dm.df+dm.oe,dm.nd),q(dz.df+dz.oe,dz.nd),1),row('Difese per meta',fr(dm.df,dm.nd),fr(dz.df,dz.nd),q(dm.df,dm.nd),q(dz.df,dz.nd),1),row('Turnover nostri per meta',fr(dm.tot,dm.nd),fr(dz.tot,dz.nd),q(dm.tot,dm.nd),q(dz.tot,dz.nd),-1),row('Durata media meta',av(dm),av(dz))]});
 return o}
/* «0,25 (1 in 4 mete)» → il valore in evidenza e, sotto, il suo denominatore in piccolo: le celle restano strette */
export const cvDen=v=>{const m=/^(<b(?: class="bst")?>)?(.*?)\s*\(([^()]*)\)(<\/b>)?$/.exec(String(v));return m&&m[2]?`${m[1]||''}${m[2]}${m[4]||''}<small class="cvs">${m[3]}</small>`:v};
/* il migliore di due valori: dir 1 = più è alto meglio è, −1 = meglio il più basso (turnover). Ritorna 0 o 1, null se pari, senza dati o senza un verso */
export const bestOf=(x,y,dir)=>!dir||x==null||y==null||x===y?null:(x>y)===(dir>0)?0:1;
/* il verde nelle tabelle vuol dire «migliore» e niente altro: un grassetto qualunque resta del colore del testo */
export const bst=v=>'<b class="bst">'+v+'</b>';
const cmpCards=D=>D.map(x=>`<div class="card"><b>${x.t}</b><div class="wrap mt6"><table class="cmp"><tr><th></th><th>${x.h[0]}</th><th>${x.h[1]}</th></tr>${x.r.map(r=>`<tr><td>${r[0]}</td><td>${cvDen(String(r[1]).replace('<b>','<b class="bst">'))}</td><td>${cvDen(String(r[2]).replace('<b>','<b class="bst">'))}</td></tr>`).join('')}</table></div><div class="mu fs12 mt6">${x.n||'In verde il valore migliore, solo con almeno '+LOW+' casi per parte.'}</div></div>`).join('');
/* Analisi → Zona e Analisi → Mixed */
export const cmpHtml=nc=>cmpCards(cmpData(nc));
export const majHtml=b=>cmpCards(majData(b));
export function genData(b){if(b.cat!=='M')return null;const t={M:{g:0,a:0,df:0,to:0},F:{g:0,a:0,df:0,to:0}},pr={MM:0,MF:0,FM:0,FF:0};
 allPts(b).forEach(p=>p.events.forEach(e=>{
  if(e.t==='goal'){const sg=gOf(e.s);if(sg&&t[sg]){t[sg].g++}if(e.a){const ag=gOf(e.a);if(ag&&t[ag])t[ag].a++;if(ag&&sg)pr[ag+sg]++}else if(sg&&t[sg])t[sg].a++}
  if(e.t==='def'){const k=gOf(e.p);if(k&&t[k])t[k].df++}
  if(e.t==='to'&&e.p&&e.p!=='team'&&e.p!=='unk'){const k=gOf(e.p);if(k&&t[k])t[k].to++}}));
 const tot=['g','a','df','to'].reduce((s,k)=>s+t.M[k]+t.F[k],0);return tot?{t,pr}:null}
export function genRows(d){const r=(l,k)=>[l,d.t.M[k],d.t.F[k]];return{a:[r('Goal','g'),r('Assist (Callahan incluso)','a'),['G+A',d.t.M.g+d.t.M.a,d.t.F.g+d.t.F.a],r('Difese','df'),r('Turnover','to')],b:[['Donna → Donna',d.pr.FF],['Donna → Uomo',d.pr.FM],['Uomo → Donna',d.pr.MF],['Uomo → Uomo',d.pr.MM]]}}
export function genCard(b){const d=genData(b);if(!d)return '';const R=genRows(d);
 return `<div class="card"><b>Uomini e donne</b><div class="wrap mt6"><table class="cmp"><tr><th></th><th>Uomini</th><th>Donne</th></tr>${R.a.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</table></div><b style="display:block;margin:14px 0 4px">Chi serve chi</b><div class="mu" style="font-size:var(--fs-note);margin-bottom:6px">Assist dal primo al secondo giocatore (chi lancia → chi segna)</div><div class="wrap"><table class="cmp">${R.b.map(r=>`<tr><td>${r[0]}</td><td><b>${r[1]}</b></td></tr>`).join('')}</table></div></div>`}
export function majData(nc){const pts=nc.points.filter(p=>p.maj);if(!pts.length)return [];
 const sub=m=>teamNums(Object.assign({},nc,{points:pts.filter(p=>p.maj===m),cur:null})),a=sub('M'),b=sub('F'),na=a.no+a.nd,nb=b.no+b.nd;
 const q=(x,y)=>y>=LOW?x/y:null,r2=(x,y)=>y?dec(x/y,2):'–',pc=(x,y)=>y?pct(x,y)+' ('+x+' su '+y+')':'–',av=n=>n.avg?fmt(n.avg):'–';
 const row=(l,x,y,vx,vy,dir)=>{let u=x,w=y;if(dir&&vx!=null&&vy!=null&&vx!==vy){if((vx>vy)===(dir>0))u='<b>'+x+'</b>';else w='<b>'+y+'</b>'}return[l,u,w]};
 const fr=(x,y)=>y?r2(x,y)+' ('+x+' in '+mete(y)+')':'–';
 return [{t:'Rendimento per maggioranza di genere',h:['Più uomini','Più donne'],n:'In verde il valore migliore, solo con almeno '+LOW+' casi per parte. «Più uomini» / «Più donne» = mete giocate con quella maggioranza in campo.',r:[row('Mete giocate',na,nb),row('In attacco / in difesa',a.no+' / '+a.nd,b.no+' / '+b.nd),row('Hold',pc(a.hold,a.no),pc(b.hold,b.no),q(a.hold,a.no),q(b.hold,b.no),1),row('Break',pc(a.brk,a.nd),pc(b.brk,b.nd),q(a.brk,a.nd),q(b.brk,b.nd),1),row('Turnover per meta',fr(a.tot,na),fr(b.tot,nb),q(a.tot,na),q(b.tot,nb),-1),row('Difese per meta',fr(a.df,na),fr(b.df,nb),q(a.df,na),q(b.df,nb),1),row('Durata media meta',av(a),av(b))]}]}
export function locData(b){let c=0,m=0,n=0;allPts(b).forEach(p=>p.events.forEach(e=>{if(e.t==='to'){if(e.loc==='c')c++;else if(e.loc==='m')m++;else n++}}));return{c,m,n,t:c+m+n,k:c+m}}
