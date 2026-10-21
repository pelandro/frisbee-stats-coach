/* ---- sincronizzazione online: fogli di accesso e di primo collegamento (stesso stile dei fogli di conferma) ---- */
const syInp=(id,attrs,val)=>`<input id="${id}" ${attrs} value="${esc(val)}" class="mb8">`;
const syNote=()=>SYUI.err?`<br><b>${esc(SYUI.err)}</b>`:'';
function syWait(m){return(SYUI.busy?'<br>'+m:'')}
function sySheetHtml(sh){
 if(sh.k==='syin')return cfmSheet('Accedi per sincronizzare','Scrivi email e password dell\u2019account che hai creato su Supabase. Serve una volta sola per ogni dispositivo.'+syNote()+syWait('Accesso in corso…'),
  {back:'shx',html:syInp('syem','type="email" inputmode="email" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="nome@esempio.it"',SYUI.email)+syInp('sypwd','type="password" autocomplete="current-password" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Password"',SYUI.pw)+`<button class="big cfa ok" data-a="sypw">Accedi</button>`+(syOtpOn()?`<button class="big cfc" data-a="sysend">Preferisco un codice via email</button>`:'')+`<button class="big cfc" data-a="shx">Annulla</button>`});
 if(sh.k==='syco')return cfmSheet('Inserisci il codice',`Ho scritto a <b>${esc(SYUI.email)}</b>. Inserisci il codice che trovi nell’email (vale circa un’ora). Se non arriva, guarda nella posta indesiderata.`+syNote()+syWait('Controllo…'),
  {back:'shx',html:syInp('syco','type="text" inputmode="numeric" autocomplete="one-time-code" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="10" placeholder="123456"',SYUI.code)+`<button class="big cfa ok" data-a="syver">Conferma</button><button class="big cfc" data-a="sysend">Invia di nuovo il codice</button><button class="big cfc" data-a="syin">Cambia email</button>`});
 if(sh.k==='sylink'){const a=SY.ask||{local:{},remote:{}};
  return cfmSheet('Collegare i dati online?',`Su questo telefono ci sono <b>${archCount(a.local)}</b>. Online ci sono già <b>${a.remote.games+(a.remote.games===1?' partita':' partite')}</b>${a.remote.roster?' e '+a.remote.roster+(a.remote.roster===1?' giocatore':' giocatori'):''}.<br><br><b>Unisci</b> tiene tutto: di ogni partita vince la versione più recente e rosa, eventi e squadre vengono uniti. Prima salvo una copia dei dati di questo telefono.`,
   {back:'sybk',html:`<button class="big cfa ok" data-a="sylink">Unisci</button><button class="big cfc" data-a="synolink">Non collegare</button>`})}
 return ''}
const syRender=()=>{try{render()}catch(e){}};
function syInputs(){const a=document.getElementById('syem'),b=document.getElementById('syco'),c=document.getElementById('sypwd');if(a)SYUI.email=a.value.trim();if(b)SYUI.code=b.value.replace(/\s+/g,'');if(c)SYUI.pw=c.value}
document.addEventListener('input',e=>{const t=e.target;if(t&&t.id==='syem')SYUI.email=t.value;if(t&&t.id==='syco')SYUI.code=t.value;if(t&&t.id==='sypwd')SYUI.pw=t.value});
function syUiSend(){if(SYUI.busy){SHEET={k:SYUI.stage};return}syInputs();const em=SYUI.email.trim();SYUI.err='';
 if(!syEmailOk(em)){SYUI.err='Scrivi un indirizzo email valido.';SHEET={k:SYUI.stage==='syco'?'syco':'syin'};return}
 SYUI.email=em;SYUI.busy=true;SHEET={k:SYUI.stage};
 sySendCode(em).then(()=>{SYUI.busy=false;SYUI.code='';SHEET={k:SYUI.stage='syco'}},e=>{SYUI.busy=false;SYUI.err=e.net?'Senza rete: riprova quando sei online.':'Non riesco a inviare il codice ('+e.msg+').';SHEET={k:SYUI.stage}}).then(syRender)}
function syUiPw(){if(SYUI.busy){SHEET={k:'syin'};return}syInputs();const em=SYUI.email.trim(),pw=SYUI.pw;SYUI.err='';SYUI.stage='syin';
 if(!syEmailOk(em)){SYUI.err='Scrivi un indirizzo email valido.';SHEET={k:'syin'};return}
 if(!pw){SYUI.err='Scrivi la password.';SHEET={k:'syin'};return}
 SYUI.email=em;SYUI.busy=true;SHEET={k:'syin'};
 syLoginPw(em,pw).then(()=>{SYUI.busy=false;SYUI.pw='';SY.expired=false;SHEET=null;cloud='sync';cloudErr='';toast('Accesso eseguito ✓');syRender();return syncNow('full')},
  e=>{SYUI.busy=false;SYUI.pw='';SYUI.err=e.net?'Senza rete: riprova quando sei online.':e.msg==='email o password errate'?'Email o password errate.':e.msg==='account non confermato'?'Account non confermato: su Supabase (Authentication → Users) conferma l\u2019utente.':'Non riesco ad accedere ('+e.msg+').';SHEET={k:'syin'}}).then(syRender)}
function syUiVerify(){if(SYUI.busy){SHEET={k:'syco'};return}syInputs();const c=SYUI.code;SYUI.err='';
 if(!/^\d{6,10}$/.test(c)){SYUI.err='Il codice è di sole cifre (6).';SHEET={k:'syco'};return}
 SYUI.busy=true;SHEET={k:'syco'};
 syVerify(SYUI.email,c).then(()=>{SYUI.busy=false;SYUI.code='';SY.expired=false;SHEET=null;cloud='sync';cloudErr='';toast('Accesso eseguito ✓');syRender();return syncNow('full')},
  e=>{SYUI.busy=false;SYUI.err=e.net?'Senza rete: riprova quando sei online.':e.msg==='codice errato o scaduto'?'Codice errato o scaduto: controlla o chiedine uno nuovo.':'Non riesco a confermare ('+e.msg+').';SHEET={k:'syco'}}).then(syRender)}
function syUiOut(){syLogout();SY.expired=false;SY.ask=null;cloud='off';cloudErr='accedi per attivarlo';toast('Sei uscito: i dati restano sul telefono')}
function syUiLink(){toast('Collego i dati…');syLinkMerge().then(()=>syncNow('full'),e=>{cloud='err';cloudErr=e.msg||'errore'}).then(()=>{toast(cloud==='ok'?'Dati collegati ✓':'Collegamento non riuscito: '+cloudErr);syRender()})}
function syUiNoLink(){SY.ask=null;syLogout();SY.expired=false;cloud='off';cloudErr='accedi per attivarlo';toast('Non collegato: i dati restano sul telefono')}
function syUiRetry(){if(!syOn()){toast('Sincronizzazione online non configurata');return}
 if(!syIn()){SYUI.err='';SYUI.stage='syin';SHEET={k:'syin'};return}
 syncNow('full').then(()=>{toast(cloud==='ok'?'Sincronizzato ✓':'Sincronizzazione non riuscita: '+(cloudErr||'errore'));syRender()})}
/* righe e bottone della card Salvataggio */
const syLines=()=>{if(!syOn())return '';const p=syIn()?syPending().length:0;
 return `<div class="mu mt4">${syIn()?'Account: '+esc(SY.email)+(SY.last?' · ultima sincronizzazione '+archWhen(SY.last):'')+(p?' · '+p+(p===1?' modifica in attesa':' modifiche in attesa'):''):'Online: non hai ancora fatto l’accesso'}</div>`};
const syBtn=()=>syOn()?`<div class="grid g1 mt8"><button data-a="${syIn()?'syout':'syin'}">${syIn()?'Esci dall’account':'☁ Accedi per sincronizzare'}</button></div>`:'';
