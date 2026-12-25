/* ---- sincronizzazione online: fogli di accesso e di primo collegamento (stesso stile dei fogli di conferma) ---- */
import {S, SYS, UI} from './00a-stato.js';
import {esc} from './01-util.js';
import {toast} from './21-avvisi.js';
import {render} from './32-render.js';
import {SY, syEmailOk, syIn, syLoginPw, syLogout, syOn, SYUI} from './34b-sync-rete.js';
import {syConfName, syLinkMerge, syLinkNew, syResolve, syncNow} from './34c-sync-motore.js';
import {acctOthers, acctOnLogout, acctRemove, acctSave, acctSwitch} from './34d-account-multipli.js';
import {svSaveNow} from './34-persistenza-cloud.js';
import {archCount, cfmSheet, quando} from './36a-archivio-pannelli.js';

const syInp=(id,attrs,val,lab)=>`<input id="${id}" ${attrs} aria-label="${lab}"${SYUI.err?' aria-invalid="true"':''} value="${esc(val)}" class="mb8">`;
const syNote=()=>SYUI.err?`<br><b role="alert">${esc(SYUI.err)}</b>`:'';
function syWait(m){return(SYUI.busy?'<br>'+m:'')}
export function sySheetHtml(sh){
 if(sh.k==='syin')return cfmSheet('Accedi per sincronizzare','Scrivi email e password dell\u2019account che hai creato su Supabase. Serve una volta sola per ogni dispositivo.'+syNote()+syWait('Accesso in corso…'),
  {back:'shx',html:syInp('syem','type="email" inputmode="email" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="nome@esempio.it"',SYUI.email,'Email')+syInp('sypwd','type="password" autocomplete="current-password" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Password"',SYUI.pw,'Password')+`<button class="big cfa ok" data-a="sypw">Accedi</button>`+`<button class="big cfc" data-a="shx">Annulla</button>`});
 if(sh.k==='sylink'){const a=SY.ask||{local:{},remote:{}},rem=a.remote.games>0||a.remote.roster>0,sub=t=>`<br><span class="mu fs13">${t}</span>`;
  const mine='Su questo dispositivo ci sono <b>'+archCount(a.local)+'</b>'+(a.own?', già collegati a questo account.':a.owner?', collegati all’account <b>'+esc(a.owner)+'</b>.':', non ancora collegati a nessun account.');
  const online=rem?`Online ci sono già <b>${a.remote.games+(a.remote.games===1?' partita':' partite')}</b>${a.remote.roster?' e '+a.remote.roster+(a.remote.roster===1?' giocatore':' giocatori'):''}.`:'Online questo account è ancora vuoto.';
  return cfmSheet(rem?'Collegare i dati online?':'Collegare i dati a questo account?',`${a.email?'Hai fatto l’accesso come <b>'+esc(a.email)+'</b>. ':''}${mine}<br>${online}<br><br><b>Non carico né scarico niente</b> finché non scegli.`,
   {back:'sybk',html:rem?`<button class="big cfa ok" data-a="sylink"><b>Unisci</b>${sub('tengo tutto: di ogni partita vince la più recente; rosa, eventi e squadre si uniscono (prima salvo una copia)')}</button><button class="big cfc" data-a="synew"><b>Usa solo i dati online</b>${sub('scarico quelli di questo account; i dati di questo dispositivo restano in una copia di sicurezza')}</button><button class="big cfc" data-a="synolink">Non collegare</button>`
    :`<button class="big cfa ok" data-a="sylink"><b>Collega i dati di questo dispositivo</b>${sub('li carico su questo account')}</button><button class="big cfc" data-a="synew"><b>Archivio separato</b>${sub('riparto da un archivio vuoto per questo account; i dati di questo dispositivo restano in una copia di sicurezza')}</button><button class="big cfc" data-a="synolink">Non collegare</button>`})}
 if(sh.k==='syconf')return syConfSheet();
 if(sh.k==='syrm'){const a=acctOthers().find(x=>x.uid===sh.uid);if(!a)return '';
  return cfmSheet('Togliere questi dati dal dispositivo?','<b>'+acName(a)+'</b>: '+acN(a)+'.<br>Vengono cancellati da questo dispositivo. <b>Online non cambia niente</b>: se l’account esiste, li ritrovi accedendo di nuovo.'+(a.uid==='local'?'<br><b>Questi dati non sono online: si perdono.</b>':''),{back:'shx',html:`<button class="big cfa dng" data-a="acrmgo" data-v="${esc(a.uid)}">Togli dal dispositivo</button><button class="big cfc" data-a="shx">Annulla</button>`})}
 return ''}
/* ---- conflitti: la stessa partita (o la rosa) cambiata su due dispositivi ---- */
const syWhen=u=>u>1e12?' · modificata '+quando(u):'';
const syGl=i=>i?`${i.points} ${i.points===1?'meta':'mete'} · ${i.us}–${i.them}`:'';
const syRl=i=>i?`${i.players} ${i.players===1?'giocatore':'giocatori'} · ${i.events} ${i.events===1?'evento':'eventi'} · ${i.teams} ${i.teams===1?'squadra':'squadre'}`:'';
function syConfSheet(){const c=SY.conf[0];if(!c)return '';const n=SY.conf.length,nm=esc(syConfName(c)),dt=(c.l.info&&c.l.info.date)||(c.r.info&&c.r.info.date)||'';
 const sub=t=>`<br><span class="mu fs13">${t}</span>`,btn=(v,l,t,pri)=>`<button class="big ${pri?'cfa ok':'cfc'}" data-a="syres" data-v="${v}"><b>${l}</b>${sub(t)}</button>`;
 const L=c.kind==='roster'?syRl:syGl,side=(who,x)=>`<b>${who}</b>${syWhen(x.u)}<br>${L(x.info)}`;
 /* rosa: chi c'è solo da una parte (per id), con i nomi */
 const only=(x,y)=>{const ids=new Set(((y.info&&y.info.pl)||[]).map(q=>q[0])),n=((x.info&&x.info.pl)||[]).filter(q=>!ids.has(q[0])).map(q=>esc(q[1]||'senza nome'));return n.length?n.slice(0,4).join(', ')+(n.length>4?' e altri '+(n.length-4):''):''};
 let title,msg,btns;
 if(c.kind==='roster'){title='Rosa ed eventi in conflitto';
  msg='Rosa, eventi e squadre sono stati modificati sia su questo dispositivo sia da un altro dispositivo, dopo l’ultima sincronizzazione.<br><br>'+side('Questo dispositivo',c.l)+(only(c.l,c.r)?'<br>solo qui: '+only(c.l,c.r):'')+'<br>'+side('Online',c.r)+(only(c.r,c.l)?'<br>solo online: '+only(c.r,c.l):'');
  btns=btn('merge','Unisci','tengo i giocatori, gli eventi e le squadre di entrambi (nessuno si perde)',1)+btn('mine','Tieni quelli di questo dispositivo','quelli online vengono sostituiti')+btn('theirs','Usa quelli online','quelli di questo dispositivo vengono sostituiti (prima salvo una copia)')}
 else if(c.l.del){title='Partita eliminata e modificata';
  msg=`Hai eliminato <b>${nm}</b> su questo dispositivo, ma da un altro dispositivo è stata modificata dopo.<br><br>`+side('Online',c.r);
  btns=btn('theirs','Ripristina la partita','torna anche su questo dispositivo',1)+btn('mine','Elimina anche online','la versione online viene cancellata')}
 else if(c.r.del){title='Partita eliminata e modificata';
  msg=`<b>${nm}</b> è stata eliminata da un altro dispositivo, ma su questo dispositivo l’hai modificata dopo.<br><br>`+side('Questo dispositivo',c.l);
  btns=btn('mine','Tieni la mia','la ripristino anche online',1)+btn('theirs','Elimina anche qui','prima salvo una copia')}
 else{title='Partita modificata su due dispositivi';
  msg=`<b>${nm}</b>${dt?' · '+esc(dt):''} è stata modificata sia su questo dispositivo sia da un altro dispositivo, dopo l’ultima sincronizzazione. Finché non scegli, non sovrascrivo niente.<br><br>`+side('Questo dispositivo',c.l)+'<br>'+side('Online',c.r);
  btns=btn('both','Tieni entrambe','la mia resta com’è e quella online diventa una partita a parte',1)+btn('mine','Tieni quella di questo dispositivo','quella online viene sostituita')+btn('theirs','Usa quella online','quella di questo dispositivo viene sostituita (prima salvo una copia)')}
 return cfmSheet(title+(n>1?' <span class="mu fs13">(1 di '+n+')</span>':''),msg,{back:'shx',html:btns+(n>1?`<button class="big cfc" data-a="syresall">Per tutte le ${n}: tieni la più recente</button>`:'')+`<button class="big cfc" data-a="shx">Decido dopo</button>`})}
/* avvisi: scheda nella Home, riga nella card Salvataggio */
export const syConfTxt=()=>{const n=SY.conf.length;return n+(n===1?' elemento modificato':' elementi modificati')+' su due dispositivi'};
export const syConfNote=()=>SY.conf.length?`<div class="card warnc" role="status"><b>⚠ ${syConfTxt()}</b><div class="mu mt4">Scegli quale versione tenere. Finché non decidi non sovrascrivo niente e queste modifiche non vengono inviate.</div><button class="big mt8" data-a="syconf">Scegli cosa tenere</button></div>`:'';
export const syRender=()=>{try{render()}catch(e){}};
function syInputs(){const a=document.getElementById('syem'),c=document.getElementById('sypwd');if(a)SYUI.email=a.value.trim();if(c)SYUI.pw=c.value}
export function syUiPw(){if(SYUI.busy){UI.SHEET={k:'syin'};return}syInputs();const em=SYUI.email.trim(),pw=SYUI.pw;SYUI.err='';
 if(!syEmailOk(em)){SYUI.err='Scrivi un indirizzo email valido.';UI.SHEET={k:'syin'};return}
 if(!pw){SYUI.err='Scrivi la password.';UI.SHEET={k:'syin'};return}
 SYUI.email=em;SYUI.busy=true;UI.SHEET={k:'syin'};
 syLoginPw(em,pw).then(()=>{SYUI.busy=false;SYUI.pw='';SY.expired=false;UI.SHEET=null;SYS.cloud='sync';SYS.cloudErr='';toast('Accesso eseguito ✓');syRender();return syncNow('full')},
  e=>{SYUI.busy=false;SYUI.pw='';SYUI.err=e.net?'Senza rete: riprova quando sei online.':e.msg==='email o password errate'?'Email o password errate.':e.msg==='account non confermato'?'Account non confermato: su Supabase (Authentication → Users) conferma l\u2019utente.':'Non riesco ad accedere ('+e.msg+').';UI.SHEET={k:'syin'}}).then(syRender)}
export function syUiOut(){acctOnLogout();syLogout();SY.expired=false;SY.ask=null;SYS.cloud='off';SYS.cloudErr='accedi per attivarlo';toast('Sei uscito: i dati restano sul dispositivo')}
export function syUiLink(){toast('Collego i dati…');syLinkMerge().then(()=>syncNow('full'),e=>{SYS.cloud='err';SYS.cloudErr=e.msg||'errore'}).then(()=>{toast(SYS.cloud==='ok'?'Dati collegati ✓':'Collegamento non riuscito: '+SYS.cloudErr);syRender()})}
export function syUiNew(){toast('Preparo l’archivio…');
 if(!SY.owner)acctSave(false,true);   /* i dati senza account restano nell'elenco degli account del telefono, oltre alla copia di sicurezza */
 syLinkNew().then(ok=>{if(!ok){UI.SHEET={k:'sylink',lock:1};toast('Non riesco a mettere da parte i dati: non cambio niente',{err:1});return}
  return syncNow('full').then(()=>{toast(SYS.cloud==='ok'?'Archivio pronto ✓':'Collegamento non riuscito: '+(SYS.cloudErr||'errore'),{err:SYS.cloud!=='ok'})})},e=>{SYS.cloud='err';SYS.cloudErr=e.msg||'errore'}).then(syRender)}
/* cambio account con un tocco (l'account ha già i suoi dati e, se non si è usciti, la sua sessione) */
export function syUiSwitch(uid){const r=acctSwitch(uid);
 if(r==='ok'){S.tab='home';if(!UI.SHEET)UI.SHEET={k:'acok'};   /* se serve la password (account uscito) resta il foglio dell'accesso, che dice già di quale account si tratta */ toast(SY.sess?'Account cambiato ✓':'Account cambiato: accedi per sincronizzare');if(SY.sess)syncNow('full').then(syRender)}   /* un foglio da chiudere con un tocco + si torna alle Partite: impossibile non accorgersene */
 else toast(r==='space'?'Non riesco a mettere da parte i dati di questo account: non cambio niente':r==='busy'?'Sto sincronizzando: riprova tra un attimo':r==='same'?'È già l’account attivo':'Non riesco ad aprire i dati di quell’account');
 syRender()}
export function syUiRemoveAsk(uid){const a=acctOthers().find(x=>x.uid===uid);if(a)UI.SHEET={k:'syrm',uid}}
export function syUiRemove(uid){UI.SHEET=null;{const ok=acctRemove(uid);toast(ok?'Dati tolti da questo dispositivo':'Non riesco a toglierli',{err:!ok})}syRender()}
export function syUiConf(){UI.SHEET=SY.conf.length?{k:'syconf'}:null}
/* una scelta su un conflitto; poi un giro completo (invia o scarica) e, se ce ne sono altri, si ripropone il foglio */
function syAfterRes(r){return(r==='busy'?Promise.resolve():syncNow('full')).then(()=>{toast(r==='busy'?'Sto sincronizzando: riprova tra un attimo':r==='changed'?'Online è cambiato di nuovo: ricontrollo':r==='newer'?'Quel documento è di una versione più recente dell’app: aggiorna l’app. Non l’ho toccato.':'Fatto ✓')})}
export function syUiRes(v){const c=SY.conf[0];if(!c)return;
 syResolve(c.id,v).then(syAfterRes,e=>{toast('Non riuscito: '+(e.msg||'errore'),{err:1})}).then(()=>{UI.SHEET=SY.conf.length?{k:'syconf'}:null;syRender()})}
export async function syUiResAll(){let last='ok';
 try{for(const c of SY.conf.slice()){last=await syResolve(c.id,c.kind==='roster'?'merge':c.l.u>=c.r.u?'mine':'theirs');if(last==='busy')break}await syAfterRes(last)}catch(e){toast('Non riuscito: '+(e.msg||'errore'),{err:1})}
 UI.SHEET=SY.conf.length?{k:'syconf'}:null;syRender()}
export function syUiNoLink(){SY.ask=null;syLogout();SY.expired=false;SYS.cloud='off';SYS.cloudErr='accedi per attivarlo';toast('Non collegato: i dati restano sul dispositivo')}
export function syUiRetry(){if(!syOn()){toast('Sincronizzazione online non configurata');return}
 if(!syIn()){SYUI.err='';UI.SHEET={k:'syin'};return}
 if(SY.ask){UI.SHEET={k:'sylink',lock:1};return}   /* finché non si sceglie non parte niente: si riapre la scelta */
 svSaveNow();   /* prima si riscrive (e si rilegge) sul dispositivo, poi si sincronizza */
 syncNow('full').then(()=>{const c=SYS.cloud,lk=SYS.localOk===false;
  toast(c==='ok'?(lk?'Sincronizzato, ma la memoria di questo dispositivo non salva':SY.conf.length?'Sincronizzato: resta da scegliere cosa tenere':'Tutto salvato e sincronizzato ✓'):c==='sync'?'Sincronizzazione già in corso…':SYS.cloudErr==='senza rete'?'Senza rete: sincronizzo appena torna la connessione':'Sincronizzazione non riuscita: '+(SYS.cloudErr||'errore'),{err:c==='ok'?lk:c!=='sync'&&SYS.cloudErr!=='senza rete'});syRender()})}
/* account e bottoni della card Salvataggio (lo stato è in svNow, 34) */
/* più account sullo stesso telefono: ognuno ha i suoi dati; «Passa a» cambia archivio senza mescolare niente */
const acN=a=>a.games+(a.games===1?' partita':' partite')+(a.roster?' · '+a.roster+(a.roster===1?' giocatore':' giocatori'):'');
const acName=a=>a.uid==='local'?'Dati senza account':esc(a.email||'Account');
const acRows=()=>{const L=acctOthers(),o=SY.owner||(syIn()?{email:SY.email}:null);if(!L.length&&!o)return '';
 const mine=o?`<div class="kvr"><span><b>${esc(o.email||'Account')}</b></span><span class="mu">${syIn()?'attivo':'non connesso'}</span></div>`:(L.length?`<div class="kvr"><span><b>Dati senza account</b></span><span class="mu">attivi</span></div>`:'');
 const rest=L.map(a=>`<div class="kvr"><span>${acName(a)}<br><span class="mu fs13">${acN(a)}${a.sess||a.uid==='local'?'':' · da accedere'}</span></span><span class="acb"><button class="chip" data-a="acsw" data-v="${esc(a.uid)}">Passa a</button><button class="chip alt" data-a="acrm" data-v="${esc(a.uid)}" aria-label="Rimuovi dal dispositivo: ${esc(a.email||'dati senza account')}">Rimuovi</button></span></div>`).join('');
 return `<div class="mt8"><b>Account su questo dispositivo</b><div class="mu fs13 mt4">Ogni account ha i suoi dati: passando dall’uno all’altro non si mescolano.</div><div class="kvl mt4">${mine}${rest}</div></div>`};
export const syBtn=()=>syOn()?acRows()+`<div class="grid g1 mt8">${syIn()?'<button data-a="syin">＋ Aggiungi o cambia account</button><button data-a="syout">Esci dall’account</button>':'<button data-a="syin">☁ Accedi per sincronizzare</button>'}</div>`:'';

/* istruzioni di avvio di questo file: eseguite da js/main.js dopo il caricamento di tutti i moduli, nell'ordine degli script originali */
export function init36b(){
document.addEventListener('input',e=>{const t=e.target;if(t&&t.id==='syem')SYUI.email=t.value;if(t&&t.id==='sypwd')SYUI.pw=t.value});
}
