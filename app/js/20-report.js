import {fmtLabel} from './01a-formati.js';
import {S, UI} from './00a-stato.js';
import {dec, esc, fpm} from './01-util.js';
import {TM} from './03-stato-dati.js';
import {accCol, mixc} from './04-tema.js';
import {allPts, bk, dur, fmt, isEnd, nm, nPl, pct, sc} from './05-helper-partita.js';
import {bilancio, bilTxt, esito, score} from './06-regole-partita.js';
import {stats, teamNums} from './07-statistiche.js';
import {evText, tOf} from './08-vista-home.js';
import {agg, inc, lineData, lnMin, lnName} from './16-aggregati-linee.js';
import {grpRows, vpTxt} from './19-vista-generali.js';
import {isMx} from './24-regole-mixed.js';
import {trkFld} from './27a-avanzata-modello.js';
import {trkHeat} from './27d-avanzata-analisi.js';
import {cmpData, genData, genRows, locData, majData} from './27-statistiche-avanzate.js';
import {srt} from './35-vista-tabella-giocatori.js';
import {per10} from './12a-componenti-dati.js';
/* heat map (turnover o difese) di una partita avanzata: i dati stanno in data-d (il PDF la disegna con rettangoli), l'anteprima mostra lo stesso disegno in SVG. '' se la partita non ha eventi con posizione. */
const HMC={to:[230,126,0],blk:[10,95,194]};
function hmSec(g,H,k,label){
 const h=trkHeat([g],{k,nx:16,ny:8});if(!h.n)return '';
 const f=trkFld(g),c=HMC[k],z=f.Z/f.L*100,d=JSON.stringify({c:h.cells,mx:h.max,n:h.n,t:h.tot,L:f.L,W:f.W,Z:f.Z,col:c}),fw=100,fh=100*f.W/f.L,cw=fw/16,ch=fh/8;
 const cells=h.cells.map((r,iy)=>r.map((v,ix)=>v?`<rect x='${(ix*cw).toFixed(2)}' y='${(iy*ch).toFixed(2)}' width='${cw.toFixed(2)}' height='${ch.toFixed(2)}' fill='rgb(${c})' fill-opacity='${(.25+.75*v/h.max).toFixed(2)}'/>`:'').join('')).join('');
 return H(label+' · heat map')+`<div data-k='hm' data-d="${esc(d)}"><svg role='img' aria-label='${label} · heat map' viewBox='0 0 ${fw} ${fh.toFixed(1)}' style='width:100%;max-width:520px;display:block'><rect width='${fw}' height='${fh.toFixed(1)}' fill='#d2e8dc'/><rect width='${z.toFixed(1)}' height='${fh.toFixed(1)}' fill='#c3d6ea'/><rect x='${(fw-z).toFixed(1)}' width='${z.toFixed(1)}' height='${fh.toFixed(1)}' fill='#a9dcc0'/>${cells}</svg><div style='font-size:11px;color:#555;margin-top:3px'>${nPl(h.n,'azione','azioni')} con posizione su ${h.tot} · attacco verso destra · più scuro = più azioni</div></div>`}
export function repDoc(id){const sp=UI.PER,sx=UI.CTX;UI.PER='all';UI.CTX='all';try{return repDoc0(id)}finally{UI.PER=sp;UI.CTX=sx}}
function grpPdf(H,T,N){const E=S.events.length?grpRows('e',inc()):[],O=grpRows('o',inc()),mk=(t,rows)=>rows.length?H(t)+T(['','Partite','V-P','Mete','Hold','Break','Hold senza TO'],rows.map(r=>[esc(r.name)+(t==='Per avversario'&&r.sc?' ('+r.sc+')':''),r.np,vpTxt(r,'-'),r.gf+'-'+r.ga,r.hold,r.brk,r.cl])):'';
 return mk('Per evento',E)+mk('Per avversario',O)+(O.length||E.length?N('Mete = segnate-subite · Hold = mete segnate partendo in attacco · Break = mete segnate partendo in difesa · Hold senza TO = mete in attacco segnate senza perdere il disco.'):'')}
function repDoc0(id){
 const all=id==='all',g=all?agg():S.games.find(x=>x.id===id);if(!g)return '';
 const n=teamNums(g),R=srt(stats(g).filter(r=>r.pt));
 const PA=accCol()[0],PD=mixc(PA,'#000000',.25);
 const H=s=>`<h3 style='margin:18px 0 6px;font-size:15px;color:${PD};border-bottom:2px solid ${PA};padding-bottom:3px'>${s}</h3>`;
 const T=(hd,rows,o)=>{o=o||{};const al=o.al||'c',ta=j=>j&&al!=='l'?'center':'left';return `<table data-al='${al}' style='border-collapse:collapse;width:100%;font-size:12px'><tr>${hd.map((x,j)=>`<th style='border:1px solid #bbb;padding:5px;background:${PA};color:#fff;text-align:${ta(j)}'>${x}</th>`).join('')}</tr>${rows.map((r,i)=>{const b=o.bk&&o.bk[i];return `<tr${b?` data-bk='${b}'`:''} style='background:${b==='f'?'#d9f2e6':b==='s'?'#fbe0dd':i%2?'#f4f6f8':'#fff'}'>${r.map((x,j)=>`<td style='border:1px solid #ccc;padding:5px;vertical-align:top;text-align:${ta(j)}${j?'':';font-weight:600'}'>${x}</td>`).join('')}</tr>`}).join('')}</table>`};
 const N=x=>`<div data-k='n' style='font-size:11px;color:#555;margin-top:5px;line-height:1.5'>${x}</div>`;
 let title,sub;
 if(all){let k=0,tm=0;inc().forEach(x=>{if(!x.points.length)return;k++;if(!x.tend)return;if(x.t0)tm+=(x.tend>1?x.tend:Date.now())-x.t0});
  title='Statistiche generali'+(S.games.some(x=>x.cat==='M')?(g.cat==='M'?' · Mixed':' · Open'):'')+(TM(S.tf)?' · '+esc(TM(S.tf).name):'');sub=`${k} ${k===1?'partita':'partite'} · ${bilTxt(bilancio(inc()))} · ${g.points.length} mete${tm?' · durata totale '+fmt(tm):''}${UI.GSEL?' · solo '+esc(UI.GSEL.name):''}`}
 else{const[u,t]=score(g);title=`${esc(g.name)} · ${u}-${t}${g.tend?{w:' · vittoria',l:' · sconfitta',d:' · pareggio','':''}[esito(g)]:' · in corso'}`;
  sub=[isMx(g)?'Mixed':'',fmtLabel(g).replace(/^\S+\s/,''),g.ev?esc((S.events.find(e=>e.id===g.ev)||{name:''}).name):'',g.day?'Giorno '+g.day:'',esc(g.date||''),tOf(g)?'ore '+tOf(g):'',allPts(g).length+' mete',g.t0?'durata '+dur(g):''].filter(Boolean).join(' · ')}
 const P=(a,b)=>b?`${pct(a,b)} (${a} su ${b})`:'–',tus=g.tos.filter(x=>x.team==='us').length,tth=g.tos.length-tus;
 const team=T(['Indicatore','Valore'],[['Break (su mete partite in difesa)',P(n.brk,n.nd)],['Break chance',n.bc+' avute · convertite '+P(n.brk,n.bc)],['Mete con almeno una break chance → segnata (conta una per meta)',P(n.brk,n.bcp)],['Hold (su mete partite in attacco)',P(n.hold,n.no)],['Hold senza turnover (su mete partite in attacco)',P(n.cl,n.no)],['Pull dentro il campo',P(n.pin,n.pl)],['Mete giocate',`${n.no+n.nd} (in attacco ${n.no} · in difesa ${n.nd})`],['Turnover',`${n.tot} (lancio ${n.l}${n.ix?` · intercetto ${n.ix}`:''} · presa ${n.pr} · stall out ${n.so})`],['Difese',`${n.df} (in tuffo ${n.tf} · stall out ${n.sd} · errori avversari ${n.oe})`],...(n.gu+n.au+n.tu+n.dun+n.pu?[['Non ricordo (non assegnati a un giocatore)',`goal ${n.gu} · assist ${n.au} · turnover ${n.tu} · difese ${n.dun} · pull ${n.pu}`]]:[]),['Durata media meta',n.avg?fmt(n.avg):'–'],['Timeout usati',`noi ${tus} · loro ${tth}`]],{al:'l'});
 const pl=T(['Giocatore','Mete','M.Att','M.Dif','Goal','Assist','G+A','+/-','TO','Difese','Stelle','Da dimenticare','Pull'],R.map(r=>[esc(r.name),r.pt,r.pa,r.pd,r.g,r.a,r.ga,fpm(r.pm),r.to,r.df,r.st,r.sk,r.pl?r.pin+'/'+r.pl:'–']));
 const adv=T(['Giocatore'].concat(all?['Mete/partita']:[],['G+A ogni 10 mete','Assist di sparo','Difese in tuffo','Difese stall out','Callahan']),R.map(r=>[esc(r.name)].concat(all?[r.gp?dec(r.mpg,1):'–']:[],[per10(r.ga,r.pt),r.sp,r.tf,r.sd,r.cal])));
 const cmp=cmpData(g).concat(majData(g)).map(x=>H(x.t)+T(['',x.h[0],x.h[1]],x.r.map(r=>[r[0],r[1],r[2]]))).join('');
 const gd=genData(g),gR=gd?genRows(gd):null,gen=gR?H('Mixed · goal, assist e difese per genere')+T(['','Uomini','Donne'],gR.a)+H('Mixed · chi serve chi (assist → goal)')+T(['Combinazione','Assist'],gR.b):'';
 const lc=locData(g),loc=lc.k?H('Turnover per zona di campo')+T(['Zona','Turnover','%'],[['Centro campo',lc.c,pct(lc.c,lc.k)],['Zona di meta',lc.m,pct(lc.m,lc.k)]])+(lc.n?N('Posizione indicata in '+lc.k+' turnover su '+lc.t+': le percentuali contano solo quelli.'):''):'';
 const lnR=ty=>lineData(g,'l',ty).slice(0,5).map(o=>[o.ids.map(i=>esc(lnName(i))).join(', '),ty==='O'?'Attacco':'Difesa',o.n,o.gf+'-'+(o.n-o.gf),(ty==='O'?'Hold ':'Break ')+P(o.gf,o.n)]),lnD=lnR('O').concat(lnR('D')),lnp=lnD.length?H('Combinazioni di linea')+T(['Linea','Tipo','Mete','Segnate-subite','Esito'],lnD)+N('Linea = i giocatori in campo a inizio meta, formazione identica in almeno '+lnMin(g,'l')+' mete dello stesso tipo (attacco o difesa).'):'';
 let third;
 if(all)third=T(['Partita','Data','Risultato','Mete','Durata','Break','Break chance avute','Hold'],inc().filter(x=>x.points.length).map(x=>{const[u,t]=score(x),m=teamNums(x);return[esc(x.name),esc(x.date||''),u+' - '+t,x.points.length,x.t0?dur(x):'–',P(m.brk,m.nd),m.bc,P(m.hold,m.no)]}));
 else third=T(['#','Tipo','Durata','Esito','In linea','Dettagli'],allPts(g).map((p,i)=>{
  const mk=Object.entries(p.marks||{}).filter(([id,l])=>l.length).map(([id,l])=>esc(nm(id))+' '+l.map(x=>x==='star'?'⭐':'💀').join('')).join(', ');
  const tm=g.tos.filter(x=>x.pt===i).map(x=>'⏸ timeout '+(x.team==='us'?'noi':'loro'));
  const det=p.events.filter(e=>['pull','to','opp','def','inj','goal'].includes(e.t)).map(evText).concat(tm,mk?['Giocate: '+mk]:[]).join('<br>');
  return[i+1,(p.type==='D'?'Difesa':'Attacco')+(p.z?' (zona)':'')+(p.maj?' · magg. '+(p.maj==='M'?'uomini':'donne'):''),p.t1?fmt(p.t1-p.t0):'–',isEnd(p)?(sc(p)?(p.type==='D'?'Break fatto':'Goal'):(p.type==='O'?'Break subito':'Subita')):'In corso',p.players.map(id=>esc(nm(id))).join(', '),det||'–']}),{al:'l',bk:allPts(g).map(bk)});
 return `<div id='repdoc' style='font-family:-apple-system,Helvetica,Arial,sans-serif;color:#111;background:#fff;padding:14px'><h2 style='margin:0;color:${PD}'>${title}</h2><div data-k='sub' style='font-size:13px;color:#444'>${sub}</div>${H('Squadra')}${team}${H('Giocatori')}${pl}${N('Mete = mete giocate (M.Att / M.Dif = mete partite in attacco / in difesa) · +/- = goal + assist + difese - turnover · TO = turnover · Pull = dentro / totali · Il Callahan vale come goal e come assist.')}${H('Giocatori · statistiche avanzate')}${adv}${N((all?'Mete/partita = media delle mete giocate nelle partite in cui il giocatore era presente · ':'')+'G+A ogni 10 mete = goal + assist ogni 10 mete giocate.')}${gen}${lnp}${cmp}${loc}${all?'':hmSec(g,H,'to','Turnover')+hmSec(g,H,'blk','Difese')}${all?grpPdf(H,T,N):''}${H(all?'Partite':'Riepilogo mete')}${third}${all?'':N('Verde = break fatto · Rosso = break subito')}${!all&&g.notes?H('Note sulla partita')+`<div data-k='p' style='font-size:13px;white-space:pre-wrap;line-height:1.5'>${esc(g.notes)}</div>`:''}</div>`}
export function repHtml(){return `<div style='position:fixed;inset:0;z-index:30;background:#fff;color:#111;overflow:auto;padding-top:env(safe-area-inset-top,0px)'><div class='norp' style='position:sticky;top:0;background:#f2f4f7;padding:10px;display:flex;gap:8px;border-bottom:1px solid #ccc'><button data-a='repx' style='flex:none;color:#111;background:#fff'>✕ Chiudi</button><button data-a='copyrep' style='flex:1;color:#111;background:#fff'>Copia</button><button data-a='pdf' data-v='${UI.REP}' style='flex:1;color:#fff;background:${accCol()[0]};border-color:${accCol()[0]}'>⬇ Scarica PDF</button></div><div class='norp' style='padding:8px 14px;font-size:13px;color:#555'>${UI.repMsg||'Tocca Scarica PDF per salvare il riassunto, oppure Copia per incollarlo in Note o Pages.'}</div>${repDoc(UI.REP)}</div>`}
