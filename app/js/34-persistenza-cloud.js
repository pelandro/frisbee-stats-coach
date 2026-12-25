import {S, SYS} from './00a-stato.js';
import {esc} from './01-util.js';
import {META, persistLocal, SPACEWARN, spacePct, SV} from './02a-archivio-base.js';
import {ARCH, archFlush, archList, STOR, storPersist, storRefresh, svLevel} from './02b-archivio-copie.js';
import {glassLbl} from './04-tema.js';
import {archCount, quando} from './36a-archivio-pannelli.js';
import {SY, syIn, syNextU, syOn} from './34b-sync-rete.js';
import {syFree} from './34c-sync-motore.js';
import {syBtn, syConfTxt} from './36b-sync-pannelli.js';
import {fieldControls} from './26-filtri.js';
import {CHEV, svgI} from './30-icone-navigazione.js';
const LS={};
/* LO STATO DEI SALVATAGGI IN UNA FRASE SOLA: t = che cosa è al sicuro e dove · s = che cosa succede adesso o che cosa serve fare · k = ok · wait (in corso, o in attesa della rete) · warn (serve attenzione).
   Senza rete non è un errore: in campo è normale, e i dati partono da soli appena torna. I testi con «online» hanno la loro frase per iCloud in ios/engine/src/cloud.js. */
export function svNow(){const L=svLevel(),r=(k,t,s)=>({k,t,s}),here='Salvato su questo dispositivo',e=SYS.cloudErr||'';
 if(SYS.NEWER)return r('warn','Solo consultazione','I dati sono di una versione più recente dell’app: aggiornala per modificarli.');
 if(SYS.SAVELOCK)return r('warn','Salvataggio sospeso','Prima scegli che cosa fare dei dati che non si riescono a leggere.');
 const n=syIn()?syFree().length:0;
 if(SYS.localOk===false){
  if(syIn()&&SYS.cloud==='ok'&&!n)return r('warn','Salvato solo online','La memoria di questo dispositivo non funziona: scarica anche un backup.');
  if(L==='retry')return r('wait','Salvataggio non riuscito','Riprovo da solo: aspetta un attimo prima di chiudere l’app.');
  if(L==='copies')return r('warn','La memoria del dispositivo non salva','I dati sono al sicuro nelle copie automatiche. Scarica comunque un backup.');
  return r('warn','I dati non vengono salvati','Scarica subito un backup: chiudendo l’app li perderesti.')}
 if(!syOn())return r('ok','Tutto salvato su questo dispositivo','L’app salva da sola a ogni tocco.');
 if(!syIn())return SY.expired?r('warn',here,'L’accesso è scaduto: accedi di nuovo per ritrovare i dati anche sugli altri dispositivi.')
  :r('ok','Tutto salvato su questo dispositivo','L’app salva da sola a ogni tocco. Accedi per ritrovare i dati anche sugli altri dispositivi.');
 if(SY.conf.length)return r('warn',syConfTxt(),'Scegli quale versione tenere: finché non decidi non sovrascrivo niente.');
 if(SY.ask)return r('warn',here,'Scegli come collegare i dati di questo dispositivo a quelli online.');
 if(SYS.cloud==='sync')return r('wait','Sincronizzazione in corso…','I dati sono già salvati su questo dispositivo.');
 if(SYS.cloud==='err')return e==='senza rete'?r('wait',here,n?'Senza rete: '+(n===1?'1 modifica parte da sola':n+' modifiche partono da sole')+' appena torna la connessione.':'Senza rete: la sincronizzazione riparte da sola appena torna la connessione.')
  :r('warn','Sincronizzazione non riuscita',(e?e.charAt(0).toUpperCase()+e.slice(1)+'. ':'')+'I dati sono salvati su questo dispositivo e riprovo da solo.');
 if(n)return r('wait',here,(n===1?'1 modifica sta':n+' modifiche stanno')+' per partire.');
 return SYS.cloud==='ok'?r('ok','Tutto salvato','Su questo dispositivo e online'+(SY.last?' · ultima sincronizzazione '+quando(SY.last):'')+'.')
  :r('ok',here,SY.last?'Ultima sincronizzazione '+quando(SY.last)+'.':'La sincronizzazione parte da sola tra poco.')}
/* la stessa cosa in poche parole, per la riga in cima alla Home */
export const svShort=()=>{const n=svNow();return n.k==='ok'?(syIn()&&SYS.cloud==='ok'?'☁ Tutto salvato, anche online':'✓ '+n.t):(n.k==='wait'?'⏳ ':'⚠ ')+n.t+(n.k==='wait'&&SYS.cloud==='err'?' · senza rete':'')};
/* modalità campo: scelte indipendenti (S.fxr, S.hic, S.nwk = schermo acceso in partita spento), solo su questo dispositivo */
const fieldCard=()=>`<div class="card"><b>Modalità campo</b><div class="mu fs13 mt4">Per giocare all\u2019aperto, sotto il sole. Solo su questo dispositivo.</div>${fieldControls()}</div>`;
export const lookCard=()=>{const v=S.glass==null?55:+S.glass;return `<h2>Aspetto</h2><div class="card"><div class="pch"><b>Effetto vetro</b><span class="mu" id="glassv">${glassLbl()}</span></div><input id="glassr" type="range" min="0" max="100" step="1" value="${v}" style="--rv:${v}%" aria-label="Trasparenza dell'effetto vetro"><div class="rlab mu"><span>Più trasparente</span><span>Più colorato</span></div><div class="mu fs12 mt8">Quanto si vede attraverso barra, pulsanti e avvisi in vetro.</div></div>${fieldCard()}`};
const fmtBytes=n=>n<1e6?Math.max(1,Math.round(n/1e3))+' KB':(n/1e6).toFixed(1).replace('.',',')+' MB';
/* che cosa sono e quando è stata fatta l'ultima: «3» o «mai» da soli non dicono niente */
const copTxt=()=>{if(!ARCH.ok)return 'Non disponibili su questo dispositivo: scarica ogni tanto un backup';const L=archList();return 'Per tornare indietro se sbagli. '+(L.length?'Ultima: '+quando(L[0].t):'La prima arriva da sola')};
const bkTxt=()=>'Un file con tutti i dati, da conservare fuori dall’app. '+(META.lb?'Ultimo: '+quando(META.lb):syIn()?'Ultimo: mai':'Mai fatto: senza, se perdi il dispositivo perdi anche i dati');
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
 const lv={ok:'funziona',retry:'ha appena fallito: sto riprovando',copies:'non salva (ci sono le copie automatiche)',critical:'non salva e non ci sono copie'}[L];
 rows.push(['Memoria del dispositivo',lv+(SYS.localOk===false&&SV.err?' · '+SV.err:'')+(SV.since&&SYS.localOk===false?' · dalle '+hhmm(SV.since):'')+(L==='ok'&&STOR.persisted?' · non viene svuotata da sola':'')]);
 rows.push(['Copie automatiche',ARCH.ok?(ARCH.err?'errore: '+ARCH.err:ARCH.cur?'ultima '+quando(ARCH.cur.t)+' ('+ARCH.cur.games+(ARCH.cur.games===1?' partita':' partite')+')':'ancora nessuna'):'non disponibili su questo dispositivo']);
 rows.push(['Spazio usato',spacePct()+' % del massimo'+(STOR.usage?' · '+fmtBytes(STOR.usage)+' con le copie':'')]);
 if(syOn())rows.push(['Online',!syIn()?'accesso non fatto':SYS.cloud==='ok'?'sincronizzato'+(SY.last?' '+quando(SY.last):''):SYS.cloud==='sync'?'sincronizzazione in corso':SYS.cloud==='err'?'non riuscito'+(SYS.cloudErr?' ('+SYS.cloudErr+')':''):'in attesa']);
 if(SYS.NEWER)rows.push(['Dati di questo dispositivo','scritti da una versione più recente dell’app: non li modifico']);
 if(SY&&SY.newer&&Object.keys(SY.newer).length)rows.push(['Dati online',Object.keys(SY.newer).length+' elementi di una versione più recente: non li tocco']);
 return rows}
const SVI={ok:'check',wait:'sync',warn:'warn'};
/* La sezione «Salvataggio»: lo stato in una frase, quanti dati ci sono, UN tasto (sincronizza se si può, altrimenti salva), poi backup, importazione, copie e dettagli, ognuno con a che cosa serve.
   Il tasto è verde solo quando c'è davvero qualcosa da fare: l'app salva da sola, non deve sembrare che senza toccarlo i dati si perdano. */
export function saveCard(){const n=svNow(),conf=SY.conf.length&&syIn(),bad=n.k==='warn';
 return `<h2>Salvataggio</h2><div class="card"><div class="svs ${n.k}" role="status"><span class="ico">${svgI(SVI[n.k])}</span><span class="svx"><b>${esc(n.t)}</b><span class="mu">${esc(n.s)}</span></span></div><div class="kvl">${kvr('In archivio',archCount({games:S.games.length,roster:S.roster.length}))}</div>${spaceNote()}<div class="grid g1 mt8">${conf?'<button class="pri" data-a="syconf">Scegli cosa tenere</button>':''}${syIn()?`<button${bad&&!conf?' class="pri"':''} data-a="retrydb">🔄 ${SY.ask?'Scegli adesso':bad&&!conf?'Riprova ora':'Sincronizza ora'}</button>`:`<button${bad?' class="pri"':''} data-a="savenow">💾 ${bad?'Riprova a salvare':'Salva ora'}</button>`}</div><div class="lst">${sRow('bkdl','down','Scarica backup',bkTxt())}${sRow('impick','up','Importa backup / PDF','Riprende i dati da un backup, o una partita dal suo PDF')}${sRow('snaplist','hist','Copie automatiche',copTxt())}${sRow('svd','info','Dettagli','Memoria, copie e spazio usato')}</div>${syBtn()}</div>${SYS.APPVER?`<div class="mu fs12 ver">Versione ${SYS.BUILD?esc(SYS.BUILD)+' ('+esc(SYS.APPVER)+')':esc(SYS.APPVER)}</div>`:''}`}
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
