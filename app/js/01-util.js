
export const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const dec=(v,d)=>Number(v).toFixed(d).replace('.',','),fpm=v=>v>0?'+'+v:v<0?'\u2212'+(-v):'0';
/* Calcoli ripetuti dentro lo STESSO disegno. Mentre si costruisce una pagina (perDisegno) i dati non cambiano, quindi il risultato già calcolato per lo stesso oggetto si riusa.
   Fuori da un disegno non si ricorda niente: ogni chiamata ricalcola, e alla fine del disegno si butta tutto. Chi usa il risultato non lo deve modificare. */
let GIA=null;
export const perDisegno=f=>{if(GIA)return f();GIA={};try{return f()}finally{GIA=null}};
export const unaVolta=(k,o,f)=>{if(!GIA)return f(o);const m=GIA[k]||(GIA[k]=new WeakMap());let r=m.get(o);if(r===undefined)m.set(o,r=f(o));return r};
/* tasto spento ma toccabile: classe .off + aria-disabled + motivo (data-why) */
export const offA=(why,cls)=>{cls=cls||'';return why?` class="${cls?cls+' ':''}off" aria-disabled="true" aria-description="${esc(why)}" data-why="${esc(why)}"`:(cls?` class="${cls}"`:'')};
/* «−» e «+» di un numero: al minimo o al massimo il tasto è spento, così si vede che lì ci si ferma. `vp` = inizio di data-v quando la stessa azione cambia più valori */
export const stepBtns=(a,lab,cur,lo,hi,vp='',m='−',p='+')=>`<div class="stp"><button data-a="${a}" data-v="${vp}-" aria-label="${lab}: meno"${cur<=lo?' disabled':''}>${m}</button><i></i><button data-a="${a}" data-v="${vp}+" aria-label="${lab}: più"${cur>=hi?' disabled':''}>${p}</button></div>`;
/* la riga intera: «Nome · valore» e i due tasti. val = come si scrive il valore */
export const stepRow=(a,lab,val,cur,lo,hi,{vp='',cls='',al=lab}={})=>`<div class="stpr${cls?' '+cls:''}"><b>${lab} · ${val}</b>${stepBtns(a,al,cur,lo,hi,vp)}</div>`;
