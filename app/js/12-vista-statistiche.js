import {UI} from './00a-stato.js';
import {esc, fpm} from './01-util.js';
import {allPts, dur, evs, fmt, isEnd, nm, pct, sc} from './05-helper-partita.js';
import {score} from './06-regole-partita.js';
import {stats, teamNums} from './07-statistiche.js';
import {lineData, lnName} from './16-aggregati-linee.js';
import {empty} from './17-stati-vuoti.js';
import {isMx} from './24-regole-mixed.js';
import {filtBar, fv} from './26-filtri.js';
import {curLv, lvAnalysis, lvBar, lvPlayers, lvPoints, lvSummary} from './27h-statistiche-livelli.js';
import {anExpSection} from './27e-avanzata-vista-analisi.js';
import {srt} from './35-vista-tabella-giocatori.js';
import {metaCard, notesCard} from './37-vista-modifica.js';

export function expCard(id,txt,b){return `<h2 id="exh">Esporta</h2><div class="card"><button class="big pri" data-a="pdf" data-v="${id}">⬇ Scarica PDF</button>${txt?`<button class="big mt8" data-a="img" data-v="${id}">🖼 Immagine per la chat</button>`:''}<div class="row mt8"><button data-a="rep" data-v="${id}">👁 Anteprima e copia</button>${txt?'<button data-a="copy">📋 Copia come testo</button>':''}</div>${txt&&UI.cpy?`<textarea readonly aria-label="Testo da copiare" style="width:100%;height:160px;margin-top:8px;border-radius:var(--r-s);padding:8px;background:var(--card);color:var(--tx);border:1px solid var(--bd)">${esc(UI.cpy)}</textarea>`:''}${b?anExpSection(b):''}</div>`}
/* note ed esportazioni chiudono il Riepilogo; i dati della partita (nome, data, half…) stanno con le mete, che è dove si correggono le cose */
export function statsHtml(g){const A=allPts(g),b=fv(g);
 if(!A.length)return `${empty('chart','Ancora nessuna meta','Le statistiche della partita compaiono appena registri la prima meta.',[['Torna alla partita','tab','game','pri']])}${notesCard(g)}${metaCard(g)}`;
 const lv=curLv(),top=lvBar(false)+filtBar(g,lv==='g');
 if(lv==='a')return top+lvAnalysis(b,fv(g,true));
 if(lv==='g')return top+lvPlayers(b,false);
 if(lv==='m')return top+lvPoints(g)+metaCard(g);
 return top+lvSummary(b,false)+notesCard(g)+expCard(g.id,true,b)}
export function textExport(g){const[u,t]=score(g),n=teamNums(g);
 let s='STATISTICHE – '+g.name+(isMx(g)?' (Mixed)':'')+'\nNoi '+u+' - '+t+' Loro'+(g.t0?' · durata '+dur(g):'')+'\n\n';
 s+='Break (su mete partite in difesa): '+n.brk+'/'+n.nd+' ('+pct(n.brk,n.nd)+')\nBreak chance: '+n.bc+' (convertite '+pct(n.brk,n.bc)+')\nHold (su mete partite in attacco): '+n.hold+'/'+n.no+' ('+pct(n.hold,n.no)+')\nHold senza turnover (su mete partite in attacco): '+n.cl+'/'+n.no+' ('+pct(n.cl,n.no)+')\nPull dentro: '+n.pin+'/'+n.pl+'\nTurnover: '+n.tot+' (lancio '+n.l+(n.ix?', intercetto '+n.ix:'')+', presa '+n.pr+', stall out '+n.so+')\nDifese: '+n.df+' (tuffo '+n.tf+', stall out '+n.sd+', errori avversari '+n.oe+')\n'+(n.gu+n.au+n.tu+n.dun+n.pu?'Non ricordo (non assegnati): goal '+n.gu+', assist '+n.au+', turnover '+n.tu+', difese '+n.dun+', pull '+n.pu+'\n':'')+'Timeout: noi '+g.tos.filter(x=>x.team==='us').length+', loro '+g.tos.filter(x=>x.team==='them').length+'\n\n';
 s+='Giocatore | Mete | Goal | Assist | G+A | +/- | Sparo | TO | Difese | Tuffi | Stelle | Da dimenticare | Pull\n';
 srt(stats(g)).forEach(r=>s+=[r.name,r.pt+' ('+r.pa+' att/'+r.pd+' dif)',r.g,r.a,r.ga,fpm(r.pm),r.sp,r.to,r.df,r.tf,r.st,r.sk,r.pl?r.pin+'/'+r.pl:'-'].join(' | ')+'\n');
 {const lx=ty=>lineData(g,'l',ty).slice(0,5).map(o=>o.ids.map(lnName).join(', ')+' | mete '+o.n+' ('+o.gf+'-'+(o.n-o.gf)+') | '+(ty==='O'?'hold ':'break ')+o.gf+'/'+o.n),la=lx('O'),ld=lx('D');if(la.length||ld.length){s+='\nLinee più usate\n'+(la.length?'In attacco:\n'+la.join('\n')+'\n':'')+(ld.length?'In difesa:\n'+ld.join('\n')+'\n':'')}}
 s+='\nRecap per meta\n';
 allPts(g).forEach((p,i)=>{s+='Meta '+(i+1)+' ['+(p.type==='D'?'Difesa':'Attacco')+(p.z?' zona':'')+(p.maj?' magg. '+(p.maj==='M'?'uomini':'donne'):'')+']'+(p.t1?' '+fmt(p.t1-p.t0):'')+': '+p.players.map(id=>nm(id)+(((p.marks||{})[id]||[]).map(x=>x==='star'?'⭐':'💀').join(''))).join(', ')+' – '+evs(p,'to').length+' TO'+(isEnd(p)?(sc(p)?(p.type==='D'?' (break fatto)':' (goal)'):(p.type==='O'?' (break subito)':' (subita)')):' (in corso)')+'\n'});
 return s}
