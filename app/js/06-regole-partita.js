import {S, UI} from './00a-stato.js';
import {allPts, isEnd, last, poss, sc} from './05-helper-partita.js';
import {FMT_LIM} from './01a-formati.js';
import {trkAssist, trkClamp, trkLoc, trkSparo} from './05a-avanzata-stato.js';
import {trkId} from './27a-avanzata-modello.js';
import {startLine} from './16-aggregati-linee.js';
import {putEv, retype} from './36-regole-modifica.js';
export function score(g){const u=g.points.filter(sc).length;return[u,g.points.filter(p=>isEnd(p)&&!sc(p)).length]}
/* esito di una partita TERMINATA: 'w' vinta · 'l' persa · 'd' finita pari (per tempo, per accordo) · '' se è ancora aperta o senza mete */
export const esito=g=>{if(!g.tend||!g.points.length)return '';const[u,t]=score(g);return u>t?'w':u<t?'l':'d'};
/* bilancio di più partite: {w,l,d} e in parole. I pareggi compaiono solo se ce ne sono */
export const bilancio=gs=>{const b={w:0,l:0,d:0};gs.forEach(g=>{const e=esito(g);if(e)b[e]++});return b};
export const bilTxt=b=>[b.w+(b.w===1?' vinta':' vinte'),b.d?b.d+' pari':'',b.l+(b.l===1?' persa':' perse')].filter(Boolean).join(' · ');
/* perché non si può ancora terminare ('' = si può): serve almeno una meta conclusa. Il pareggio va bene */
export const endWhy=g=>g.points.length?'':'Registra almeno una meta: senza mete non c\u2019è un risultato';
/* si gioca a `cap`; l'half scatta a `hc`, di norma metà del punteggio (arrotondata per eccesso) */
const capOf=g=>g.cap||15;
export const halfAt=g=>g.hc||Math.ceil(capOf(g)/2);
const topOf=g=>Math.max(...score(g));
/* cambia il punteggio a cui si gioca durante la partita (time cap, regole del torneo). v: '+' '-' di un punto · 't' = time cap, punteggio più alto + 1. L'half resta dov'era: abbassare l'obiettivo non lo fa scattare da solo */
export function capSet(g,v){const top=topOf(g),c=v==='t'?top+1:capOf(g)+(v==='+'?1:-1),n=Math.max(top+1,Math.min(FMT_LIM.cap[1],c));if(n===capOf(g))return;if(g.half==null&&!g.hc)g.hc=halfAt(g);if(g.cap0==null)g.cap0=capOf(g);g.cap=n}
export function halfSet(g,v){const top=topOf(g);if(g.half==null)g.hc=v==='t'?top+1:Math.max(top+1,Math.min(FMT_LIM.cap[1],halfAt(g)+(v==='+'?1:-1)))}
/* l'half non segnato di una partita già giocata: la prima meta dopo cui una squadra è arrivata al punteggio dell'half (1 se non ci è arrivata nessuna) */
export const halfPt=g=>{let u=0,t=0;const i=g.points.findIndex(p=>{sc(p)?u++:t++;return Math.max(u,t)>=halfAt(g)});return i<0?1:i+1};
function startType(g){const n=g.points.length;if(n===0)return g.first||null;if(g.half===n)return g.first==='O'?'D':'O';return sc(g.points[n-1])?'D':'O'}
export const selType=g=>g.ov||startType(g);
export function endCheck(g){if(isEnd(g.cur)){g.cur.t1=Date.now();g.points.push(g.cur);g.cur=null;g.sel=[];const[u,t]=score(g);if(g.half==null&&Math.max(u,t)>=halfAt(g))g.half=g.points.length}}
/* timeout chiamato DOPO l'ultima azione registrata: x.e = quanti eventi aveva la meta in quel momento (−1 = meta non ancora iniziata). È l'ultima cosa fatta, quindi «Annulla» toglie quello. −1 se non c'è (o se è di una versione che non lo segnava) */
export const lastTmo=g=>{const n=g.cur?g.cur.events.length:-1;for(let i=g.tos.length-1;i>=0;i--)if(g.tos[i].pt===g.points.length&&g.tos[i].e===n)return i;return -1};
/* la meta numero pt sparisce (scartata terminando la partita, o eliminata): i timeout chiamati mentre si giocava valgono ancora, ma non stanno più «dopo l'evento n» di una meta che non c'è. Senza, nella meta nuova «Annulla» avrebbe tolto il vecchio timeout al posto dell'ultima azione */
export const tmoFree=(g,pt)=>g.tos.forEach(x=>{if(x.pt===pt&&x.e>=0)x.e=-1});
export const canUndo=g=>!!g.cur||g.points.length>0||lastTmo(g)>=0;
export function undoLabel(g){const tm=lastTmo(g);if(tm>=0)return 'Timeout '+(g.tos[tm].team==='us'?'nostro':'loro')+' annullato';const L={goal:'Goal annullato',to:'Turnover annullato',def:'Difesa annullata',pull:'Pull annullato',inj:'Cambio per infortunio annullato',opp:'Errore avversario annullato',them:'Meta subita annullata',ps:'Passaggio annullato'};
 if(g.cur){const e=last(g.cur);return e?L[e.t]||'Azione annullata':'Inizio meta annullato: puoi cambiare la linea'}
 if(g.points.length){const e=last(g.points[g.points.length-1]);return (e&&L[e.t]||'Azione annullata')+': la meta '+g.points.length+' riprende'}return ''}
/* la meta finita che riprende ritrova anche la linea scelta (a fine meta si svuota): annullando fino all'inizio non va rifatta */
export function undo(g){const tm=lastTmo(g);
 if(tm>=0)g.tos.splice(tm,1);
 else if(g.cur){const e=g.cur.events.pop();if(!e){g.cur=null;return}
  if(e.t==='inj'){g.cur.field=g.cur.field.map(x=>x===e.i?e.o:x);if(e.n)g.cur.players=g.cur.players.filter(x=>x!==e.i)}}
 else if(g.points.length){g.cur=g.points.pop();delete g.cur.t1;g.sel=startLine(g.cur);g.cur.events.pop();if(g.half!=null&&g.half>g.points.length)g.half=null}
 if(g.cur)trkClamp(g.cur)
}
/* «Annulla» con il ritorno: m = cosa è stato tolto, redo = lo rimette com'era. Il ritorno vale solo se nel frattempo la partita non è cambiata (altrimenti cancellerebbe quello che è stato fatto dopo): in quel caso dice perché non si può.
   Si può tornare indietro più volte: chi ha annullato tre azioni le ripristina una alla volta */
const foto=g=>{const o=Object.assign({},g);delete o.u;return JSON.stringify(o)};
export function undoStep(g,prev){const id=g.id,prima=foto(g),m=undoLabel(g);undo(g);const dopo=foto(g);
 return{m,dopo,prev,redo(){const x=S.games.find(y=>y.id===id);if(!x||foto(x)!==dopo)return 'Nel frattempo la partita è cambiata: non si può ripristinare';
  const o=JSON.parse(prima);Object.keys(x).forEach(k=>{if(k!=='u'&&!(k in o))delete x[k]});Object.assign(x,o);return ''}}}
/* il passo annullato prima di questo, se dopo il ripristino la partita è di nuovo com'era allora */
export const undoPrev=(g,s)=>s.prev&&foto(g)===s.prev.dopo?s.prev:null;
export function pick(g,v){if(!UI.P||UI.P.k==='mk'||UI.P.k==='help')return;const k=UI.P.k,ed=UI.P.ed,c=ed?allPts(g)[ed.pi]:g.cur;if(!c){UI.P=null;return}
 const nx=o=>{UI.P=Object.assign({ed},o)};
 /* turnover: il «dove» viene dal punto toccato sul campo (avanzata) oppure dalla scelta facoltativa sullo stesso foglio (tw); mai chiesto in un passo a parte */
 const tp=(p,kd)=>{const l=(!ed&&trkLoc(g))||UI.P.tw||null;fin(Object.assign({t:'to',p,k:kd},l?{loc:l}:{}))};
 const fin=ev=>{if(ed){const was=isEnd(c)?sc(c):null;putEv(c,ed,ev);const now=isEnd(c)?sc(c):null;if(was!==now)retype(g);UI.P=null}else{c.events.push(ev);UI.P=null;if(ev.t==='goal')endCheck(g)}};
 /* un solo foglio per evento: le opzioni (tipo, dove, sparo, dentro/fuori) si scelgono PRIMA di toccare il nome, con il valore di partenza già evidenziato; il nome registra */
 if(k==='to1'){if(v==='opp')fin({t:'opp'});else if(v==='team'||v==='unk')tp(v,null);else tp(v,UI.P.tk||null)}   /* senza tipo si registra lo stesso (il gioco corre): resta «da precisare» */
 else if(k==='to2'){if(UI.P.av&&v==='p')nx({k:'to2r',p:UI.P.p,tw:UI.P.tw});else tp(UI.P.p,v)}
 else if(k==='to2r')tp(v,'p');
 else if(k==='g1'){if(ed||poss(c)){const h=ed?null:trkAssist(g,v);if(h&&trkSparo(g))fin({t:'goal',s:v,a:h,k:'s'});else if(h)nx({k:'g3',s:v,a:h});else nx({k:'g2',s:v,ak:UI.P.ak})}else nx({k:'cal',s:v})}
 else if(k==='cal'){if(v==='ok')fin({t:'goal',s:UI.P.s,a:null,k:null});else nx({k:'g1'})}
 else if(k==='g2'){if(v==='none')fin({t:'goal',s:UI.P.s,a:null,k:null});else if(v==='unk')fin({t:'goal',s:UI.P.s,a:'unk',k:null});else fin({t:'goal',s:UI.P.s,a:v,k:UI.P.ak==='s'?'s':'n'})}
 else if(k==='g3')fin({t:'goal',s:UI.P.s,a:UI.P.a,k:v});   /* con il portatore noto (avanzata) il tipo di assist si sceglie qui, a meno che non lo decida la distanza (trkSparo) */
 else if(k==='pl1')fin({t:'pull',p:v,out:UI.P.po==='out'});
 else if(k==='d1')fin(v==='unk'?{t:'def',p:'unk',k:null}:{t:'def',p:v,k:['t','s'].includes(UI.P.dk)?UI.P.dk:'n'});
 else if(k==='ps1')nx({k:'ps2',r:v});
 else if(k==='ps2'){const e=Object.assign({t:'ps',r:UI.P.r},v==='auto'?{}:{f:v});if(ed&&ed.ei<0)trkId(g,e);fin(e)}
 else if(k==='in1')nx({k:'in2',o:v});
 else if(k==='in2'){if(ed){if(!c.players.includes(v))c.players.push(v);fin({t:'inj',o:UI.P.o,i:v,n:false})}else{const nw=!c.players.includes(v);c.field=c.field.map(x=>x===UI.P.o?v:x);if(nw)c.players.push(v);c.events.push({t:'inj',o:UI.P.o,i:v,n:nw});UI.P=null}}
}
