/* ---- pannelli dell'archivio (stesso stile dei pannelli di conferma): dati illeggibili, copie automatiche, ripristino ---- */
const archWhen=t=>{const d=new Date(t),p=n=>String(n).padStart(2,'0');return p(d.getDate())+'/'+p(d.getMonth()+1)+'/'+d.getFullYear()+' '+p(d.getHours())+':'+p(d.getMinutes())};
const archKind=k=>k==='current'?'Ultimo salvataggio':k==='avvio'?'Inizio sessione':k==='giorno'?'Copia del giorno':k==='prima-ripristino'?'Prima di un ripristino':k==='prima-import'?'Prima di un’importazione':k==='prima-ripartenza'?'Prima di ricominciare da zero':k==='prima-scelta'?'Dati più recenti non usati':k==='prima-sync'?'Prima di sincronizzare':'Copia di sicurezza';
const archCount=m=>(m.games||0)+(m.games===1?' partita':' partite')+' · '+(m.roster||0)+(m.roster===1?' giocatore':' giocatori');
const cfmSheet=(title,msg,btns)=>`<div class="modal" data-a="${btns.back}"><div class="sheet cfm" data-stop="1" role="alertdialog" aria-modal="true" aria-labelledby="sht" aria-describedby="cfmm"><h3 id="sht">${title}</h3><p class="cm" id="cfmm">${msg}</p>${btns.html}</div></div>`;
function sheetHtml(){const sh=SHEET;if(!sh)return '';
 if(sh.k==='rcv'){const c=RECOVER||{},kb=Math.max(1,Math.round((c.raw||'').length/1024)),o=c.copy;
  return cfmSheet('Dati non leggibili',`L'archivio di questo telefono è danneggiato e non si può leggere. Non l'ho cancellato: ne ho messo da parte una copia (${kb} KB).`+(o?`<br><br>Ho trovato però una copia automatica del <b>${archWhen(o.t)}</b>: ${archCount(o)}.`:''),
   {back:'rcvno',html:(o?`<button class="big cfa ok" data-a="rcvidb">Ripristina la copia automatica</button><button class="big cfc" data-a="rcvnew">Ricomincia da zero</button>`:`<button class="big cfa ok" data-a="rcvnew">Ricomincia da zero</button>`)+`<button class="big cfc" data-a="rcvraw">⬇ Salva copia dei dati illeggibili</button>`})}
 if(sh.k==='rcvi'){const o=ARCH.offer||{};
  return cfmSheet('Ho trovato una copia dei tuoi dati',`Su questo telefono l'archivio è vuoto, ma c'è una copia automatica del <b>${archWhen(o.t)}</b>: ${archCount(o)}.`,
   {back:'rcvno',html:`<button class="big cfa ok" data-a="rcvidb">Ripristina la copia</button><button class="big cfc" data-a="rcvskip">Parti da zero</button>`})}
 if(sh.k==='rcvn'){const o=ARCH.offer||{};
  return cfmSheet('Dati più recenti trovati',`L'ultima volta la memoria del telefono non è riuscita a salvare. Nelle copie automatiche ci sono dati più recenti di quelli che si leggono ora: <b>${archWhen(o.t)}</b>, ${archCount(o)}.`,
   {back:'rcvno',html:`<button class="big cfa ok" data-a="rcvidb">Usa i dati più recenti</button><button class="big cfc" data-a="rcvskip">Tieni quelli del telefono</button>`})}
 if(sh.k.slice(0,2)==='sy')return sySheetHtml(sh);
 if(sh.k==='snaps'){const L=archList();
  const rows=L.map(m=>`<button class="big cfc" data-a="snapq" data-v="${m.id}"><b>${archWhen(m.t)}</b><br><span class="mu fs13">${archKind(m.kind)} · ${archCount(m)}</span></button>`).join('');
  return cfmSheet('Copie automatiche',ARCH.ok?(L.length?'L’app tiene da sola copie dei tuoi dati su questo dispositivo. Tocca una copia per ripristinarla.':'Non c’è ancora nessuna copia: la prima arriva da sola, appena ci sono dati.'):'Le copie automatiche non sono disponibili su questo dispositivo (il browser non lo permette). Usa «⬇ Scarica backup» per avere una copia.',{back:'shx',html:rows+`<button class="big cfc" data-a="shx">Chiudi</button>`})}
 if(sh.k==='snapq'){const m=sh.id==='current'?Object.assign({id:'current',kind:'current'},ARCH.cur||{}):ARCH.snaps.find(s=>s.id===sh.id)||{};
  return cfmSheet('Ripristinare questa copia?',`<b>${archWhen(m.t)}</b> · ${archKind(m.kind)}<br>${archCount(m)}<br><br>I dati di adesso vengono sostituiti. Prima ne salvo una copia, così potrai tornare indietro.`,
   {back:'snaplist',html:`<button class="big cfa ok" data-a="snapgo" data-v="${esc(sh.id)}">Ripristina</button><button class="big cfc" data-a="snaplist">Annulla</button>`})}
 if(sh.k==='imp'){const c=IMP&&IMP.c;if(!c)return '';
  const nuove=c.games.filter(g=>!S.games.some(x=>x.id===g.id)).length,tot=c.dropped||c.fields;
  return cfmSheet('Importare il backup?',`Il file contiene <b>${archCount({games:c.games.length,roster:c.roster.length})}</b>${c.exportedAt?` (salvato il ${archWhen(c.exportedAt)})`:''}. Su questo telefono ci sono ${archCount({games:S.games.length,roster:S.roster.length})}.<br><br><b>Unisci</b> aggiunge solo ciò che manca (${nuove===1?'1 partita nuova':nuove+' partite nuove'}) e lascia il resto com'è.<br><b>Ripristina tutto</b> sostituisce i dati di adesso con quelli del file: prima ne salvo una copia.`+(tot?`<br><br>Ho tolto ${c.dropped?c.dropped+(c.dropped===1?' elemento':' elementi')+' non validi':''}${c.dropped&&c.fields?' e ':''}${c.fields?c.fields+(c.fields===1?' valore non valido':' valori non validi'):''}.`:''),
   {back:'impno',html:`<button class="big cfa ok" data-a="impmerge">Unisci</button><button class="big cfc" data-a="impall">Ripristina tutto</button><button class="big cfc" data-a="impno">Annulla</button>`})}
 return ''}
/* "Ricomincia da zero": si torna a scrivere; il valore illeggibile resta conservato a parte (chiave ult-stats2.corrupt-…) */
function recoverNew(){RECOVER=null;SAVELOCK=false;SHEET=null;S.tab='home';S.gid=null;persistLocal();archResume();toast('Ho ricominciato da zero: i dati illeggibili restano conservati')}
/* chiamata dentro al tocco dell'utente (requisito del foglio di condivisione di iOS) */
function recoverRaw(){if(!RECOVER)return;
 saveFile('frisbee-dati-illeggibili-'+new Date().toISOString().slice(0,10)+'.json',new Blob([RECOVER.raw],{type:'application/json'})).then(r=>toast(r.status==='declined'?'Download annullato':'Copia pronta ✓'),()=>toast('Non sono riuscito a salvare la copia'))}
/* "Parti da zero" (telefono vuoto) o "Tieni quelli del telefono" (dati più recenti nella copia): la copia non si usa ma resta fra le copie
   "di sicurezza", che non scadono con la routine */
function recoverSkip(){const o=ARCH.offer,k=ARCH.offerK;SHEET=null;SAVELOCK=false;
 (o?archLoadJson(o.id).then(j=>j&&archSnapshot(k==='rcvn'?'prima-scelta':'prima-ripartenza',k==='rcvn'?'Dati più recenti non usati':'Prima di ricominciare da zero',j)):Promise.resolve()).catch(()=>{}).then(()=>{archResume();render()});
 toast(k==='rcvn'?'Ho tenuto i dati del telefono: gli altri restano fra le copie automatiche':'Ho ricominciato da zero: la copia resta fra le copie automatiche')}
/* i dati di una copia diventano i dati dell'app */
function adoptState(o){const pf=S.pf;S=Object.assign({roster:[],games:[],events:[],evId:null,gid:null,tab:'home',nf:null},o);S.pf=pf;
 normS();S.tab='home';S.gid=null;S.evId=null;P=null;CFM=null;MENU=null;lsRebuild()}
/* id = 'current' o l'identificativo di una copia. Prima di sostituire i dati di adesso se ne salva una copia. */
async function archRestore(id){const j=await archLoadJson(id);let o;try{o=JSON.parse(j)}catch(e){}
 if(!o||typeof o!=='object'||Array.isArray(o))return false;
 if(!SAVELOCK&&!archEmpty())await archSnapshot('prima-ripristino','Prima di ripristinare una copia',JSON.stringify(S));
 adoptState(o);RECOVER=null;SAVELOCK=false;SHEET=null;save();archResume();return true}
