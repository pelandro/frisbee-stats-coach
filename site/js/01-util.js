
export const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const dec=(v,d)=>Number(v).toFixed(d).replace('.',','),fpm=v=>v>0?'+'+v:v<0?'\u2212'+(-v):'0';
let GIA=null;
export const perDisegno=f=>{if(GIA)return f();GIA={};try{return f()}finally{GIA=null}};
export const unaVolta=(k,o,f)=>{if(!GIA)return f(o);const m=GIA[k]||(GIA[k]=new WeakMap());let r=m.get(o);if(r===undefined)m.set(o,r=f(o));return r};
export const offA=(why,cls)=>{cls=cls||'';return why?` class="${cls?cls+' ':''}off" aria-disabled="true" aria-description="${esc(why)}" data-why="${esc(why)}"`:(cls?` class="${cls}"`:'')};
export const stepBtns=(a,lab,cur,lo,hi,vp='',m='−',p='+')=>`<div class="stp"><button data-a="${a}" data-v="${vp}-" aria-label="${lab}: meno"${cur<=lo?' disabled':''}>${m}</button><i></i><button data-a="${a}" data-v="${vp}+" aria-label="${lab}: più"${cur>=hi?' disabled':''}>${p}</button></div>`;
export const stepRow=(a,lab,val,cur,lo,hi,{vp='',cls='',al=lab}={})=>`<div class="stpr${cls?' '+cls:''}"><b>${lab} · ${val}</b>${stepBtns(a,al,cur,lo,hi,vp)}</div>`;
