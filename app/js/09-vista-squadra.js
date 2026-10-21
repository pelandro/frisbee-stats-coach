import {S, UI} from './00a-stato.js';
import {esc} from './01-util.js';
import {dupBox, dupNums, TM, tnum} from './03-stato-dati.js';
import {swp} from './14-scorrimento-menu.js';
import {empty} from './17-stati-vuoti.js';
export function teamHtml(){
 const sg=(a,id,cur,opts)=>`<div class="seg2">${opts.map(([r,l])=>`<button data-a="${a}" data-v="${id}" data-r="${r}" class="${cur===r?'on':''}">${l}</button>`).join('')}</div>`;
 const RO=[['H','Handler'],['C','Cutter']],LI=[['O','Att.'],['D','Dif.']],GE=[['M','M'],['F','F']];
 const T=S.tm?TM(S.tm):null;if(S.tm&&!T)S.tm=null;
 const nv=p=>T?tnum(T,p):p.num;
 const DU=T||!S.teams.length?dupNums(T?S.roster.filter(p=>T.mem.includes(p.id)):S.roster,nv):[],dset=new Set(DU.flatMap(([k,a])=>a.map(p=>p.id)));
 const nu=p=>{const v=nv(p);return v==null||v===''?9999:+v};
 const L=(T?S.roster.filter(p=>T.mem.includes(p.id)):S.roster).slice();if(UI.TSORT==='num')L.sort((a,b)=>nu(a)-nu(b));else if(UI.TSORT==='name')L.sort((a,b)=>a.name.localeCompare(b.name));
 const tb=(v,l)=>`<button data-a="tsort" data-v="${v}" class="${UI.TSORT===v?'on':''}">${l}</button>`;
 const chip=(a,v,l,on)=>`<button class="chip${on?' on':''}" data-a="${a}" data-v="${v}">${l}</button>`;
 const tmEd=T?`<div class="sepb"><div class="mu mb6">Nome squadra</div><input id="tmn" value="${esc(T.name)}" autocomplete="off"><div class="mu lbm">Categoria</div><div class="row segc"><button data-a="tmcat" data-v="O" class="${T.cat!=='M'?'on':''}">Open</button><button data-a="tmcat" data-v="M" class="${T.cat==='M'?'on':''}">Mixed</button></div><div class="mu lbm">Tipo di partita</div><div class="row segc"><button data-a="tmmode" data-v="grass" class="${T.mode==='grass'?'on':''}">🌱 Grass 7v7</button><button data-a="tmmode" data-v="beach" class="${T.mode==='beach'?'on':''}">🏖 Beach 5v5</button></div><button class="big red mt16" data-a="tmdel">Elimina squadra</button></div>`:'';
 const tmCard=`<h2>Squadre</h2><div class="card"><div class="chips">${chip('tmsel','','Tutti · '+S.roster.length,!T)}${S.teams.map(t=>chip('tmsel',t.id,esc(t.name)+' · '+t.mem.length,T&&T.id===t.id)).join('')}<button class="chip" data-a="tmnew">＋ Nuova squadra</button></div>${S.teams.length?'':'<div class="mu" style="font-size:13px;margin-top:8px">Crea una squadra per ogni tua formazione (per esempio Open o Mixed): ognuna ha i suoi giocatori e i suoi numeri di maglia. Lo stesso giocatore può stare in più squadre con numeri diversi.</div>'}${tmEd}</div>`;
 const addRow=`<div class="card" style="padding:10px"><div class="row" style="gap:8px"><input id="np" placeholder="Nuovo giocatore" autocomplete="off" style="flex:1;min-height:44px;padding:8px 12px"><input id="npn" type="number" inputmode="numeric" placeholder="N°" style="flex:none;width:64px;min-height:44px;padding:8px;text-align:center"><button class="pri" data-a="add" style="flex:none;min-height:44px;padding:0 16px;font-size:20px">＋</button></div>
  <div class="prc mt8">${[['nrole',UI.NR,RO],['nline',UI.NL,LI],['ngen',UI.NG,GE]].map(([a,c,o])=>`<div class="seg2">${o.map(([r,l])=>`<button data-a="${a}" data-v="${r}" class="${c===r?'on':''}">${l}</button>`).join('')}</div>`).join('')}</div>
  <div class="mu fs12 mt6">Ruolo, linea e genere sono facoltativi (il genere serve solo nel Mixed) e si cambiano quando vuoi.${T?' Il nuovo giocatore entra in questa squadra.':''}</div></div>`;
 const out=T?S.roster.filter(p=>!T.mem.includes(p.id)):[];
 const outCard=T&&out.length?`<h2>Aggiungi a ${esc(T.name)}</h2><div class="card"><div class="chips">${out.length>1?chip('tmadd','*','＋ Tutti',false):''}${out.map(p=>chip('tmadd',p.id,'＋ '+esc(p.name),false)).join('')}</div><div class="mu fs12 mt8">Dalla rosa generale: il numero di maglia si imposta poi in questa squadra.</div></div>`:'';
 return `${tmCard}<h2>Rosa · ${T?esc(T.name)+' · ':''}${L.length} giocatori</h2>${addRow}
 ${dupBox(DU)}${L.length>1?`<div style="display:flex;gap:10px;align-items:center;margin:0 0 10px"><span class="mu" style="flex:none;font-size:13px;padding-left:4px">Ordina</span><div class="segc" style="flex:1">${tb('ins','Inserimento')}${tb('num','Numero')}${tb('name','Nome')}</div></div>`:''}
 <div class="card swc rost">${L.length?L.map(p=>swp('p:'+p.id,T?'tmrm':'del',p.id,T?'Togli':'Elimina',T?'Togli dalla squadra':'Elimina giocatore',`<div class="pr"><div class="prt"><input id="rn_${p.id}" type="number" inputmode="numeric" placeholder="N°" value="${nv(p)==null?'':nv(p)}" class="pnum${dset.has(p.id)?' dup':''}"${dset.has(p.id)?' aria-invalid="true"':''}><input id="rnm_${p.id}" value="${esc(p.name)}" class="pnm" autocomplete="off"></div><div class="prc">${sg('prole',p.id,p.role,RO)}${sg('pline',p.id,p.line,LI)}${sg('pgen',p.id,p.gen,GE)}</div></div>`,'',T?'unlink':'trash','rw')).join(''):T?empty('team','Squadra vuota','Aggiungi giocatori dalla rosa qui sotto, oppure scrivi un nome qui sopra e tocca +.',null,'in'):empty('team','Nessun giocatore ancora','Scrivi un nome qui sopra e tocca +. Numero, ruolo e linea sono facoltativi.',null,'in')}</div>
 ${outCard}${!T&&S.roster.some(p=>/^\s*#\s*\d/.test(p.name))?'<button class="big" data-a="fixnums">🔢 Sposta i numeri dai nomi</button>':''}`}
