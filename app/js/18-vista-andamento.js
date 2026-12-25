import {UI} from './00a-stato.js';
import {esc, fpm} from './01-util.js';
import {bk, isEnd, nPl, sc} from './05-helper-partita.js';
import {score} from './06-regole-partita.js';
import {teamNums} from './07-statistiche.js';
import {chW, tsg} from './08-vista-home.js';
import {inc} from './16-aggregati-linee.js';
import {fv} from './26-filtri.js';

/* ---- i grafici a parole (VoiceOver) ---- */
export const saidList=(L,v)=>L.map((x,i)=>`${i+1}: ${v(x)}`).join(', ');
export const saidNum=d=>d>0?'+'+d:d<0?'meno '+-d:'0';

/* ---- andamento di una partita: il vantaggio dopo ogni meta ----
   Un grafico solo, uguale a fine partita e nelle statistiche. In una partita di Ultimate il vantaggio cambia con i break: sono gli unici punti in evidenza (forma, colore e legenda). */
export function trendData(g){const P=g.points.filter(isEnd);if(P.length<2)return null;
 let u=0,t=0;const D=P.map(p=>{if(sc(p))u++;else t++;return{d:u-t,w:sc(p),k:bk(p)}});
 const run=w=>{let best=null,s=-1;D.forEach((x,i)=>{if(x.w===w){if(s<0)s=i;const len=i-s+1;if(!best||len>best.len)best={len,a:s+1,b:i+1}}else s=-1});return best};
 let h=null;if(UI.PER==='all'&&UI.CTX==='all'&&g.half>0&&g.half<P.length){const u1=P.slice(0,g.half).filter(sc).length,t1=g.half-u1;h={at:g.half,u1,t1,u2:u-u1,t2:t-t1}}
 return{D,u,t,half:h,win:run(true),lose:run(false)}}
export function matchTrend(g){const T=trendData(g);if(!T)return '';
 const N=T.D.length,H=156,W=chW(H).W,L0=26,R0=30,X=i=>L0+i*(W-L0-R0)/N,top=Math.max(1,...T.D.map(x=>x.d)),bot=Math.max(1,...T.D.map(x=>-x.d)),Y=v=>16+(top-v)*(H-46)/(top+bot),n1=v=>v.toFixed(1);
 const pts=[[X(0),Y(0)]].concat(T.D.map((x,i)=>[X(i+1),Y(x.d)])),line=pts.map(q=>q.map(n1).join(',')).join(' ');
 const tri=(x,y,s)=>`<path d="M${n1(x)} ${n1(y-6*s)}L${n1(x+6)} ${n1(y+5*s)}L${n1(x-6)} ${n1(y+5*s)}Z" fill="var(--ch-${s>0?'pos':'neg'})" stroke="var(--card)" stroke-width="2"/>`;
 const dots=T.D.map((x,i)=>x.k==='f'?tri(X(i+1),Y(x.d),1):x.k==='s'?tri(X(i+1),Y(x.d),-1):`<circle cx="${n1(X(i+1))}" cy="${n1(Y(x.d))}" r="2.5" fill="var(--ch-neu)"/>`).join('');
 const st=N<=12?1:N<=24?2:4,tx=(x,y,a,s,o)=>`<text x="${n1(x)}" y="${n1(y)}" text-anchor="${a}" font-size="10" fill="currentColor" opacity="${o||'.6'}">${s}</text>`;
 const xl=T.D.map((x,i)=>(i+1)%st===0||i===0&&st!==2?tx(X(i+1),H-6,'middle',i+1):'').join(''),yl=[top,0,-bot].map(v=>tx(L0-6,Y(v)+4,'end',fpm(v))).join('');
 const h=T.half,hl=h?`<line x1="${n1(X(h.at))}" x2="${n1(X(h.at))}" y1="12" y2="${H-20}" stroke="currentColor" stroke-dasharray="3 4" opacity=".35"/>${tx(X(h.at)+4,H-22,'start','half','.7')}`:'';
 const end=T.D[N-1].d,B=T.D.filter(x=>x.k).length,say=T.D.map((x,i)=>`meta ${i+1}: ${x.d>0?'+'+x.d:x.d<0?'meno '+-x.d:'pari'}${x.k==='f'?' (break fatto)':x.k==='s'?' (break subito)':''}`).join(', ');
 const r=!T.lose||(T.win&&T.win.len>=T.lose.len)?T.win:T.lose,ser=r&&r.len>=3?`Serie più lunga${r===T.win?'':' subita'}: ${nPl(r.len,'meta','mete')} di fila, dalla ${r.a}ª alla ${r.b}ª.`:'';
 return `<h2 id="anh">Andamento</h2><div class="card"><div class="tdl fs13">${B?'<span><b style="color:var(--winT)">▲</b> break fatto</span> <span><b style="color:var(--losT)">▼</b> break subito</span>':'<span class="mu">Nessun break in queste mete.</span>'}</div><svg class="chart mt4" role="img" aria-label="Vantaggio dopo ogni meta. ${say}." viewBox="0 0 ${W} ${H}"><line x1="${L0}" x2="${W-R0}" y1="${n1(Y(0))}" y2="${n1(Y(0))}" stroke="currentColor" opacity=".3"/>${hl}<polyline points="${line}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/>${dots}${xl}${yl}<text x="${n1(X(N)+9)}" y="${n1(Y(end)+4)}" font-size="13" font-weight="700" fill="currentColor">${fpm(end)}</text></svg>
 <div class="mu fs13 mt6">Il vantaggio dopo ogni meta: sopra lo zero siamo avanti.${h?` 1° half ${h.u1}–${h.t1}, 2° half ${h.u2}–${h.t2}.`:''}${ser?' '+ser:''}</div></div>`}

/* l'avversario in poche lettere, per l'asse del grafico: «vs Torino» → «Torino» */
const oppShort=(n,m)=>{const t=String(n||'').trim().replace(/^vs\.?\s+/i,'').split(/\s+/)[0]||'–';return t.length>m?t.slice(0,m-1)+'…':t};
/* asse delle partite: l'avversario se ci sta, altrimenti il numero della partita (lo stesso di Storico → Partite) */
const gameAxis=(A,X,sl,tot)=>{const fit=Math.floor((sl-4)/5.6),N=A.length,named=fit>=5;
 return{named,at:H=>A.map((x,i)=>named||N<=10||i%2===(N-1)%2?`<text x="${X(i)}" y="${H-4}" text-anchor="middle" font-size="10" fill="currentColor" opacity=".7">${named?esc(oppShort(x.name,fit)):i+1+tot-N}</text>`:'').join('')}};

/* scheda di un giocatore: plus/minus e turnover partita per partita (ultime 14). rows = [[partita, statistiche del giocatore], …] */
export function playerTrend(rows){const L=rows.slice().sort((a,b)=>tsg(a[0])-tsg(b[0])),A=L.slice(-14),N=A.length,cut=L.length>N;if(N<2)return '';
 const W=chW(120).W,L0=10,R0=10,sl=(W-L0-R0)/N,bw=Math.min(24,sl*.62),X=i=>L0+(i+.5)*sl,ax=gameAxis(A.map(x=>x[0]),X,sl,L.length),xl=ax.at;
 const ch=(V,col,sgn,say)=>{const tp=Math.max(1,...V),bt=Math.max(0,...V.map(v=>-v)),H1=Math.round(44+Math.min(5,tp+bt)*14),Y=v=>18+(tp-v)*(H1-18-(bt?18:0))/(tp+bt);
  return `<svg class="chart mt4" role="img" aria-label="${say}, partita per partita dalla più vecchia. ${saidList(V,saidNum)}." viewBox="0 0 ${W} ${H1+14}"><line x1="${L0}" x2="${W-R0}" y1="${Y(0)}" y2="${Y(0)}" stroke="currentColor" opacity=".3"/>${V.map((v,i)=>{const h=Math.max(2,Math.abs(Y(v)-Y(0)));return `<rect${v<0?' class="neg"':''} x="${X(i)-bw/2}" y="${v>=0?Y(0)-h:Y(0)}" width="${bw}" height="${h}" rx="4" fill="${col(v)}"/><text x="${X(i)}" y="${v>=0?Y(0)-h-4:Y(0)+h+12}" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" opacity=".75">${sgn?fpm(v):v}</text>`}).join('')}${xl(H1+14)}</svg>`};
 return `<h2>Andamento</h2><div class="card"><b>Plus/minus</b>${ch(A.map(x=>x[1].pm),v=>v>0?'var(--ch-pos)':v<0?'var(--ch-neg)':'var(--ch-neu)',true,'Plus/minus')}<div class="mt12"><b>Turnover</b></div>${ch(A.map(x=>x[1].to),v=>v?'var(--ch-break)':'var(--ch-neu)',false,'Turnover')}<div class="mu fs12 mt6">Dalla più vecchia alla più recente${cut?' (ultime 14)':''}.${ax.named?'':' Il numero è quello di «Per partita», qui sotto.'}</div></div>`}

/* statistiche generali: una barra per partita (differenza punti) e, sotto, hold e break. Sotto le barre c'è l'avversario se ci sta, altrimenti il numero della partita (lo stesso di Storico → Partite) */
export function seasonHtml(){const sa=UI.CTX==='ao'||UI.CTX==='az',sd=UI.CTX==='do'||UI.CTX==='dz',L=inc().map(x=>fv(x)).filter(x=>x.points.length).sort((a,b)=>tsg(a)-tsg(b));if(L.length<2)return '';
 const cut=L.length>14,A=L.slice(-14),N=A.length,W=chW(150).W,L0=36,R0=12,sl=(W-L0-R0)/N,bw=Math.min(24,sl*.62),X=i=>L0+(i+.5)*sl,ax=gameAxis(A,X,sl,L.length),xl=ax.at;
 const D=A.map(x=>{const[u,t]=score(x),n=teamNums(x);return{d:u-t,h:n.no?Math.round(n.hold/n.no*100):null,b:n.nd?Math.round(n.brk/n.nd*100):null}});
 const tp=Math.max(1,...D.map(x=>x.d)),bt=Math.max(0,...D.map(x=>-x.d)),H1=Math.round(46+Math.min(5,tp+bt)*16),Y1=v=>18+(tp-v)*(H1-18-18*(bt?1:0))/(tp+bt);
 const bars=D.map((x,i)=>{const h=Math.max(2,Math.abs(Y1(x.d)-Y1(0)));return `<rect${x.d<0?' class="neg"':''} x="${X(i)-bw/2}" y="${x.d>=0?Y1(0)-h:Y1(0)}" width="${bw}" height="${h}" rx="4" fill="${x.d>0?'var(--ch-pos)':x.d<0?'var(--ch-neg)':'var(--ch-neu)'}"/><text x="${X(i)}" y="${x.d>=0?Y1(0)-h-4:Y1(0)+h+12}" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" opacity=".75">${fpm(x.d)}</text>`}).join('');
 const H2=140,Y2=v=>H2-22-v*(H2-40)/100,line=(k,c)=>{const pts=D.map((x,i)=>x[k]==null?null:[X(i),Y2(x[k])]).filter(Boolean);return pts.length?`<polyline points="${pts.map(q=>q.join(',')).join(' ')}" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`+pts.map(q=>`<circle cx="${q[0]}" cy="${q[1]}" r="4" fill="${c}" stroke="var(--card)" stroke-width="2"/>`).join(''):''};
 const grid=[0,50,100].map(v=>`<line x1="${L0}" x2="${W-R0}" y1="${Y2(v)}" y2="${Y2(v)}" stroke="currentColor" opacity=".13"/><text x="${L0-6}" y="${Y2(v)+4}" text-anchor="end" font-size="10" fill="currentColor" opacity=".6">${v}%</text>`).join('');
 const who=(x,i)=>esc(String(A[i].name||''))+' ';
 return `<h2 id="anh">Partita per partita</h2><div class="card"><b>Differenza punti</b><svg class="chart mt4" role="img" aria-label="Differenza punti partita per partita, dalla più vecchia. ${D.map((x,i)=>who(x,i)+saidNum(x.d)).join(', ')}." viewBox="0 0 ${W} ${H1+14}"><line x1="${L0}" x2="${W-R0}" y1="${Y1(0)}" y2="${Y1(0)}" stroke="currentColor" opacity=".3"/>${bars}${xl(H1+14)}</svg>
 <div class="mt16"><b>${sa?'Hold':sd?'Break':'Hold e Break'}</b> <span class="slg" style="display:inline-flex;margin:0 0 0 6px">${sd?'':'<span style="--c:var(--ch-hold)">Hold</span>'}${sa?'':'<span style="--c:var(--ch-break)">Break</span>'}</span></div><svg class="chart mt4" role="img" aria-label="Percentuali partita per partita. ${D.map((x,i)=>who(x,i)+([sd||x.h==null?'':'hold '+x.h+' per cento',sa||x.b==null?'':'break '+x.b+' per cento'].filter(Boolean).join(' e ')||'nessun dato')).join(', ')}." viewBox="0 0 ${W} ${H2}">${grid}${sd?'':line('h','var(--ch-hold)')}${sa?'':line('b','var(--ch-break)')}${xl(H2)}</svg>
 <div class="mu fs12 mt6">Dalla più vecchia alla più recente${cut?' (ultime 14)':''}.${ax.named?'':' Il numero è quello di Storico → Partite.'}</div></div>`}
