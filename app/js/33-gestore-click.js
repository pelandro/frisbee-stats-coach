import {S, SYS, UI} from './00a-stato.js';
import {SHEETKEEP} from './02a-archivio-base.js';
import {ARCH, archResume} from './02b-archivio-copie.js';
import {svSaveNow} from './34-persistenza-cloud.js';
import {updCheck, updGo} from './41-pwa.js';
import {applyTm, dupMsg, rosDup, tattr, TM, tnum} from './03-stato-dati.js';
import {fmt, G, last, locked, nm, npSet, poss, save, toOpen} from './05-helper-partita.js';
import {trkSideStart, trkToP} from './05a-avanzata-stato.js';
import {capSet, endCheck, endWhy, halfSet, lastTmo, pick, score, selType, undoPrev, undoStep} from './06-regole-partita.js';
import {applyEv, defDay, evTarget, goalShort, livG, undoShort} from './08-vista-home.js';
import {textExport} from './12-vista-statistiche.js';
import {edmInert, menuClose, menuToggle, swClose, swToggle} from './14-scorrimento-menu.js';
import {cfmRun, mkCfm} from './15-conferme-selettori.js';
import {pointLine} from './16-aggregati-linee.js';
import {GRP, onlyEv} from './19-vista-generali.js';
import {toast, toastHide} from './21-avvisi.js';
import {copyRep, pdfDownload} from './22-esporta-pdf.js';
import {effMaj, genFull, gOf, isMx, majLocked, mxOk, needN} from './24-regole-mixed.js';
import {linesAct} from './28a-linee-salvate.js';
import {DRAFT, OPEN} from './26-filtri.js';
import {fixNums, tmoH, tmoWhy} from './29-regole-varie.js';
import {goSec} from './30-icone-navigazione.js';
import {fxAfter, fxN, preTap, RM} from './31-effetti.js';
import {render, shakeEl} from './32-render.js';
import {backupDl, impApply} from './34a-backup-importa.js';
import {SYUI} from './34b-sync-rete.js';
import {skey, tbSet} from './35-vista-tabella-giocatori.js';
import {fillAct} from './36c-completa.js';
import {recapOpen} from './25-vista-recap.js';
import {archRestore, archWhen, rawGuard, recoverNew, recoverRaw, recoverSkip} from './36a-archivio-pannelli.js';
import {syUiConf, syUiLink, syUiNew, syUiNoLink, syUiOut, syUiPw, syUiRemove, syUiRemoveAsk, syUiRes, syUiResAll, syUiRetry, syUiSwitch} from './36b-sync-pannelli.js';
import {DAY_MAX, fmtFldStd, fmtSpec, fmtSwitch, fmtTmax, fmtTweak, tmoStep} from './01a-formati.js';
import {TRK_RV} from './27a-avanzata-modello.js';
import {trkAct, trkAfter, trkSnap} from './33b-avanzata-azioni.js';
import {anAct} from './33c-analisi-azioni.js';
import {cfAct} from './19a-confronto.js';
import {shareCard} from './20a-immagine.js';
import {tmcAct, tmcStart, tmcStop, tmcTick} from './28b-conto-timeout.js';
import {act2, editPicker} from './38-azioni-modifica.js';


/* «Annulla»: toglie l'ultima azione e per qualche secondo offre di rimetterla */
function undoTap(g){const s=undoStep(g,UI.REDO&&undoPrev(g,{prev:UI.REDO}));UI.REDO=s;if(s.m)redoToast(g,s.m,s)}
function redoToast(g,m,s){toast(m,{label:'Ripristina',undo:()=>{const e=s.redo();if(e)return e;const p=undoPrev(g,s);UI.REDO=p;if(!p)return 'Ripristinato';redoToast(g,'Ripristinato: '+undoShort(g),p);return null}})}
/* una meta appena chiusa: che cosa è stato registrato, con il tasto per rimediare subito (goal → si riscelgono marcatore e assist; meta subita → si toglie) */
function pointToast(g){const pi=g.points.length-1,p=g.points[pi],e=last(p),[u,t]=score(g),id=g.id,same=()=>S.gid===id&&!g.tend&&g.points.length===pi+1&&last(g.points[pi])===e&&!g.cur;
 const gone='Nel frattempo la partita è cambiata: usa «Modifica ultima meta»';
 if(e.t==='them')toast('Meta subita · '+u+'–'+t,{label:'Annulla',undo:()=>{if(!same())return gone;undoTap(g);return null}});
 else toast(goalShort(e)+' · '+u+'–'+t,{label:'Correggi',undo:()=>{if(!same())return gone;UI.P=editPicker(e,pi,p.events.length-1);return null}})}

/* turnover registrato con il solo nome: il tipo si aggiunge adesso con due tocchi, oppure più tardi con ✏ */
function typeToast(g){const c=g.cur,i=c.events.length-1,e=c.events[i];toast('Turnover '+nm(e.p)+' registrato',{label:'Aggiungi il tipo',undo:()=>{if(g.cur!==c||c.events[i]!==e||S.gid!==g.id)return 'Usa «Modifica» per aggiungere il tipo';UI.P={k:'to2',p:e.p,tw:e.loc||'',ed:{pi:g.points.length,ei:i}};return null}})}

/* istruzioni di avvio di questo file: eseguite da js/main.js dopo il caricamento di tutti i moduli, nell'ordine degli script originali */
export function init33(){
document.addEventListener('click',ev=>{
 if(ev.target.closest('[data-stop]')&&!ev.target.closest('button'))return;
 const b=ev.target.closest('[data-a]');if(!b)return;
 if(b.dataset.ne&&UI.EDM)return;   /* data-ne: tocco che vale solo fuori da «Modifica» (la riga di un giocatore in Squadra apre la sua scheda) */
 if(ev.isTrusted&&performance.now()<UI.LOCKT)return;
 if(b.classList.contains('off')){shakeEl(b);if(b.dataset.why)toast(b.dataset.why,{why:true});return}
 if(b.dataset.a==='tundo'){const f=UI.TOASTUNDO;UI.TOASTUNDO=null;toastHide();if(f){const r=f();save();render();if(r!==null)toast(r||'Ripristinato')}return}
 if(b.dataset.a==='swo'){swToggle(b.dataset.v);return}
 if(b.dataset.a==='go'){goSec(b.dataset.v);return}
 if(b.dataset.a==='edm'){UI.EDM=!UI.EDM;document.body.classList.toggle('edm',UI.EDM);edmInert();document.querySelectorAll('#app [data-a=edm],#nb [data-a=edm]').forEach(x=>{x.textContent=UI.EDM?'Fine':'Modifica'});if(!UI.EDM)swClose();return}
 if(b.dataset.a==='menu'){UI.LASTB={a:'menu',v:b.dataset.v};menuToggle(b,b.dataset.v);return}
 if((UI.LPD||performance.now()<UI.LPX)&&(b.dataset.a==='mclose'||b.closest('.gc,#ctxm')))return;
 const mnuId=UI.MENU&&b.closest('#ctxm')?UI.MENU.id:null;
 if(UI.MENU){menuClose();if(b.dataset.a==='mclose')return}
 if(UI.SWP&&!b.closest('.swpa')){const o=document.querySelector('#app .swp.opn');if(o){swClose();if(o.contains(b))return}else UI.SWP=null}
 UI.SWP=null;
 const k0=skey();
 const a=b.dataset.a,v=b.dataset.v,g=S.gid?G():null,st0=g?(g.cur?1:0)+'|'+g.points.length:null;
 const fx0=fxN(g),nev=g&&g.cur?g.cur.events.length:0;
 preTap(b);
 UI.NAV=['opg','evo','newg','pl','ed','nfc'].includes(a)?'push':['back','evx','nfx','plx','edx'].includes(a)?'pop':a==='tab'&&v!==S.tab?'fade':null;if(a==='tab'&&v===S.tab)UI.NAVSM=true;
 if(UI.P&&!['pick','popt','close','mku','mkd','flv','fln'].includes(a))UI.P=null;
 if(UI.SHEET&&!SHEETKEEP.includes(a))UI.SHEET=null;
 if(S.nf){const i=document.getElementById('nn');if(i)S.nf.name=i.value;}
 if(['tab','back','opg','evo','evx','newg','nfx','nfc','pl','plx','tmsel','tmnew','tmdel','tmrm','tmadd'].includes(a))Object.keys(DRAFT).forEach(k=>delete DRAFT[k]);
 const C0=UI.CFM;UI.CFM=null;if(mnuId)UI.LASTB={a:'menu',v:mnuId};else if(!b.closest('.modal'))UI.LASTB={a,v,i:b.dataset.i};let scrt=null;if(['tab','back','opg','ed','edx','pl','plx','evo','evx','newg','nfx','nfc'].includes(a))UI.EDM=false;
 if(a!=='tog')UI.msg='';
 const tsn=trkSnap(g);
 if(['cat','tf','selall','selnone','exct','exev','fclr'].includes(a)||(a==='tab'&&v!=='all'))UI.GSEL=null;   /* la scelta di un evento o avversario vale solo in Generali e solo finché non se ne fa un'altra */
 if(a==='tab'){S.tab=v;UI.P=null;UI.cpy='';if(!S.gid)UI.BK=null}
 else if(a==='back'){S.gid=null;S.tab=UI.BK||'home';UI.BK=null;UI.P=null;UI.cpy=''}
 else if(a==='add'){const n=((document.getElementById('np')||{}).value||'').trim(),nu=((document.getElementById('npn')||{}).value||'').trim();if(n){{const q={id:'p'+Date.now()+Math.floor(Math.random()*999),name:n,num:nu===''?null:+nu,role:UI.NR,line:UI.NL,gen:UI.NG};S.roster.push(q);const T=TM(S.tm);if(T){T.mem.push(q.id);if(nu!=='')T.nums[q.id]=+nu}const dm=nu===''?'':dupMsg(rosDup().filter(([k])=>+k===+nu));if(dm)setTimeout(()=>toast(dm),0)}UI.NR=null;UI.NL=null;UI.NG=null;delete DRAFT.np;delete DRAFT.npn}else toast('Scrivi prima il nome del giocatore')}
 else if(a==='tsort'){UI.TSORT=v}
 else if(a.charAt(0)==='l'&&['lnnew','lned','lntog','lndel','lnuse','lnsave'].includes(a))linesAct(a,v,g);
 else if(a==='tmsel'){S.tm=v||null}
 else if(a==='tmnew'){const t={id:'t'+Date.now(),name:'Squadra '+(S.teams.length+1),cat:'O',mode:null,mem:[],nums:{},ov:{}};S.teams.push(t);S.tm=t.id}
 else if(a==='tmcat'){const t=TM(S.tm);if(t)t.cat=v}
 else if(a==='tmmode'){const t=TM(S.tm);if(t)t.mode=t.mode===v?null:v}
 else if(a==='tmdel'){const t=TM(S.tm);if(t)UI.CFM=mkCfm('tmdel',t.id)}
 else if(a==='tmadd'){const t=TM(S.tm);if(t){(v==='*'?S.roster.map(p=>p.id):[v]).forEach(i=>{if(!t.mem.includes(i))t.mem.push(i)})}}
 else if(a==='tmrm'){const t=TM(S.tm);if(t&&t.mem.includes(v)){const ix=t.mem.indexOf(v),hn=Object.prototype.hasOwnProperty.call(t.nums,v),nn=t.nums[v],ho=t.ov&&t.ov[v],q=S.roster.find(x=>x.id===v);t.mem=t.mem.filter(i=>i!==v);delete t.nums[v];if(t.ov)delete t.ov[v];toast(String(q?q.name:'Giocatore').replace(/^#\S+\s/,'')+' tolto da '+t.name,{undo:()=>{if(!t.mem.includes(v)){t.mem.splice(Math.min(ix,t.mem.length),0,v);if(hn)t.nums[v]=nn;if(ho){t.ov=t.ov||{};t.ov[v]=ho}}}})}}
 else if(a==='nrole'||a==='nline'||a==='ngen'){if(a==='nrole')UI.NR=UI.NR===v?null:v;else if(a==='nline')UI.NL=UI.NL===v?null:v;else UI.NG=UI.NG===v?null:v}
 else if(a==='prole'||a==='pline'||a==='pgen'){const q=S.roster.find(x=>x.id===v);if(q){const f=a==='prole'?'role':a==='pline'?'line':'gen',r=b.dataset.r,T=TM(S.tm);
  if(T&&f!=='gen'){   /* dentro una squadra ruolo e linea cambiano solo per quella squadra (il genere resta uguale per tutti) */
   const nv=tattr(T,q,f)===r?null:r,def=q[f]||null;T.ov=T.ov||{};const o=T.ov[q.id]=T.ov[q.id]||{};
   if(nv===def)delete o[f];else o[f]=nv===null?'':nv;if(!Object.keys(o).length)delete T.ov[q.id];
   S.games.forEach(g=>{if(g.team===T.id)g.roster.forEach(z=>{if(z.id===q.id)z[f]=nv})})}
  else{q[f]=q[f]===r?null:r;S.games.forEach(g=>g.roster.forEach(z=>{if(z.id===q.id)z[f]=f==='gen'?q.gen||null:tattr(TM(g.team),q,f)}))}}}
 else if(a==='del'){if(S.roster.some(p=>p.id===v))UI.CFM=mkCfm('del',v)}
 else if(a==='open'){OPEN[v]=!OPEN[v];if(OPEN[v])UI.OPA=v;else if(v==='evnew'){UI.EVF={cat:null,mode:null,tmax:null,team:null};delete DRAFT.en}}
 else if(a==='newg'){const lg=S.games.slice().sort((x,y)=>x.id<y.id?1:-1).find(x=>x.mode)||{},lm=lg.mode||null;S.nf={name:'',cat:'O',first:null,mode:lm,tmax:lm==='custom'&&lg.tmax!=null?lg.tmax:fmtTmax(lm),team:null,ev:S.evId||null,day:S.evId?defDay(S.evId):1,sel:S.roster.map(p=>p.id)};if(lm==='custom'){S.nf.n=lg.maxp||5;S.nf.cap=lg.cap0||lg.cap||13;S.nf.fld=Object.assign({},fmtSpec(lg).fld);if(lg.cont)S.nf.cont=1}{const e0=S.events.find(e=>e.id===S.evId);if(e0&&e0.team&&TM(e0.team)){S.nf.team=e0.team;applyTm(S.nf,TM(e0.team))}applyEv(S.nf,e0)}OPEN.nfo=!S.nf.mode}
 else if(a==='per'){UI.PER=v}
 else if(a==='ctx'){UI.CTX=v}
 else if(a==='savenote'){const el=document.getElementById('gnote');if(g&&el){g.notes=el.value;toast('Note salvate ✓')}}
 else if(a==='selopen'){UI.SELOPEN=!UI.SELOPEN;if(UI.SELOPEN)UI.OPA='selopen'}
 else if(a==='cat'){S.cat=v;UI.GEN='all';S.tf=null}
 else if(a==='tf'){S.tf=v||null}
 else if(a==='gen'){UI.GEN=v}
 else if(a==='selall'){S.exc=[]}
 else if(a==='selnone'){S.exc=S.games.map(g=>g.id)}
 else if(a==='exct'){const e=S.exc||[];S.exc=e.includes(v)?e.filter(x=>x!==v):e.concat([v])}
 else if(a==='exev'){S.exc=onlyEv(v)?[]:S.games.filter(g=>g.ev!==v).map(g=>g.id)}   /* ritoccando l'evento scelto si torna a tutte le partite */
 else if(a==='fld'){const[fk,fv]=v.split(':');if(fk==='fx')S.fxr=fv==='1';else if(fk==='wk')S.nwk=fv!=='1';else if(fk==='tz')S.tz=fv==='1'?1:fv==='2'?2:0;else S.hic=fv==='1'}
 else if(a==='fldm'){UI.SHEET={k:'fldm'}}
 else if(a==='lv'){if(UI.LV!==v){UI.LV=v;UI.MOREGO='lvtop'}}
 else if(a==='lvs'||a==='lvg'||a==='lvm'){const f={lvs:'LVS',lvg:'LVG',lvm:'LVM'}[a],L=b.parentNode&&b.parentNode.children?[...b.parentNode.children]:[],on=L.findIndex(x=>x.classList.contains('on'));UI.LVDIR=L.indexOf(b)<on?-1:1;UI[f]=v;UI.MOREGO='lvtop'}
 else if(a==='tbc')tbSet(v)
 else if(a==='ldr'){tbSet('p');UI.SORT={k:v,d:-1};UI.LV='g';UI.LVG='ta';UI.MOREGO='lvtop'}   /* più giocatori a pari merito: la tabella ordinata per quella voce */
 else if(a==='mf')UI.MF=v
 else if(a==='mop'){if(g){const i=+v,o=g.tend||S.tab==='stats'?recapOpen(g,null):recapOpen(g,g.points.length-1);UI.MO={n:g.points.length,i:o===i?null:i}}}
 else if(a==='fclr'){UI.PER='all';UI.CTX='all';UI.GEN='all'}
 else if(a==='grp'){const r=GRP[+v],o=UI.GSEL;UI.GSEL=!r||(o&&o.ids.join()===r.ids.join())?null:r}
 else if(a==='conall'){if(UI.CONALL)UI.MOREGO='conh';else UI.XPD='con';UI.CONALL=!UI.CONALL}
 else if(a==='lnall'){if(UI.LNALL)UI.MOREGO='lnh';else UI.XPD='ln';UI.LNALL=!UI.LNALL}
 else if(a==='lnv'){UI.LNV=v;UI.LNALL=false}
 else if(a==='fixnums'){const n=fixNums();toast(n?(n===1?'1 nome sistemato ✓':n+' nomi sistemati ✓'):'Nessun nome da sistemare')}
 else if(a==='savenow'||a==='svretry'){const m=svSaveNow();if(m)toast(m)}   /* il successo si dichiara solo dopo aver riletto il testo salvato */
 else if(a==='svd'){UI.SHEET={k:'svd'}}
 else if(a==='updchk'){updCheck().then(r=>toast(r==='ready'?'Versione nuova pronta: ricarica l’app quando vuoi':r==='none'?'L’app è già all’ultima versione disponibile':'Non riesco a controllare: sei offline?'))}
 else if(a==='updgo'){if(!updGo())toast('Hai una meta in corso: ricarica quando la finisci (i dati sono già salvati)')}
 else if(a==='newro'){UI.SHEET=null}   /* solo consultazione: nulla viene salvato, l'avviso in cima resta */
 else if(a==='shx'){UI.SHEET=null}
 else if(a==='rcvno'){}
 else if(a==='rcvnew'){recoverNew()}
 else if(a==='rcvraw'){recoverRaw()}
 else if(a==='rcvskip'){recoverSkip()}
 else if(a==='rcvidb'){const o=ARCH.offer;if(o&&!rawGuard())archRestore(o.id).then(ok=>{if(ok===true)toast('Dati ripristinati dalla copia del '+archWhen(o.t)+' ✓');else{ARCH.offer=null;if(SYS.RECOVER){delete SYS.RECOVER.copy;UI.SHEET={k:'rcv',lock:1}}else{SYS.SAVELOCK=false;archResume()}toast('Non riesco a leggere la copia',{err:1})}render()})}
 else if(a==='snaplist'){UI.SHEET={k:'snaps'}}
 else if(a==='impmerge'){impApply('merge')}
 else if(a==='impall'){impApply('restore')}
 else if(a==='impno'){SYS.IMP=null}
 else if(a==='snapq'){UI.SHEET={k:'snapq',id:v}}
 else if(a==='snapgo'){archRestore(v).then(ok=>{toast(ok===true?'Copia ripristinata ✓':ok?'Non ripristinata: manca lo spazio per mettere da parte i dati di adesso. Non è cambiato nulla.':'Non riesco a leggere questa copia',{err:ok!==true});render()})}
 else if(a==='retrydb'){syUiRetry()}
 else if(a==='syin'){SYUI.err='';UI.SHEET={k:'syin'}}
 else if(a==='sypw'){syUiPw()}
 else if(a==='syout'){syUiOut()}
 else if(a==='acsw'){syUiSwitch(v)}
 else if(a==='acrm'){syUiRemoveAsk(v)}
 else if(a==='acrmgo'){syUiRemove(v)}
 else if(a==='sylink'){syUiLink()}
 else if(a==='synolink'){syUiNoLink()}
 else if(a==='synew'){syUiNew()}
 else if(a==='syconf'){syUiConf()}
 else if(a==='syres'){syUiRes(v)}
 else if(a==='syresall'){syUiResAll()}
 else if(a==='sybk'){}
 else if(a==='bkdl'){backupDl().then(m=>{toast(m);if(m.startsWith('Backup pronto ✓'))render()})}
 else if(a==='nfe'){S.nf.ev=v||null;S.nf.day=v?defDay(v):1;{const e1=S.events.find(e=>e.id===v);if(e1&&e1.team&&TM(e1.team)){S.nf.team=e1.team;applyTm(S.nf,TM(e1.team))}applyEv(S.nf,e1)}}
 else if(a==='nfd')S.nf.day=Math.max(1,Math.min(DAY_MAX,(S.nf.day||1)+(v==='+'?1:-1)));
 else if(a==='evo'){S.evId=v}
 else if(a==='evx'){S.evId=null}
 else if(a==='egadd'){const x=S.games.find(y=>y.id===v);if(x&&S.evId){const d=defDay(S.evId);x.ev=S.evId;x.day=d}}
 else if(a==='egx'){const x=S.games.find(y=>y.id===v);if(x){const e0=x.ev,d0=x.day;x.ev=null;x.day=null;toast(x.name+' tolta dall\u2019evento',{undo:()=>{x.ev=e0;x.day=d0}})}}
 else if(a==='evcat'||a==='evmode'||a==='evtmo'){const o=evTarget();if(a==='evtmo')o.tmax=tmoStep(o.tmax==null?2:o.tmax,v);else if(a==='evcat')o.cat=o.cat===v?null:v;else{if(o.mode===v){o.mode=null;delete o.n;delete o.cap;delete o.fld}else{fmtSwitch(o,v);if(v!=='custom'||o.tmax==null)o.tmax=fmtTmax(v)}}}
 else if(a==='evn'||a==='evk'||a==='evl')fmtTweak(evTarget(),a==='evn'?'n':a==='evk'?'cap':v.charAt(0),(a==='evl'?v.charAt(1):v)==='+'?1:-1);
 else if(a==='evtm'){const o=evTarget();o.team=v||null;const T=TM(v);if(T){if(T.cat)o.cat=T.cat;if(T.mode){fmtSwitch(o,T.mode);o.tmax=fmtTmax(T.mode)}}if(!o.team&&o!==UI.EVF)delete o.team}
 else if(a==='evcp'){const o=evTarget();if(o.mode==='custom'){if(v==='1')o.cont=1;else delete o.cont}}
 else if(a==='evadd'){const n=((document.getElementById('en')||{}).value||'').trim();if(n){const e={id:'e'+Date.now(),name:n};if(UI.EVF.cat)e.cat=UI.EVF.cat;if(UI.EVF.mode){e.mode=UI.EVF.mode;if(e.mode==='custom'){e.n=UI.EVF.n;e.cap=UI.EVF.cap;if(UI.EVF.cont)e.cont=1}if(UI.EVF.fld&&(e.mode==='custom'||!fmtFldStd(UI.EVF)))e.fld=Object.assign({},UI.EVF.fld)}if(UI.EVF.tmax!=null)e.tmax=UI.EVF.tmax;if(UI.EVF.team&&TM(UI.EVF.team))e.team=UI.EVF.team;UI.EVF={cat:null,mode:null,tmax:null,team:null};S.events.unshift(e);S.evId=e.id;OPEN.evnew=false;delete DRAFT.en}else toast('Scrivi prima il nome dell\u2019evento')}
 else if(a==='evren'){const n=((document.getElementById('er')||{}).value||'').trim();const e=S.events.find(x=>x.id===S.evId);if(e&&n){e.name=n;delete DRAFT.er;toast('Nome salvato ✓')}}
 else if(a==='evdel'){if(S.events.some(e=>e.id===v))UI.CFM=mkCfm('evdel',v)}
 else if(a==='nff')S.nf.first=v;
 else if(a==='nfcat')S.nf.cat=v;
 else if(a==='nftm'){S.nf.team=v||null;const T=TM(v);if(T)applyTm(S.nf,T);else S.nf.sel=S.roster.map(p=>p.id);{const e=S.events.find(x=>x.id===S.nf.ev);if(S.nf.ev&&(!e||e.team!==S.nf.team)){S.nf.ev=null;S.nf.day=1}}applyEv(S.nf,S.events.find(e=>e.id===S.nf.ev))}   /* un evento di un'altra squadra non resta scelto */
 else if(a==='nfm'){const f=S.nf;fmtSwitch(f,v);if(v==='custom'){if(f.tmax==null)f.tmax=fmtTmax(v)}else f.tmax=fmtTmax(v)}
 else if(a==='nfn'||a==='nfk'||a==='nfl')fmtTweak(S.nf,a==='nfn'?'n':a==='nfk'?'cap':v.charAt(0),(a==='nfl'?v.charAt(1):v)==='+'?1:-1);   /* nfl: 'L+' 'W-' 'Z+' … o 'R' (misure standard) */
 else if(a==='nfcp'){const f=S.nf;if(f.mode==='custom'){if(v==='1')f.cont=1;else delete f.cont}}
 else if(a==='nfr'){if(v==='a')S.nf.rec='a';else delete S.nf.rec}
 else if(a==='nfsl')S.nf.sl=v==='l'?'l':'r';
 else if(a==='nft')S.nf.tmax=tmoStep(S.nf.tmax,v);
 else if(a==='nfs')S.nf.sel=S.nf.sel.includes(v)?S.nf.sel.filter(i=>i!==v):S.nf.sel.concat([v]);
 else if(a==='nfx')S.nf=null;
 else if(a==='nfc'){const f=S.nf;let dt='';try{dt=new Date().toLocaleDateString('it-IT')}catch(e){}
  const ng={id:'g'+Date.now(),name:(f.name||'').trim()||'Partita '+(S.games.length+1),date:dt,team:TM(f.team)?f.team:null,roster:S.roster.filter(p=>f.sel.includes(p.id)).map(p=>({id:p.id,name:p.name,num:tnum(TM(f.team),p),role:tattr(TM(f.team),p,'role'),line:tattr(TM(f.team),p,'line'),gen:p.gen||null})),cat:f.cat==='M'?'M':'O',first:f.first,ev:f.ev||null,day:f.ev?(f.day||1):null,time:null,mode:f.mode,maxp:fmtSpec(f).n,cap:fmtSpec(f).cap,half:null,ov:null,sel:[],points:[],cur:null,tmax:f.tmax,tos:[],t0:null,tend:null};
  if(f.mode==='custom'&&f.cont)ng.cont=1;   /* continuous play: pull solo alla prima meta */
  if(f.mode==='custom'||(f.fld&&!fmtFldStd(f)))ng.fld=Object.assign({},fmtSpec(f).fld);   /* il campo scelto (e quello della personalizzata) si salva nella partita; le misure standard no */
  if(f.rec==='a'){ng.rec='a';ng.rv=TRK_RV;ng.sq=0;if(f.sl==='l')ng.sl='l'}
  S.games.unshift(ng);S.gid=ng.id;S.nf=null;S.tab='game'}
 else if(a==='impick'){document.getElementById('pdfin').click()}
 else if(a==='pimg'||a==='pimgt'){UI.PIMG=a==='pimgt'?v:null;document.getElementById('pimgin').click();return}
 else if(a==='pimgx'){const p=S.roster.find(x=>x.id===UI.PLY);if(p){p.img=null;save();toast('Foto rimossa ✓')}   /* null e non «assente»: così la rimozione arriva anche agli altri dispositivi (una rosa senza il campo non toglie la foto) */}
 else if(a==='cfo'||a==='cfv')cfAct(a,v);
 else if(a==='img'){const x=S.games.find(q=>q.id===v);if(x)shareCard(x).then(r=>toast(r.status==='declined'?'Condivisione annullata':'Immagine pronta ✓'),()=>toast('Immagine non riuscita',{err:1}))}
 else if(a==='rep'){UI.REP=v;UI.repMsg=''}
 else if(a==='repx'){UI.REP=null;UI.repMsg=''}
 else if(a==='copyrep'){copyRep().then(r=>{UI.repMsg=r==='ok'?'Copiato ✓ Ora incolla dove vuoi.':'Copia non riuscita: tieni premuto sul testo per selezionarlo.';render()})}
 else if(a==='pdf'){toast('Creo il PDF…');pdfDownload(v).then(toast)}
 else if(a==='opg'){const st=b.dataset.r==='s';UI.BK=st?S.tab:null;S.gid=v;S.tab=st?'stats':'game';if(st)UI.LV='r';UI.P=null;UI.cpy=''}   /* da Generali → Storico e dalla scheda di un giocatore si aprono le statistiche della partita, e «indietro» torna alla pagina di prima */
 else if(a==='delg'){if(S.games.some(x=>x.id===v))UI.CFM=mkCfm('delg',v)}
 else if(a.charAt(0)==='a'&&a.charAt(1)==='n'&&a.charAt(2)==='_')anAct(a,v,g)
 else if(a==='cfmgo'){if(C0){if(performance.now()-C0.t<250)UI.CFM=C0;else{cfmRun(C0);scrt=C0.k}}}
 else if(g){
  if(a==='tog'){if(g.sel.includes(v))g.sel=g.sel.filter(i=>i!==v);else if(g.sel.length>=(g.maxp||5))UI.msg='Massimo '+(g.maxp||5)+' giocatori in campo';else{const gf=genFull(g),gn=gOf(v);if(gn&&gf[gn]){UI.msg=gn==='M'?'Hai già '+gf.wm+' uomini: toglierne uno per sceglierne un altro':'Hai già '+gf.wf+' donne: toglierne una per sceglierne un’altra';toast(UI.msg,{why:true})}else g.sel.push(v)}}
  else if(a==='zone'){if(g.cur)g.cur.z=(v==='z')}
  else if(a==='sellast'){const lp=g.points[v!=null&&v!==''&&g.points[+v]?+v:g.points.length-1];if(lp&&!g.cur){UI.SELFX=true;g.sel=pointLine(g,lp).slice(0,g.maxp||5)}}   /* senza valore: la meta precedente; con l'indice: quella meta (ultima linea in attacco o in difesa) */
  else if(a==='selclr'){if(!g.cur)g.sel=[]}
  else if(a==='maj'){if(!majLocked(g))g.mj=g.mj===v?null:v}
  else if(a==='typ'){if(!g.points.length)g.ov=v}
  else if(a==='half'){g.half=g.half===g.points.length?null:g.points.length;g.ov=null}
  else if(a==='start'){const ty=selType(g);if(g.sel.length===needN(g)&&ty&&mxOk(g).ok&&!score(g).some(x=>x>=(g.cap||15))){if(!g.points.length)g.first=ty;if(!g.t0){g.t0=Date.now();try{g.time=new Date(g.t0).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'})}catch(e){}}g.cur={players:g.sel.slice(),field:g.sel.slice(),events:[],type:ty,t0:Date.now()};npSet(g);if(g.rec==='a'){g.cur.ra=0;trkSideStart(g)}if(isMx(g)&&needN(g)>=(g.maxp||5)){const mj=effMaj(g);g.cur.maj=mj;if(!g.A||!g.points.length)g.A=mj}g.mj=null;g.ov=null}}
  else if(a==='to'){if(g.cur&&!locked(g.cur)){if(poss(g.cur))UI.P=trkToP(g);else{g.cur.events.push({t:'opp'});toast('Errore avversario registrato ✓')}}}
  else if(a==='goal'){if(g.cur&&!locked(g.cur))UI.P={k:'g1'}}
  else if(a==='pull')UI.P={k:'pl1'};
  else if(a==='pskip'){if(g.cur&&locked(g.cur)){g.cur.events.push({t:'pull',p:'unk',out:false,x:1});toast('Pull saltato: non entra nelle statistiche')}}   /* il gioco è già ripartito: si va avanti senza sapere chi e dove */
  else if(a==='gtcap'||a==='ghcap'){const c0=g.cap,h0=g.hc,k0=g.cap0;(a==='gtcap'?capSet:halfSet)(g,v);if(v==='t')toast(a==='gtcap'?'Time cap: si gioca a '+g.cap:'Half a '+g.hc,{label:'Annulla',undo:()=>{g.cap=c0;[['hc',h0],['cap0',k0]].forEach(([k,x])=>{if(x==null)delete g[k];else g[k]=x});return 'Obiettivo di prima: a '+g.cap}})}
  else if(a==='inj')UI.P={k:'in1'};
  else if(a==='def'){if(g.cur&&!locked(g.cur)&&!poss(g.cur))UI.P={k:'d1'}}
  else if(a==='them'){if(g.cur&&!locked(g.cur)&&!poss(g.cur)){g.cur.events.push({t:'them'});endCheck(g)}}
  else if(a==='undo')undoTap(g)
  else if(a==='close')UI.P=null;
  else if(a==='help')UI.P={k:'help'};
  else if(a==='pick')pick(g,v);
  else if(a==='fill'||a==='flv'||a==='fln')fillAct(a,v,g);
  else if(a==='popt'){const q=String(v).split(':');if(UI.P&&['dk','ak','po','tk','tw'].includes(q[0])){UI.P[q[0]]=q[0]==='tw'&&UI.P.tw===q[1]?'':q[1];delete UI.P.hint}}   /* opzione dello stesso foglio (tipo, dove, sparo, dentro/fuori): non registra niente */
  else if(a==='mk')UI.P={k:'mk',i:+b.dataset.i,s:v};
  else if(a==='tmo'){const w=tmoWhy(g,v,g.points.length);g.tos.push({team:v,pt:g.points.length,h:tmoH(g,g.points.length),e:g.cur?g.cur.events.length:-1});tmcStart(g,v);if(w)toast('Timeout registrato lo stesso. '+w,{undo:()=>{const i=lastTmo(g);if(i<0)return 'Usa «togli ultimo»';g.tos.splice(i,1);tmcStop();return 'Timeout tolto'}})}   /* le regole non lo prevedono: si avverte, non si blocca (regolamenti diversi, conteggio sbagliato) */
  else if(a==='tmundo'){g.tos.pop();tmcStop()}
  else if(a==='tmcx'||a==='tmcd')tmcAct(a,v);
  else if(a==='endg'){if(!g.tend&&!endWhy(g))UI.CFM=mkCfm('endg',g.id)}
  else if(a.charAt(0)==='a'&&a.charAt(1)==='v'&&a.charAt(2)==='_')trkAct(a,v,b,ev,g);
  else if(a==='copy'){UI.cpy=textExport(g);const no=()=>toast('Copia automatica non riuscita: tieni premuto sul testo qui sotto per copiarlo',{err:1});try{navigator.clipboard.writeText(UI.cpy).then(()=>toast('Testo copiato ✓'),no)}catch(e){no()}}
 }
 act2(b);
 if(g&&!g.tend&&S.gid===g.id&&UI.ED===null&&g.points.length>+st0.split('|')[1])pointToast(g);
 if(a==='pick'&&g&&g.cur&&UI.ED===null&&!UI.P&&g.cur.events.length>nev&&toOpen(last(g.cur)))typeToast(g);
 trkAfter(g,tsn);
 save();
 if((UI.NAV==='push'||UI.NAV==='pop')&&document.startViewTransition&&!window.__noVT&&!RM()&&!document.querySelector('#app .modal')){const dir=UI.NAV,de=document.documentElement;UI.NAV='vt';de.classList.add('vt-'+dir);UI.LOCKT=performance.now()+420;
  try{const vt=document.startViewTransition(()=>{render()});vt.ready.catch(()=>{});vt.finished.finally(()=>de.classList.remove('vt-'+dir))}catch(e){de.classList.remove('vt-'+dir);render()}return}
 render();
 {const f1=fxN(g);if(skey()!==k0||((a==='to'||a==='tmo')&&fx0&&f1&&(f1.e>fx0.e||f1.t>fx0.t)))UI.LOCKT=performance.now()+260}   /* un secondo tocco nello stesso punto non deve registrare altro: né sul foglio appena aperto, né un errore avversario o un timeout doppio */
 fxAfter(fx0);
 {const g1=S.gid?G():null;if(g&&g1===g&&S.tab==='game'&&UI.ED===null&&!UI.PLY&&!UI.P&&(st0!==(g.cur?1:0)+'|'+g.points.length||scrt==='reopen'||(scrt==='endg'&&g.tend))&&window.scrollY>4)window.scrollTo({top:0,behavior:RM()?'auto':'smooth'})}
});
if(!SYS.NATIVE)setInterval(()=>{const pn=document.getElementById('pint');if(pn&&!S.gid){const L=livG();if(L[0]&&L[0].t0)pn.textContent=fmt(Date.now()-L[0].t0)}const g=S.gid&&G();if(!g||g.tend)return;tmcTick(g);const a=document.getElementById('gt'),b=document.getElementById('pt');if(a&&g.t0)a.textContent=fmt(Date.now()-g.t0);if(b&&g.cur)b.textContent=fmt(Date.now()-g.cur.t0)},1000);
}
