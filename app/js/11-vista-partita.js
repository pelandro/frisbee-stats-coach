import {UI} from './00a-stato.js';
import {esc, offA} from './01-util.js';
import {evs, locked, poss, sc, typ} from './05-helper-partita.js';
import {canUndo, endWhy, score, selType} from './06-regole-partita.js';
import {chips, evText, undoShort} from './08-vista-home.js';
import {lastLineOf, pointLine} from './16-aggregati-linee.js';
import {finishedHtml} from './23-vista-partita-finita.js';
import {lineState, mixCard, mixLine, mxOk, needN} from './24-regole-mixed.js';
import {recapSection} from './25-vista-recap.js';
import {zoneBar} from './26-filtri.js';
import {lineup, objRow, quickRow} from './28-vista-linea.js';
import {canSaveLine, linesFor} from './28a-linee-salvate.js';
import {tmcRow} from './28b-conto-timeout.js';
import {trkLive} from './05a-avanzata-stato.js';
import {trkCard} from './33a-avanzata-campo.js';

export function gameHtml(g){
 if(g.tend)return finishedHtml(g);
 let h='',tm='';
 const us=g.tos.filter(x=>x.team==='us').length,th=g.tos.length-us;
 tm+=tmcRow(g)+`<div class="row mb8"><button data-a="tmo" data-v="us">⏸ Timeout noi ${us}/${g.tmax}</button><button data-a="tmo" data-v="them">⏸ Timeout loro ${th}/${g.tmax}</button></div>`;
 if(g.tos.length)tm+=`<div class="mu" style="margin:0 0 8px">Timeout presi: ${g.tos.map(x=>(x.team==='us'?'noi':'loro')+' (meta '+(x.pt+1)+')').join(' · ')} <button data-a="tmundo" style="min-height:30px;padding:2px 8px">↩ togli ultimo</button></div>`;
 tm+=`<div class="stpr tmx"><b>Timeout per squadra · ${g.tmax}</b><div class="stp"><button data-a="gtmax" data-v="-" aria-label="Timeout per squadra: meno">−</button><i></i><button data-a="gtmax" data-v="+" aria-label="Timeout per squadra: più">+</button></div></div>`;
 if(!g.cur){
  const st=selType(g),n=g.points.length,hh=n>0&&g.half===n,capHit=score(g).some(x=>x>=(g.cap||15)),
   stOk=g.sel.length===needN(g)&&st&&!capHit&&mxOk(g).ok,
   stL=g.sel.length!==needN(g)?'Servono '+needN(g)+' giocatori ('+g.sel.length+'/'+needN(g)+')':!mxOk(g).ok?'Rapporto di genere non valido':capHit?'Punteggio massimo raggiunto':!st?'Scegli se si inizia in attacco o in difesa':'Inizia meta';
  const lp=n?g.points[n-1]:null,eqL=(a,b)=>a.length===b.length&&a.every(id=>b.includes(id)),lastL=lp?pointLine(g,lp):[],same=eqL(lastL,g.sel);
  /* con linee di attacco e di difesa diverse la meta precedente è quasi sempre l'altra linea: si propone anche l'ultima giocata partendo come adesso */
  const tl=lp&&st&&lp.type!==st?lastLineOf(g,st):null,tlOk=!!tl&&!eqL(tl.line,g.sel)&&!eqL(tl.line,lastL);
  const sv=linesFor(g),cs=canSaveLine(g),lq=sv.length||(lastL.length&&!same)||tlOk||g.sel.length?`<div class="chips lnq" role="group" aria-label="Linee pronte">${sv.map(l=>`<button class="chip${l.on?' on':''}" data-a="lnuse" data-v="${l.id}" aria-pressed="${l.on}">${esc(l.name)}</button>`).join('')}${tlOk?`<button class="chip" data-a="sellast" data-v="${tl.i}">🔄 Ultima linea in ${st==='O'?'attacco':'difesa'} · meta ${tl.i+1}</button>`:''}${lastL.length&&!same?`<button class="chip" data-a="sellast">🔄 Stessa linea della meta ${n}</button>`:''}${g.sel.length?`<button class="chip alt" data-a="selclr">✕ Svuota</button>`:''}${cs?'<button class="chip alt" data-a="lnsave">＋ Salva linea</button>':''}</div>`:'';
  /* dalla seconda meta il tipo è già deciso dal risultato: una riga dice come si riparte, poi subito i giocatori */
  const why=hh?'Half: possesso cambiato':sc(lp||{events:[]})?(g.cont?'Avete segnato: il disco resta a terra, lo raccoglie l’avversario':'Avete segnato: tirate voi il pull'):(g.cont?'Hanno segnato: raccogliete voi il disco a terra':'Hanno segnato: tirano loro il pull'),un=undoShort(g),ml=mixLine(g);
  const nxt=n?`<div class="card nxt"><div class="pch"><h2 class="nxh">Meta ${n+1} · ${st==='D'?'🛡 Difesa':'🏃 Attacco'}</h2><span class="pill ${g.sel.length===needN(g)?'us':''}" aria-label="${g.sel.length} giocatori scelti su ${needN(g)}">${g.sel.length}/${needN(g)}</span></div>${ml?`<div class="mu fs13">${hh?why+' · ':''}${ml.maj} (ABBA) · <b class="${ml.m===ml.wm?'mok':''}">Uomini ${ml.m}/${ml.wm}</b> · <b class="${ml.f===ml.wf?'mok':''}">Donne ${ml.f}/${ml.wf}</b></div>`:`<div class="mu fs13">${why}</div>`}<div class="row nxr">${canUndo(g)?`<button data-a="undo" class="nxu">↩ Annulla${un?`<span class="und"> · ${esc(un)}</span>`:''}</button>`:''}${g.half==null?'<button data-a="half" class="nxf">Segna half</button>':hh?'<button data-a="half" class="nxf">Annulla half</button>':''}</div></div>`:'';
  const ls=lineState(g),rdy=!n&&!g.t0?`<div class="card nfrdy ${ls.ready?'ok':'warn'}" role="status"><b>${ls.ready?'✓ Partita pronta':'Partita creata'}</b><div class="mu fs13 mt4">${ls.ready?'Formazione '+ls.have+'/'+ls.need+' · si parte in '+(st==='O'?'attacco':'difesa')+'. Tocca «Inizia meta».':esc(ls.items.length?ls.items.join(' · ').replace(/^./,c=>c.toUpperCase())+'.':'Scegli la linea della prima meta.')}</div></div>`:'';   /* creata = configurazione salvata · pronta = formazione valida per iniziare (stesse regole di «Inizia meta») */
  h+=`${rdy}${capHit?`<div class="card"><b>Punteggio massimo raggiunto (${g.cap||15})</b><div class="mu">La partita è finita. Se hai sbagliato qualcosa, usa Annulla qui sotto.</div><button class="big pri mt12" data-a="endg">Termina partita</button></div>`:''}${n?nxt:`<div class="card"><b>Inizio partita: si parte in</b><div class="row segc mt8"><button data-a="typ" data-v="O" aria-pressed="${st==='O'}"${offA('',st==='O'?'on':'')}>🏃 Attacco</button><button data-a="typ" data-v="D" aria-pressed="${st==='D'}"${offA('',st==='D'?'on':'')}>🛡 Difesa</button></div></div>`}
  ${n?'':`<h2>Chi gioca nella prima meta? (${g.sel.length}/${needN(g)})</h2>`}${lq}${UI.msg?`<p class="red">${UI.msg}</p>`:''}${mixCard(g)}${lineup(g,st)}
  <div class="nxs">${quickRow(g)}${tm}${objRow(g)}</div><button data-a="start"${offA(stOk?'':stL,'big pri stick')}>${stL}</button>`;
 }else{
  const c=g.cur,i=g.points.length;
  const lock=locked(c),hp=poss(c);
  const adv=trkLive(g),X=`<div class="lvX mt8" role="group" aria-label="Altre azioni"><button class="xs" data-a="inj">🩹 Infortunio</button><button class="xs" data-a="ed" data-i="${i}" aria-label="Modifica questa meta">✏ Questa meta</button>${i?`<button class="xs" data-a="ed" data-i="${i-1}" aria-label="Modifica la meta precedente">✏ Meta prec.</button>`:''}</div>`;   /* Infortunio / Modifica / Precedente: nella scheda della meta (registrazione semplice, così i comandi principali restano insieme in basso) o, in avanzata, sotto il campo */
  const A=`<div class="card"><div class="pch"><b>Meta ${i+1} · ${typ(c)}</b><span class="pill ${lock?'':hp?'us':'them'}">${lock?'🥏 Pull da fare':hp?'🥏 Disco nostro':'Disco avversario'}</span></div><div class="mu mt4">Turnover in questa meta: <b>${evs(c,'to').length}</b></div>${zoneBar(c)}${adv?'':X}</div>`;
  const E=`<div class="card"><div class="mu">In campo · tocca un nome per ⭐ / 💀</div><div class="chips">${chips(c,i)}</div></div>`;
  const pT='<div class="row mb8 pls"><button class="big pri" data-a="pull">🥏 Registra pull</button><button class="big" data-a="pskip" aria-label="Salta il pull: il gioco è già ripartito">Salta</button></div>';
  let B=lock?pT:'';
  const wP='Prima registra il pull',wD='Avete il disco: prima serve un turnover',wDef=lock?wP:hp?wD:'';
  const av=!lock&&!hp;   /* disco agli avversari: gli stessi due tasti registrano altro, e lo dicono */
  const gT=`<button data-a="goal"${offA(lock&&wP,av?'big':'big pri')}>🎯 ${av?'Callahan':'Goal'}</button><button data-a="to"${offA(lock&&wP,'big')}>↻ ${av?'Loro errore':'Turnover'}</button>`;
  const dT=`<button data-a="def"${offA(wDef,'big')}>🛡 Difesa</button><button data-a="them"${offA(wDef,'big')}>✖ Meta subita</button>`;
  B+=`<div class="row mb8 lvG">${gT}</div>
  <div class="row mb8">${dT}</div>`;
  /* blocco fisso in basso (avanzata, telefono): la coppia di azioni POSSIBILI adesso (pull · Goal/Turnover col disco nostro · Difesa/Meta subita col disco loro), non sempre Goal/Turnover: le altre stavano sotto la barra delle schede */
  const Q=lock?pT:hp?gT:dT;
  const ev=c.events.map((e,ix)=>[e,ix]).filter(([e])=>['pull','to','opp','def','inj'].includes(e.t));
  /* ogni evento della meta in corso ha un ✏ per correggere subito (giocatore, tipo…) con lo stesso foglio della registrazione, senza uscire dalla partita; «Errore avversario» non ha nulla da correggere */
  let C='';if(ev.length)C+=`<div class="card">${ev.map(([e,ix])=>`<div class="pt pte"><span>${evText(e)}</span>${e.t==='opp'?'':`<button class="evx" data-a="lve" data-i="${ix}" aria-label="Correggi questo evento">✏</button>`}</div>`).join('')}</div>`;
 const uw=undoShort(g),D=`<div class="row lvS"><button class="big" data-a="undo">↩ Annulla${uw?`<span class="und"> · ${esc(uw)}</span>`:''}</button></div>${adv?X.replace(' mt8',''):''}`;
  const F=trkLive(g)?trkCard(g):'';
  h+=`<div class="live${F?' av':''}"><div class="lvA">${A}</div>${F?`<div class="lvF">${F}</div><div class="lvQ">${Q}</div>`:''}<div class="lvR"><div class="lvB">${B}</div><div class="lvD">${D}</div></div><div class="lvT">${tm}${objRow(g)}</div><div class="lvE">${E}${quickRow(g)}</div><div class="lvC">${C}</div></div>`;
 }
 if(!g.cur&&g.points.length)h+=`<button class="big mt8" data-a="ed" data-i="${g.points.length-1}">✏ Modifica ultima meta</button>`;   /* «Annulla ultima azione» sta in alto, sotto «Prossima meta»: subito dopo un goal sbagliato è lì, senza scorrere l'elenco dei giocatori */
 h+=recapSection(g);
 h+=`<button data-a="endg"${offA(endWhy(g),'big mt16 endb')}>Termina partita</button>`   /* le classi vanno dentro offA: un secondo class="" sarebbe ignorato (il margine non c'era) */;
 return h}
