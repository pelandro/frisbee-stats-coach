import {UI} from './00a-stato.js';
import {fpm} from './01-util.js';
import {score} from './06-regole-partita.js';
import {teamNums} from './07-statistiche.js';
import {chW, tsg} from './08-vista-home.js';
import {inc} from './16-aggregati-linee.js';
import {fv} from './26-filtri.js';
import {saidList, saidNum} from './27i-in-breve.js';

/* scheda di un giocatore: plus/minus e turnover partita per partita (ultime 14). rows = [[partita, statistiche del giocatore], …] */
export function playerTrend(rows){const L=rows.slice().sort((a,b)=>tsg(a[0])-tsg(b[0])),A=L.slice(-14),N=A.length,cut=L.length>N;if(N<2)return '';
 const W=chW(120).W,L0=10,R0=10,bw=Math.min(28,(W-L0-R0)/N*.62),X=i=>L0+(i+.5)*(W-L0-R0)/N;
 const xl=H=>A.map((x,i)=>N<=10||i%2===(N-1)%2?`<text x="${X(i)}" y="${H-4}" text-anchor="middle" font-size="10" fill="currentColor" opacity=".6">${i+1+(cut?L.length-14:0)}</text>`:'').join('');
 const ch=(V,col,sgn,say)=>{const tp=Math.max(1,...V),bt=Math.max(0,...V.map(v=>-v)),H1=Math.round(44+Math.min(5,tp+bt)*14),Y=v=>18+(tp-v)*(H1-18-(bt?18:0))/(tp+bt);
  return `<svg class="chart mt4" role="img" aria-label="${say}, partita per partita dalla più vecchia. ${saidList(V,saidNum)}." viewBox="0 0 ${W} ${H1+14}"><line x1="${L0}" x2="${W-R0}" y1="${Y(0)}" y2="${Y(0)}" stroke="currentColor" opacity=".3"/>${V.map((v,i)=>{const h=Math.max(2,Math.abs(Y(v)-Y(0)));return `<rect${v<0?' class="neg"':''} x="${X(i)-bw/2}" y="${v>=0?Y(0)-h:Y(0)}" width="${bw}" height="${h}" rx="4" fill="${col(v)}"/><text x="${X(i)}" y="${v>=0?Y(0)-h-4:Y(0)+h+12}" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" opacity=".75">${sgn?fpm(v):v}</text>`}).join('')}${xl(H1+14)}</svg>`};
 return `<h2>Andamento</h2><div class="card"><b>Plus/minus</b>${ch(A.map(x=>x[1].pm),v=>v>0?'var(--ch-pos)':v<0?'var(--ch-neg)':'var(--ch-neu)',true,'Plus/minus')}<div class="mt12"><b>Turnover</b></div>${ch(A.map(x=>x[1].to),v=>v?'var(--ch-neg)':'var(--ch-neu)',false,'Turnover')}<div class="mu fs12 mt6">Le partite in ordine cronologico${cut?' (ultime 14)':''}.</div></div>`}

export function seasonHtml(){const sa=UI.CTX==='ao'||UI.CTX==='az',sd=UI.CTX==='do'||UI.CTX==='dz',L=inc().map(x=>fv(x)).filter(x=>x.points.length).sort((a,b)=>tsg(a)-tsg(b));if(L.length<2)return '';
 const cut=L.length>14,A=L.slice(-14),N=A.length,W=chW(150).W,L0=36,R0=12,bw=Math.min(28,(W-L0-R0)/N*.62),X=i=>L0+(i+.5)*(W-L0-R0)/N;
 const D=A.map(x=>{const[u,t]=score(x),n=teamNums(x);return{d:u-t,h:n.no?Math.round(n.hold/n.no*100):null,b:n.nd?Math.round(n.brk/n.nd*100):null}});
 const tp=Math.max(1,...D.map(x=>x.d)),bt=Math.max(0,...D.map(x=>-x.d)),H1=Math.round(46+Math.min(5,tp+bt)*20),Y1=v=>18+(tp-v)*(H1-18-18*(bt?1:0))/(tp+bt);
 const xl=H=>A.map((x,i)=>N<=10||i%2===(N-1)%2?`<text x="${X(i)}" y="${H-4}" text-anchor="middle" font-size="10" fill="currentColor" opacity=".6">${i+1+(cut?L.length-14:0)}</text>`:'').join('');
 const bars=D.map((x,i)=>{const h=Math.max(2,Math.abs(Y1(x.d)-Y1(0)));return `<rect${x.d<0?' class="neg"':''} x="${X(i)-bw/2}" y="${x.d>=0?Y1(x.d):Y1(0)}" width="${bw}" height="${h}" rx="4" fill="${x.d>0?'var(--ch-pos)':x.d<0?'var(--ch-neg)':'var(--ch-neu)'}"/><text x="${X(i)}" y="${x.d>=0?Y1(x.d)-4:Y1(x.d)+12}" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" opacity=".75">${fpm(x.d)}</text>`}).join('');
 const H2=140,Y2=v=>H2-22-v*(H2-40)/100,line=(k,c)=>{const pts=D.map((x,i)=>x[k]==null?null:[X(i),Y2(x[k])]).filter(Boolean);return pts.length?`<polyline points="${pts.map(q=>q.join(',')).join(' ')}" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`+pts.map(q=>`<circle cx="${q[0]}" cy="${q[1]}" r="4" fill="${c}" stroke="var(--card)" stroke-width="2"/>`).join(''):''};
 const grid=[0,50,100].map(v=>`<line x1="${L0}" x2="${W-R0}" y1="${Y2(v)}" y2="${Y2(v)}" stroke="currentColor" opacity=".13"/><text x="${L0-6}" y="${Y2(v)+4}" text-anchor="end" font-size="10" fill="currentColor" opacity=".6">${v}%</text>`).join('');
 return `<h2 id="anh">Andamento partite</h2><div class="card"><b>Differenza punti</b><svg class="chart mt4" role="img" aria-label="Differenza punti partita per partita, dalla più vecchia. ${saidList(D,x=>saidNum(x.d))}." viewBox="0 0 ${W} ${H1+14}"><line x1="${L0}" x2="${W-R0}" y1="${Y1(0)}" y2="${Y1(0)}" stroke="currentColor" opacity=".3"/>${bars}${xl(H1+14)}</svg>
 <div class="mt16"><b>${sa?'Hold':sd?'Break':'Hold e Break'}</b> <span class="slg" style="display:inline-flex;margin:0 0 0 6px">${sd?'':'<span style="--c:var(--ch-hold)">Hold</span>'}${sa?'':'<span style="--c:var(--ch-break)">Break</span>'}</span></div><svg class="chart mt4" role="img" aria-label="Percentuali partita per partita. ${saidList(D,x=>[sd||x.h==null?'':'hold '+x.h+' per cento',sa||x.b==null?'':'break '+x.b+' per cento'].filter(Boolean).join(' e ')||'nessun dato')}." viewBox="0 0 ${W} ${H2}">${grid}${sd?'':line('h','var(--ch-hold)')}${sa?'':line('b','var(--ch-break)')}${xl(H2)}</svg>
 <div class="mu fs12 mt6">Le partite in ordine cronologico${cut?' (ultime 14)':''}. Hold = mete segnate partendo in attacco · Break = mete segnate partendo in difesa.</div></div>`}
