import {esc} from './01-util.js';
import {dupBox, dupNums} from './03-stato-dati.js';
import {np} from './05-helper-partita.js';
import {genFull, isMx} from './24-regole-mixed.js';
export function lineup(g,st){const DU=dupNums(g.roster,p=>p.num),ord=p=>p.role==='H'?0:p.role==='C'?1:2,nu=p=>p.num==null||p.num===''?999:+p.num;
 const grp=l=>g.roster.filter(p=>l==='N'?!p.line:p.line===l).sort((a,b)=>ord(a)-ord(b)||nu(a)-nu(b));
 const order=st==='D'?['D','O','N']:['O','D','N'],names={O:'Linea attacco',D:'Linea difesa',N:'Senza linea'},any=g.roster.some(p=>p.line);
 const gf=isMx(g)?genFull(g):{},tile=p=>{const dim=!g.sel.includes(p.id)&&gf[p.gen];return `<button data-a="tog" data-v="${p.id}" class="ptile ${g.sel.includes(p.id)?'on':''}${dim?' dim':''}" aria-pressed="${g.sel.includes(p.id)}"${dim?' aria-disabled="true"':''}><span class="pn ${p.role==='H'?'rH':p.role==='C'?'rC':''}">${p.num==null||p.num===''?'·':esc(p.num)}</span><span class="pi"><b>${esc(p.name)}</b><span>${p.role==='H'?'Handler · ':p.role==='C'?'Cutter · ':''}${np(g,p.id)} su ${g.points.length}${p.role?'':g.points.length===1?' meta':' mete'}</span></span></button>`};
 const dbx=dupBox(DU);
 if(isMx(g)){const GL={M:'uomini',F:'donne',X:'senza genere'},LN={O:'Attacco',D:'Difesa',N:'Senza linea'},sg={M:'',F:'',X:''};
  return dbx+order.flatMap(l=>['M','F','X'].map(k=>[l,k])).map(([l,k])=>{const a=grp(l).filter(p=>(p.gen||'X')===k);if(!a.length)return '';const on=a.filter(p=>g.sel.includes(p.id)).length,t=any?LN[l]+' '+GL[k]:GL[k][0].toUpperCase()+GL[k].slice(1);
   return `<div class="mu lb">${sg[k]}${t}${any&&l===st?' · consigliata':''}${on?` · ${on} scelt${on===1?'o':'i'}`:''}</div><div class="grid">${a.map(tile).join('')}</div>`}).join('')}
 return dbx+order.map(l=>{const a=grp(l);if(!a.length)return '';return `${any?`<div class="mu lb">${names[l]}${l===st?' · consigliata':''}</div>`:''}<div class="grid">${a.map(tile).join('')}</div>`}).join('')}
