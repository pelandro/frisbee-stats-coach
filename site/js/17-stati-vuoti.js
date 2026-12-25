import {S} from './00a-stato.js';


const EMI={disc:'<ellipse cx="48" cy="58" rx="27" ry="9.5"/><path d="M24 54c3-17 45-17 48 0"/><path d="M36 58c4 3 20 3 24 0" opacity=".55"/><path d="M12 38h12M8 47h10M17 29h9" opacity=".5"/>',
 chart:'<path d="M22 74V22M22 74h54"/><path d="M31 63l13-15 12 9 18-25"/><circle cx="74" cy="32" r="3.5" fill="currentColor"/>',
 team:'<circle cx="38" cy="36" r="9"/><path d="M20 72c0-13 8-21 18-21s18 8 18 21z"/><circle cx="66" cy="40" r="7" opacity=".6"/><path d="M62 57c9 1 16 6 16 15H62" opacity=".6"/>',
 trophy:'<path d="M34 26h28v14a14 14 0 0 1-28 0z"/><path d="M34 31h-9a7 7 0 0 0 8 10M62 31h9a7 7 0 0 1-8 10M48 54v10M38 72h20"/>'};
const emSvg=k=>`<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="48" cy="48" r="44" fill="var(--sortbg)" stroke="none"/>${EMI[k]||EMI.disc}</svg>`;
export const empty=(k,t,x,acts,mode)=>`<div class="${mode==='in'?'':'card '}emp${mode?' sm':''}">${emSvg(k)}<b>${t}</b><div class="mu">${x}</div>${(acts||[]).map(([l,a,v,c])=>`<button class="big${c?' '+c:''}" data-a="${a}"${v!=null?` data-v="${v}"`:''}>${l}</button>`).join('')}</div>`;
const onbStep=(ok,n,t,x)=>`<div class="obs${ok?' ok':''}"><i>${ok?'✓':n}</i><div><b>${t}</b><div class="mu">${x}</div></div></div>`;
export function onbHtml(){const r=S.roster.length>0;
 return `<div class="card emp">${emSvg('disc')}<b>${r?'Tutto pronto':'Benvenuto'}</b><div class="mu">Registra le partite meta per meta e ottieni statistiche per giocatore, squadra, evento e avversario.</div><div class="obl">${onbStep(r,1,'Aggiungi i giocatori','Dalla tab Squadra: bastano nome e numero')}${onbStep(false,2,'Crea la partita','Scegli i presenti, l\u2019avversario e il tipo di gioco')}${onbStep(false,3,'Registra le mete','Goal, assist, turnover e difese con pochi tocchi')}</div>${r?'<button class="big pri" data-a="newg">＋ Crea la prima partita</button>':'<button class="big pri" data-a="tab" data-v="team">Aggiungi i giocatori</button>'}</div><button class="big mt8" data-a="impick">⬆ Importa backup o PDF</button><div style="height:10px"></div>`}
