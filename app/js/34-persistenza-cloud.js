let localOk=null,cloudErr='',cloud='off',DBc=null,syncT=null,syncing=false;const LS={},SENT={};
const cloudTxt=()=>cloud==='ok'?'☁ Salvataggio online attivo'+(localOk===false?' (memoria del telefono non disponibile)':''):cloud==='sync'?'☁ Salvataggio in corso…':cloud==='err'?'⚠ Salvataggio online non riuscito'+(cloudErr?' ('+cloudErr+')':'')+(localOk===false?'':': i dati restano sul telefono'):localOk===false?'⚠ Nessun salvataggio attivo'+(cloudErr?' ('+cloudErr+')':'')+': scarica un backup':'Dati salvati sul telefono'+(cloudErr?' · online non attivo ('+cloudErr+')':'');
const lookCard=()=>{const v=S.glass==null?55:+S.glass;return `<h2>Aspetto</h2><div class="card"><div class="pch"><b>Effetto vetro</b><span class="mu" id="glassv">${glassLbl()}</span></div><input id="glassr" type="range" min="0" max="100" step="1" value="${v}" style="--rv:${v}%" aria-label="Trasparenza dell'effetto vetro"><div class="rlab mu"><span>Più trasparente</span><span>Più colorato</span></div><div class="mu fs12 mt8">Come su iOS 27: regola quanto si vede attraverso la barra in basso, i pulsanti e gli avvisi in vetro. Vale solo su questo dispositivo.</div></div>`};
const saveCard=()=>`<h2>Salvataggio</h2><div class="card"><div class="mu">${cloudTxt()}</div><div class="mu mt4">Memoria del telefono: ${localOk===false?'non disponibile':'attiva'}</div><div class="grid mt12"><button class="pri" data-a="savenow">💾 Salva ora</button><button data-a="retrydb">🔄 Riprova online</button><button data-a="bkdl">⬇ Scarica backup</button><button data-a="impick">⬆ Importa backup / PDF</button></div><p class="mu">Il backup (.json) contiene rosa, eventi e tutte le partite: puoi reimportarlo in qualsiasi momento.</p></div>`;
async function backupDl(){try{const dl=window.claude?await window.claude.use('downloads'):null;if(!dl)return 'Download non disponibile in questa vista';const blob=new Blob([JSON.stringify({v:1,roster:S.roster,events:S.events,teams:S.teams,pf:S.pf,games:S.games.map(g=>Object.assign({},g,{cur:null,sel:[],ov:null}))})],{type:'application/json'});const r=await dl.save({filename:'frisbee-backup-'+new Date().toISOString().slice(0,10)+'.json',data:blob});return r&&r.status==='saved'?'Backup salvato ✓':'Backup pronto ✓'}catch(e){return e&&e.code==='declined'?'Download annullato':'Errore nel backup'}}
const sig=x=>JSON.stringify(Object.assign({},x,{u:0}));
function stamp(){S.games.forEach(g=>{const s=sig(g);if(LS[g.id]!==s){LS[g.id]=s;g.u=Date.now()}});const r=JSON.stringify([S.roster,S.events,S.pf,S.teams]);if(LS._r!==r){LS._r=r;S.ru=Date.now()}}
function schedSync(){if(!DBc)return;cloud='sync';clearTimeout(syncT);syncT=setTimeout(pushAll,800)}
async function pushAll(){
 if(!DBc)return;if(syncing){syncT=setTimeout(pushAll,800);return}
 syncing=true;
 try{
  const r=JSON.stringify({list:S.roster,ev:S.events,tm:S.teams,pf:S.pf,u:S.ru||0});
  if(SENT._r!==r){await DBc.doc('roster').set(JSON.parse(r));SENT._r=r}
  for(const g of S.games.slice()){const j=JSON.stringify(g);if(SENT[g.id]!==j){await DBc.doc('g_'+g.id).set(JSON.parse(j));SENT[g.id]=j}}
  for(const id of (S.dels||[])){if(SENT['d'+id]!==1&&!S.games.some(x=>x.id===id)){await DBc.doc('g_'+id).delete();SENT['d'+id]=1}}
  cloud='ok'
 }catch(e){cloud='err';cloudErr=(e&&(e.code||e.message))||'errore'}
 syncing=false;
 if(!S.gid&&!S.nf&&S.tab==='home'&&!(document.activeElement&&document.activeElement.tagName==='INPUT'))renderKeep();
}
async function initDb(){
 try{
  cloudErr='';if(!window.claude){cloudErr='servizio non disponibile';return}
  const [db,us]=await Promise.all([window.claude.use('db'),window.claude.use('user')]);
  if(!db||!us){cloudErr='accedi a Claude e accetta il permesso';return}
  const id=await us.id();if(!id){cloudErr='utente non riconosciuto';return}
  const col=db.collection('data/users/'+id);
  const q=await col.get();
  q.docs.forEach(d=>{const x=d.data();if(!x)return;
   if(d.id==='roster'){if((x.u||0)>(S.ru||0)){S.roster=JSON.parse(JSON.stringify(x.list||[]));S.events=JSON.parse(JSON.stringify(x.ev||S.events||[]));S.teams=JSON.parse(JSON.stringify(x.tm||S.teams||[]));S.ru=x.u}}
   else if(d.id.indexOf('g_')===0){const gid=d.id.slice(2);if((S.dels||[]).includes(gid))return;const g=JSON.parse(JSON.stringify(x)),l=S.games.find(y=>y.id===gid);
    if(!l){S.games.push(g);SENT[gid]=JSON.stringify(g)}else if((g.u||0)>(l.u||0)){S.games[S.games.indexOf(l)]=g;SENT[gid]=JSON.stringify(g)}}});
  normS();const ts=g=>parseInt(String(g.id).replace(/\D/g,'').slice(0,13))||0;S.games.sort((a,b)=>ts(b)-ts(a));
  S.games.forEach(g=>{LS[g.id]=sig(g)});LS._r=JSON.stringify([S.roster,S.events,S.pf,S.teams]);
  DBc=col;cloud='sync';if(fixNums()+fixTies())save();
  try{localStorage.setItem('ult-stats2',JSON.stringify(S))}catch(e){}
  renderKeep();await pushAll();
 }catch(e){cloud='off';cloudErr=(e&&(e.code||e.message))||'errore'}
}
const b64e=s=>{const b=new TextEncoder().encode(s);let r='';for(let i=0;i<b.length;i+=8192)r+=String.fromCharCode.apply(null,b.subarray(i,i+8192));return btoa(r)};
async function readPdf(f){
 if(/\.json$/i.test(f.name)||f.type==='application/json'){const o=JSON.parse(await f.text());
  (o.roster||[]).forEach(r=>{if(r&&r.id&&!S.roster.some(x=>x.id===r.id))S.roster.push(r)});
  (o.events||[]).forEach(e=>{if(e&&e.id&&!S.events.some(x=>x.id===e.id))S.events.push(e)});
  (o.teams||[]).forEach(t=>{if(t&&t.id&&Array.isArray(t.mem)&&!S.teams.some(x=>x.id===t.id))S.teams.push(Object.assign({nums:{}},t))});
  const gs=(o.games||[]).filter(g=>g&&g.id&&Array.isArray(g.points)&&Array.isArray(g.roster));if(!gs.length)throw new Error('nodata');
  return gs.map(g=>Object.assign({},g,{cur:null,sel:[],ov:null,tos:g.tos||[],tmax:g.tmax==null?2:Math.min(2,g.tmax)}))}
 const b=new Uint8Array(await f.arrayBuffer());let s='';
 for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode.apply(null,b.subarray(i,i+8192));
 const m=s.match(/FRISBEESTATS1:([A-Za-z0-9+\/=]+)/);if(!m)throw new Error('nodata');
 const o=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1]),c=>c.charCodeAt(0))));
 const gs=(o.games||[]).filter(g=>g&&g.id&&Array.isArray(g.points)&&Array.isArray(g.roster));
 if(!gs.length)throw new Error('nodata');
 return gs.map(g=>Object.assign({},g,{cur:null,sel:[],ov:null,tos:g.tos||[],tmax:g.tmax==null?2:Math.min(2,g.tmax)}));
}
document.getElementById('pdfin').addEventListener('change',async e=>{
 const fs=[...e.target.files];e.target.value='';let add=0,dup=0,bad=0;
 for(const f of fs){try{const gs=await readPdf(f);gs.forEach(g=>{if(S.games.some(x=>x.id===g.id))dup++;else{S.dels=(S.dels||[]).filter(x=>x!==g.id);if(g.evo&&!S.events.some(e=>e.id===g.evo.id))S.events.push(g.evo);delete g.evo;S.games.unshift(g);add++}})}catch(err){bad++}}
 S.tab='home';S.gid=null;normS();fixNums();fixTies();save();render();
 let m;
 if(add)m='Importate '+add+(add===1?' partita':' partite')+(dup?' ('+dup+' già presenti)':'')+(bad?' · '+bad+' PDF non validi':'');
 else if(dup)m='Partite già presenti: nessuna importata.';
 else m='PDF non valido: servono i PDF scaricati da questa app (dopo questo aggiornamento).';
 toast(m);
});
S.games.forEach(g=>{LS[g.id]=sig(g)});LS._r=JSON.stringify([S.roster,S.events,S.pf,S.teams]);
