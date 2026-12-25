/* ---- pannelli dell'archivio (stesso stile dei pannelli di conferma): dati illeggibili, copie automatiche, ripristino ---- */
import {S, setS, SYS, UI} from './00a-stato.js';
import {saveFile} from './00-piattaforma-file.js';
import {esc} from './01-util.js';
import {fieldControls} from './26-filtri.js';
import {SY} from './34b-sync-rete.js';
import {svDetails, svList, updLine} from './34-persistenza-cloud.js';
import {windConsent} from './38b-vento.js';
import {persistLocal, storedKept, storedQuarantine} from './02a-archivio-base.js';
import {ARCH, archEmpty, archList, archLoadJson, archResume, archSnapshot} from './02b-archivio-copie.js';
import {normS} from './03-stato-dati.js';
import {save} from './05-helper-partita.js';
import {toast} from './21-avvisi.js';
import {render} from './32-render.js';
import {lsRebuild, restamp, versionsOf} from './34-persistenza-cloud.js';
import {syForget} from './34c-sync-motore.js';
import {svLevel} from './02b-archivio-copie.js';
import {CHEV, svgI} from './30-icone-navigazione.js';
import {sySheetHtml} from './36b-sync-pannelli.js';

/* la data come si dice: «oggi alle 09:17», «ieri alle 21:40», «12/12 alle 10:30» (con l'anno solo se è un altro) */
export const quando=t=>{const d=new Date(t),o=new Date(),p=n=>String(n).padStart(2,'0'),day=x=>x.getFullYear()+'/'+x.getMonth()+'/'+x.getDate();
 return(day(d)===day(o)?'oggi':day(d)===day(new Date(o.getFullYear(),o.getMonth(),o.getDate()-1))?'ieri':p(d.getDate())+'/'+p(d.getMonth()+1)+(d.getFullYear()===o.getFullYear()?'':'/'+d.getFullYear()))+' alle '+p(d.getHours())+':'+p(d.getMinutes())};
const Quando=t=>{const s=quando(t);return s.charAt(0).toUpperCase()+s.slice(1)};
const archKind=k=>k==='current'?'Ultimo salvataggio':k==='avvio'?'All’apertura dell’app':k==='giorno'?'Copia del giorno':k==='prima-ripristino'?'Prima di un ripristino':k==='prima-import'?'Prima di un’importazione':k==='prima-ripartenza'?'Prima di ricominciare da zero':k==='prima-scelta'?'Dati più recenti non usati':k==='prima-sync'?'Prima di sincronizzare':k==='prima-account'?'Prima di cambiare archivio':'Copia di sicurezza';
export const archCount=m=>(m.games||0)+(m.games===1?' partita':' partite')+' · '+(m.roster||0)+(m.roster===1?' giocatore':' giocatori');
export const cfmSheet=(title,msg,btns)=>`<div class="modal" data-a="${btns.back}"><div class="sheet cfm" data-stop="1" role="alertdialog" aria-modal="true" aria-labelledby="sht" aria-describedby="cfmm"><h3 id="sht">${title}</h3><p class="cm" id="cfmm">${msg}</p>${btns.html}</div></div>`;
export function sheetHtml(){const sh=UI.SHEET;if(!sh)return '';
 if(sh.k==='rcv'){const c=SYS.RECOVER||{},kb=Math.max(1,Math.round((c.raw||'').length/1024)),o=c.copy;
  return cfmSheet('Dati non leggibili',`L'archivio di questo dispositivo è danneggiato e non si può leggere. ${storedKept(c)?`Non l'ho cancellato: ne ho messo da parte una copia (${kb} KB).`:`Non l'ho toccato (${kb} KB), ma non c'è spazio per metterne da parte una copia: <b>salvala adesso</b> con il tasto qui sotto, prima di continuare.`}`+(o?`<br><br>Ho trovato però una copia automatica (<b>${quando(o.t)}</b>): ${archCount(o)}.`:''),
   {back:'rcvno',html:(o?`<button class="big cfa ok" data-a="rcvidb">Ripristina la copia automatica</button>`:'')+`<button class="big ${o?'cfc':'cfa ok'}" data-a="rcvraw">⬇ Salva copia dei dati illeggibili</button><button class="big cfc" data-a="rcvnew">Ricomincia da zero</button>`})}   /* in evidenza la scelta che non perde niente; ripartire da zero è sempre l'ultima */
 if(sh.k==='rcvi'){const o=ARCH.offer||{};
  return cfmSheet('Ho trovato una copia dei tuoi dati',`Su questo dispositivo l'archivio è vuoto, ma c'è una copia automatica (<b>${quando(o.t)}</b>): ${archCount(o)}.`,
   {back:'rcvno',html:`<button class="big cfa ok" data-a="rcvidb">Ripristina la copia</button><button class="big cfc" data-a="rcvskip">Parti da zero</button>`})}
 if(sh.k==='rcvn'){const o=ARCH.offer||{};
  return cfmSheet('Dati più recenti trovati',`L'ultima volta la memoria del dispositivo non è riuscita a salvare. Nelle copie automatiche ci sono dati più recenti di quelli che si leggono ora: <b>${quando(o.t)}</b>, ${archCount(o)}.`,
   {back:'rcvno',html:`<button class="big cfa ok" data-a="rcvidb">Usa i dati più recenti</button><button class="big cfc" data-a="rcvskip">Tieni quelli del dispositivo</button>`})}
 if(sh.k==='svd'){const L=svList(),rows=svDetails().map(([k,v])=>`<div class="kvr"><span>${esc(k)}</span><span class="mu">${esc(v)}</span></div>`).join('');
  const bad=svLevel()!=='ok'||L.some(x=>x.k!=='info'),ul=updLine();
  return cfmSheet('Salvataggio e dati',bad?'Questo è lo stato dei salvataggi. Finché c’è un problema l’avviso resta visibile.':'Tutto a posto: i dati si salvano sul dispositivo a ogni tocco.',
   {back:'shx',html:`<div class="kvl mt8">${rows}</div>${ul?`<div class="mu fs13 mt8" role="status">${esc(ul)}</div>`:''}<div class="grid g1 mt12">${svLevel()!=='ok'?'<button class="big cfa ok" data-a="svretry">Riprova a salvare</button>':''}<button class="big cfc" data-a="bkdl">⬇ Scarica backup</button>${SYS.NEWER||(SY.newer&&Object.keys(SY.newer).length)?'<button class="big cfc" data-a="updchk">Controlla aggiornamenti</button>':''}${SYS.upd==='ready'?'<button class="big cfc" data-a="updgo">Ricarica l’app</button>':''}<button class="big cfc" data-a="shx">Chiudi</button></div>`})}
 if(sh.k==='schnew'){const ul=updLine();
  return cfmSheet('Dati di una versione più recente','Su questo dispositivo ci sono dati salvati da una versione <b>più recente</b> dell’app. Per non rovinarli <b>non li modifico e non li salvo</b>. Aggiorna l’app per usarli.'+(ul?'<br><span class="mu fs13" role="status">'+esc(ul)+'</span>':''),
   {back:'noop',html:`<button class="big cfa ok" data-a="updchk">Aggiorna l’app</button>${SYS.upd==='ready'?'<button class="big cfc" data-a="updgo">Ricarica l’app</button>':''}<button class="big cfc" data-a="bkdl">⬇ Scarica i dati (copia intatta)</button><button class="big cfc" data-a="newro">Continua senza salvare (solo consultazione)</button>`})}
 if(sh.k==='acok'){const who=SY.owner?esc(SY.owner.email||'Account'):'Dati senza account',n=S.games.length,r=S.roster.length;
  return cfmSheet('Hai cambiato account',`Ora sei su <b>${who}</b>.<br>${n} ${n===1?'partita':'partite'} · ${r} ${r===1?'giocatore':'giocatori'}.<br><span class="mu fs13">${SY.sess?'La sincronizzazione è attiva su questo account.':SY.owner?'Per sincronizzare devi accedere.':'Questi dati non sono collegati a nessun account.'}</span>`,{back:'shx',html:'<button class="big cfa ok" data-a="shx">OK</button>'})}
 if(sh.k==='wind'){const c=windConsent();return cfmSheet(c.title,c.msg,{back:'shx',html:'<button class="big cfa ok" data-a="wd_go">Continua</button><button class="big cfc" data-a="shx">Annulla</button>'})}
 if(sh.k==='fldm')return cfmSheet('Modalità campo','Per giocare all’aperto, sotto il sole. Solo su questo dispositivo.',{back:'shx',html:fieldControls()+'<button class="big cfc mt12" data-a="shx">Fatto</button>'});
 if(sh.k.slice(0,2)==='sy')return sySheetHtml(sh);
 if(sh.k==='snaps'){const L=archList();
  const rows=L.length?'<div class="lst">'+L.map(m=>`<button class="li" data-a="snapq" data-v="${m.id}"><span class="ico">${svgI('hist')}</span><span class="lic"><b>${Quando(m.t)}</b><span class="mu">${archKind(m.kind)} · ${archCount(m)}</span></span><span class="lir mu">${CHEV}</span></button>`).join('')+'</div>':'';
  return cfmSheet('Copie automatiche',ARCH.ok?(L.length?'L’app fa da sola queste copie, su questo dispositivo. Toccane una per tornare ai dati di quel momento.':'Non c’è ancora nessuna copia: la prima arriva da sola, appena ci sono dati.'):'Le copie automatiche non sono disponibili su questo dispositivo (il browser non lo permette). Usa «⬇ Scarica backup» per avere una copia.',{back:'shx',html:rows+`<button class="big cfc mt12" data-a="shx">Chiudi</button>`})}
 if(sh.k==='snapq'){const m=sh.id==='current'?Object.assign({id:'current',kind:'current'},ARCH.cur||{}):ARCH.snaps.find(s=>s.id===sh.id)||{};
  return cfmSheet('Ripristinare questa copia?',`<b>${Quando(m.t)}</b> · ${archKind(m.kind)}<br>${archCount(m)}<br><br>I dati di adesso vengono sostituiti. Prima ne salvo una copia, così potrai tornare indietro.`,
   {back:'snaplist',html:`<button class="big cfa ok" data-a="snapgo" data-v="${esc(sh.id)}">Ripristina</button><button class="big cfc" data-a="snaplist">Annulla</button>`})}
 if(sh.k==='imp'){const c=SYS.IMP&&SYS.IMP.c;if(!c)return '';
  const nuove=c.games.filter(g=>!S.games.some(x=>x.id===g.id)).length,tot=c.dropped||c.fields;
  const sub=t=>`<br><span class="mu fs13">${t}</span>`;
  return cfmSheet('Importare il backup?',`Nel file: <b>${archCount({games:c.games.length,roster:c.roster.length})}</b>${c.exportedAt?` (salvato ${quando(c.exportedAt)})`:''}.<br>Su questo dispositivo: ${archCount({games:S.games.length,roster:S.roster.length})}.`+(tot?`<br><br>Ho tolto ${c.dropped?c.dropped+(c.dropped===1?' elemento':' elementi')+' non validi':''}${c.dropped&&c.fields?' e ':''}${c.fields?c.fields+(c.fields===1?' valore non valido':' valori non validi'):''}.`:''),
   {back:'impno',html:`<button class="big cfa ok" data-a="impmerge"><b>Unisci</b>${sub('aggiunge solo ciò che manca ('+(nuove===0?'nessuna partita nuova':nuove===1?'1 partita nuova':nuove+' partite nuove')+') e lascia il resto com’è')}</button><button class="big cfc" data-a="impall"><b>Ripristina tutto</b>${sub('sostituisce i dati di adesso con quelli del file (prima ne salvo una copia)')}</button><button class="big cfc" data-a="impno">Annulla</button>`})}
 return ''}
/* il testo illeggibile è al sicuro? (copia su questo dispositivo, oppure salvata fuori dall'utente) */
const rawSafe=()=>{const c=SYS.RECOVER;if(!c||c.saved)return true;storedQuarantine(c.raw);return storedKept(c)};
/* true = non si può ancora sostituire l'archivio: si resta sul foglio */
export const rawGuard=()=>{if(rawSafe())return false;UI.SHEET={k:'rcv',lock:1};toast('Prima salva la copia dei dati illeggibili: qui non c’è spazio per tenerla',{err:1});return true};
/* "Ricomincia da zero": si torna a scrivere; il valore illeggibile resta conservato a parte (chiave ult-stats2.corrupt-…) */
export function recoverNew(){
 if(rawGuard())return;
 SYS.RECOVER=null;SYS.SAVELOCK=false;UI.SHEET=null;S.tab='home';S.gid=null;persistLocal();archResume();toast('Ho ricominciato da zero: i dati illeggibili restano conservati')}
/* chiamata dentro al tocco dell'utente (requisito del foglio di condivisione di iOS) */
export function recoverRaw(){if(!SYS.RECOVER)return;
 saveFile('ultimate-dati-illeggibili-'+new Date().toISOString().slice(0,10)+'.json',new Blob([SYS.RECOVER.raw],{type:'application/json'})).then(r=>{if(r.status!=='declined'&&SYS.RECOVER)SYS.RECOVER.saved=true;toast(r.status==='declined'?'Download annullato':'Copia pronta ✓')},()=>toast('Non sono riuscito a salvare la copia',{err:1}))}
/* "Parti da zero" (telefono vuoto) o "Tieni quelli del telefono" (dati più recenti nella copia): la copia non si usa ma resta fra le copie
   "di sicurezza", che non scadono con la routine */
export function recoverSkip(){const o=ARCH.offer,k=ARCH.offerK;UI.SHEET=null;SYS.SAVELOCK=false;
 (o?archLoadJson(o.id).then(j=>j&&archSnapshot(k==='rcvn'?'prima-scelta':'prima-ripartenza',k==='rcvn'?'Dati più recenti non usati':'Prima di ricominciare da zero',j)):Promise.resolve()).catch(()=>{}).then(()=>{archResume();render()});
 toast(k==='rcvn'?'Ho tenuto i dati del dispositivo: gli altri restano fra le copie automatiche':'Ho ricominciato da zero: la copia resta fra le copie automatiche')}
/* i dati di una copia diventano i dati dell'app */
function adoptState(o){setS(Object.assign({roster:[],games:[],events:[],evId:null,gid:null,tab:'home',nf:null},o));
 normS();S.tab='home';S.gid=null;S.evId=null;UI.P=null;UI.CFM=null;UI.MENU=null;lsRebuild()}
/* id = 'current' o l'identificativo di una copia. Prima di sostituire i dati di adesso se ne salva una copia. */
/* true = fatto · false = la copia non si legge · 'space' = non si riesce a mettere da parte i dati di adesso (memoria piena): in entrambi i casi non è cambiato nulla */
export async function archRestore(id){const j=await archLoadJson(id);let o;try{o=JSON.parse(j)}catch(e){}
 if(!o||typeof o!=='object'||Array.isArray(o))return false;
 if(!SYS.SAVELOCK&&!archEmpty())try{await archSnapshot('prima-ripristino','Prima di ripristinare una copia',JSON.stringify(S))}catch(e){return 'space'}
 const was=SYS.SAVELOCK?null:versionsOf(),dels=S.dels||[];adoptState(o);
 if(was){S.dels=[...new Set((S.dels||[]).concat(dels))].filter(x=>!S.games.some(g=>g.id===x));restamp(was)}   /* scelta dell'utente: vale quello che ha ripristinato, anche sugli altri dispositivi */
 else syForget();   /* i dati di qui erano persi: se online c'è una versione più recente della copia, vince quella */
 SYS.RECOVER=null;SYS.SAVELOCK=false;UI.SHEET=null;save();archResume();return true}
