import {UI} from './00a-stato.js';
import {CHD} from './30-icone-navigazione.js';
import {curCat, inc} from './16-aggregati-linee.js';
import {isMx} from './24-regole-mixed.js';
export const OPEN={},DRAFT={};
export const inPer=(g,i)=>UI.PER==='all'||(UI.PER==='h1'?(g.half==null||i<g.half):(g.half!=null&&i>=g.half));
export const ctxOk=p=>UI.CTX==='all'||(UI.CTX==='ao'?p.type==='O'&&!p.z:UI.CTX==='az'?p.type==='O'&&!!p.z:UI.CTX==='do'?p.type==='D'&&!p.z:p.type==='D'&&!!p.z);
export function fv(g,nc){if(UI.PER==='all'&&(nc||UI.CTX==='all'))return g;const ci=g.points.length,ok=(p,i)=>inPer(g,i)&&(nc||ctxOk(p));return Object.assign({},g,{points:g.points.filter((p,i)=>ok(p,i)),cur:g.cur&&ok(g.cur,ci)?g.cur:null,tos:g.tos.filter(x=>inPer(g,x.pt))})}
function zoneAny(gs){return gs.some(g=>g.points.some(p=>p.z)||(g.cur&&g.cur.z))}
/* riga con interruttore (iOS): titolo, spiegazione e il comando acceso/spento; data-v dice cosa succede al tocco */
export const swRow=(title,desc,on,a,v)=>`<div class="swr"><div class="swt"><b>${title}</b><div class="mu fs12">${desc}</div></div><button class="swi${on?' on':''}" role="switch" aria-checked="${!!on}" aria-label="${title}" data-a="${a}" data-v="${v}"><i></i></button></div>`;
export function viewBar(){const on=!!UI.SHOWX;return `<div class="card">${swRow('Statistiche avanzate',on?'Aggiunge le colonne avanzate e la tabella dei passaggi per giocatore':'Mostra le colonne avanzate e i passaggi per giocatore',on,'view','t')}</div>`}
/* filtri di periodo e contesto: una riga che dice cosa è attivo; si apre per cambiarli. full = nelle tabelle di Dettagli c'è anche il filtro per genere */
const FLB={ao:'attacco vs uomo',az:'attacco vs zona',do:'noi a uomo',dz:'noi a zona'};
export function filtBar(g,full){const gs=g?[g]:inc(),zn=zoneAny(gs)||UI.CTX!=='all',mx=full&&(g?isMx(g):curCat()==='M'),act=UI.PER!=='all'||UI.CTX!=='all';
 const lab=[UI.PER==='h1'?'1° half':UI.PER==='h2'?'2° half':'',FLB[UI.CTX]||''].filter(Boolean).join(' · ');
 const b=(k,v,l,cur)=>`<button data-a="${k}" data-v="${v}" class="${cur===v?'on':''}">${l}</button>`;
 const cb=(v,l)=>`<button class="chip ${UI.CTX===v?'on':''}" data-a="ctx" data-v="${v}">${l}</button>`;
 const body=OPEN.filt?`<div class="flb"><div class="mu mb6">Periodo</div><div class="row segc">${b('per','all','Tutta',UI.PER)}${b('per','h1','1° half',UI.PER)}${b('per','h2','2° half',UI.PER)}</div>${zn?`<div class="mu lbm">Contesto (difesa a uomo o a zona)</div><div class="chips">${cb('all','Tutto')}${cb('ao','Attacco vs uomo')}${cb('az','Attacco vs zona')}${cb('do','Noi a uomo')}${cb('dz','Noi a zona')}</div>`:''}${mx?`<div class="mu lbm">Giocatori nelle tabelle</div><div class="chips">${['all','M','F'].map(v=>`<button class="chip ${UI.GEN===v?'on':''}" data-a="gen" data-v="${v}">${v==='all'?'Tutti':v==='M'?'Uomini':'Donne'}</button>`).join('')}</div>`:''}${act?`<div class="mu fs13 mt8">${g&&g.half==null&&UI.PER==='h2'?'Half non ancora segnato in questa partita: il 2° half è vuoto. ':''}I filtri valgono per tutta la statistica. PDF e testo restano completi.</div>`:''}</div>`:'';
 return `<div class="card flt"><div class="flh"><button class="hdb" data-a="open" data-v="filt" aria-expanded="${!!OPEN.filt}"><span>Filtri <small class="${act?'fon':'mu'}">${act?lab:'nessuno'}</small></span>${CHD}</button>${act?'<button class="chip alt sm" data-a="fclr">Togli</button>':''}</div>${body}</div>`}
export const zoneBar=c=>`<div class="zrow"><span class="mu" style="font-size:var(--fs-note);line-height:1.25">${c.type==='O'?'Difesa avversaria':'La nostra difesa'}</span><div class="seg"><button data-a="zone" data-v="m" class="${c.z?'':'on'}">Uomo</button><button data-a="zone" data-v="z" class="${c.z?'on':''}">Zona</button></div></div>`;
