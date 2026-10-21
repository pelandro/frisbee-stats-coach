import {UI} from './00a-stato.js';
import {esc, fpm} from './01-util.js';
import {score} from './06-regole-partita.js';
import {stats, teamNums} from './07-statistiche.js';
import {chW, tsg} from './08-vista-home.js';
import {inc} from './16-aggregati-linee.js';

function leadHtml(b,lab){const ge=b.cat==='M'?UI.GEN:'all',rs=stats(b).filter(r=>r.pt&&(ge==='all'||r.gen===ge));if(!rs.length)return '';
 const mvp='';
 const C=[['g','Goal','g'],['a','Assist','a'],['df','Difese','df'],['to','Turnover','to']],cur=C.find(c=>c[0]===UI.LEAD)||C[0];
 const top=rs.filter(r=>r[cur[2]]>0).sort((x,y)=>y[cur[2]]-x[cur[2]]||x.name.localeCompare(y.name)).slice(0,6),mx=top.length?top[0][cur[2]]:1;
 const bars=top.length?top.map(r=>`<div class="lbr"><span class="lbn">${esc(r.name)}</span><div class="lbt"><i style="width:${Math.max(6,Math.round(r[cur[2]]/mx*100))}%;${cur[0]==='to'?'background:var(--rd)':''}"></i></div><b>${r[cur[2]]}</b></div>`).join(''):`<p class="mu" style="margin:10px 2px 2px">Ancora nessun dato.</p>`;
 return `<h2>Protagonisti</h2><div class="card"><div class="segc">${C.map(c=>`<button data-a="lead" data-v="${c[0]}" class="${cur[0]===c[0]?'on':''}">${c[1]}</button>`).join('')}</div><div class="mt6">${bars}</div></div>`}
function flowHtml(b){const n=teamNums(b);if(!n.no&&!n.nd)return '';
 const sg=(a,c,l)=>({a,c,l}),P=[sg(n.hold,'var(--ch-pos)','Segnate in attacco'),sg(n.brk,'#14a8b8','Break'),sg(n.nd-n.brk,'#f2a08f','Subite in difesa'),sg(n.no-n.hold,'var(--ch-neg)','Subite in attacco')];
 const T=[sg(n.l,'var(--ch-neg)','Errore di lancio'),sg(n.pr,'#f2a65a','Errore di presa'),sg(n.so,'#8e7cc3','Stall out'),sg(n.d,'#6c8ebf','Difesa avversaria')];
 const bar=(A,tot)=>tot?`<div class="sbar">${A.filter(x=>x.a>0).map(x=>`<i style="flex:${x.a};background:${x.c}" title="${x.l}"></i>`).join('')}</div><div class="slg">${A.filter(x=>x.a>0).map(x=>`<span style="--c:${x.c}">${x.l} <b>${x.a}</b></span>`).join('')}</div>`:'';
 const r=stats(b).reduce((o,x)=>(o.c+=x.toc,o.m+=x.tom,o),{c:0,m:0});
 return `<h2>Come si giocano le mete</h2><div class="card"><b>Esito delle ${n.no+n.nd} mete</b><div class="mt8">${bar(P,n.no+n.nd)}</div>${n.tot?`<div class="mt16"><b>Come perdiamo il disco</b> <span class="mu">· ${n.tot} turnover${r.c+r.m?` (${r.c} a centro campo, ${r.m} in meta)`:''}</span></div><div class="mt8">${bar(T,n.tot)}</div>`:''}</div>`}
export function richHtml(b,lab){return ''}
export function seasonHtml(){const sa=UI.CTX==='ao'||UI.CTX==='az',sd=UI.CTX==='do'||UI.CTX==='dz',L=inc().filter(x=>x.points.length).sort((a,b)=>tsg(a)-tsg(b));if(L.length<2)return '';
 const cut=L.length>14,A=L.slice(-14),N=A.length,W=chW(150).W,L0=36,R0=12,bw=Math.min(28,(W-L0-R0)/N*.62),X=i=>L0+(i+.5)*(W-L0-R0)/N;
 const D=A.map(x=>{const[u,t]=score(x),n=teamNums(x);return{d:u-t,h:n.no?Math.round(n.hold/n.no*100):null,b:n.nd?Math.round(n.brk/n.nd*100):null}});
 const tp=Math.max(1,...D.map(x=>x.d)),bt=Math.max(0,...D.map(x=>-x.d)),H1=Math.round(46+Math.min(5,tp+bt)*20),Y1=v=>18+(tp-v)*(H1-18-18*(bt?1:0))/(tp+bt);
 const xl=H=>A.map((x,i)=>N<=10||i%2===(N-1)%2?`<text x="${X(i)}" y="${H-4}" text-anchor="middle" font-size="10" fill="currentColor" opacity=".6">${i+1+(cut?L.length-14:0)}</text>`:'').join('');
 const bars=D.map((x,i)=>{const y=Y1(Math.max(x.d,0)),h=Math.max(2,Math.abs(Y1(x.d)-Y1(0)));return `<rect${x.d<0?' class="neg"':''} x="${X(i)-bw/2}" y="${x.d>=0?Y1(x.d):Y1(0)}" width="${bw}" height="${h}" rx="4" fill="${x.d>0?'var(--ch-pos)':x.d<0?'var(--ch-neg)':'var(--ch-neu)'}"/><text x="${X(i)}" y="${x.d>=0?Y1(x.d)-4:Y1(x.d)+12}" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" opacity=".75">${fpm(x.d)}</text>`}).join('');
 const H2=140,Y2=v=>H2-22-v*(H2-40)/100,line=(k,c)=>{const pts=D.map((x,i)=>x[k]==null?null:[X(i),Y2(x[k])]).filter(Boolean);return pts.length?`<polyline points="${pts.map(q=>q.join(',')).join(' ')}" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`+pts.map(q=>`<circle cx="${q[0]}" cy="${q[1]}" r="4" fill="${c}" stroke="var(--card)" stroke-width="2"/>`).join(''):''};
 const grid=[0,50,100].map(v=>`<line x1="${L0}" x2="${W-R0}" y1="${Y2(v)}" y2="${Y2(v)}" stroke="currentColor" opacity=".13"/><text x="${L0-6}" y="${Y2(v)+4}" text-anchor="end" font-size="10" fill="currentColor" opacity=".6">${v}%</text>`).join('');
 return `<h2 id="anh">Andamento partite</h2><div class="card"><b>Differenza punti</b><svg class="chart mt4" viewBox="0 0 ${W} ${H1+14}"><line x1="${L0}" x2="${W-R0}" y1="${Y1(0)}" y2="${Y1(0)}" stroke="currentColor" opacity=".3"/>${bars}${xl(H1+14)}</svg>
 <div class="mt16"><b>${sa?'Hold':sd?'Break':'Hold e Break'}</b> <span class="slg" style="display:inline-flex;margin:0 0 0 6px">${sd?'':'<span style="--c:var(--ch-hold)">Hold</span>'}${sa?'':'<span style="--c:var(--ch-break)">Break</span>'}</span></div><svg class="chart mt4" viewBox="0 0 ${W} ${H2}">${grid}${sd?'':line('h','var(--ch-hold)')}${sa?'':line('b','var(--ch-break)')}${xl(H2)}</svg>
 <div class="mu fs12 mt6">Le partite in ordine cronologico${cut?' (ultime 14)':''}. Hold = mete segnate partendo in attacco · Break = mete segnate partendo in difesa.</div></div>`}
