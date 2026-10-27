import {S, SYS} from './00a-stato.js';
import {esc} from './01-util.js';
import {META, SPACEWARN, spacePct} from './02a-archivio-base.js';
import {ARCH, archList, STOR} from './02b-archivio-copie.js';
import {glassLbl} from './04-tema.js';
import {archWhen} from './36a-archivio-pannelli.js';
import {syNextU} from './34b-sync-rete.js';
import {syBtn, syLines} from './36b-sync-pannelli.js';
import {swRow} from './26-filtri.js';
import {CHEV, svgI} from './30-icone-navigazione.js';
const LS={};
const cloudTxt=()=>SYS.cloud==='ok'?'☁ Salvataggio online attivo'+(SYS.localOk===false?' (memoria del telefono non disponibile)':''):SYS.cloud==='sync'?'☁ Salvataggio in corso…':SYS.cloud==='err'?'⚠ Salvataggio online non riuscito'+(SYS.cloudErr?' ('+SYS.cloudErr+')':'')+(SYS.localOk===false?'':': i dati restano sul telefono'):SYS.localOk===false?'⚠ Nessun salvataggio attivo'+(SYS.cloudErr?' ('+SYS.cloudErr+')':'')+': scarica un backup':'Dati salvati sul telefono'+(SYS.cloudErr?' · online non attivo ('+SYS.cloudErr+')':'');
/* modalità campo: due scelte indipendenti (S.fxr, S.hic), solo su questo dispositivo */
const fieldCard=()=>`<div class="card"><b>Modalità campo</b><div class="mu fs13 mt4">Per giocare all\u2019aperto, sotto il sole. Solo su questo dispositivo.</div><div class="swl">${swRow('Trasparenze e animazioni ridotte','Niente sfocature né vetro: superfici piene, nessuna animazione.',!!S.fxr,'fld','fx:'+(S.fxr?0:1))}${swRow('Contrasto alto','Testo nero su bianco (o bianco su nero), bordi netti, pulsanti più grandi.',!!S.hic,'fld','hc:'+(S.hic?0:1))}</div></div>`;
export const lookCard=()=>{const v=S.glass==null?55:+S.glass;return `<h2>Aspetto</h2><div class="card"><div class="pch"><b>Effetto vetro</b><span class="mu" id="glassv">${glassLbl()}</span></div><input id="glassr" type="range" min="0" max="100" step="1" value="${v}" style="--rv:${v}%" aria-label="Trasparenza dell'effetto vetro"><div class="rlab mu"><span>Più trasparente</span><span>Più colorato</span></div><div class="mu fs12 mt8">Quanto si vede attraverso barra, pulsanti e avvisi in vetro.</div></div>${fieldCard()}`};
const fmtBytes=n=>n<1e6?Math.max(1,Math.round(n/1e3))+' KB':(n/1e6).toFixed(1).replace('.',',')+' MB';
const copTxt=()=>ARCH.ok?archList().length+(STOR.usage?' · '+fmtBytes(STOR.usage):''):'non disponibili';
const bkTxt=()=>META.lb?archWhen(META.lb):'mai';
export const spaceNote=()=>spacePct()>=SPACEWARN?`<div class="card spw" role="status"><b>⚠ Archivio pieno al ${spacePct()} %</b><div class="mu mt4">Scarica un backup ed elimina le partite delle stagioni vecchie: le ritrovi con «Importa» quando servono.</div><button class="big mt8" data-a="bkdl">⬇ Scarica backup</button></div>`:'';
const kvr=(k,v)=>`<div class="kvr"><span>${k}</span><span>${v}</span></div>`;   /* riga etichetta · valore, come nelle Impostazioni di iOS */
const sRow=(a,ic,t,sub)=>`<div class="li" data-a="${a}" role="button" tabindex="0"><span class="ico">${svgI(ic)}</span><div class="lic"><b>${t}</b><span class="mu">${sub}</span></div><span class="lir mu">${CHEV}</span></div>`;
export const saveCard=()=>`<h2>Salvataggio</h2><div class="card"><div class="sst">${cloudTxt()}</div><div class="kvl">${kvr('Memoria del telefono',SYS.localOk===false?'non disponibile':'attiva'+(STOR.persisted?' · protetta':''))}${kvr('Ultimo backup',bkTxt())}</div>${spaceNote()}${syLines()}<div class="grid mt12"><button class="pri" data-a="savenow">💾 Salva ora</button><button data-a="retrydb">🔄 Riprova online</button></div><div class="lst">${sRow('bkdl','down','Scarica backup','Un file .json con tutti i dati, da reimportare quando vuoi')}${sRow('impick','up','Importa backup / PDF','Ripristina da un backup o da un PDF di partita')}${sRow('snaplist','hist','Copie automatiche',copTxt())}</div>${syBtn()}${SYS.APPVER?`<div class="mu fs12">Versione dell\u2019app: ${SYS.BUILD?esc(SYS.BUILD)+' · ':''}${esc(SYS.APPVER)}</div>`:''}</div>`;
const sig=x=>JSON.stringify(Object.assign({},x,{u:0}));
/* a ogni modifica la partita (o la rosa) riceve una versione nuova, sempre più alta della precedente e di quella online già nota (syNextU in 34b) */
export function stamp(){S.games.forEach(g=>{const s=sig(g);if(LS[g.id]!==s){LS[g.id]=s;g.u=syNextU(g.u,'g_'+g.id)}});const r=JSON.stringify([S.roster,S.events,S.teams]);if(LS._r!==r){LS._r=r;S.ru=syNextU(S.ru,'roster')}}
/* La sincronizzazione online è in 34b-sync-rete.js e 34c-sync-motore.js (schedSync() viene chiamata a ogni salvataggio). */
export const b64e=s=>{const b=new TextEncoder().encode(s);let r='';for(let i=0;i<b.length;i+=8192)r+=String.fromCharCode.apply(null,b.subarray(i,i+8192));return btoa(r)};
/* firme di partite e rosa: servono a capire cosa è cambiato a ogni salvataggio. Si rifanno quando i dati vengono sostituiti (ripristino di una copia). */
export function lsRebuild(){Object.keys(LS).forEach(k=>delete LS[k]);S.games.forEach(g=>{LS[g.id]=sig(g)});LS._r=JSON.stringify([S.roster,S.events,S.teams])}

/* istruzioni di avvio di questo file: eseguite da js/main.js dopo il caricamento di tutti i moduli, nell'ordine degli script originali */
export function init34(){
lsRebuild();
}
