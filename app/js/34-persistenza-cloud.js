let localOk=null,cloudErr='',cloud='off';const LS={};
const cloudTxt=()=>cloud==='ok'?'☁ Salvataggio online attivo'+(localOk===false?' (memoria del telefono non disponibile)':''):cloud==='sync'?'☁ Salvataggio in corso…':cloud==='err'?'⚠ Salvataggio online non riuscito'+(cloudErr?' ('+cloudErr+')':'')+(localOk===false?'':': i dati restano sul telefono'):localOk===false?'⚠ Nessun salvataggio attivo'+(cloudErr?' ('+cloudErr+')':'')+': scarica un backup':'Dati salvati sul telefono'+(cloudErr?' · online non attivo ('+cloudErr+')':'');
const lookCard=()=>{const v=S.glass==null?55:+S.glass;return `<h2>Aspetto</h2><div class="card"><div class="pch"><b>Effetto vetro</b><span class="mu" id="glassv">${glassLbl()}</span></div><input id="glassr" type="range" min="0" max="100" step="1" value="${v}" style="--rv:${v}%" aria-label="Trasparenza dell'effetto vetro"><div class="rlab mu"><span>Più trasparente</span><span>Più colorato</span></div><div class="mu fs12 mt8">Come su iOS 27: regola quanto si vede attraverso la barra in basso, i pulsanti e gli avvisi in vetro. Vale solo su questo dispositivo.</div></div>`};
const fmtBytes=n=>n<1e6?Math.max(1,Math.round(n/1e3))+' KB':(n/1e6).toFixed(1).replace('.',',')+' MB';
const copTxt=()=>ARCH.ok?'Copie automatiche: '+(ARCH.snaps.length+(ARCH.cur?1:0))+(STOR.usage?' · spazio usato '+fmtBytes(STOR.usage):''):'Copie automatiche: non disponibili';
const bkTxt=()=>META.lb?'Ultimo backup: '+archWhen(META.lb):'Ultimo backup: mai';
const saveCard=()=>`<h2>Salvataggio</h2><div class="card"><div class="mu">${cloudTxt()}</div><div class="mu mt4">Memoria del telefono: ${localOk===false?'non disponibile':'attiva'+(STOR.persisted?' · protetta':'')}</div><div class="mu mt4">${copTxt()}</div><div class="mu mt4">${bkTxt()}</div><div class="grid mt12"><button class="pri" data-a="savenow">💾 Salva ora</button><button data-a="retrydb">🔄 Riprova online</button><button data-a="bkdl">⬇ Scarica backup</button><button data-a="impick">⬆ Importa backup / PDF</button></div><div class="grid g1 mt8"><button data-a="snaplist">🕘 Copie automatiche</button></div><p class="mu">Il backup (.json) contiene rosa, eventi e tutte le partite: puoi reimportarlo in qualsiasi momento.</p></div>`;
const sig=x=>JSON.stringify(Object.assign({},x,{u:0}));
function stamp(){S.games.forEach(g=>{const s=sig(g);if(LS[g.id]!==s){LS[g.id]=s;g.u=Date.now()}});const r=JSON.stringify([S.roster,S.events,S.pf,S.teams]);if(LS._r!==r){LS._r=r;S.ru=Date.now()}}
/* Sincronizzazione online: non ancora disponibile (Fase 6). Fino ad allora l'app salva solo sul dispositivo.
   schedSync() è il punto di aggancio: viene chiamata a ogni salvataggio. */
function schedSync(){}
const b64e=s=>{const b=new TextEncoder().encode(s);let r='';for(let i=0;i<b.length;i+=8192)r+=String.fromCharCode.apply(null,b.subarray(i,i+8192));return btoa(r)};
/* firme di partite e rosa: servono a capire cosa è cambiato a ogni salvataggio. Si rifanno quando i dati vengono sostituiti (ripristino di una copia). */
function lsRebuild(){Object.keys(LS).forEach(k=>delete LS[k]);S.games.forEach(g=>{LS[g.id]=sig(g)});LS._r=JSON.stringify([S.roster,S.events,S.pf,S.teams])}
lsRebuild();
