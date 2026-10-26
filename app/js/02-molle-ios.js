/* ---- molle stile iOS: curve "spring" come SwiftUI (response, dampingFraction) ---- */

/* durate in millisecondi per le animazioni scritte in JavaScript: sono le stesse di --mv-* nei fogli di stile */
export const MV={press:90,fast:150,base:220,fx:300};
export const SPR=(()=>{const mk=(resp,damp)=>{const k=Math.pow(2*Math.PI/resp,2),c=4*Math.PI*damp/resp,w0=Math.sqrt(k),z=c/(2*w0),wd=w0*Math.sqrt(Math.max(1e-6,1-z*z));
  const x=t=>z<1?1-Math.exp(-z*w0*t)*(Math.cos(wd*t)+z*w0/wd*Math.sin(wd*t)):1-(1+w0*t)*Math.exp(-w0*t);
  let T=0;for(let t=0;t<3;t+=.004){if(Math.abs(x(t)-1)>.0025)T=t}T=Math.max(.2,T+.004);
  const n=Math.min(70,Math.max(26,Math.round(T*64))),p=[];for(let i=0;i<=n;i++)p.push(+x(T*i/n).toFixed(4));p[n]=1;
  return{e:'linear('+p.join(',')+')',d:Math.round(T*1000)}};
 /* durate pensate per la registrazione rapida: da 270 a 350 ms (i primi 150 ms fanno già quasi tutto il movimento); gel = solo la pastiglia che scorre nei selettori */
 const S0={snappy:mk(.22,.86),bouncy:mk(.30,.72),smooth:mk(.26,1),sheet:mk(.30,.88),gel:mk(.36,.66)};
 let ok=false;try{ok=CSS.supports('transition-timing-function','linear(0, 0.5, 1)')}catch(e){}
 const FB={snappy:'cubic-bezier(.25,.9,.35,1)',bouncy:'cubic-bezier(.3,1.3,.45,1)',smooth:'cubic-bezier(.25,.8,.3,1)',sheet:'cubic-bezier(.22,1.06,.36,1)',gel:'cubic-bezier(.3,1.42,.45,1)'};
 const R={ok};Object.keys(S0).forEach(k=>{R[k]=ok?S0[k].e:FB[k];R[k+'D']=ok?S0[k].d:Math.min(360,S0[k].d)});
 try{const st=document.createElement('style');st.id='sprs';st.textContent=':root{'+Object.keys(S0).map(k=>'--spr-'+k+':'+R[k]+';--spr-'+k+'-d:'+R[k+'D']+'ms').join(';')+';'+Object.keys(MV).map(k=>'--mv-'+k+':'+MV[k]+'ms').join(';')+'}';document.head.appendChild(st)}catch(e){}
  return R})();
