/* ---- Linee salvate: da 1 a 6 linee con un nome («Attacco», «Zona»), scelte con un tocco nella partita ----
   S.lines = [{id, name, ids}] (assente finché non se ne crea una). Valgono per tutta la rosa: in una partita compaiono quelle con almeno metà dei giocatori presenti. */
import {S, UI} from './00a-stato.js';
import {esc} from './01-util.js';
import {TM, tv} from './03-stato-dati.js';
import {toast} from './21-avvisi.js';
import {dn, needN} from './24-regole-mixed.js';
export const LN_MAX=6;
const all=()=>S.lines||[];
const same=(a,b)=>a.length===b.length&&a.every(x=>b.includes(x));
/* le linee utilizzabili in questa partita, con i soli giocatori presenti (al massimo quanti ne servono in campo) */
export const linesFor=g=>all().map(l=>({id:l.id,name:l.name,n:l.ids.length,ids:l.ids.filter(i=>g.roster.some(p=>p.id===i)).slice(0,g.maxp||5)})).filter(x=>x.ids.length&&x.ids.length*2>=Math.min(x.n,g.maxp||5)).map(x=>Object.assign(x,{on:same(x.ids,g.sel)}));
/* la linea scelta adesso si può salvare: completa, non già salvata, e c'è posto */
export const canSaveLine=g=>g.sel.length>=needN(g)&&all().length<LN_MAX&&!all().some(l=>same(l.ids,g.sel));
/* dopo l'eliminazione di un giocatore dalla rosa */
export const linesDrop=id=>all().forEach(l=>{l.ids=l.ids.filter(x=>x!==id)});
const nuovo=ids=>{S.lines=all();let k=S.lines.length+1;while(S.lines.some(l=>l.name==='Linea '+k))k++;const l={id:'l'+Date.now()+Math.floor(Math.random()*999),name:'Linea '+k,ids};S.lines.push(l);return l};
/* scheda in Squadra: le linee come tasti; toccandone una si cambiano nome e giocatori */
export function linesCard(){
 if(!S.roster.length)return '';
 const L=all(),e=L.find(l=>l.id===UI.LNE),T=S.tm?TM(S.tm):null;
 let ed='';
 if(e){const P=S.roster.filter(p=>!T||T.mem.includes(p.id)||e.ids.includes(p.id)).map(p=>T?tv(p,T):p).sort((a,b)=>(a.num==null||a.num===''?999:+a.num)-(b.num==null||b.num===''?999:+b.num)||a.name.localeCompare(b.name,'it'));
  ed=`<div class="sepb"><div class="mu mb6">Nome della linea</div><input id="lnn" aria-label="Nome della linea" value="${esc(e.name)}" autocomplete="off"><div class="mu lbm">Giocatori · ${e.ids.length}</div><div class="chips lnp">${P.map(p=>{const on=e.ids.includes(p.id);return `<button class="chip${on?' on':''}" aria-pressed="${on}" data-a="lntog" data-v="${p.id}">${esc(dn(p))}</button>`}).join('')}</div><div class="row mt12"><button data-a="lndel" class="red">Elimina linea</button><button data-a="lned" data-v="${e.id}" class="pri">Fatto</button></div></div>`}
 return `<h2>Linee salvate</h2><div class="card">${L.length?`<div class="chips">${L.map(l=>`<button class="chip${e===l?' on':''}" aria-pressed="${e===l}" data-a="lned" data-v="${l.id}">${esc(l.name)} · ${l.ids.length}</button>`).join('')}${L.length<LN_MAX?'<button class="chip" data-a="lnnew">＋ Nuova linea</button>':''}</div>`:`<div class="mu fs13">Prepara fino a ${LN_MAX} linee con un nome (per esempio «Attacco» o «Zona»): in partita le scegli con un tocco, poi cambi chi serve.</div><button class="mt8 w100" data-a="lnnew">＋ Nuova linea</button>`}${ed}</div>`}
export function linesAct(a,v,g){
 if(a==='lnnew'){if(all().length<LN_MAX){const l=nuovo([]);UI.LNE=l.id;UI.OPA='lned'}}
 else if(a==='lned')UI.LNE=UI.LNE===v?null:v;
 else if(a==='lntog'){const l=all().find(x=>x.id===UI.LNE);if(l)l.ids=l.ids.includes(v)?l.ids.filter(x=>x!==v):l.ids.concat([v])}
 else if(a==='lndel'){const i=all().findIndex(x=>x.id===UI.LNE);if(i>=0){const l=S.lines.splice(i,1)[0];UI.LNE=null;toast('Linea «'+l.name+'» eliminata',{undo:()=>{S.lines.splice(Math.min(i,S.lines.length),0,l)}})}}
 else if(a==='lnuse'){const l=g&&!g.cur&&linesFor(g).find(x=>x.id===v);if(l){UI.SELFX=true;g.sel=l.ids;const m=needN(g)-l.ids.length;if(m>0)toast('Linea «'+l.name+'»: '+(m===1?'manca 1 giocatore':'mancano '+m+' giocatori'))}}
 else if(a==='lnsave'){if(g&&canSaveLine(g)){const l=nuovo(g.sel.slice());toast('Salvata come «'+l.name+'»: il nome si cambia in Squadra',{undo:()=>{S.lines=S.lines.filter(x=>x!==l);return 'Linea non salvata'}})}}}
export const lineName=(id,v)=>{const l=all().find(x=>x.id===id),n=String(v||'').replace(/[<>]/g,'').trim().slice(0,40);if(l&&n){l.name=n;return true}return false};
