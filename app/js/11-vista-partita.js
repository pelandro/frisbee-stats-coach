import {UI} from './00a-stato.js';
import {esc, offA} from './01-util.js';
import {evs, locked, poss, sc, typ} from './05-helper-partita.js';
import {canUndo, endWhy, score, selType} from './06-regole-partita.js';
import {chips, evText, undoShort} from './08-vista-home.js';
import {lastLineOf, pointLine} from './16-aggregati-linee.js';
import {finishedHtml} from './23-vista-partita-finita.js';
import {lineState, mixCard, mxOk, needN} from './24-regole-mixed.js';
import {recapSection} from './25-vista-recap.js';
import {zoneBar} from './26-filtri.js';
import {lineup} from './28-vista-linea.js';
import {trkLive} from './05a-avanzata-stato.js';
import {trkCard} from './33a-avanzata-campo.js';

export function gameHtml(g){
 if(g.tend)return finishedHtml(g);
 let h='',tm='';
 const us=g.tos.filter(x=>x.team==='us').length,th=g.tos.length-us;
 tm+=`<div class="row mb8"><button data-a="tmo" data-v="us">⏸ Timeout noi ${us}/${g.tmax}</button><button data-a="tmo" data-v="them">⏸ Timeout loro ${th}/${g.tmax}</button></div>`;
 if(g.tos.length)tm+=`<div class="mu" style="margin:0 0 8px">Timeout presi: ${g.tos.map(x=>(x.team==='us'?'noi':'loro')+' (meta '+(x.pt+1)+')').join(' · ')} <button data-a="tmundo" style="min-height:30px;padding:2px 8px">↩ togli ultimo</button></div>`;
 tm+=`<div class="stpr tmx"><b>Timeout per squadra · ${g.tmax}</b><div class="stp"><button data-a="gtmax" data-v="-" aria-label="Timeout per squadra: meno">−</button><i></i><button data-a="gtmax" data-v="+" aria-label="Timeout per squadra: più">+</button></div></div>`;
 if(!g.cur){
  const st=selType(g),n=g.points.length,hh=n>0&&g.half===n,capHit=score(g).some(x=>x>=(g.cap||15)),wTyp='Il tipo della meta si calcola dal risultato precedente',
   stOk=g.sel.length===needN(g)&&st&&!capHit&&mxOk(g).ok,
   stL=g.sel.length!==needN(g)?'Servono '+needN(g)+' giocatori ('+g.sel.length+'/'+needN(g)+')':!mxOk(g).ok?'Rapporto di genere non valido':capHit?'Punteggio massimo raggiunto':!st?'Scegli se si inizia in attacco o in difesa':'Inizia meta';
  const lp=n?g.points[n-1]:null,eqL=(a,b)=>a.length===b.length&&a.every(id=>b.includes(id)),lastL=lp?pointLine(g,lp):[],same=eqL(lastL,g.sel);
  /* con linee di attacco e di difesa diverse la meta precedente è quasi sempre l'altra linea: si propone anche l'ultima giocata partendo come adesso */
  const tl=lp&&st&&lp.type!==st?lastLineOf(g,st):null,tlOk=!!tl&&!eqL(tl.line,g.sel)&&!eqL(tl.line,lastL);
  const lq=(lastL.length&&!same)||tlOk||g.sel.length?`<div class="chips lnq">${tlOk?`<button class="chip" data-a="sellast" data-v="${tl.i}">🔄 Ultima linea in ${st==='O'?'attacco':'difesa'} · meta ${tl.i+1}</button>`:''}${lastL.length&&!same?`<button class="chip" data-a="sellast">🔄 Stessa linea della meta ${n}</button>`:''}${g.sel.length?`<button class="chip alt" data-a="selclr">✕ Svuota</button>`:''}</div>`:'';
  const ls=lineState(g),rdy=!n&&!g.t0?`<div class="card nfrdy ${ls.ready?'ok':'warn'}" role="status"><b>${ls.ready?'✓ Partita pronta':'Partita creata'}</b><div class="mu fs13 mt4">${ls.ready?'Formazione '+ls.have+'/'+ls.need+' · si parte in '+(st==='O'?'attacco':'difesa')+'. Tocca «Inizia meta».':esc(ls.items.length?ls.items.join(' · ').replace(/^./,c=>c.toUpperCase())+'.':'Scegli la linea della prima meta.')}</div></div>`:'';   /* creata = configurazione salvata · pronta = formazione valida per iniziare (stesse regole di «Inizia meta») */
  h+=`${rdy}${capHit?`<div class="card"><b>Punteggio massimo raggiunto (${g.cap||15})</b><div class="mu">La partita è finita. Se hai sbagliato qualcosa, usa Annulla qui sotto.</div><button class="big pri mt12" data-a="endg">Termina partita</button></div>`:''}<div class="card"><b>${n?'Prossima meta':'Inizio partita'}: si parte in</b>${n?`<div class="mu">${hh?'Half: possesso cambiato':sc(g.points[n-1])?(g.cont?'Avete segnato: il disco resta a terra e lo raccoglie l\u2019avversario (continuous play), si parte in difesa':'Avete segnato: tirate voi il pull, si parte in difesa'):(g.cont?'Hanno segnato: raccogliete voi il disco a terra (continuous play), si parte in attacco':'Hanno segnato: si parte in attacco')}</div>`:''}<div class="row segc mt8"><button data-a="typ" data-v="O" aria-pressed="${st==='O'}"${offA(n&&wTyp,st==='O'?'on':'')}>🏃 Attacco</button><button data-a="typ" data-v="D" aria-pressed="${st==='D'}"${offA(n&&wTyp,st==='D'?'on':'')}>🛡 Difesa</button></div>${n&&g.half==null?'<button data-a="half" class="mt8 w100">Segna half (cambio possesso)</button>':''}${hh?'<button data-a="half" class="mt8 w100">Annulla half</button>':''}</div>
  ${canUndo(g)?`<button class="big mt8" data-a="undo">↩ Annulla ultima azione${undoShort(g)?`<span class="und"> · ${esc(undoShort(g))}</span>`:''}</button>`:''}<h2>Meta ${n+1}: chi gioca? (${g.sel.length}/${needN(g)})</h2>${lq}${UI.msg?`<p class="red">${UI.msg}</p>`:''}${mixCard(g)}${lineup(g,st)}
  <div style="height:12px"></div>${tm}<div style="height:10px"></div><button data-a="start"${offA(stOk?'':stL,'big pri stick')}>${stL}</button>`;
 }else{
  const c=g.cur,i=g.points.length;
  const lock=locked(c),hp=poss(c);
  const adv=trkLive(g),X=`<div class="lvX mt8" role="group" aria-label="Altre azioni"><button class="xs" data-a="inj">🩹 Infortunio</button><button class="xs" data-a="ed" data-i="${i}" aria-label="Modifica questa meta">✏ Questa meta</button>${i?`<button class="xs" data-a="ed" data-i="${i-1}" aria-label="Modifica la meta precedente">✏ Meta prec.</button>`:''}</div>`;   /* Infortunio / Modifica / Precedente: nella scheda della meta (registrazione semplice, così i comandi principali restano insieme in basso) o, in avanzata, sotto il campo */
  const A=`<div class="card"><div class="pch"><b>Meta ${i+1} · ${typ(c)}</b><span class="pill ${lock?'':hp?'us':'them'}">${lock?'🥏 Pull da fare':hp?'🥏 Disco nostro':'Disco avversario'}</span></div><div class="mu mt4">Turnover in questa meta: <b>${evs(c,'to').length}</b></div>${zoneBar(c)}${adv?'':X}</div>`;
  const E=`<div class="card"><div class="mu">In campo · tocca un nome per ⭐ / 💀</div><div class="chips">${chips(c,i)}</div></div>`;
  let B='';if(lock)B+='<button class="big pri mb8" data-a="pull">🥏 Registra pull</button>';
  const wP='Prima registra il pull',wD='Avete il disco: prima serve un turnover',wDef=lock?wP:hp?wD:'';
  const av=!lock&&!hp;   /* disco agli avversari: gli stessi due tasti registrano altro, e lo dicono */
  const gT=`<button data-a="goal"${offA(lock&&wP,av?'big':'big pri')}>🎯 ${av?'Callahan':'Goal'}</button><button data-a="to"${offA(lock&&wP,'big')}>↻ ${av?'Loro errore':'Turnover'}</button>`;
  const dT=`<button data-a="def"${offA(wDef,'big')}>🛡 Difesa</button><button data-a="them"${offA(wDef,'big')}>✖ Meta subita</button>`;
  B+=`<div class="row mb8 lvG">${gT}</div>
  <div class="row mb8">${dT}</div>`;
  /* blocco fisso in basso (avanzata, telefono): la coppia di azioni POSSIBILI adesso (pull · Goal/Turnover col disco nostro · Difesa/Meta subita col disco loro), non sempre Goal/Turnover: le altre stavano sotto la barra delle schede */
  const Q=lock?'<button class="big pri" data-a="pull">🥏 Registra pull</button>':hp?gT:dT;
  const ev=c.events.map((e,ix)=>[e,ix]).filter(([e])=>['pull','to','opp','def','inj'].includes(e.t));
  /* ogni evento della meta in corso ha un ✏ per correggere subito (giocatore, tipo…) con lo stesso foglio della registrazione, senza uscire dalla partita; «Errore avversario» non ha nulla da correggere */
  let C='';if(ev.length)C+=`<div class="card">${ev.map(([e,ix])=>`<div class="pt pte"><span>${evText(e)}</span>${e.t==='opp'?'':`<button class="evx" data-a="lve" data-i="${ix}" aria-label="Correggi questo evento">✏</button>`}</div>`).join('')}</div>`;
 const uw=undoShort(g),D=`<div class="row lvS"><button class="big" data-a="undo">↩ Annulla${uw?`<span class="und"> · ${esc(uw)}</span>`:''}</button></div>${adv?X.replace(' mt8',''):''}`;
  const F=trkLive(g)?trkCard(g):'';
  h+=`<div class="live${F?' av':''}"><div class="lvA">${A}</div>${F?`<div class="lvF">${F}</div><div class="lvQ">${Q}</div>`:''}<div class="lvR"><div class="lvB">${B}</div><div class="lvD">${D}</div></div><div class="lvT">${tm}</div><div class="lvE">${E}</div><div class="lvC">${C}</div></div>`;
 }
 if(!g.cur&&g.points.length)h+=`<button class="big mt8" data-a="ed" data-i="${g.points.length-1}">✏ Modifica ultima meta</button>`;   /* «Annulla ultima azione» sta in alto, sotto «Prossima meta»: subito dopo un goal sbagliato è lì, senza scorrere l'elenco dei giocatori */
 h+=recapSection(g);
 h+=`<button data-a="endg"${offA(endWhy(g),'big mt16 endb')}>Termina partita</button>`   /* le classi vanno dentro offA: un secondo class="" sarebbe ignorato (il margine non c'era) */;
 return h}
