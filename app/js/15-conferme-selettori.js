/* ---- pannello di conferma (sostituisce le conferme a tempo) ---- */
import {S, UI} from './00a-stato.js';
import {esc} from './01-util.js';
import {TM} from './03-stato-dati.js';
import {allPts, byNum, evs, G, nm, poss} from './05-helper-partita.js';
import {trkLoc} from './05a-avanzata-stato.js';
import {endWhy, score, tmoFree} from './06-regole-partita.js';
import {helpHtml} from './13-aiuto.js';
import {toast} from './21-avvisi.js';
import {gOf} from './24-regole-mixed.js';
import {linesDrop} from './28a-linee-salvate.js';
import {svgI} from './30-icone-navigazione.js';
import {haptic} from './31-effetti.js';
import {typing} from './32-render.js';
import {retype} from './36-regole-modifica.js';
import {cnt} from './39-gestori-input.js';
import {syIn} from './34b-sync-rete.js';
import {fillHtml} from './36c-completa.js';

export function mkCfm(k,id){const g=S.gid?G():null,q=x=>esc(String(x==null?'':x));let c=null;
 if(k==='endg'&&g){const sc2=score(g);c={title:'Terminare la partita?',msg:'Risultato finale '+sc2[0]+'\u2013'+sc2[1]+(sc2[0]===sc2[1]?', pareggio':'')+'. Potrai riaprirla quando vuoi.',warn:g.cur?'La meta in corso verrà scartata.':'',label:'Termina partita',danger:!!g.cur}}
 else if(k==='reopen'&&g)c={title:'Riaprire la partita?',msg:'Potrai continuare a registrare mete.',label:'Riapri partita',danger:false}
 else if(k==='delg'){const x=S.games.find(y=>y.id===id);if(x)c={title:'Eliminare \u00ab'+q(x.name)+'\u00bb?',msg:'Mete e statistiche di questa partita vengono eliminate'+(syIn()?', anche sugli altri tuoi dispositivi':'')+'. Per recuperarla serve una copia automatica o un backup.',label:'Elimina partita',danger:true}}
 else if(k==='evdel'){const x=S.events.find(y=>y.id===id);if(x)c={title:'Eliminare \u00ab'+q(x.name)+'\u00bb?',msg:'Le partite restano, senza evento.',label:'Elimina evento',danger:true}}
 else if(k==='del'){const x=S.roster.find(y=>y.id===id);if(x)c={title:'Eliminare '+q(String(x.name).replace(/^#\S+\s/,''))+' dalla rosa?',msg:'Le partite già giocate restano invariate.',label:'Elimina giocatore',danger:true}}
 else if(k==='tmdel'){const x=TM(id);if(x)c={title:'Eliminare la squadra '+q(x.name)+'?',msg:'Giocatori e partite restano, senza squadra.',label:'Elimina squadra',danger:true}}
 else if(k==='epdel'&&g&&id!=null)c={title:'Eliminare la meta '+(id+1)+'?',msg:'Punteggio, half e tipo delle mete successive verranno ricalcolati.',label:'Elimina meta',danger:true};
 if(c){c.k=k;c.id=id;c.t=performance.now()}
 return c}
export function cfmOk(){const c=UI.CFM,g=S.gid?G():null;
 return c.k==='endg'?!!g&&!g.tend:c.k==='reopen'?!!g&&!!g.tend:c.k==='delg'?S.games.some(x=>x.id===c.id):c.k==='evdel'?S.events.some(x=>x.id===c.id):c.k==='del'?S.roster.some(x=>x.id===c.id):c.k==='tmdel'?!!TM(c.id):c.k==='epdel'?!!g&&UI.ED===c.id:false}
export function cfmHtml(){const c=UI.CFM;return `<div class="modal" data-a="cfmx"><div class="sheet cfm" data-stop="1" role="alertdialog" aria-modal="true" aria-labelledby="sht" aria-describedby="cfmm"><h3 id="sht">${c.title}</h3><p class="cm" id="cfmm">${c.msg}</p>${c.warn?`<p class="cw">${svgI('warn')}<span>${c.warn}</span></p>`:''}<button class="big cfa ${c.danger?'dng':'ok'}" data-a="cfmgo">${c.label}</button><button class="big cfc" data-a="cfmx">Annulla</button></div></div>`}
export function cfmRun(c){const g=S.gid?G():null,v=c.id;
 if(c.k==='endg'){if(g&&!g.tend&&!endWhy(g)){if(g.cur){g.cur=null;tmoFree(g,g.points.length)}g.tend=Date.now();if(!g.t0)g.t0=g.tend;UI.P=null;UI.ENDFX=true}}
 else if(c.k==='reopen'){if(g&&g.tend){g.tend=null;haptic(1);toast('Partita riaperta')}}
 else if(c.k==='delg'){S.games=S.games.filter(x=>x.id!==v);S.exc=(S.exc||[]).filter(x=>x!==v);(S.dels=S.dels||[]).push(v);haptic(2);toast('Partita eliminata')}
 else if(c.k==='evdel'){S.events=S.events.filter(e=>e.id!==v);S.games.forEach(x=>{if(x.ev===v){x.ev=null;x.day=null}});S.evId=null;haptic(2);toast('Evento eliminato')}
 else if(c.k==='del'){S.roster=S.roster.filter(p=>p.id!==v);linesDrop(v);S.teams.forEach(t=>{t.mem=t.mem.filter(i=>i!==v);delete t.nums[v];if(t.ov)delete t.ov[v]});haptic(2);toast('Giocatore eliminato')}
 else if(c.k==='tmdel'){const t=TM(v);if(t){S.teams=S.teams.filter(x=>x.id!==t.id);S.games.forEach(g=>{if(g.team===t.id)g.team=null});S.events.forEach(e=>{if(e.team===t.id)delete e.team});if(S.tf===t.id)S.tf=null;S.tm=null;haptic(2);toast('Squadra eliminata')}}
 else if(c.k==='epdel'){if(g){const n=v;tmoFree(g,n);if(g.cur&&n===g.points.length)g.cur=null;else if(n<g.points.length){g.points.splice(n,1);g.tos.forEach(x=>{if(x.pt>n)x.pt--});if(g.half!=null&&g.half>n)g.half--;if(g.half!=null&&(g.half<1||g.half>g.points.length))g.half=null;retype(g)}UI.ED=null;haptic(2);toast('Meta eliminata')}}}
/* fuoco: entra nel pannello (in una conferma su Annulla), resta dentro, torna al tasto di partenza */
export function focusSync(md,om){
 if(md){if(!om)UI.FOCO=UI.LASTB;const sh=md.querySelector('.sheet');
  if(sh){sh.setAttribute('tabindex','-1');if(!sh.contains(document.activeElement)){const f=UI.CFM?sh.querySelector('.cfc'):null;try{(f||sh).focus({preventScroll:true})}catch(e){}}}}
 else if(om&&UI.FOCO){const o=UI.FOCO;UI.FOCO=null;if(typing())return;
  try{const el=document.querySelector('#app [data-a="'+o.a+'"]'+(o.v!=null?'[data-v="'+String(o.v).replace(/["\\]/g,'\\$&')+'"]':'')+(o.i!=null?'[data-i="'+o.i+'"]':''));if(el&&!el.classList.contains('swpa')&&el.focus)el.focus({preventScroll:true})}catch(e){}}}
export function pickerHtml(g){if(UI.P.k==='help')return helpHtml();if(UI.P.k==='fil')return fillHtml(g);const f=UI.P.ed?allPts(g)[UI.P.ed.pi].players:(g.cur?g.cur.field:[]);let t='',o='',sub='',opts='';
 /* opzioni dello stesso foglio (si scelgono prima del nome, con il valore di partenza già evidenziato): chip che non registrano niente (azione popt) */
 const DEFP={dk:'n',ak:'n',po:'in'};   /* valori di partenza (difesa normale, passaggio normale, pull dentro): evidenziati, si cambiano con un tocco */
 const ch=(f,lb,L)=>`<div class="mu fs12 mt4">${lb}</div><div class="chips pop" role="group" aria-label="${lb}">${L.map(([v,l])=>{const on=(UI.P[f]==null?DEFP[f]:UI.P[f])===v;return `<button class="chip ${on?'on':'alt'}" data-a="popt" data-v="${f}:${v}" aria-pressed="${on}">${l}</button>`}).join('')}</div>`;
 const chWhere=()=>ch('tw','Dove (facoltativo)',[['c','Centro campo'],['m','Zona di meta']]);
 const B=(v,l)=>{const alt=['unk','team','none','back','auto'].includes(v)||(k==='to1'&&v==='opp'&&!!UI.P.ed);return `<button data-a="pick" data-v="${v}"${alt?' class="alt"':''}>${l}</button>`};
 const names=a=>byNum(a).map(i=>B(i,esc(nm(i)))).join('');
 const k=UI.P.k;
 const TK=()=>ch('tk','Tipo di turnover',[['l','Errore di lancio'],['i','Intercetto avversario'],['p','Errore di presa'],['s','Stall out']])+chWhere();
 if(k==='to1'){if(UI.P.ed){t='Chi ha perso il disco?';opts=TK();o=names(f)+B('team','Non attribuibile')+B('unk','Non ricordo')+B('opp','Errore avversario')}else if(poss(g.cur)){t='Chi ha perso il disco?';sub='Tocca il nome. Il tipo è facoltativo: si può aggiungere dopo.';opts=TK();o=names(f)+B('team','Non attribuibile')+B('unk','Non ricordo')}else{t='Turnover avversario';o=B('opp','Errore avversario');sub='Errore degli avversari, senza nostri giocatori'}}
 else if(k==='to2'){t='Tipo di turnover ('+esc(nm(UI.P.p))+')';if(!trkLoc(g))opts=chWhere();o=B('l','Errore di lancio')+B('i','Intercetto avversario')+B('p','Errore di presa')+B('s','Stall out')}
 else if(k==='to2r'){t='Chi ha lasciato cadere il disco?';o=names(f.filter(i=>i!==UI.P.p))+B('team','Non attribuibile')+B('unk','Non ricordo');sub='Errore di presa: il turnover va a chi doveva prendere il disco'}
 else if(k==='ps1'){t='Passaggio: chi riceve?';o=names(f)+B('unk','Non ricordo')}
 else if(k==='ps2'){t='Passaggio a '+esc(nm(UI.P.r))+': chi lancia?';o=B('auto','Come il ricevitore precedente')+names(f.filter(i=>i!==UI.P.r))+B('unk','Non ricordo');sub='Di solito è chi ha ricevuto il passaggio prima'}
 else if(k==='cal'){t=UI.P.s==='unk'?'Confermi il Callahan?':'Confermi il Callahan di '+esc(nm(UI.P.s))+'?';o=B('ok','Sì, Callahan')+B('back','Cambia giocatore');sub='Senza disco vale solo come Callahan'}
 else if(k==='g1'){t=(UI.P.ed||poss(g.cur))?'Chi ha segnato?':'Callahan: chi ha segnato?';o=names(f)+B('unk','Non ricordo')}
 else if(k==='g3'){t='Tipo di assist ('+esc(nm(UI.P.a))+')';o=B('n','Passaggio normale')+B('s','Sparo')}
 else if(k==='g2'){t='Assist di chi?';opts=ch('ak','Tipo di assist',[['n','Passaggio normale'],['s','Sparo']]);o=names(f.filter(i=>i!==UI.P.s))+B('unk','Non ricordo')+(UI.P.ed?B('none','Nessun assist (Callahan)'):'')}
 else if(k==='pl1'){t='Chi ha fatto il pull?';const c=UI.P.ed?allPts(g)[UI.P.ed.pi]:g.cur,mj=c&&c.maj,el=mj?f.filter(i=>gOf(i)===mj):f;
  opts=ch('po','Dove è finito il disco',[['in','Dentro il campo'],['out','Fuori dal campo']]);
  if(mj&&el.length){t='Chi ha fatto il pull? ('+(mj==='M'?'uomini':'donne')+')';o=names(el)+B('unk','Non ricordo');sub='Solo giocatori della maggioranza'}else o=names(f)+B('unk','Non ricordo')}
 else if(k==='d1'){t='Chi ha difeso?';opts=ch('dk','Tipo di difesa',[['n','Normale'],['t','In tuffo'],['s','Stall out']]);o=names(f)+B('unk','Non ricordo')}
 else if(k==='in1'){t='Chi esce?';o=names(f)}
 else if(k==='in2'){const bench=g.roster.map(p=>p.id).filter(i=>UI.P.ed?i!==UI.P.o:(!f.includes(i)&&!evs(g.cur,'inj').some(e=>e.o===i)));t='Chi entra al posto di '+esc(nm(UI.P.o))+'?';o=bench.length?names(bench):'<p class="mu">Nessun giocatore disponibile.</p>'}
 else if(k==='mk'){const pt=allPts(g)[UI.P.i]||{},l=(pt.marks||{})[UI.P.s]||[];t=esc(nm(UI.P.s))+' – meta '+(UI.P.i+1);
  o=`<div class="row gfull"><span class="fx3">⭐ Giocate spettacolari</span><button data-a="mkd" data-v="star" aria-label="Togli una giocata spettacolare">−</button><b class="tac">${cnt(l,'star')}</b><button data-a="mku" data-v="star" aria-label="Aggiungi una giocata spettacolare">+</button></div><div class="row gfull"><span class="fx3">💀 Giocate da dimenticare</span><button data-a="mkd" data-v="skull" aria-label="Togli una giocata da dimenticare">−</button><b class="tac">${cnt(l,'skull')}</b><button data-a="mku" data-v="skull" aria-label="Aggiungi una giocata da dimenticare">+</button></div>`}
 /* in cima al foglio: che cosa si sta registrando, con il colore del tasto toccato, e a che passo si è */
 const cal=!UI.P.ed&&g.cur&&!poss(g.cur),st2=n=>UI.P.ed?'':' · '+n+' di 2',
  tg={g1:['goal',cal?'🎯 Callahan':'🎯 Goal'+st2(1)],g2:['goal','🎯 Goal'+(UI.P.ed?'':' di '+esc(nm(UI.P.s)))+st2(2)],g3:['goal','🎯 Goal'],cal:['goal','🎯 Callahan'],to1:['to','↻ Turnover'],to2:['to','↻ Turnover'],to2r:['to','↻ Turnover'],d1:['def','🛡 Difesa'],pl1:['goal','🥏 Pull'],in1:['inj','🩹 Infortunio'+st2(1)],in2:['inj','🩹 Infortunio'+st2(2)]}[k];
 return `<div class="modal" data-a="close"><div class="sheet" data-stop="1" role="dialog" aria-modal="true" aria-labelledby="sht">${tg?`<div class="tac"><span class="pill pkt ${tg[0]}">${tg[1]}</span></div>`:''}<h3 id="sht">${t}</h3>${sub?`<p class="mu sbt">${sub}</p>`:''}${opts}<div class="grid">${o}</div><div style="height:8px"></div><button class="big" data-a="close">${k==='mk'?'Fatto':'Annulla'}</button></div></div>`}
