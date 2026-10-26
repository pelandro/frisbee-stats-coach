import {UI} from './00a-stato.js';
import {esc, fpm} from './01-util.js';
import {allPts, dur, evs, fmt, isEnd, nm, pct, sc} from './05-helper-partita.js';
import {score} from './06-regole-partita.js';
import {stats, teamNums} from './07-statistiche.js';
import {lineData, lineSection, lnName} from './16-aggregati-linee.js';
import {empty} from './17-stati-vuoti.js';
import {isMx} from './24-regole-mixed.js';
import {recapCard} from './25-vista-recap.js';
import {ctxOk, filtBar, fv, inPer, viewBar} from './26-filtri.js';
import {advHtml, genCard} from './27-statistiche-avanzate.js';
import {lvAnalysis, lvBar, lvFilterNote, lvSummary} from './27h-statistiche-livelli.js';
import {anExpSection} from './27e-avanzata-vista-analisi.js';
import {secx} from './30-icone-navigazione.js';
import {ptable, srt} from './35-vista-tabella-giocatori.js';
import {metaCard, notesCard} from './37-vista-modifica.js';

const CTXN={ao:'attacco vs uomo',az:'attacco vs zona',do:'noi a uomo',dz:'noi a zona'};
export function teamStats(g){const fa=UI.CTX==='ao'||UI.CTX==='az',fd=UI.CTX==='do'||UI.CTX==='dz',n=teamNums(g),tus=g.tos.filter(x=>x.team==='us').length,tth=g.tos.length-tus;
 const lab=[UI.PER==='h1'?'1° half':UI.PER==='h2'?'2° half':'',CTXN[UI.CTX]||''].filter(Boolean).join(' · ');
 const row=(l,s,a,b)=>{const p=b?Math.round(a/b*100):null;return `<div class="kpi"><div class="kl">${l}<small>${s}</small></div><div class="kv"><b>${p==null?'–':p+'%'}</b><span>${a} su ${b}</span></div><div class="bar"><i style="width:${p||0}%"></i></div></div>`};
 const mi=(l,v,s)=>`<div><span>${l}</span><b>${v}</b>${s?`<span>${s}</span>`:''}</div>`;
 return `<h2 id="sqh">Squadra${lab?' · '+lab:''}</h2><div class="card">${fa?'':`${row('Break','mete segnate partendo in difesa',n.brk,n.nd)}${row('Break chance convertite','occasioni di break trasformate in goal',n.brk,n.bc)}${row('Break chance convertite per meta','mete segnate su mete con almeno una break chance (più occasioni in una meta contano una)',n.brk,n.bcp)}`}${fd?'':`${row('Hold','mete segnate partendo in attacco',n.hold,n.no)}${row('Clean hold','senza turnover, sugli hold',n.cl,n.hold)}`}${fa?'':`${row('Pull dentro','pull finiti in campo',n.pin,n.pl)}`}<div class="mini">${mi('Mete giocate',fa?n.no:fd?n.nd:n.no+n.nd,fa||fd?'':n.no+' in attacco · '+n.nd+' in difesa')}${fa?'':mi('Break chance',n.bc,'avute su '+n.nd+' mete in difesa')}${mi('Turnover',n.tot,'lancio '+n.l+(n.ix?' · intercetto '+n.ix:'')+' · presa '+n.pr+' · stall '+n.so)}${mi('Difese',n.df,'tuffo '+n.tf+' · stall '+n.sd+' · err. avv. '+n.oe)}${n.gu+n.au+n.tu+n.dun+n.pu?mi('Non ricordo',n.gu+n.au+n.tu+n.dun+n.pu,'non assegnati a un giocatore: goal '+n.gu+' · assist '+n.au+' · turnover '+n.tu+' · difese '+n.dun+' · pull '+n.pu):''}${mi('Durata media meta',n.avg?fmt(n.avg):'–','')}${mi('Timeout noi / loro',tus+' / '+tth,g.gm?'':'max '+g.tmax+' a squadra')}</div></div>`}
export function expCard(id,txt,b){return `<h2 id="exh">Esporta</h2><div class="card"><button class="big pri" data-a="pdf" data-v="${id}">⬇ Scarica PDF</button><div class="row mt8"><button data-a="rep" data-v="${id}">👁 Anteprima e copia</button>${txt?'<button data-a="copy">📋 Copia come testo</button>':''}</div>${txt&&UI.cpy?`<textarea readonly style="width:100%;height:160px;margin-top:8px;border-radius:12px;padding:8px;background:var(--card);color:var(--tx);border:1px solid var(--bd)">${esc(UI.cpy)}</textarea>`:''}${b?anExpSection(b):''}</div>`}
export function statsHtml(g){const A=allPts(g),b=fv(g);
 if(!A.length)return `${empty('chart','Ancora nessuna meta','Le statistiche della partita compaiono appena registri la prima meta.',[['Torna alla partita','tab','game','pri']])}${notesCard(g)}${metaCard(g)}`;
 const lv=UI.LV||'r';   /* Riepilogo e Analisi sono viste brevi; Dettagli è la pagina completa */
 if(lv!=='d')return `${lvBar()}${lvFilterNote()}${lv==='r'?lvSummary(b,fv(g,true),false):lvAnalysis(b,fv(g,true))}`;
 const body=`${teamStats(b)}<h2 id="plh">Per giocatore</h2>${ptable(b,false,false,false)}${genCard(b)}${advHtml(b,fv(g,true),false)}${lineSection(b)}${notesCard(g)}${expCard(g.id,true,b)}${metaCard(g)}<h2 id="rch">Recap per meta</h2><p class="mu fs13 hint">Tocca un giocatore per ⭐/💀 · verde = break fatto · rosso = break subito</p>
 <div class="recaps">${A.length?A.map((p,i)=>inPer(g,i)&&ctxOk(p)?recapCard(g,p,i):'').join(''):'<p class="mu">Nessuna meta ancora.</p>'}</div>`;
 return `${lvBar()}${filtBar(g)}${viewBar()}${secx(body)}${body}`}
export function textExport(g){const[u,t]=score(g),n=teamNums(g);
 let s='STATISTICHE – '+g.name+(isMx(g)?' (Mixed)':'')+'\nNoi '+u+' - '+t+' Loro'+(g.t0?' · durata '+dur(g):'')+'\n\n';
 s+='Break (su mete partite in difesa): '+n.brk+'/'+n.nd+' ('+pct(n.brk,n.nd)+')\nBreak chance: '+n.bc+' (convertite '+pct(n.brk,n.bc)+')\nHold (su mete partite in attacco): '+n.hold+'/'+n.no+' ('+pct(n.hold,n.no)+')\nClean hold (senza turnover, sugli hold): '+n.cl+'/'+n.hold+' ('+pct(n.cl,n.hold)+')\nPull dentro: '+n.pin+'/'+n.pl+'\nTurnover: '+n.tot+' (lancio '+n.l+(n.ix?', intercetto '+n.ix:'')+', presa '+n.pr+', stall out '+n.so+')\nDifese: '+n.df+' (tuffo '+n.tf+', stall out '+n.sd+', errori avversari '+n.oe+')\n'+(n.gu+n.au+n.tu+n.dun+n.pu?'Non ricordo (non assegnati): goal '+n.gu+', assist '+n.au+', turnover '+n.tu+', difese '+n.dun+', pull '+n.pu+'\n':'')+'Timeout: noi '+g.tos.filter(x=>x.team==='us').length+', loro '+g.tos.filter(x=>x.team==='them').length+'\n\n';
 s+='Giocatore | Mete | Goal | Assist | G+A | +/- | Sparo | TO | Difese | Tuffi | Stelle | Dio porco | Pull\n';
 srt(stats(g)).forEach(r=>s+=[r.name,r.pt+' ('+r.pa+' att/'+r.pd+' dif)',r.g,r.a,r.ga,fpm(r.pm),r.sp,r.to,r.df,r.tf,r.st,r.sk,r.pl?r.pin+'/'+r.pl:'-'].join(' | ')+'\n');
 {const lx=ty=>lineData(g,'l',ty).slice(0,5).map(o=>o.ids.map(lnName).join(', ')+' | mete '+o.n+' ('+o.gf+'-'+(o.n-o.gf)+') | '+(ty==='O'?'hold ':'break ')+o.gf+'/'+o.n),la=lx('O'),ld=lx('D');if(la.length||ld.length){s+='\nLinee più usate\n'+(la.length?'In attacco:\n'+la.join('\n')+'\n':'')+(ld.length?'In difesa:\n'+ld.join('\n')+'\n':'')}}
 s+='\nRecap per meta\n';
 allPts(g).forEach((p,i)=>{s+='Meta '+(i+1)+' ['+(p.type==='D'?'Difesa':'Attacco')+(p.z?' zona':'')+(p.maj?' magg. '+(p.maj==='M'?'uomini':'donne'):'')+']'+(p.t1?' '+fmt(p.t1-p.t0):'')+': '+p.players.map(id=>nm(id)+(((p.marks||{})[id]||[]).map(x=>x==='star'?'⭐':'💀').join(''))).join(', ')+' – '+evs(p,'to').length+' TO'+(isEnd(p)?(sc(p)?(p.type==='D'?' (break fatto)':' (goal)'):(p.type==='O'?' (break subito)':' (subita)')):' (in corso)')+'\n'});
 return s}
