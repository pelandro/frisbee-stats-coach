import {S} from './00a-stato.js';
import {FMT_ORD, FORMATI, fmtContHtml, fmtFldStd, fmtSpec} from './01a-formati.js';
import {esc, offA} from './01-util.js';
import {TM, tv} from './03-stato-dati.js';
import {nPl} from './05-helper-partita.js';
import {dn, mixFeasible} from './24-regole-mixed.js';
import {OPEN} from './26-filtri.js';
import {CHD} from './30-icone-navigazione.js';
/* la sezione Evento entra con un'animazione solo quando compare (non a ogni ridisegno del modulo) */
let nfEvOn=false;
/* tipo di partita: Grass, Beach, Indoor oppure Personalizzata (giocatori e punti scelti qui). Le misure del campo stanno fra le «Altre impostazioni». */
const stp=(a,vp,lab,val)=>`<div class="stpr"><b>${lab} · ${val}</b><div class="stp"><button data-a="${a}" data-v="${vp}-" aria-label="${lab}: meno">−</button><i></i><button data-a="${a}" data-v="${vp}+" aria-label="${lab}: più">+</button></div></div>`;
const fmtPicker=f=>{const sp=fmtSpec(f);
 return `<div class="fmts" role="group" aria-label="Tipo di partita">${FMT_ORD.map(k=>{const q=FORMATI[k];return `<button data-a="nfm" data-v="${k}" class="${f.mode===k?'on':''}" aria-pressed="${f.mode===k}">${q.ico} ${q.nome}<br><span class="fs12">${k==='custom'?'scegli tu':q.n+'v'+q.n+' · fino a '+q.cap}</span></button>`}).join('')}</div>${
  !f.mode?'':`<div class="fmtc">${f.mode==='custom'?stp('nfn','','Giocatori per squadra',sp.n)+stp('nfk','','Punti per vincere',sp.cap)+fmtContHtml('nfcp',sp.cont):f.mode==='indoor'?'<div class="mu fs12">Regole del beach</div>':''}</div>`}`};
/* misure del campo (servono alla registrazione avanzata: distanze, huck, mappe) */
const fmtField=f=>{if(!f.mode)return '';const sp=fmtSpec(f);
 return `<div class="mu fs12 mt12">Campo (serve alla registrazione avanzata: distanze, huck, mappe)</div>${stp('nfl','L','Lunghezza',sp.fld.L+' m')}${stp('nfl','W','Larghezza',sp.fld.W+' m')}${stp('nfl','Z','Profondità mete',sp.fld.Z+' m')}${f.mode!=='custom'&&!fmtFldStd(f)?'<button class="lnk mt4" data-a="nfl" data-v="R">Misure standard</button>':''}`};
/* cosa hanno preimpostato l'evento o la squadra scelti (si applicano da soli: qui si dice solo da dove vengono) */
const presetFrom=(T,e)=>e&&(e.mode||e.cat||e.tmax!=null)?'Dall’evento «'+esc(e.name)+'»':T&&(T.mode||T.cat)?'Dalla squadra «'+esc(T.name)+'»':'';
export function newHtml(){const f=S.nf;
 const nfL=!f.mode?'Scegli il tipo di partita':!f.sel.length?'Scegli almeno un giocatore':'Crea partita';
 const T0=TM(f.team),evL=T0?S.events.filter(e=>e.team===T0.id):[],evX=f.ev&&!evL.some(e=>e.id===f.ev)?S.events.filter(e=>e.id===f.ev):[],EV=evL.concat(evX),evShow=EV.length>0,evIn=evShow&&!nfEvOn;nfEvOn=evShow;   /* eventi: solo quelli della squadra scelta (più quello da cui si è partiti, se è senza squadra) */
 const T=T0,PL=T?S.roster.filter(p=>T.mem.includes(p.id)).concat(S.roster.filter(p=>!T.mem.includes(p.id))):S.roster;
 /* formazione: presenti / richiesti (la regola è quella di sempre: la linea di ogni meta ha min(giocatori del formato, presenti) giocatori; nel Mixed rapporto uomini/donne) */
 const sp=f.mode?fmtSpec(f):null,need=sp?sp.n:0,have=f.sel.length,pres=S.roster.filter(p=>f.sel.includes(p.id));
 const mixOn=f.cat==='M'&&need&&have>=need,mf=mixOn?mixFeasible(need,pres.map(p=>p.gen)):null,noGen=f.cat==='M'?pres.filter(p=>!p.gen).length:0;
 const warn=[];
 if(need&&have&&have<need)warn.push(`Ne ${need-have===1?'manca 1':'mancano '+(need-have)}. Puoi creare la partita lo stesso: si gioca con ${have} per meta, oppure aggiungi gli altri più tardi da «Dati partita».`);
 if(mf&&!mf.ok)warn.push(`Mixed ${mf.b}-${mf.sm}: tra i presenti ci sono ${mf.m} uomini e ${mf.f} donne${mf.x?' (e '+mf.x+' senza genere)':''}. Per formare una linea servono almeno ${mf.b} e ${mf.sm} (in un senso o nell’altro): la partita si crea, ma non si potrà iniziare una meta finché non aggiungi giocatori.`);
 if(noGen)warn.push(`${noGen===1?'Un giocatore non ha':noGen+' giocatori non hanno'} il genere: impostalo in Squadra (serve per il Mixed).`);
 const ok=need&&have>=need&&!warn.length;
 const rdy=have?`<div class="nfrdy ${ok?'ok':warn.length?'warn':''}" role="status"><b>${ok?'✓ ':''}${need&&have<need?have+'/'+need+' giocatori selezionati':nPl(have,'giocatore selezionato','giocatori selezionati')}${ok&&have>need?' · '+need+' in campo per meta':''}</b>${warn.map(w=>`<div class="mu fs13 mt4">${esc(w)}</div>`).join('')}${ok?'<div class="mu fs13 mt4">Formazione completa: potrai iniziare la prima meta appena scegli la linea.</div>':''}</div>`:'';
 /* «Altre impostazioni»: orientamento e misure del campo (le scelte meno frequenti); chiuse di partenza, con il riassunto di cosa c'è dentro */
 const sum=[f.rec==='a'?'segniamo '+(f.sl==='l'?'a sinistra':'a destra'):'',f.mode?'campo '+sp.fld.L+'×'+sp.fld.W+' m':''].filter(Boolean).join(' · ');
 const op=!!OPEN.nfx;
 const more=!sum?'':`<div class="nfmore"><button class="hdb" data-a="open" data-v="nfx" aria-expanded="${op}" aria-controls="nfmx"><span>Altre impostazioni <small class="mu">${esc(sum)}</small></span>${CHD}</button><div id="nfmx" class="nfmx"${op?'':' hidden'}>
  ${f.rec==='a'?`<b class="lb lb0">Nella prima meta segniamo nella end zone</b><div class="row segc" role="group" aria-label="Orientamento del campo"><button data-a="nfsl" data-v="l" class="${f.sl==='l'?'on':''}" aria-pressed="${f.sl==='l'}">⬅ A sinistra</button><button data-a="nfsl" data-v="r" class="${f.sl!=='l'?'on':''}" aria-pressed="${f.sl!=='l'}">A destra ➡</button></div><div class="mu fs12 mt4">Il lato che vedi sullo schermo. Poi cambia da solo a ogni meta e dopo l'half.</div>`:''}
  ${fmtField(f)}</div></div>`;
 /* regole della partita: una riga che le riassume (vengono dall'evento, dalla squadra o dall'ultima partita); si apre per cambiarle, ed è aperta finché manca il tipo */
 const ro=!!OPEN.nfo||!f.mode,rl=f.mode?[FORMATI[f.mode].nome+' '+sp.n+'v'+sp.n,'a '+sp.cap,f.cat==='M'?'Mixed':'Open',nPl(f.tmax,'timeout','timeout'),f.rec==='a'?'avanzata':'semplice'].join(' · '):'Scegli il tipo di partita';
 const pf=presetFrom(T,S.events.find(e=>e.id===f.ev));
 const rule=`<div class="card flt nfr"><div class="flh"><button class="hdb" data-a="open" data-v="nfo" aria-expanded="${ro}"><span class="fl2"><span>${rl}</span>${pf?`<small class="mu">${pf}</small>`:''}</span>${CHD}</button></div>${ro?`<div class="flb"><b class="lb lb0">Categoria</b><div class="row segc" role="group" aria-label="Categoria"><button data-a="nfcat" data-v="O" class="${f.cat!=='M'?'on':''}" aria-pressed="${f.cat!=='M'}">Open</button><button data-a="nfcat" data-v="M" class="${f.cat==='M'?'on':''}" aria-pressed="${f.cat==='M'}">Mixed</button></div>
 <b class="lb">Tipo di partita</b>${fmtPicker(f)}
 <b class="lb">Registrazione</b><div class="row segc tall" role="group" aria-label="Registrazione"><button data-a="nfr" data-v="s" class="${f.rec!=='a'?'on':''}" aria-pressed="${f.rec!=='a'}">⚡ Semplice<br><span class="fs12">goal, assist, turnover</span></button><button data-a="nfr" data-v="a" class="${f.rec==='a'?'on':''}" aria-pressed="${f.rec==='a'}">🎯 Avanzata<br><span class="fs12">passaggi e posizioni</span></button></div>${f.rec==='a'?'<div class="mu fs12 mt4">Ogni passaggio e dove avviene. Puoi tornare alla semplice quando vuoi.</div>':''}
 <div class="stpr mt12"><b>Timeout per squadra · ${f.tmax}</b><div class="stp"><button data-a="nft" data-v="-" aria-label="Timeout: meno">−</button><i></i><button data-a="nft" data-v="+" aria-label="Timeout: più">+</button></div></div>${f.tmax===2?'<div class="mu fs12 mt4">Con 2 a squadra, al massimo 1 per tempo.</div>':''}
 ${more}</div>`:''}</div>`;
 return `<h2>Partita</h2><div class="card"><input id="nn" placeholder="Nome partita (es. vs Torino)" aria-label="Nome della partita o avversario" value="${esc(f.name)}" autocomplete="off">
 ${S.teams.length?`<b class="lb">Squadra</b><div class="grid" role="group" aria-label="Squadra"><button data-a="nftm" data-v="" class="${!T?'on':''}" aria-pressed="${!T}">Nessuna</button>${S.teams.map(t=>`<button data-a="nftm" data-v="${t.id}" class="${T&&T.id===t.id?'on':''}" aria-pressed="${!!(T&&T.id===t.id)}">${esc(t.name)}</button>`).join('')}</div>`:''}
 ${evShow?`<div class="nfev${evIn?' enter':''}"><b class="lb">Evento</b><div class="grid" role="group" aria-label="Evento"><button data-a="nfe" data-v="" class="${!f.ev?'on':''}" aria-pressed="${!f.ev}">Nessuno</button>${EV.map(e=>`<button data-a="nfe" data-v="${e.id}" class="${f.ev===e.id?'on':''}" aria-pressed="${f.ev===e.id}">${esc(e.name)}</button>`).join('')}</div>${f.ev?`<div class="stpr mt12"><b>Giorno del torneo · Day ${f.day||1}</b><div class="stp"><button data-a="nfd" data-v="-" aria-label="Giorno: meno">−</button><i></i><button data-a="nfd" data-v="+" aria-label="Giorno: più">+</button></div></div>`:''}</div>`:''}
 <b class="lb">Si parte in <small class="mu">(si può scegliere anche dopo)</small></b><div class="row segc" role="group" aria-label="Possesso iniziale"><button data-a="nff" data-v="O" class="${f.first==='O'?'on':''}" aria-pressed="${f.first==='O'}">🏃 Attacco</button><button data-a="nff" data-v="D" class="${f.first==='D'?'on':''}" aria-pressed="${f.first==='D'}">🛡 Difesa</button></div></div>
 <h2>Regole</h2>${rule}
 <h2>Giocatori presenti (${have})</h2><div class="card"><div class="grid" role="group" aria-label="Giocatori presenti">${PL.map(p=>`<button data-a="nfs" data-v="${p.id}" class="${f.sel.includes(p.id)?'on':''}" aria-pressed="${f.sel.includes(p.id)}">${esc(dn(tv(p,T)))}</button>`).join('')}</div>${rdy}</div>
 <div style="height:8px"></div><button data-a="nfc"${offA(nfL==='Crea partita'?'':nfL,'big pri stick stick0')}>${nfL}</button><div style="height:12px"></div>`}
