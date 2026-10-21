
export const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const dec=(v,d)=>Number(v).toFixed(d).replace('.',','),fpm=v=>v>0?'+'+v:v<0?'\u2212'+(-v):'0';
/* tasto spento ma toccabile: classe .off + aria-disabled + motivo (data-why) */
export const offA=(why,cls)=>{cls=cls||'';return why?` class="${cls?cls+' ':''}off" aria-disabled="true" aria-description="${esc(why)}" data-why="${esc(why)}"`:(cls?` class="${cls}"`:'')};
