import {fmtLabel} from './01a-formati.js';
import {S, SYS, UI} from './00a-stato.js';
import {esc, offA} from './01-util.js';
import {TM, tmName} from './03-stato-dati.js';
import {dur, evs, fmt, KL, nm} from './05-helper-partita.js';
import {score} from './06-regole-partita.js';
import {swp} from './14-scorrimento-menu.js';
import {empty, onbHtml} from './17-stati-vuoti.js';
import {isMx} from './24-regole-mixed.js';
import {OPEN} from './26-filtri.js';
import {CHEV, cloudShort, ICTROPHY, svgI} from './30-icone-navigazione.js';
import {TRK_YL, trkMode} from './27a-avanzata-modello.js';
import {cnt} from './39-gestori-input.js';
import {spaceNote} from './34-persistenza-cloud.js';
import {syConfNote} from './36b-sync-pannelli.js';
export function evText(e){return evTextB(e)+(e&&e.y&&TRK_YL[e.y]?' · '+TRK_YL[e.y].toLowerCase():'')+(e&&e.c?' 📍':'')}   /* 📍 = l'evento ha una posizione sul campo (solo registrazione avanzata) */
function evTextB(e){
 if(e.t==='ps')return '🥏 Passaggio '+(e.f?esc(nm(e.f))+' → ':'→ ')+esc(nm(e.r));
 if(e.t==='to')return '↻ '+esc(nm(e.p))+' – '+(KL[e.k]||'turnover')+(e.loc==='c'?' · centro campo':e.loc==='m'?' · in meta':'');
 if(e.t==='opp')return '🔄 Errore avversario';
 if(e.t==='pull')return '🥏 Pull: '+esc(nm(e.p))+' ('+(e.out?'fuori':'dentro')+')';
 if(e.t==='def')return '🛡 '+esc(nm(e.p))+' – '+(e.k==='t'?'difesa in tuffo':e.k==='s'?'stall out':e.p==='unk'?'difesa':'difesa normale');
 if(e.t==='inj')return '🩹 '+esc(nm(e.o))+' → '+esc(nm(e.i));
 if(e.t==='goal')return '🎯 Goal '+(e.s==='unk'?'(marcatore non ricordato)':esc(nm(e.s)))+(e.a?' (assist '+(e.a==='unk'?'non ricordato':esc(nm(e.a)))+(e.k==='s'?', sparo':'')+')':' (Callahan)');
 return ''}
export function chips(p,i){const inj=evs(p,'inj').map(e=>e.o);
 return p.players.map(id=>{const l=(p.marks||{})[id]||[];const to=p.events.filter(e=>e.t==='to'&&e.p===id).length;
  return `<button class="chip" data-a="mk" data-i="${i}" data-v="${id}">${esc(nm(id))}${inj.includes(id)?' 🩹':''}${cnt(l,'star')?' ⭐'+(cnt(l,'star')>1?'×'+cnt(l,'star'):''):''}${cnt(l,'skull')?' 💀'+(cnt(l,'skull')>1?'×'+cnt(l,'skull'):''):''}${to?' ↻'+to:''}</button>`}).join('')}

export function hdr(g){const[u,t]=score(g),evn=g.ev?(S.events.find(e=>e.id===g.ev)||{name:''}).name:'';
 const info=[evn,tmName(g),g.day?'Day '+g.day:'',tOf(g)?'ore '+tOf(g):'',isMx(g)?'Mixed':'',fmtLabel(g),trkMode(g)==='a'?'🎯 Avanzata':''].filter(Boolean).map(esc).join(' · ');
 return `<div class="hdr"><div class="hrow"><button class="back" data-a="back">‹ Partite</button><div class="htitle"><b>${esc(g.name)}</b><div class="mu">${info}</div></div><div class="hscore"><small>NOI</small><span class="${u>t?'lead':''}">${u}</span><i>–</i><span class="${t>u?'lead':''}">${t}</span><small>LORO</small></div></div><div class="mu hinfo"><span class="hit"><span class="hst${g.t0&&!g.tend?' lv':''}">${g.tend?'Terminata':g.t0?'<span class="ldot"></span>In corso':'Non ancora iniziata'}</span>${g.t0?'<span class="hst" title="Durata della partita">⏱ <span id="gt">'+dur(g)+'</span></span>':''}${g.cur?'<span class="hst" title="Durata della meta in corso">meta <span id="pt">'+fmt(Date.now()-g.cur.t0)+'</span></span>':''}<span class="hst" title="Si gioca a ${g.cap||15}">a ${g.cap||15}</span></span><button class="gbtn" data-a="help" aria-label="Come funziona">ⓘ</button></div></div>`}
export const chW=h=>{const a=document.getElementById('app'),cw=Math.max(250,((a&&a.clientWidth)||innerWidth-24)-30),k=Math.min(1.45,Math.max(1,innerHeight*.5/h),Math.max(1,cw/340));return{W:Math.round(cw/k),k}};
export const tOf=g=>g.time||(g.t0?new Date(g.t0).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'}):'');
export const defDay=id=>Math.max(1,...S.games.filter(x=>x.ev===id).map(x=>x.day||1));
export const tsg=g=>parseInt(String(g.id).replace(/\D/g,'').slice(0,13))||0;
const recOf=gs=>{let w=0,l=0;gs.forEach(g=>{if(!g.points.length||!g.tend)return;const[u,t]=score(g);u>t?w++:u<t&&l++});return w+' '+(w===1?'vinta':'vinte')+' · '+l+' '+(l===1?'persa':'perse')};
function gameCard(g){const[u,t]=score(g);
 const lab=!g.points.length?'—':!g.tend?'IN CORSO':u>t?'VINTA':'PERSA',col=!g.points.length?'var(--mu)':!g.tend?'var(--livF)':u>t?'var(--winF)':'var(--losF)';
 const inner=`<div class="card gc" data-a="opg" data-v="${g.id}" tabindex="0" style="--gt:${!g.points.length?'transparent':!g.tend?'rgba(10,132,255,.11)':u>t?'rgba(40,180,120,.16)':'rgba(239,90,75,.15)'};--gb:${!g.points.length?'transparent':!g.tend?'rgba(10,132,255,.14)':u>t?'rgba(40,180,120,.2)':'rgba(239,90,75,.19)'}"><div class="gh"><b>${esc(g.name)}${isMx(g)?' <span class="pill">Mixed</span>':''}</b><span class="gpill${g.points.length&&!g.tend?' gplive':''}" style="background:${col}">${lab}</span><button class="mre" data-a="menu" data-v="${g.id}" aria-label="Altre azioni per ${esc(g.name)}" aria-haspopup="menu">${svgI('dots')}</button></div><div class="gsr"><span class="gsc">${u} – ${t}</span></div><div class="mu">${tmName(g)?esc(tmName(g))+' · ':''}${g.day?'Day '+g.day+' · ':''}${esc(g.date||'')}${tOf(g)?' · ore '+tOf(g):''} · ${g.points.length} mete${g.t0?' · <span class="nw">⏱ '+dur(g)+'</span>':''}</div></div>`;
 return swp('g:'+g.id,'delg',g.id,'Elimina','Elimina partita '+g.name,inner,'','trash','gsw',1)}
export const livG=()=>S.games.filter(g=>!g.tend&&(g.t0||g.cur||g.points.length)).sort((a,b)=>tsg(b)-tsg(a));
function pinHtml(){const L=livG();if(!L.length)return '';const g=L[0],[u,t]=score(g),n=g.points.length+1;
 const sub=[g.cur?'Meta '+n+' in corso':'Meta '+n+' · scegli la linea',g.t0?'⏱ <span id="pint">'+dur(g)+'</span>':''].filter(Boolean).join(' · ');
 return `<div class="pinw"><div class="pinl" data-a="opg" data-v="${g.id}" role="button" tabindex="0" aria-label="Riprendi la partita in corso: ${esc(g.name)}, ${u} a ${t}"><span class="pil"><span class="ldot"></span>Partita in corso${L.length>1?' · +'+(L.length-1)+(L.length===2?' altra':' altre'):''}</span><b class="pin">${esc(g.name)}</b><span class="pis mu">${sub}</span><span class="pisc">${u} – ${t}</span>${CHEV}</div></div>`}
export function homeX(){
 const ev=S.evId?S.events.find(e=>e.id===S.evId):null;if(S.evId&&!ev)S.evId=null;
 const st=`<div class="cst${SYS.cloud==='err'||SYS.localOk===false?' bad':''}">${cloudShort()}</div>`;
 const createBtn=`<button data-a="newg"${offA(S.roster.length?'':'Prima aggiungi i giocatori in Squadra','big pri')}>＋ Crea partita</button>`,importBtn=`<button class="xs" data-a="impick">⬆ Importa PDF</button>`;
 const btns=`${createBtn}<div class="mt8">${importBtn}</div><div style="height:10px"></div>`;
 if(ev){
  const gs=S.games.filter(g=>g.ev===ev.id),others=S.games.filter(g=>g.ev!==ev.id),days=[...new Set(gs.map(g=>g.day||1))].sort((a,b)=>a-b);
  return `<button class="back" data-a="evx">‹ Eventi</button><div class="lt ltr${ev.name.length>20?' ltl':''}" data-t="${esc(ev.name)}"><span>${esc(ev.name)}</span><button data-a="open" data-v="evset">${OPEN.evset?'Chiudi':'✎ Modifica'}</button></div>${st}${spaceNote()}${syConfNote()}${pinHtml()}${OPEN.evset?'':`<div class="evsum"><b>${gs.length} ${gs.length===1?'partita':'partite'}</b>${recOf(gs)?' · '+recOf(gs):''}${evTag(ev)||ev.tmax!=null?`<div class="mu fs13">${[evTag(ev),ev.tmax!=null?'timeout '+ev.tmax:''].filter(Boolean).join(' · ')}</div>`:''}</div>`}${OPEN.evset?`<div class="card"><div><b>${gs.length} ${gs.length===1?'partita':'partite'}</b><div class="mu">${recOf(gs)}</div>${evTag(ev)||ev.tmax!=null?`<div class="mu" style="font-size:var(--fs-note)">${[evTag(ev),ev.tmax!=null?'timeout '+ev.tmax:''].filter(Boolean).join(' · ')}</div>`:''}</div>${OPEN.evset?`<div class="sepb"><div class="mu mb6">Nome evento</div><div class="row"><input id="er" value="${esc(ev.name)}" class="fx3"><button data-a="evren" style="flex:none;padding:10px 16px">Salva</button></div><div class="mt16"><b>Impostazioni delle partite</b><div class="mu fs12">Per le nuove partite di questo evento. Tocca di nuovo un valore per toglierlo.</div>${evCtl(ev)}</div><button class="red" data-a="evdel" data-v="${ev.id}" style="width:100%;margin-top:14px">Elimina evento</button></div>`:''}</div>`:''}${btns}${days.map(d=>`<h2>Day ${d}</h2>${gs.filter(g=>(g.day||1)===d).sort((a,b)=>tsg(a)-tsg(b)).map(g=>gameCard(g)).join('')}`).join('')||empty('trophy','Nessuna partita in questo evento','Creane una con il tasto qui sopra, oppure aggiungi una partita già esistente.',null,1)}<h2>Aggiungi partite esistenti</h2><div class="card">${others.length?others.map(g=>`<div class="pl"><span>${esc(g.name)}<div class="mu">${esc(g.date||'')}${g.ev?' · in '+esc((S.events.find(e=>e.id===g.ev)||{name:''}).name):''}</div></span><button data-a="egadd" data-v="${g.id}">＋ Aggiungi</button></div>`).join(''):'<p class="mu" style="margin:6px 2px">Nessun\u2019altra partita da aggiungere.</p>'}</div>`}
 const free=S.games.filter(g=>!g.ev||!S.events.some(e=>e.id===g.ev));
 const evForm=`<div class="card"><div class="pch" style="margin-bottom:10px"><b>Nuovo evento</b><button class="lnk" data-a="open" data-v="evnew">Annulla</button></div><div class="row"><input id="en" placeholder="Nome (es. Torneo di Roma)" autocomplete="off" style="flex:3;min-width:0"><button class="pri" data-a="evadd" style="flex:none;white-space:nowrap;padding:10px 16px">＋ Crea</button></div><div class="mu" style="font-size:var(--fs-note);margin-top:10px">Facoltativo: le partite dell\u2019evento partono con queste impostazioni.</div>${evCtl(UI.EVF)}</div>`;
 return `${st}${spaceNote()}${syConfNote()}<div class="hm"><div class="hmL">${pinHtml()}${S.games.length?`<div class="mt8">${createBtn}</div>`:''}${S.games.length?'':onbHtml()}${S.games.length||S.events.length?`<div class="h2r"><h2>Eventi</h2>${OPEN.evnew?'':`<button class="xs" data-a="open" data-v="evnew">＋ Nuovo evento</button>`}</div>`:''}${S.events.length?`<div class="card list">${S.events.map((e,i)=>{const gs=S.games.filter(g=>g.ev===e.id);return `<div class="li" data-a="evo" data-v="${e.id}"><span class="ico" style="background:${['#ff9f0a','#0a84ff','#30b46c','#5e5ce6','#ff375f','#14a8b8'][i%6]}">${ICTROPHY}</span><div class="lic"><b>${esc(e.name)}</b><span class="mu">${[evTag(e),recOf(gs)].filter(Boolean).join(' · ')}</span></div><span class="lir mu">${gs.length} ${gs.length===1?'partita':'partite'}${CHEV}</span></div>`}).join('')}</div>`:''}${OPEN.evnew?evForm:S.games.length||S.events.length?'':`<button class="big mb8" data-a="open" data-v="evnew">＋ Crea un evento <span class="mu" style="font-weight:500">(facoltativo)</span></button>`}</div><div class="hmR">${free.length?`<h2>Senza evento</h2>${free.map(gameCard).join('')}`:''}${S.games.length?`<div class="mt16 ctr">${importBtn}</div>`:''}</div></div>`}
const evTag=e=>[TM(e.team)?TM(e.team).name:'',e.cat==='M'?'Mixed':e.cat==='O'?'Open':'',fmtLabel(e,true)].filter(Boolean).map(esc).join(' · ');
export const evTarget=()=>(S.evId&&S.events.find(e=>e.id===S.evId))||UI.EVF;
const evCtl=o=>{const sg=(a,cur,opts)=>`<div class="segc">${opts.map(([v,l])=>`<button data-a="${a}" data-v="${v}" class="${cur===v?'on':''}">${l}</button>`).join('')}</div>`,tm=o.tmax==null?2:o.tmax;
 return `${S.teams.length?`<div class="mu lbm">Squadra</div><div class="grid"><button data-a="evtm" data-v="" class="${!TM(o.team)?'on':''}">Nessuna</button>${S.teams.map(t=>`<button data-a="evtm" data-v="${t.id}" class="${o.team===t.id?'on':''}">${esc(t.name)}</button>`).join('')}</div>`:''}<div class="mu lbm">Categoria</div>${sg('evcat',o.cat,[['O','Open'],['M','Mixed']])}<div class="mu lbm">Tipo di partita</div>${sg('evmode',o.mode,[['grass','🌱 Grass 7v7'],['beach','🏖 Beach 5v5'],['indoor','🏟 Indoor 5v5']])}<div class="stpr mt6"><b>Timeout per squadra · ${tm}${o.tmax==null?' <span class="mu" style="font-weight:500;font-size:var(--fs-note)">standard</span>':''}</b><div class="stp"><button data-a="evtmo" data-v="-">−</button><i></i><button data-a="evtmo" data-v="+">+</button></div></div>`};
export const applyEv=(f,e)=>{if(!e)return;if(e.cat)f.cat=e.cat;if(e.mode)f.mode=e.mode;if(e.tmax!=null)f.tmax=e.tmax};
