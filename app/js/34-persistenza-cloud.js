import {S, SYS} from './00a-stato.js';
import {esc} from './01-util.js';
import {META, persistLocal, SPACEWARN, spacePct, SV} from './02a-archivio-base.js';
import {ARCH, archFlush, archList, STOR, storPersist, storRefresh, svLevel} from './02b-archivio-copie.js';
import {glassLbl} from './04-tema.js';
import {archWhen} from './36a-archivio-pannelli.js';
import {SY, syNextU} from './34b-sync-rete.js';
import {syBtn, syLines} from './36b-sync-pannelli.js';
import {fieldControls} from './26-filtri.js';
import {CHEV, svgI} from './30-icone-navigazione.js';
const LS={};
const cloudTxt=()=>SYS.cloud==='ok'?'☁ Salvataggio online attivo'+(SYS.localOk===false?' (memoria del dispositivo non disponibile)':''):SYS.cloud==='sync'?'☁ Salvataggio in corso…':SYS.cloud==='err'?'⚠ Salvataggio online non riuscito'+(SYS.cloudErr?' ('+SYS.cloudErr+')':'')+(SYS.localOk===false?'':': i dati restano sul dispositivo'):SYS.localOk===false?(svLevel()==='copies'?'⚠ La memoria del dispositivo non salva: i dati sono nelle copie automatiche':svLevel()==='retry'?'⏳ Salvataggio non riuscito: riprovo…':'⚠ Nessun salvataggio attivo'+(SYS.cloudErr?' ('+SYS.cloudErr+')':'')+': scarica un backup'):'Dati salvati sul dispositivo'+(SYS.cloudErr?' · online non attivo ('+SYS.cloudErr+')':'');
/* modalità campo: scelte indipendenti (S.fxr, S.hic, S.nwk = schermo acceso in partita spento), solo su questo dispositivo */
const fieldCard=()=>`<div class="card"><b>Modalità campo</b><div class="mu fs13 mt4">Per giocare all\u2019aperto, sotto il sole. Solo su questo dispositivo.</div>${fieldControls()}</div>`;
export const lookCard=()=>{const v=S.glass==null?55:+S.glass;return `<h2>Aspetto</h2><div class="card"><div class="pch"><b>Effetto vetro</b><span class="mu" id="glassv">${glassLbl()}</span></div><input id="glassr" type="range" min="0" max="100" step="1" value="${v}" style="--rv:${v}%" aria-label="Trasparenza dell'effetto vetro"><div class="rlab mu"><span>Più trasparente</span><span>Più colorato</span></div><div class="mu fs12 mt8">Quanto si vede attraverso barra, pulsanti e avvisi in vetro.</div></div>${fieldCard()}`};
const fmtBytes=n=>n<1e6?Math.max(1,Math.round(n/1e3))+' KB':(n/1e6).toFixed(1).replace('.',',')+' MB';
const copTxt=()=>ARCH.ok?archList().length+(STOR.usage?' · '+fmtBytes(STOR.usage):''):'non disponibili';
const bkTxt=()=>META.lb?archWhen(META.lb):'mai';
export const spaceNote=()=>spacePct()>=SPACEWARN?`<div class="card spw" role="status"><b>⚠ Archivio pieno al ${spacePct()} %</b><div class="mu mt4">Scarica un backup ed elimina le partite delle stagioni vecchie: le ritrovi con «Importa» quando servono.</div><button class="big mt8" data-a="bkdl">⬇ Scarica backup</button></div>`:'';
const kvr=(k,v)=>`<div class="kvr"><span>${k}</span><span>${v}</span></div>`;   /* riga etichetta · valore, come nelle Impostazioni di iOS */
const sRow=(a,ic,t,sub)=>`<button class="li" data-a="${a}"><span class="ico">${svgI(ic)}</span><span class="lic"><b>${t}</b><span class="mu">${sub}</span></span><span class="lir mu">${CHEV}</span></button>`;
/* AVVISI PERSISTENTI sulle cose che possono compromettere i dati: restano finché il problema c'è (non spariscono da soli come i toast).
   compact = una riga stretta nell'intestazione della partita (sempre visibile mentre si registra); altrimenti una scheda in cima alla pagina, con le azioni. */
const hhmm=t=>t?new Date(t).toTimeString().slice(0,5):'';
export function svList(){const out=[],L=svLevel();
 if(SYS.NEWER)out.push({k:'crit',id:'new',t:'Dati di una versione più recente dell’app: nulla viene salvato',s:'Aggiorna l’app per usarli. Intanto puoi scaricarne una copia.',b:[['updchk','Aggiorna l’app'],['bkdl','Scarica i dati']]});
 if(L==='critical')out.push({k:'crit',id:'save',t:'I dati non vengono salvati',s:'Il dispositivo non riesce a scrivere e non c’è nessuna copia: scarica subito un backup.',b:[['svretry','Riprova'],['bkdl','Scarica backup']]});
 else if(L==='copies')out.push({k:'warn',id:'save',t:'La memoria del dispositivo non salva',s:'I dati sono al sicuro nelle copie automatiche'+(ARCH.cur?' (ultima alle '+hhmm(ARCH.cur.t)+')':'')+'. Scarica comunque un backup.',b:[['svretry','Riprova'],['bkdl','Scarica backup']]});
 if(SY&&SY.newer&&Object.keys(SY.newer).length)out.push({k:'warn',id:'sync',t:'Online ci sono dati di una versione più recente dell’app',s:'Aggiorna l’app: finché non lo fai quei dati non vengono né scaricati né sovrascritti.',b:[['updchk','Aggiorna l’app']]});
 if(SYS.upd==='ready')out.push({k:'info',id:'upd',t:'Nuova versione dell’app pronta',s:'Si applica ricaricando l’app: non lo faccio da sola per non interrompere una meta in corso.',b:[['updgo','Ricarica ora']]});
 return out}
/* riga dello stato dell'ultimo controllo degli aggiornamenti (nei fogli) */
export const updLine=()=>({checking:'Controllo se c’è una versione nuova…',ready:'Versione nuova pronta: ricarica l’app per usarla.',none:'Questa è già l’ultima versione disponibile.',err:'Non riesco a controllare (sei offline?). Riprova con la rete.'}[SYS.upd]||'');
export function svAlerts(compact){const L=svList().filter(x=>!(compact&&x.k==='info'));if(!L.length)return '';
 return L.map(x=>compact
  ?`<div class="svb ${x.k} compact" role="${x.k==='crit'?'alert':'status'}"><span class="svt">⚠ ${esc(x.t)}</span><button data-a="svd">Dettagli</button></div>`
  :`<div class="card svb ${x.k}" role="${x.k==='crit'?'alert':'status'}"><b class="svt">${x.k==='info'?'↻':'⚠'} ${esc(x.t)}</b><div class="mu fs13 mt4">${esc(x.s)}</div><div class="svbb mt8">${x.b.map(([a,l])=>`<button class="chip" data-a="${a}">${l}</button>`).join('')}${x.k==='info'?'':'<button class="chip alt" data-a="svd">Dettagli</button>'}</div></div>`).join('')}
/* «Salva ora» / «Riprova»: scrive, RILEGGE e solo allora dichiara il successo. Ritorna il messaggio da mostrare ('' = lo dice già l'avviso «ripristinato»). */
export function svSaveNow(){
 if(SYS.SAVELOCK)return SYS.NEWER?'Dati di una versione più recente: non salvo niente':'Salvataggio sospeso: prima scegli cosa fare dei dati illeggibili';
 const was=SYS.localOk,ok=persistLocal(true);storPersist().then(storRefresh);archFlush();
 return ok?(was===false?'':'Salvato sul dispositivo ✓'):'Salvataggio non riuscito'+(svLevel()==='copies'?': i dati sono nelle copie automatiche, scarica comunque un backup':': scarica subito un backup')}
/* testo del foglio «Dettagli» (uno per riga: cosa, stato) */
export function svDetails(){const L=svLevel(),rows=[];
 const lv={ok:'salva',retry:'ha appena fallito: sto riprovando',copies:'non salva (ci sono le copie automatiche)',critical:'non salva e non ci sono copie'}[L];
 rows.push(['Memoria del dispositivo',lv+(SYS.localOk===false&&SV.err?' · '+SV.err:'')+(SV.since&&SYS.localOk===false?' · dalle '+hhmm(SV.since):'')]);
 rows.push(['Copie automatiche',ARCH.ok?(ARCH.err?'errore: '+ARCH.err:ARCH.cur?'ultima alle '+hhmm(ARCH.cur.t)+' ('+ARCH.cur.games+(ARCH.cur.games===1?' partita':' partite')+')':'ancora nessuna'):'non disponibili su questo dispositivo']);
 rows.push(['Spazio usato',spacePct()+' %']);
 if(SYS.cloud)rows.push(['Online',SYS.cloud==='ok'?'allineato':SYS.cloud==='sync'?'in corso':SYS.cloud==='err'?'non riuscito'+(SYS.cloudErr?' ('+SYS.cloudErr+')':''):'non attivo']);
 if(SYS.NEWER)rows.push(['Dati di questo dispositivo','scritti da una versione più recente dell’app (schema '+SYS.NEWER.schema+'): non li modifico']);
 if(SY&&SY.newer&&Object.keys(SY.newer).length)rows.push(['Dati online',Object.keys(SY.newer).length+' elementi di una versione più recente: non li tocco']);
 return rows}
export const saveCard=()=>`<h2>Salvataggio</h2><div class="card"><div class="sst">${cloudTxt()}</div><div class="kvl">${kvr('Memoria del dispositivo',SYS.localOk===false?'non disponibile':'attiva'+(STOR.persisted?' · protetta':''))}${kvr('Ultimo backup',bkTxt())}</div>${spaceNote()}${syLines()}<div class="grid mt12"><button class="pri" data-a="savenow">💾 Salva ora</button><button data-a="retrydb">🔄 Riprova online</button></div><div class="lst">${sRow('bkdl','down','Scarica backup','Un file .json con tutti i dati, da reimportare quando vuoi')}${sRow('impick','up','Importa backup / PDF','Ripristina da un backup o da un PDF di partita')}${sRow('snaplist','hist','Copie automatiche',copTxt())}</div>${syBtn()}${SYS.APPVER?`<div class="mu fs12">Versione dell\u2019app: ${SYS.BUILD?esc(SYS.BUILD)+' · ':''}${esc(SYS.APPVER)}</div>`:''}</div>`;
const sig=x=>JSON.stringify(Object.assign({},x,{u:0}));
/* a ogni modifica la partita (o la rosa) riceve una versione nuova, sempre più alta della precedente e di quella online già nota (syNextU in 34b) */
const rosSig=()=>JSON.stringify([S.roster,S.events,S.teams].concat(S.lines?[S.lines]:[]));
export function stamp(){const here=new Set(S.games.map(g=>g.id));Object.keys(LS).forEach(k=>{if(k!=='_r'&&!here.has(k))delete LS[k]});   /* una partita eliminata e poi rimessa (importata, ripristinata) è una modifica, anche se è identica a prima */
 S.games.forEach(g=>{const s=sig(g);if(LS[g.id]!==s){LS[g.id]=s;g.u=syNextU(g.u,'g_'+g.id)}});const r=rosSig();if(LS._r!==r){LS._r=r;S.ru=syNextU(S.ru,'roster')}}
/* La sincronizzazione online è in 34b-sync-rete.js e 34c-sync-motore.js (schedSync() viene chiamata a ogni salvataggio). */
export const b64e=s=>{const b=new TextEncoder().encode(s);let r='';for(let i=0;i<b.length;i+=8192)r+=String.fromCharCode.apply(null,b.subarray(i,i+8192));return btoa(r)};
/* firme di partite e rosa: servono a capire cosa è cambiato a ogni salvataggio. Si rifanno quando i dati vengono sostituiti (ripristino di una copia). */
export function lsRebuild(){Object.keys(LS).forEach(k=>delete LS[k]);S.games.forEach(g=>{LS[g.id]=sig(g)});LS._r=rosSig()}

/* DOPO un ripristino chiesto dall'utente (copia automatica o file): i documenti rimessi portano la versione vecchia che avevano allora, che la sincronizzazione prenderebbe per «già a posto»
   (non li manderebbe mai, e al primo cambiamento online li sostituirebbe). Chi è davvero diverso da com'era un momento prima riceve quindi una versione nuova; chi è uguale tiene la sua.
   was = versionsOf() preso prima di sostituire i dati */
export const versionsOf=()=>({games:S.games,ru:S.ru,ros:rosSig()});
export function restamp(was){const by={};was.games.forEach(g=>{by[g.id]=g});
 S.games.forEach(g=>{const o=by[g.id];if(o&&sig(o)===sig(g)){if(o.u)g.u=o.u}else g.u=syNextU(Math.max(g.u||0,o&&o.u||0),'g_'+g.id)});
 if(was.ros===rosSig()){if(was.ru)S.ru=was.ru}else S.ru=syNextU(Math.max(S.ru||0,was.ru||0),'roster');lsRebuild()}

/* istruzioni di avvio di questo file: eseguite da js/main.js dopo il caricamento di tutti i moduli, nell'ordine degli script originali */
export function init34(){
lsRebuild();
}
