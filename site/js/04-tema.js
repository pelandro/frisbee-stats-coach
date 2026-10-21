import {S} from './00a-stato.js';
const PFC=[['Verde','#0c7a55','#34d17a','#18864b'],['Blu','#0a6be0','#64a8ff','#1a6fd6'],['Viola','#6a4fd6','#a594ff','#6a56d0'],['Arancio','#d45f00','#ff9f3f','#c25a00'],['Teal','#0e8c98','#3fd0dc','#0f8a94'],['Rosso','#d3294f','#ff6b8a','#c2284a'],['Grafite','#3a3a42','#c8c8d0','#55555e']];
export const hx=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
export const mixc=(a,b,t)=>{const x=hx(a),y=hx(b);return '#'+x.map((v,i)=>Math.round(v+(y[i]-v)*t).toString(16).padStart(2,'0')).join('')};
const lumc=h=>{const[r,g,b]=hx(h);return(.299*r+.587*g+.114*b)/255};
export function pfCol(){const c=S.pf.c;if(/^#[0-9a-f]{6}$/i.test(c)){let a=c.toLowerCase(),n=0;while(lumc(a)>.5&&n++<8)a=mixc(a,'#000000',.15);return[a,lumc(a)<.45?mixc(a,'#ffffff',.45):a,mixc(a,'#000000',.1)]}const q=PFC[+c]||PFC[0];return[q[1],q[2],q[3]]}
let PFK='';
export function applyPf(){const[a,da,df]=pfCol(),k=a+da+df;if(k===PFK)return;PFK=k;
 const sl=mixc(a,'#ffffff',.9),sd=mixc(da,'#000000',.8),rg=hx(a).join(','),rd=hx(da).join(',');
 const lt=`--ac:${a};--acf:${a};--sortbg:${sl};--acr:${rg}`,dk=`--ac:${da};--acf:${df};--sortbg:${sd};--acr:${hx(df).join(',')}`;
 const bg=r=>`#app::before{background:radial-gradient(90% 300px at 18% 0,rgba(${r},.13),transparent 70%),radial-gradient(70% 260px at 95% 10%,rgba(10,132,255,.08),transparent 70%)}`;
 let st=document.getElementById('pfs');if(!st){st=document.createElement('style');st.id='pfs';document.head.appendChild(st)}
 st.textContent=`:root{${lt}}${bg(rg)}.hero .pn{background:linear-gradient(140deg,${mixc(a,'#ffffff',.25)},${a} 60%,${mixc(a,'#000000',.25)});box-shadow:0 6px 18px rgba(${rg},.3)}@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){${dk}}:root:not([data-theme="light"])${bg(rd)}}:root[data-theme="dark"]{${dk}}:root[data-theme="dark"]${bg(rd)}`}
let GLK='';
export function applyGlass(){const v=S.glass==null?55:Math.max(0,Math.min(100,+S.glass||0)),t=v/100;if(GLK===String(v))return;GLK=String(v);
 const la=.32+.6*t,da=.3+.6*t,bl=Math.round(16+18*t),f=x=>Math.min(.97,x).toFixed(3);
 let st=document.getElementById('glss');if(!st){st=document.createElement('style');st.id='glss';document.head.appendChild(st)}
 const dk=`--glass:rgba(36,36,40,${f(da)});--glass2:rgba(54,54,58,${f(da+.16)});--bar2:rgba(0,0,0,${f(.6+.34*t)})`;
 st.textContent=`:root{--glass:rgba(249,249,251,${f(la)});--glass2:rgba(255,255,255,${f(la+.16)});--gblur:${bl}px;--bar2:rgba(242,242,247,${f(.62+.34*t)})}@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){${dk}}}:root[data-theme="dark"]{${dk}}`}
export const glassLbl=()=>{const v=S.glass==null?55:+S.glass;return v<34?'Trasparente':v<67?'Bilanciato':'Colorato'};
