import {S, UI} from './00a-stato.js';
import {esc} from './01-util.js';
import {allPts, isEnd, nm, pct, sc} from './05-helper-partita.js';
import {bars, LOW} from './12a-componenti-dati.js';
import {catOf} from './24-regole-mixed.js';
import {fv} from './26-filtri.js';

export const curCat=()=>S.cat==='M'&&S.games.some(g=>g.cat==='M')?'M':'O';
export function incAll(){const c=curCat();return S.games.filter(g=>!(S.exc||[]).includes(g.id)&&catOf(g)===c&&(!S.tf||g.team===S.tf))}
/* UI.GSEL = {ids, name}: un evento o un avversario toccato in Generali. Restringe tutto a quelle partite finché si resta in Generali; non tocca «Partite incluse» (S.exc), che invece resta anche dopo il riavvio */
export function inc(){const L=incAll();return UI.GSEL?L.filter(g=>UI.GSEL.ids.includes(g.id)):L}
export function catBar(){const hm=S.games.some(g=>g.cat==='M'),c=curCat(),tl=S.teams.filter(t=>(t.cat==='M'?'M':'O')===c);if(S.tf&&!tl.some(t=>t.id===S.tf))S.tf=null;if(!hm&&!tl.length)return '';
 return `<div class="flc">${hm?`<div class="mu mb6">Categoria (Open e Mixed non si mescolano mai)</div><div class="row segc"><button data-a="cat" data-v="O" class="${c==='O'?'on':''}" aria-pressed="${!!(c==='O')}">Open</button><button data-a="cat" data-v="M" class="${c==='M'?'on':''}" aria-pressed="${!!(c==='M')}">Mixed</button></div>`:''}${tl.length?`<div class="mu" style="margin:${hm?'12px':'0'} 0 6px">Squadra</div><div class="chips"><button class="chip${!S.tf?' on':''}" aria-pressed="${!S.tf}" data-a="tf" data-v="">Tutte</button>${tl.map(t=>`<button class="chip${S.tf===t.id?' on':''}" aria-pressed="${S.tf===t.id}" data-a="tf" data-v="${t.id}">${esc(t.name)}</button>`).join('')}</div>`:''}</div>`}
/* partite per la SCHEDA di un giocatore: stesse partite incluse dei Generali (S.exc), ma categoria e squadra le sceglie la scheda stessa (UI.PF): cat 'all'|'O'|'M', tf 'all'|'none' (senza squadra)|id squadra */
export function incP(f,exc){f=f||UI.PF||{cat:'all',tf:'all'};return S.games.filter(g=>(S.exc||[]).includes(g.id)===!!exc&&(!UI.GSEL||UI.GSEL.ids.includes(g.id))&&(f.cat==='all'||catOf(g)===f.cat)&&(f.tf==='all'||(f.tf==='none'?!g.team:g.team===f.tf)))}
export const aggP=nc=>agg(nc,incP());
export function agg(nc,L0){const ids={},roster=[],L=L0||inc();L.forEach(g=>g.roster.forEach(p=>{if(!ids[p.id]){ids[p.id]=1;roster.push({id:p.id,name:p.name,num:p.num,gen:(S.roster.find(x=>x.id===p.id)||p).gen||null})}}));return{name:'Statistiche generali',cat:curCat(),gm:L.map(x=>fv(x)),roster,points:[].concat(...L.map(g=>fv(g,nc).points)),cur:null,tos:[].concat(...L.map(g=>fv(g,nc).tos)),tmax:L.reduce((s,g)=>s+g.tmax,0)}}
function conns(){const m={};inc().forEach(g=>allPts(fv(g)).forEach(p=>p.events.forEach(e=>{if(e.t==='goal'&&e.a&&e.s&&e.a!=='unk'&&e.s!=='unk'&&e.a!==e.s){const ks=[e.a,e.s].sort(),k=ks.join('|'),o=m[k]||(m[k]={a:ks[0],b:ks[1],ab:0,ba:0});if(e.a===o.a)o.ab++;else o.ba++}})));return Object.values(m).map(o=>(o.n=o.ab+o.ba,o)).sort((x,y)=>y.n-x.n||Math.max(y.ab,y.ba)-Math.max(x.ab,x.ba))}
export function startLine(p){const sub=new Set(),old=new Set();p.events.forEach(e=>{if(e.t==='inj'){sub.add(e.i);old.add(e.o)}});return p.players.filter(id=>!sub.has(id)||old.has(id))}
/* la linea con cui una meta è finita (dopo gli eventuali cambi per infortunio), limitata a chi è ancora nella rosa della partita */
export const pointLine=(g,p)=>(p.field&&p.field.length?p.field:startLine(p)).filter(id=>g.roster.some(x=>x.id===id));
/* l'ultima meta giocata partendo in attacco ('O') o in difesa ('D'): indice e linea, null se non c'è. Serve a riproporre la linea giusta quando attacco e difesa hanno linee diverse */
export function lastLineOf(g,st){for(let k=g.points.length-1;k>=0;k--)if(g.points[k].type===st){const l=pointLine(g,g.points[k]);return l.length?{i:k,line:l}:null}return null}
const cmb=(a,k)=>k===0?[[]]:a.length<k?[]:cmb(a.slice(1),k-1).map(c=>[a[0]].concat(c)).concat(cmb(a.slice(1),k));
const lnK=p=>startLine(p).length<=5?3:4;
export const lnMin=(b,mode)=>Math.max(mode==='t'?3:2,Math.ceil((b.gm?b.gm.filter(x=>x.points.some(isEnd)).length:1)*.6));
export function lineData(b,mode,ty){const m={},min=lnMin(b,mode);
 b.points.forEach(p=>{if(!isEnd(p)||(p.type==='D'?'D':'O')!==ty)return;const L=startLine(p).slice().sort(),w=sc(p);
  const ks=mode==='t'?cmb(L,lnK(p)):(L.length>1?[L]:[]);
  ks.forEach(ids=>{const k=ids.join('|'),o=m[k]||(m[k]={ids,n:0,gf:0});o.n++;if(w)o.gf++})});
 return Object.values(m).filter(o=>o.n>=min).sort((x,y)=>y.n-x.n||y.gf/y.n-x.gf/x.n)}
export const lnName=id=>nm(id).replace(/^#\S+\s/,'');
/* Giocatori → Linee: ogni combinazione è una riga (chi c'era, quante mete su quante, barra). Attacco e difesa separati: hold e break non si confrontano fra loro */
export function lineSection(b){const tot=b.points.filter(isEnd).length;if(tot<2)return '<div class="card mu">Le linee compaiono dopo almeno due mete.</div>';
 const pr=UI.LNV==='t',mn=lnMin(b,UI.LNV),sz=new Set(b.points.filter(isEnd).map(lnK)),WD=sz.size>1?['Terzetti e quartetti','tre o quattro giocatori','gruppo']:sz.has(4)?['Quartetti','Quattro giocatori','quartetto']:['Terzetti','Tre giocatori','terzetto'],TOP=3,K=UI.LNALL?1e9:TOP,
  A=lineData(b,UI.LNV,'O'),Dd=lineData(b,UI.LNV,'D'),nt=A.length+Dd.length,mxs=Math.max(A.length,Dd.length);
 const grp=(ty,D)=>D.length?`<h2 id="ln${ty}">${ty==='O'?'🏃 In attacco':'🛡 In difesa'}</h2><div class="card">${bars(D.slice(0,K).map(o=>({l:o.ids.map(i=>esc(lnName(i))).join(pr?' + ':' · '),v:pct(o.gf,o.n),s:(ty==='O'?'hold · ':'break · ')+o.gf+' su '+o.n,f:o.gf/o.n,k:o.n<LOW?'n':ty==='O'?'g':'d'})))}</div>`:'';
 return `<div class="row segc" id="lnh"><button data-a="lnv" data-v="l" class="${pr?'':'on'}" aria-pressed="${!pr}">Linee complete</button><button data-a="lnv" data-v="t" class="${pr?'on':''}" aria-pressed="${pr}">${WD[0]}</button></div>
 <p class="mu fs13 hint">${pr?WD[1][0].toUpperCase()+WD[1].slice(1)+' in campo insieme a inizio meta, almeno '+mn+' mete.':'Stessa formazione a inizio meta, almeno '+mn+' mete (le sostituzioni per infortunio non contano).'} Dalla più usata; in grigio quelle con meno di ${LOW} mete.</p>
 ${nt?grp('O',A)+grp('D',Dd):`<div class="card mu">${pr?'Nessun '+WD[2]+' ha ancora giocato insieme almeno '+mn+' mete nello stesso tipo di meta.':'Nessuna formazione si è ancora ripetuta: serve la stessa linea in almeno '+mn+' mete dello stesso tipo.'}</div>`}
 ${mxs>TOP?`<button data-a="lnall" class="moreb big${UI.LNALL?' on':''}">${UI.LNALL?'Mostra solo le prime '+TOP:'Mostra tutte ('+nt+')'}</button>`:''}`}
/* Generali → Giocatori → Coppie: chi segna con chi, nei due versi */
export function conSection(){const C=conns();if(!C.length)return '<div class="card mu">Le coppie compaiono con i primi goal con un assist.</div>';const TOP=8,sh=UI.CONALL?C:C.slice(0,TOP),pn=id=>esc(lnName(id)),mx=C[0].n;
 return `<p class="mu fs13 hint" id="conh">Goal nati fra due giocatori, qualunque dei due abbia fatto l’assist.</p><div class="card">${bars(sh.map(o=>({l:pn(o.a)+' ⇄ '+pn(o.b),v:o.n,s:[[o.a,o.ab],[o.b,o.ba]].filter(r=>r[1]).map(r=>r[1]+' da '+pn(r[0])).join(', '),f:o.n/mx,k:'g'})))}</div>${C.length>TOP?`<button data-a="conall" class="moreb big${UI.CONALL?' on':''}">${UI.CONALL?'Mostra solo le prime '+TOP:'Mostra tutte ('+C.length+')'}</button>`:''}`}
