import {DAY_MAX, FORMATI, fmtStep, tmoStep} from './01a-formati.js';
import {trkFld} from './27a-avanzata-modello.js';
import {S, UI} from './00a-stato.js';
import {gattr, gnum, TM, tnum} from './03-stato-dati.js';
import {curCat} from './16-aggregati-linee.js';
import {allPts, G, isEnd, npSet, sc} from './05-helper-partita.js';
import {trkShift} from './05a-avanzata-stato.js';
import {halfPt} from './06-regole-partita.js';
import {defDay} from './08-vista-home.js';
import {EVN} from './14-scorrimento-menu.js';
import {mkCfm} from './15-conferme-selettori.js';
import {toast} from './21-avvisi.js';
import {DRAFT} from './26-filtri.js';
import {tmoH, tmoWhy} from './29-regole-varie.js';
import {fromISO} from './30-icone-navigazione.js';
import {haptic} from './31-effetti.js';
import {putEv, retype} from './36-regole-modifica.js';
import {windAct} from './38b-vento.js';
/* il foglio per correggere un evento (dalla modifica della meta o subito dalla partita): stesso foglio della registrazione, con tipo, «dove», sparo e dentro/fuori già come nell'evento, così cambiando solo il giocatore il resto non si perde */
export function editPicker(e,pi,i){const P={k:e.t==='to'?'to1':e.t==='goal'?'g1':e.t==='pull'?'pl1':e.t==='inj'?'in1':e.t==='ps'?'ps1':'d1',ed:{pi,ei:i}};
 if(e.t==='to')Object.assign(P,{tk:e.k||undefined,tw:e.loc||''});else if(e.t==='def')P.dk=e.k||'n';else if(e.t==='goal')P.ak=e.k==='s'?'s':'n';else if(e.t==='pull')P.po=e.out?'out':'in';
 return P}
export function act2(b){
 const a=b.dataset.a,v=b.dataset.v,g=S.gid?G():null,i=b.dataset.i!=null?+b.dataset.i:null;
 if((a==='pl'&&!UI.PLY)||(a==='ed'&&UI.ED===null))UI.BACKY=window.scrollY;
 if(['tab','opg','back','evo','evx','ed','pl','nfc','newg'].includes(a))UI.NAVY=0;
 else if(a==='plx'||a==='edx'){UI.NAVY=UI.BACKY||0;UI.BACKY=null}
 if(a==='tab'||a==='back'||a==='opg'){UI.ED=null;UI.PLY=null}
 if(a==='pl'){UI.PLY=v;UI.PF=S.tab==='team'?{cat:'all',tf:S.tm&&TM(S.tm)?S.tm:'all'}:{cat:curCat(),tf:S.tf||'all'}}   /* da Squadra: tutte le partite, o quelle della squadra scelta; dai Generali: gli stessi filtri dei Generali */
 else if(a==='pfc'){UI.PF=Object.assign({cat:'all',tf:'all'},UI.PF,{cat:v==='O'||v==='M'?v:'all'})}
 else if(a==='pft'){UI.PF=Object.assign({cat:'all',tf:'all'},UI.PF,{tf:v})}
 else if(a==='plx'){UI.PLY=null}
 else if(a==='sort'){if(v.startsWith('p:')){const k=v.slice(2),o=UI.SORTP||{k:null,d:-1};UI.SORTP=o.k===k?{k,d:-o.d}:{k,d:k==='name'?1:-1}}else UI.SORT=UI.SORT.k===v?{k:v,d:-UI.SORT.d}:{k:v,d:v==='name'?1:-1}}
 else if(g){
  const p=UI.ED!==null?allPts(g)[UI.ED]:null;
  if(a==='ed'){UI.ED=i;UI.P=null}
  else if(a==='edx'){UI.ED=null;UI.P=null}
  else if(p&&a==='etyp'){p.type=v;if(UI.ED===0){g.first=v;retype(g)}}
  else if(p&&a==='ezone')p.z=(v==='z');
  else if(p&&a==='epl'){if(p.players.includes(v)){p.players=p.players.filter(x=>x!==v);if(p===g.cur)p.field=p.field.filter(x=>x!==v)}else{p.players.push(v);if(p===g.cur&&p.field.length<(g.maxp||5))p.field.push(v)}}
  else if(p&&a==='edel'){const e=p.events[i];if(e&&!(isEnd(p)&&i===p.events.length-1)){const ps=JSON.stringify(p),nm0=EVN[e.t]||['Evento',0];if(e.t==='inj'&&p===g.cur){p.field=p.field.map(x=>x===e.i?e.o:x);if(e.n)p.players=p.players.filter(x=>x!==e.i)}const tl=g.tos.filter(x=>x.pt===UI.ED&&x.e>i);p.events.splice(i,1);tl.forEach(x=>{x.e--});trkShift(p,i,-1);haptic(1);toast(nm0[0]+(nm0[1]?' eliminata':' eliminato'),{undo:()=>{const o=JSON.parse(ps);Object.keys(p).forEach(k=>delete p[k]);Object.assign(p,o);tl.forEach(x=>{x.e++})}})}}
  else if(p&&a==='eup'){if(i>0){const t=p.events[i-1];p.events[i-1]=p.events[i];p.events[i]=t}}
  else if(p&&a==='edown'){const lim=isEnd(p)?p.events.length-2:p.events.length-1;if(i<lim){const t=p.events[i+1];p.events[i+1]=p.events[i];p.events[i]=t}}
  else if(p&&a==='eedit')UI.P=editPicker(p.events[i],UI.ED,i);
  else if(a==='lve'&&g&&g.cur&&g.cur.events[i]&&g.cur.events[i].t!=='opp')UI.P=editPicker(g.cur.events[i],g.points.length,i);   /* correzione immediata dalla partita: la meta in corso è l'ultima di allPts */
  else if(p&&a==='eadd'){const ed={pi:UI.ED,ei:-1};if(v==='opp')putEv(p,ed,{t:'opp'});else UI.P={k:v==='to'?'to1':v==='def'?'d1':v==='inj'?'in1':v==='ps'?'ps1':'pl1',ed}}
  else if(p&&a==='eres'){if(v==='them'&&sc(p)){p.events[p.events.length-1]={t:'them'};retype(g)}else if(v==='goal'&&!sc(p))UI.P={k:'g1',ed:{pi:UI.ED,ei:p.events.length-1}}}
  else if(p&&a==='epdel')UI.CFM=mkCfm('epdel',UI.ED);
  else if(a==='etmo'){if(UI.ED!==null){const w=tmoWhy(g,v,UI.ED,1),x={team:v,pt:UI.ED,h:tmoH(g,UI.ED)};g.tos.push(x);if(w)toast('Timeout aggiunto lo stesso. '+w,{undo:()=>{g.tos=g.tos.filter(y=>y!==x);return 'Timeout tolto'}})}}
  else if(a==='gadd'){const r=S.roster.find(x=>x.id===v);if(r&&!g.roster.some(x=>x.id===r.id))g.roster.push({id:r.id,name:r.name,num:gnum(g,r),role:gattr(g,r,'role'),line:gattr(g,r,'line'),gen:r.gen||null})}
  else if(a==='gname'){const n=((document.getElementById('gn2')||{}).value||'').trim();if(n)g.name=n;g.date=fromISO(((document.getElementById('gd2')||{}).value||'').trim());g.time=((document.getElementById('gt2')||{}).value||'').trim()||null;['gn2','gd2','gt2'].forEach(k=>delete DRAFT[k]);toast('Dati partita salvati ✓')}
  else if(a==='gev'){g.ev=v||null;g.day=v?(g.day||defDay(v)):null}
  else if(a==='gday'){g.day=Math.max(1,Math.min(DAY_MAX,(g.day||1)+(v==='+'?1:-1)))}
  else if(a==='gtmax')g.tmax=tmoStep(g.tmax,v);
  else if(a==='gtdel'){const x=g.tos[i];if(x){g.tos.splice(i,1);toast('Timeout rimosso',{undo:()=>{g.tos.splice(Math.min(i,g.tos.length),0,x)}})}}
  else if(a==='gtm'){g.team=v||null;const T=TM(g.team);g.roster.forEach(r=>{const p=S.roster.find(x=>x.id===r.id);if(p)r.num=tnum(T,p)})}
  else if(a==='gcat'){g.cat=v==='M'?'M':'O';g.mj=null}
  else if(a==='gmode'){if(FORMATI[v]){const cur=trkFld(g);if(v==='custom'){if(g.mode!=='custom'){g.fld={L:cur.L,W:cur.W,Z:cur.Z};g.maxp=g.maxp||FORMATI.custom.n;g.cap=g.cap||FORMATI.custom.cap}}else{g.maxp=FORMATI[v].n;g.cap=FORMATI[v].cap;delete g.fld;delete g.cont}g.mode=v;npSet(g)}}   /* personalizzata: porta con sé il campo di prima; gli altri formati usano il proprio */
  else if(a.charAt(0)==='w'&&a.charAt(1)==='d'&&a.charAt(2)==='_')windAct(a,v,g);
  else if(a==='gcp'&&g.mode==='custom'){if(v==='1')g.cont=1;else delete g.cont;npSet(g)}
  else if(a==='gmaxp'&&g.mode==='custom')g.maxp=fmtStep('n',g.maxp||5,v==='+'?1:-1);
  else if(a==='gcap'&&g.mode==='custom')g.cap=fmtStep('cap',g.cap||13,v==='+'?1:-1);
  else if(a==='gfirst'){g.first=v;if(g.points[0])g.points[0].type=v;else if(g.cur)g.cur.type=v;retype(g)}
  else if(a==='ghalf'){const n=g.points.length;let h=g.half==null?0:g.half;h=v==='+'?Math.min(n,g.half==null?halfPt(g):h+1):h-1;g.half=h>0?h:null;retype(g)}
  else if((a==='mku'||a==='mkd')&&UI.P&&UI.P.k==='mk'){const pt=allPts(g)[UI.P.i];pt.marks=pt.marks||{};const l=(pt.marks[UI.P.s]||[]).slice();if(a==='mku')l.push(v);else{const k=l.lastIndexOf(v);if(k>=0)l.splice(k,1)}pt.marks[UI.P.s]=l}
  else if(a==='reopen'){if(g.tend)UI.CFM=mkCfm('reopen',g.id)}
 }
}
