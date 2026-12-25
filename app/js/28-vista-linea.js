import {esc} from './01-util.js';
import {dupBox, dupNums} from './03-stato-dati.js';
import {evs, locked, nm, np, nPl, poss, sc} from './05-helper-partita.js';
import {halfAt, score, selType} from './06-regole-partita.js';
import {teamNums} from './07-statistiche.js';
import {genFull, isMx, mxOk, needN} from './24-regole-mixed.js';
import {OPEN} from './26-filtri.js';
import {CHD} from './30-icone-navigazione.js';
/* una riga chiusa che dice già l'essenziale; si apre con un tocco */
const rowFold=(k,sum,body)=>`<div class="card flt qn"><div class="flh"><button class="hdb" data-a="open" data-v="${k}" aria-expanded="${!!OPEN[k]}"><span>${sum}</span>${CHD}</button></div>${OPEN[k]?`<div class="flb">${body()}</div>`:''}</div>`;
/* da quanto gioca o riposa: guarda le mete concluse, dall'ultima all'indietro. on = mete di fila in campo · off = mete di fila fuori. `hot` = tre o più di fila in campo: conviene farci caso */
export function fresh(g,id){const P=g.points,n=P.length;if(!n)return null;const inn=i=>P[i].players.includes(id),on=inn(n-1);let k=0;while(k<n&&inn(n-1-k)===on)k++;
 return on?{t:k===1?'ultima meta':k+' di fila',hot:k>=3}:{t:k===n?'0 mete':'fuori da '+k,hot:false}}
/* i gruppi di giocatori fra cui scegliere, nell'ordine in cui si mostrano: prima la linea consigliata per questa meta; dentro, handler, cutter, poi per numero. Nel Mixed ogni linea è divisa per genere */
export function lineGroups(g,st){const ord=p=>p.role==='H'?0:p.role==='C'?1:2,nu=p=>p.num==null||p.num===''?999:+p.num;
 const grp=l=>g.roster.filter(p=>l==='N'?!p.line:p.line===l).sort((a,b)=>ord(a)-ord(b)||nu(a)-nu(b));
 const order=st==='D'?['D','O','N']:['O','D','N'],any=g.roster.some(p=>p.line),cons=l=>any&&l===st?' · consigliata':'';
 if(isMx(g)){const GL={M:'uomini',F:'donne',X:'senza genere'},LN={O:'Attacco',D:'Difesa',N:'Senza linea'};
  return order.flatMap(l=>['M','F','X'].map(k=>({title:(any?LN[l]+' '+GL[k]:GL[k][0].toUpperCase()+GL[k].slice(1))+cons(l),count:true,line:l,gen:k,players:grp(l).filter(p=>(p.gen||'X')===k)}))).filter(x=>x.players.length)}
 const names={O:'Linea attacco',D:'Linea difesa',N:'Senza linea'};
 return order.map(l=>({title:any?names[l]+cons(l):'',count:false,line:l,players:grp(l)})).filter(x=>x.players.length)}
/* la guida sopra «Inizia meta»: a colpo d'occhio come si parte, quanti posti sono pieni (nel Mixed divisi per genere), chi è già scelto e quali altre linee ci sono più in basso.
   type 'O' | 'D' | '' (da scegliere) · slots = [{t, n, of}] · names = gli scelti · groups = [{t, n, of, go}] con go = il primo gruppo di quella linea (nel Mixed, del genere che manca) */
export function lineGuide(g,st){const mx=mxOk(g),c=mx.c&&!mx.c.x?mx.c:null,G=lineGroups(g,st),any=g.roster.some(p=>p.line),on=p=>g.sel.includes(p.id);
 const miss=c?(c.m<mx.wm?'M':c.f<mx.wf?'F':null):null,key=x=>any?x.line:x.gen||'',T={O:'Attacco',D:'Difesa',N:'Senza linea',M:'Uomini',F:'Donne',X:'Senza genere'},K=[...new Set(G.map(key))];
 return{type:selType(g)||'',slots:c?[{t:'Uomini',n:c.m,of:mx.wm},{t:'Donne',n:c.f,of:mx.wf}]:[{t:'',n:g.sel.length,of:needN(g)}],names:g.sel.map(i=>(g.roster.find(p=>p.id===i)||{name:nm(i)}).name),
  groups:K.length<2?[]:K.map(k=>{const L=G.map((x,i)=>[x,i]).filter(([x])=>key(x)===k),P=L.flatMap(([x])=>x.players);return{t:T[k],k,n:P.filter(on).length,of:P.length,go:(L.find(([x])=>miss&&x.gen===miss)||L[0])[1]}})}}
/* i posti della linea: pieni, vuoti e di troppo. Oltre 10 giocatori i pallini non si contano a occhio: basta il numero */
export function guideHtml(g,st){const q=lineGuide(g,st),dot=(n,of)=>of>10?'':`<i class="gdd">${Array.from({length:Math.max(n,of)},(_,i)=>`<i class="${i>=of?'xx':i<n?'on':''}"></i>`).join('')}</i>`;
 const ty={O:['O','🏃 Attacco'],D:['D','🛡 Difesa'],'':['q','Attacco o difesa?']}[q.type];
 const full=q.slots.every(s=>s.n===s.of);   /* finché manca qualcuno: dove trovarlo · a linea completa: chi c'è */
 return `<div class="gd"><div class="gdt" role="group" aria-label="Linea: ${esc(q.slots.map(s=>(s.t?s.t+' ':'')+s.n+' su '+s.of).join(', '))}"><span class="pill gdy ${ty[0]}">${ty[1]}</span>${q.slots.map(s=>`<span class="gds${s.n===s.of?' ok':s.n>s.of?' ko':''}">${s.t?`<em>${s.t}</em>`:''}${dot(s.n,s.of)}<b>${s.n}/${s.of}</b></span>`).join('')}</div>${full||!q.groups.length?`<div class="gdn${q.names.length?'':' mu'}">${q.names.length?esc(q.names.join(' · ')):'Tocca i nomi di chi gioca'}</div>`:`<div class="gdg" role="group" aria-label="Vai a una linea">${q.groups.map(x=>`<button class="k${x.k}${x.n?' sel':''}" data-a="go" data-v="ls${x.go}" aria-label="Vai a ${x.t}: ${x.n} scelti su ${x.of}">${x.t} <b>${x.n}</b></button>`).join('')}</div>`}</div>`}
/* durante la meta: che cosa si può segnare adesso, con le stesse regole che accendono i tasti */
export const nowHint=c=>locked(c)?'Registra il pull per sbloccare gli altri tasti.':poss(c)?'Disco nostro: segna il goal o il turnover.':'Disco loro: segna la difesa o la meta subita.';
export function lineup(g,st){const DU=dupNums(g.roster,p=>p.num),n=g.points.length,gf=isMx(g)?genFull(g):{};
 const tile=p=>{const on=g.sel.includes(p.id),dim=!on&&gf[p.gen],f=fresh(g,p.id),R=p.role==='H'?'Handler':p.role==='C'?'Cutter':'',num=p.num==null||p.num===''?'':String(p.num),k=np(g,p.id);
  const say=[p.name,num&&'numero '+num,R,f&&f.t,n&&k+' su '+nPl(n,'meta','mete')].filter(Boolean).join(', ');
  return `<button data-a="tog" data-v="${p.id}" class="ptile${on?' on':''}${dim?' dim':''}" aria-pressed="${on}" aria-label="${esc(say)}"${dim?' aria-disabled="true"':''}><b>${esc(p.name)}</b>${num||f||R?`<span>${num?`<i class="${p.role==='H'?'rH':p.role==='C'?'rC':''}">#${esc(num)}</i>`:''}${f?`<em${f.hot?' class="hot"':''}>${f.t}</em>`:`<em>${R}</em>`}</span>`:''}</button>`};
 return dupBox(DU)+lineGroups(g,st).map((x,i)=>{const on=x.count?x.players.filter(p=>g.sel.includes(p.id)).length:0;
  return `${x.title?`<div class="mu lb lnt k${x.line}" id="ls${i}">${x.title}${on?` · ${on} scelt${on===1?'o':'i'}`:''}</div>`:''}<div class="grid lng${x.count?' mx':''}">${x.players.map(tile).join('')}</div>`}).join('')}
/* i numeri della partita senza uscirne: una riga chiusa che già dice i tre più utili; toccandola si apre */
export function quickNums(g){if(!g.points.length)return null;const q=teamNums(g);
 return{sum:'Hold '+q.hold+' su '+q.no+' · Break '+q.brk+' su '+q.nd+' · Turnover '+q.tot,
  rows:[['Hold senza turnover',q.cl,'su '+nPl(q.no,'meta','mete')+' in attacco','c-ok'],['Break chance',q.bc,'in '+nPl(q.nd,'meta','mete')+' in difesa','c-ok'],['Turnover nostri',q.tot,'lancio '+q.l+' · presa '+q.pr+(q.ix?' · intercetto '+q.ix:'')+(q.so?' · stall '+q.so:''),'c-to'],['Difese',q.df,'errori avversari '+q.oe,'c-df'],['Pull dentro',q.pin,'su '+q.pl],['Mete senza turnover',g.points.filter(p=>sc(p)&&!evs(p,'to').length).length,'su '+nPl(g.points.length,'meta','mete')]]}}
export function quickRow(g){const q=quickNums(g);if(!q)return '';
 return rowFold('qn',q.sum,()=>`<div class="mini nomt">${q.rows.map(([l,v,s,k])=>`<div${k?` class="${k}"`:''}><span>${l}</span><b>${v}</b>${s?`<span>${s}</span>`:''}</div>`).join('')}</div>`)}
/* a quanto si gioca: si cambia durante la partita (time cap, half cap o regole diverse da quelle scelte all'inizio) */
export function objInfo(g){const top=Math.max(...score(g)),cap=g.cap||15,h=halfAt(g),half=g.half==null&&h<cap;
 return{cap,half:half?h:null,canHalf:g.half==null,next:top+1,tc:g.points.length>0&&cap!==top+1,hc:g.points.length>0&&g.half==null&&h!==top+1,
  why:g.cur?'Prima finisci questa meta: il nuovo obiettivo è il punteggio più alto + 1':'',sum:'Si gioca a '+cap+(half?' · half a '+h:'')}}
export function objRow(g){const o=objInfo(g),st=(l,a)=>`<div class="stpr"><b>${l}</b><div class="stp"><button data-a="${a}" data-v="-" aria-label="${l}: meno">−</button><i></i><button data-a="${a}" data-v="+" aria-label="${l}: più">+</button></div></div>`,off=o.why?` class="off" aria-disabled="true" data-why="${o.why}"`:'';
 return rowFold('ob',o.sum,()=>`${st('Si gioca a · '+o.cap,'gtcap')}${o.canHalf?st(o.half?'Half a · '+o.half:'Half: non previsto','ghcap'):''}${o.tc||o.hc?`<div class="row mt8">${o.tc?`<button data-a="gtcap" data-v="t"${off}>⏱ Time cap: a ${o.next}</button>`:''}${o.hc?`<button data-a="ghcap" data-v="t"${off}>Half cap: a ${o.next}</button>`:''}</div>`:''}<div class="mu fs13 mt8">Il time cap porta l’obiettivo al punteggio più alto + 1. Se il tuo torneo usa un’altra regola, correggilo con − e +.</div>`)}
