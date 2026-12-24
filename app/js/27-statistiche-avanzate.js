import {UI} from './00a-stato.js';
import {dec} from './01-util.js';
import {allPts, fmt, pct} from './05-helper-partita.js';
import {teamNums} from './07-statistiche.js';
import {gOf} from './24-regole-mixed.js';
import {trkPlayersSection} from './27c-avanzata-vista-statistiche.js';
export function cmpData(nc){const pts=nc.points;if(!pts.some(p=>p.z))return [];
 const sub=f=>teamNums(Object.assign({},nc,{points:pts.filter(f),cur:null}));
 const ao=sub(p=>p.type==='O'&&!p.z),az=sub(p=>p.type==='O'&&p.z),dm=sub(p=>p.type==='D'&&!p.z),dz=sub(p=>p.type==='D'&&p.z);
 const q=(a,b)=>b?a/b:null,r2=(a,b)=>b?dec(a/b,2):'–',pc=(a,b)=>a+'/'+b+' ('+pct(a,b)+')',av=n=>n.avg?fmt(n.avg):'–';
 const row=(l,x,y,vx,vy,dir)=>{let a=x,b=y;if(dir&&vx!=null&&vy!=null&&vx!==vy){if((vx>vy)===(dir>0))a='<b>'+x+'</b>';else b='<b>'+y+'</b>'}return[l,a,b]};
 const o=[];
 if(pts.some(p=>p.type==='O'&&p.z))o.push({t:'Il nostro attacco: contro uomo e contro zona',h:['Vs uomo','Vs zona'],r:[row('Mete giocate',ao.no,az.no),row('Hold',pc(ao.hold,ao.no),pc(az.hold,az.no),q(ao.hold,ao.no),q(az.hold,az.no),1),row('Clean hold (sugli hold)',pc(ao.cl,ao.hold),pc(az.cl,az.hold),q(ao.cl,ao.hold),q(az.cl,az.hold),1),row('Clean hold (sulle mete in attacco)',pc(ao.cl,ao.no),pc(az.cl,az.no),q(ao.cl,ao.no),q(az.cl,az.no),1),row('Turnover totali',ao.tot,az.tot),row('Turnover per meta',r2(ao.tot,ao.no),r2(az.tot,az.no),q(ao.tot,ao.no),q(az.tot,az.no),-1),row('Lancio · presa · stall',ao.l+' · '+ao.pr+' · '+ao.so,az.l+' · '+az.pr+' · '+az.so),row('Durata media meta',av(ao),av(az))]});
 if(pts.some(p=>p.type==='D'&&p.z))o.push({t:'La nostra difesa: a uomo e a zona',h:['Noi a uomo','Noi a zona'],r:[row('Mete giocate',dm.nd,dz.nd),row('Break',pc(dm.brk,dm.nd),pc(dz.brk,dz.nd),q(dm.brk,dm.nd),q(dz.brk,dz.nd),1),row('Break chance per meta',r2(dm.bc,dm.nd),r2(dz.bc,dz.nd),q(dm.bc,dm.nd),q(dz.bc,dz.nd),1),row('Difese per meta',r2(dm.df,dm.nd),r2(dz.df,dz.nd),q(dm.df,dm.nd),q(dz.df,dz.nd),1),row('Turnover avversari causati per meta (difese + errori avversari)',r2(dm.df+dm.oe,dm.nd),r2(dz.df+dz.oe,dz.nd),q(dm.df+dm.oe,dm.nd),q(dz.df+dz.oe,dz.nd),1),row('Nostri turnover totali',dm.tot,dz.tot),row('Nostri turnover per meta',r2(dm.tot,dm.nd),r2(dz.tot,dz.nd),q(dm.tot,dm.nd),q(dz.tot,dz.nd),-1),row('Durata media meta',av(dm),av(dz))]});
 return o}
/* «0,25 (1 in 4 mete)» → il valore in evidenza e, sotto, il suo denominatore in piccolo: le celle restano strette */
export const cvDen=v=>{const m=/^(<b(?: class="bst")?>)?(.*?)\s*\(([^()]*)\)(<\/b>)?$/.exec(String(v));return m&&m[2]?`${m[1]||''}${m[2]}${m[4]||''}<small class="cvs">${m[3]}</small>`:v};
/* il migliore di due valori: dir 1 = più è alto meglio è, −1 = meglio il più basso (turnover). Ritorna 0 o 1, null se pari, senza dati o senza un verso */
export const bestOf=(x,y,dir)=>!dir||x==null||y==null||x===y?null:(x>y)===(dir>0)?0:1;
/* il verde nelle tabelle vuol dire «migliore» e niente altro: un grassetto qualunque resta del colore del testo */
export const bst=v=>'<b class="bst">'+v+'</b>';
export function cmpHtml(nc){return cmpData(nc).concat(majData(nc)).map(x=>`<div class="card"><b>${x.t}</b><div class="wrap mt6"><table class="cmp"><tr><th></th><th>${x.h[0]}</th><th>${x.h[1]}</th></tr>${x.r.map(r=>`<tr><td>${r[0]}</td><td>${cvDen(String(r[1]).replace('<b>','<b class="bst">'))}</td><td>${cvDen(String(r[2]).replace('<b>','<b class="bst">'))}</td></tr>`).join('')}</table></div><div class="mu fs12 mt6">${x.n||'In verde il valore migliore. La durata media in difesa è quanto dura l’attacco avversario.'}</div></div>`).join('')}
export function genData(b){if(b.cat!=='M')return null;const t={M:{g:0,a:0,df:0,to:0},F:{g:0,a:0,df:0,to:0}},pr={MM:0,MF:0,FM:0,FF:0};
 allPts(b).forEach(p=>p.events.forEach(e=>{
  if(e.t==='goal'){const sg=gOf(e.s);if(sg&&t[sg]){t[sg].g++}if(e.a){const ag=gOf(e.a);if(ag&&t[ag])t[ag].a++;if(ag&&sg)pr[ag+sg]++}else if(sg&&t[sg])t[sg].a++}
  if(e.t==='def'){const k=gOf(e.p);if(k&&t[k])t[k].df++}
  if(e.t==='to'&&e.p&&e.p!=='team'&&e.p!=='unk'){const k=gOf(e.p);if(k&&t[k])t[k].to++}}));
 const tot=['g','a','df','to'].reduce((s,k)=>s+t.M[k]+t.F[k],0);return tot?{t,pr}:null}
export function genRows(d){const r=(l,k)=>[l,d.t.M[k],d.t.F[k]];return{a:[r('Goal','g'),r('Assist (Callahan incluso)','a'),['G+A',d.t.M.g+d.t.M.a,d.t.F.g+d.t.F.a],r('Difese','df'),r('Turnover','to')],b:[['Donna → Donna',d.pr.FF],['Donna → Uomo',d.pr.FM],['Uomo → Donna',d.pr.MF],['Uomo → Uomo',d.pr.MM]]}}
export function genCard(b){const d=genData(b);if(!d)return '';const R=genRows(d);
 return `<h2 id="mxh">Mixed · per genere</h2><div class="card"><div class="wrap"><table class="cmp"><tr><th></th><th>Uomini</th><th>Donne</th></tr>${R.a.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</table></div><b style="display:block;margin:14px 0 4px">Chi serve chi</b><div class="mu" style="font-size:var(--fs-note);margin-bottom:6px">Assist dal primo al secondo giocatore (chi lancia → chi segna)</div><div class="wrap"><table class="cmp">${R.b.map(r=>`<tr><td>${r[0]}</td><td><b>${r[1]}</b></td></tr>`).join('')}</table></div></div>`}
export function majData(nc){const pts=nc.points.filter(p=>p.maj);if(!pts.length)return [];
 const sub=m=>teamNums(Object.assign({},nc,{points:pts.filter(p=>p.maj===m),cur:null})),a=sub('M'),b=sub('F'),na=a.no+a.nd,nb=b.no+b.nd;
 const q=(x,y)=>y?x/y:null,r2=(x,y)=>y?dec(x/y,2):'–',pc=(x,y)=>x+'/'+y+' ('+pct(x,y)+')',av=n=>n.avg?fmt(n.avg):'–';
 const row=(l,x,y,vx,vy,dir)=>{let u=x,w=y;if(dir&&vx!=null&&vy!=null&&vx!==vy){if((vx>vy)===(dir>0))u='<b>'+x+'</b>';else w='<b>'+y+'</b>'}return[l,u,w]};
 return [{t:'Rendimento per maggioranza di genere',h:['Più uomini','Più donne'],n:'In verde il valore migliore. «Più uomini» / «Più donne» = mete giocate con quella maggioranza in campo.',r:[row('Mete giocate',na,nb),row('In attacco / in difesa',a.no+' / '+a.nd,b.no+' / '+b.nd),row('Hold',pc(a.hold,a.no),pc(b.hold,b.no),q(a.hold,a.no),q(b.hold,b.no),1),row('Break',pc(a.brk,a.nd),pc(b.brk,b.nd),q(a.brk,a.nd),q(b.brk,b.nd),1),row('Turnover per meta',r2(a.tot,na),r2(b.tot,nb),q(a.tot,na),q(b.tot,nb),-1),row('Difese per meta',r2(a.df,na),r2(b.df,nb),q(a.df,na),q(b.df,nb),1),row('Durata media meta',av(a),av(b))]}]}
export function locData(b){let c=0,m=0,n=0;allPts(b).forEach(p=>p.events.forEach(e=>{if(e.t==='to'){if(e.loc==='c')c++;else if(e.loc==='m')m++;else n++}}));return{c,m,n,t:c+m+n,k:c+m}}
export function locHtml(b){const d=locData(b);if(!d.k)return '';
 const tl=(l,v)=>`<div class="kt"><div class="kl">${l}</div><div class="kv"><b>${v}</b></div><div class="ks">${pct(v,d.t)}</div></div>`;
 return `<div class="card"><b>Turnover per zona di campo</b><div class="kts k3 mt8">${tl('Centro campo',d.c)}${tl('Zona di meta',d.m)}${tl('Non indicato',d.n)}</div></div>`}
/* Dettagli → «Avanzate»: le colonne avanzate per giocatore e la tabella dei passaggi per giocatore. Il resto (confronto uomo/zona, turnover per zona di campo, schede dei passaggi, mappe) sta in Analisi. */
export function advHtml(b,gen){if(!UI.SHOWX)return '';
 {const pas=trkPlayersSection(b);return `<div class="advwrap">${pas||`<h2 class="advh" id="advtop">🎯 Avanzate · passaggi per giocatore</h2><div class="card mu">Nessun passaggio registrato: compaiono per le partite in registrazione avanzata.</div>`}</div>`}}
