let localOk=null,cloudErr='',cloud='off';const LS={};
const cloudTxt=()=>cloud==='ok'?'☁ Salvataggio online attivo'+(localOk===false?' (memoria del telefono non disponibile)':''):cloud==='sync'?'☁ Salvataggio in corso…':cloud==='err'?'⚠ Salvataggio online non riuscito'+(cloudErr?' ('+cloudErr+')':'')+(localOk===false?'':': i dati restano sul telefono'):localOk===false?'⚠ Nessun salvataggio attivo'+(cloudErr?' ('+cloudErr+')':'')+': scarica un backup':'Dati salvati sul telefono'+(cloudErr?' · online non attivo ('+cloudErr+')':'');
const lookCard=()=>{const v=S.glass==null?55:+S.glass;return `<h2>Aspetto</h2><div class="card"><div class="pch"><b>Effetto vetro</b><span class="mu" id="glassv">${glassLbl()}</span></div><input id="glassr" type="range" min="0" max="100" step="1" value="${v}" style="--rv:${v}%" aria-label="Trasparenza dell'effetto vetro"><div class="rlab mu"><span>Più trasparente</span><span>Più colorato</span></div><div class="mu fs12 mt8">Come su iOS 27: regola quanto si vede attraverso la barra in basso, i pulsanti e gli avvisi in vetro. Vale solo su questo dispositivo.</div></div>`};
const saveCard=()=>`<h2>Salvataggio</h2><div class="card"><div class="mu">${cloudTxt()}</div><div class="mu mt4">Memoria del telefono: ${localOk===false?'non disponibile':'attiva'}</div><div class="grid mt12"><button class="pri" data-a="savenow">💾 Salva ora</button><button data-a="retrydb">🔄 Riprova online</button><button data-a="bkdl">⬇ Scarica backup</button><button data-a="impick">⬆ Importa backup / PDF</button></div><div class="grid g1 mt8"><button data-a="snaplist">🕘 Copie automatiche</button></div><p class="mu">Il backup (.json) contiene rosa, eventi e tutte le partite: puoi reimportarlo in qualsiasi momento.</p></div>`;
async function backupDl(){try{const blob=new Blob([JSON.stringify({v:1,roster:S.roster,events:S.events,teams:S.teams,pf:S.pf,games:S.games.map(g=>Object.assign({},g,{cur:null,sel:[],ov:null}))})],{type:'application/json'});const r=await saveFile('frisbee-backup-'+new Date().toISOString().slice(0,10)+'.json',blob);return r.status==='declined'?'Download annullato':'Backup pronto ✓'}catch(e){return 'Errore nel backup'}}
const sig=x=>JSON.stringify(Object.assign({},x,{u:0}));
function stamp(){S.games.forEach(g=>{const s=sig(g);if(LS[g.id]!==s){LS[g.id]=s;g.u=Date.now()}});const r=JSON.stringify([S.roster,S.events,S.pf,S.teams]);if(LS._r!==r){LS._r=r;S.ru=Date.now()}}
/* Sincronizzazione online: non ancora disponibile (Fase 6). Fino ad allora l'app salva solo sul dispositivo.
   schedSync() è il punto di aggancio: viene chiamata a ogni salvataggio. */
function schedSync(){}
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
/* firme di partite e rosa: servono a capire cosa è cambiato a ogni salvataggio. Si rifanno quando i dati vengono sostituiti (ripristino di una copia). */
function lsRebuild(){Object.keys(LS).forEach(k=>delete LS[k]);S.games.forEach(g=>{LS[g.id]=sig(g)});LS._r=JSON.stringify([S.roster,S.events,S.pf,S.teams])}
lsRebuild();
