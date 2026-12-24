import {bcOf, bk, fmt, isEnd, sc} from './05-helper-partita.js';
import {chips, chW, evText} from './08-vista-home.js';
import {issues} from './36-regole-modifica.js';
import {saidList} from './27i-in-breve.js';
export function recapCard(g,p,i){
 const end=isEnd(p),win=end&&sc(p),b=bk(p);
 let u=0,t=0;g.points.slice(0,i+1).forEach(q=>{if(isEnd(q)){sc(q)?u++:t++}});
 const tag=!end?'IN CORSO':win?(p.type==='D'?'BREAK':'GOAL'):(p.type==='O'?'BREAK SUBITO':'SUBITA');
 const cls=!end?'live':win?'win':'loss';
 const tint=b==='f'?'rgba(25,133,92,.12)':b==='s'?'rgba(214,51,35,.1)':'';
 const det=p.events.filter(e=>['pull','to','opp','def','inj','goal'].includes(e.t));
 const tm=g.tos.filter(x=>x.pt===i),bc=bcOf(p);
 return `<div class="rc ${cls}"${tint?` style="background-image:linear-gradient(${tint},${tint})"`:''}><div class="rch"><span class="rcb">${i+1}</span><div class="rcm"><div><span class="rtag">${tag}</span>${issues(p).length?' <span class="red">⚠</span>':''}</div><div class="mu">${p.type==='D'?'🛡 Difesa':'🏃 Attacco'}${p.z?' · 🔷 zona':''}${p.maj?' · '+(p.maj==='M'?'più uomini':'più donne'):''}${p.t1?' · ⏱ '+fmt(p.t1-p.t0):''}${bc?' · break chance '+bc:''}</div></div>${end?`<div class="rsc">${u}<i>–</i>${t}</div>`:''}</div>${det.length?`<div class="rev">${det.map(e=>`<div>${evText(e)}</div>`).join('')}</div>`:''}${tm.length?`<div class="mu mt6">${tm.map(x=>'⏸ timeout '+(x.team==='us'?'noi':'loro')).join(' · ')}</div>`:''}<div class="chips">${chips(p,i)}</div><button data-a="ed" data-i="${i}" class="rce">✏ Modifica meta</button></div>`}
export function recapSection(g){const A=g.points;if(!A.length)return '';return `<h2>Recap per meta</h2><div class="recaps">${A.map((p,i)=>recapCard(g,p,i)).reverse().join('')}</div>`}
export function trendHtml(g){const A=g.points.filter(isEnd),n=A.length;if(!n)return '<p class="mu">Nessuna meta conclusa.</p>';
 const cu=[0],ct=[0];A.forEach(p=>{cu.push(cu[cu.length-1]+(sc(p)?1:0));ct.push(ct[ct.length-1]+(sc(p)?0:1))});
 const W=chW(190).W,H=190,L=30,R=14,T=16,B=26,M=Math.max(2,cu[n],ct[n]),st=M>8?2:1;
 const X=i=>L+i*(W-L-R)/n,Y=v=>H-B-v*(H-T-B)/M;
 let grid='';for(let v=0;v<=M;v+=st)grid+=`<line x1="${L}" x2="${W-R}" y1="${Y(v)}" y2="${Y(v)}" stroke="currentColor" opacity=".13"/><text x="${L-6}" y="${Y(v)+4}" text-anchor="end" font-size="10" fill="currentColor" opacity=".6">${v}</text>`;
 let xl='';for(let i=1;i<=n;i++)if(n<=14||i%2===0||i===n)xl+=`<text x="${X(i)}" y="${H-8}" text-anchor="middle" font-size="10" fill="currentColor" opacity=".6">${i}</text>`;
 const pl=a=>a.map((v,i)=>X(i)+','+Y(v)).join(' ');
 const half=(g.half!=null&&g.half>0&&g.half<=n)?`<line x1="${X(g.half)}" x2="${X(g.half)}" y1="${T}" y2="${H-B}" stroke="currentColor" opacity=".45" stroke-dasharray="4 4"/><text x="${X(g.half)+(X(g.half)>W-R-24?-4:4)}" y="${H-B-4}" text-anchor="${X(g.half)>W-R-24?'end':'start'}" font-size="10" fill="currentColor" opacity=".7">half</text>`:'';
 const mk=A.map((p,i)=>bk(p)==='f'?`<text x="${X(i+1)}" y="${Y(cu[i+1])-9}" text-anchor="middle" font-size="14" fill="var(--ch-pos)">★</text>`:bk(p)==='s'?`<text x="${X(i+1)}" y="${Y(ct[i+1])-9}" text-anchor="middle" font-size="12" font-weight="700" fill="var(--ch-neg)">✕</text>`:'').join('');
 const dots=A.map((p,i)=>sc(p)?`<circle cx="${X(i+1)}" cy="${Y(cu[i+1])}" r="4.5" fill="var(--ch-pos)" stroke="var(--card)" stroke-width="2"/>`:`<circle cx="${X(i+1)}" cy="${Y(ct[i+1])}" r="4.5" fill="var(--ch-neg)" stroke="var(--card)" stroke-width="2"/>`).join('');
 const svg=`<svg class="chart" role="img" aria-label="Punteggio dopo ogni meta. ${saidList(A,(p)=>{const i=A.indexOf(p)+1;return cu[i]+' a '+ct[i]})}." viewBox="0 0 ${W} ${H}">${grid}${half}<polygon points="${X(0)},${Y(0)} ${pl(cu)} ${X(n)},${Y(0)}" fill="var(--ch-pos)" opacity=".13"/><polyline points="${pl(ct)}" fill="none" stroke="var(--ch-neg)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><polyline points="${pl(cu)}" fill="none" stroke="var(--ch-pos)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${dots}${mk}${xl}</svg>`;
 const strip=A.map((p,i)=>`<span class="tl ${bk(p)==='f'?'bf':bk(p)==='s'?'bs2':sc(p)?'gl':'ls'}">${i+1}<small>${p.type==='D'?'DIF':'ATT'}</small></span>`).join('');
 return `<div style="display:flex;gap:14px;font-weight:700;margin-bottom:6px"><span style="color:var(--winT)">● Noi ${cu[n]}</span><span style="color:var(--losT)">● Loro ${ct[n]}</span></div>${svg}<div class="mt12">${strip}</div><div class="mu mt8">★ break fatto · ✕ break subito · tratteggio: half.</div>`}
