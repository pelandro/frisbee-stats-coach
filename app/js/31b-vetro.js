/* ---- Vetro liquido (Liquid Glass di iOS 26): scelta del livello e rifrazione dei bordi ----
   Il CSS (css/12-vetro-liquido.css) disegna il materiale; questo file decide COSA il dispositivo sa fare, e dove serve aggiunge la rifrazione:
     refract  Chromium (Chrome, Android): un filtro SVG sposta il fondo ai bordi della barra, con aberrazione cromatica (3 passate sfalsate sui canali R, G, B)
     css      Safari/WebKit e il resto: solo CSS. WebKit non applica i filtri SVG al fondo (backdrop-filter): qui NON si prova nemmeno, per non perdere la sfocatura
     solid    «riduci trasparenza», nessun backdrop-filter, dispositivi molto lenti o con il risparmio dati: superficie opaca
   Prova a mano: aggiungi all'indirizzo ?vetro=refract, ?vetro=css o ?vetro=solid.
   Il calcolo della mappa di spostamento (bordo a «squircle» convesso, legge di Snell, distanza con segno) è adattato da LiquidLens
   (https://github.com/DevBehindYou/liquidlens, licenza MIT, © 2026 Ashutosh Sharma): testo della licenza in docs/LICENZE-TERZE-PARTI.md. */
import {S} from './00a-stato.js';
const NS='http://www.w3.org/2000/svg',FID='lg-bar',TOPE=640;   /* TOPE: lato massimo (px) della bitmap della mappa: oltre, si calcola più piccola e la si stira (costo di calcolo) */
let LV='css',MAP=null,KEY='',TMV=0;   /* LV: livello in uso · MAP: ultima mappa · KEY: dimensioni della mappa · TMV: attesa prima di ricalcolare */
const mm=q=>{try{return matchMedia(q).matches}catch(e){return false}};
const hasBF=()=>{try{return CSS.supports('backdrop-filter','blur(1px)')||CSS.supports('-webkit-backdrop-filter','blur(1px)')}catch(e){return false}};
const isChromium=()=>((navigator.userAgentData&&navigator.userAgentData.brands)||[]).some(b=>/Chrom/.test(b.brand));
const cv=(n,d)=>{const v=parseFloat(getComputedStyle(document.documentElement).getPropertyValue(n));return isNaN(v)?d:v};
function livello(){
 let q='';try{q=new URLSearchParams(location.search).get('vetro')||''}catch(e){}
 if(S.fxr||S.hic||mm('(prefers-reduced-transparency: reduce)')||!hasBF())return 'solid';   /* S.fxr / S.hic: modalità campo (vedi applyField) */
 if(q==='solid'||q==='css')return q;
 if(!isChromium())return 'css';
 if(q==='refract')return 'refract';
 const c=navigator.connection;
 if((navigator.deviceMemory&&navigator.deviceMemory<=2)||(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=2)||(c&&c.saveData))return 'css';   /* dispositivo lento o risparmio dati: niente filtro per pixel */
 return 'refract'}

/* profilo di rifrazione di un bordo convesso (0…1 lungo lo spessore): pendenza → angolo d'incidenza → legge di Snell (aria 1, vetro 1,5) → deviazione */
let PROF=null;
function profilo(){if(PROF)return PROF;const N=128,f=u=>Math.pow(1-Math.pow(1-Math.min(Math.max(u,0),1),4),.25),a=[];let m=0;
 for(let i=0;i<=N;i++){const t=i/N,e=.001,s=(f(t+e)-f(t-e))/(2*e),t1=Math.atan(s),t2=Math.asin(Math.min(1,Math.sin(t1)/1.5)),d=Math.tan(t1-t2);a.push(d);if(d>m)m=d}
 return PROF=a.map(v=>m>0?v/m:0)}
const camp=t=>{const P=profilo(),x=Math.min(Math.max(t,0),1)*(P.length-1),i=Math.floor(x),fr=x-i;return P[i]*(1-fr)+P[Math.min(i+1,P.length-1)]*fr};
const sd=(x,y,w,h,r)=>{const qx=Math.abs(x-w/2)-(w/2-r),qy=Math.abs(y-h/2)-(h/2-r);return Math.hypot(Math.max(qx,0),Math.max(qy,0))+Math.min(Math.max(qx,qy),0)-r};   /* distanza con segno dal rettangolo arrotondato */
/* mappa di spostamento: R = spostamento in x, G = spostamento in y, 128 = nessuno. dir: verso (−1 dal bordo verso l'interno).
   ATTENZIONE: Chromium disegna una bitmap in feImage alla sua dimensione naturale, ignorando width/height: una mappa più piccola dell'elemento lascerebbe
   scoperte le fasce a destra e in basso (che si sposterebbero di mezzo «scale»). Per questo la bitmap è grande quanto l'elemento; se va ridotta (elementi grandi)
   la si avvolge in un SVG della dimensione giusta, che la stira. */
export function mappaSpostamento(w,h,raggio,bordo,dir){
 const s=Math.min(1,TOPE/Math.max(w,h)),W=Math.max(8,Math.round(w*s)),H=Math.max(8,Math.round(h*s)),R=Math.max(1,raggio*s),B=Math.max(2,bordo*s),
  c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d'),im=x.createImageData(W,H),d=im.data;
 for(let y=0;y<H;y++)for(let X=0;X<W;X++){const i=(y*W+X)*4,dist=sd(X+.5,y+.5,W,H,R),dp=-dist;let rx=0,ry=0;
  if(dist<0&&dp<B){const m=camp(dp/B)*dir,gx=sd(X+1.5,y+.5,W,H,R)-sd(X-.5,y+.5,W,H,R),gy=sd(X+.5,y+1.5,W,H,R)-sd(X+.5,y-.5,W,H,R),gl=Math.hypot(gx,gy)||1;rx=gx/gl*m;ry=gy/gl*m}
  d[i]=128+rx*127;d[i+1]=128+ry*127;d[i+2]=128;d[i+3]=255}
 x.putImageData(im,0,0);const url=c.toDataURL();
 return s<1?'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><image href="${url}" width="${W}" height="${H}"/></svg>`):url}

const CH=(n,k,sc)=>`<feDisplacementMap in="SourceGraphic" in2="m" scale="${sc}" xChannelSelector="R" yChannelSelector="G" result="d${n}"/><feColorMatrix in="d${n}" type="matrix" values="${k}" result="c${n}"/>`;
function filtro(w,h,url,sc,ca){
 let svg=document.getElementById('lg-svg');
 if(!svg){svg=document.createElementNS(NS,'svg');svg.id='lg-svg';svg.setAttribute('width','0');svg.setAttribute('height','0');svg.setAttribute('aria-hidden','true');svg.style.cssText='position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  svg.innerHTML=`<filter id="${FID}" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%"></filter>`;document.body.appendChild(svg)}
 const f=svg.firstChild,img=`<feImage href="${url}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/>`;
 f.innerHTML=ca>.005
  ?img+CH('r','1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0',(sc*(1+ca)).toFixed(2))+CH('g','0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0',sc.toFixed(2))+CH('b','0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0',(sc*(1-ca)).toFixed(2))
   +'<feBlend in="cr" in2="cg" mode="screen" result="rg"/><feBlend in="rg" in2="cb" mode="screen"/>'
  :img+`<feDisplacementMap in="SourceGraphic" in2="m" scale="${sc.toFixed(2)}" xChannelSelector="R" yChannelSelector="G"/>`}

function misure(){const te=document.getElementById('tabs');if(!te)return null;const r=te.getBoundingClientRect(),w=Math.round(r.width),h=Math.round(r.height);if(w<8||h<8)return null;
 return{te,w,h,raggio:Math.min(parseFloat(getComputedStyle(te).borderTopLeftRadius)||h/2,h/2)}}
/* durante la transizione di larghezza (barra che si rimpicciolisce, scheda in più) la mappa si stira; a transizione finita si ricalcola */
function adatta(){if(LV!=='refract')return;sombra();const m=misure();if(!m)return;const f=document.getElementById(FID),img=f&&f.querySelector('feImage');if(img){img.setAttribute('width',m.w);img.setAttribute('height',m.h)}
 clearTimeout(TMV);TMV=setTimeout(ricalcola,140)}
function ricalcola(){if(LV!=='refract')return;const m=misure();if(!m)return;
 const sc=cv('--lg-refr',26),bz=Math.min(cv('--lg-bezel',22),m.h/2-1),ca=Math.max(0,Math.min(.3,cv('--lg-ca',.12))),dir=cv('--lg-dir',-1)<0?-1:1,key=[m.w,m.h,Math.round(m.raggio),Math.round(bz),dir].join('x');
 if(key!==KEY){KEY=key;MAP=mappaSpostamento(m.w,m.h,m.raggio,bz,dir)}
 filtro(m.w,m.h,MAP,sc,ca)}

/* Ombra di profondità della barra nel livello refract: un div gemello dietro la barra (vedi css/12-vetro-liquido.css), allineato alla barra a ogni misura */
let NT=0;   /* transizioni in corso sulla barra: finché ce ne sono, l'ombra si riallinea a ogni fotogramma */
function sombra(){const sh=document.getElementById('lg-sombra'),te=document.getElementById('tabs');if(!sh||!te)return;const r=te.getBoundingClientRect();
 if(LV!=='refract'||r.width<8||r.height<8){sh.style.display='none';return}
 sh.style.cssText='display:block;left:'+r.left.toFixed(2)+'px;top:'+r.top.toFixed(2)+'px;width:'+r.width.toFixed(2)+'px;height:'+r.height.toFixed(2)+'px'}
function segui(){sombra();if(NT>0)requestAnimationFrame(segui)}

/* applica il livello: attributo su <html> (lo leggono i CSS) e, solo per refract, la regola con il filtro sul fondo della barra e l'ombra gemella.
   La regola sta in un <style> creato qui, non nei fogli: così WebKit non vede mai un url() dentro backdrop-filter e il riferimento #lg-bar è del documento. */
function applica(){
 LV=livello();document.documentElement.setAttribute('data-lg',LV);
 let st=document.getElementById('lg-style'),sh=document.getElementById('lg-sombra');const te=document.getElementById('tabs');
 if(LV==='refract'&&te){ricalcola();
  if(!st){st=document.createElement('style');st.id='lg-style';st.textContent='html[data-lg="refract"] .tabs{-webkit-backdrop-filter:blur(var(--lg-blur-lens)) saturate(var(--lg-sat)) brightness(var(--lg-bri)) url(#'+FID+');backdrop-filter:blur(var(--lg-blur-lens)) saturate(var(--lg-sat)) brightness(var(--lg-bri)) url(#'+FID+')}';document.head.appendChild(st)}
  if(!sh){sh=document.createElement('div');sh.id='lg-sombra';sh.className='lg-sombra';sh.setAttribute('aria-hidden','true');te.parentNode.insertBefore(sh,te)}
  sombra()}
 else{if(st)st.remove();if(sh)sh.remove();clearTimeout(TMV)}}

/* istruzioni di avvio di questo file: eseguite da js/main.js dopo il caricamento di tutti i moduli, nell'ordine degli script originali */
let FLK='';
/* modalità campo, solo su questo dispositivo: «riduci trasparenze e animazioni» (S.fxr) e «alto contrasto» (S.hic) e «dimensione del testo» (S.tz: 0 normale, 1 grande, 2 molto grande). Gli attributi su <html> li leggono i CSS (css/15-modalita-campo.css); il vetro passa a «solid». */
export function applyField(){const tz=S.tz===1||S.tz===2?S.tz:0,k=(S.fxr?'1':'0')+(S.hic?'1':'0')+tz;if(k===FLK)return;FLK=k;const r=document.documentElement;
 if(tz)r.setAttribute('data-tz',String(tz));else r.removeAttribute('data-tz');
 if(S.fxr)r.setAttribute('data-fx','low');else r.removeAttribute('data-fx');
 if(S.hic)r.setAttribute('data-hc','1');else r.removeAttribute('data-hc');
 applica()}
export function init31b(){
 applica();
 try{const te=document.getElementById('tabs');if(te&&window.ResizeObserver)new ResizeObserver(adatta).observe(te)}catch(e){}
 addEventListener('resize',adatta);
 try{const te=document.getElementById('tabs');if(te){te.addEventListener('transitionrun',()=>{NT++;if(NT===1)requestAnimationFrame(segui)});['transitionend','transitioncancel'].forEach(n=>te.addEventListener(n,()=>{NT=Math.max(0,NT-1);sombra()}))}}catch(e){}
 for(const q of['(prefers-reduced-transparency: reduce)','(prefers-contrast: more)']){try{const l=matchMedia(q);(l.addEventListener?l.addEventListener.bind(l,'change'):l.addListener.bind(l))(applica)}catch(e){}}}
