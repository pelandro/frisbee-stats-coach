import {unaVolta} from './01-util.js';
import {FORMATI} from './01a-formati.js';
export const TRK_MAX=1000;
export const TRK_RV=1;
export const TRK_TIPI=['bh','fh','ha','sc','bl','ot'];   
export const TRK_YL={bh:'Backhand',fh:'Forehand',ha:'Hammer',sc:'Scoober',bl:'Blade',ot:'Altro'};
const TRK_FLD=Object.fromEntries(Object.entries(FORMATI).map(([k,q])=>[k,{L:q.fld.L,W:q.fld.W,Z:q.fld.Z,prov:0}]));   
const isN=v=>typeof v==='number'&&isFinite(v);
const real=x=>!!x&&x!=='unk'&&x!=='team';
export const trkMode=g=>g&&g.rec==='a'?'a':'s';
export function trkFld(g){const f=g&&g.fld,d=TRK_FLD[g&&TRK_FLD[g.mode]?g.mode:'grass'];
 if(f&&isN(f.L)&&isN(f.W)&&f.L>=20&&f.L<=200&&f.W>=10&&f.W<=100)return{L:f.L,W:f.W,Z:isN(f.Z)&&f.Z>=0&&f.Z<=f.L/3?f.Z:d.Z,prov:0};
 return{L:d.L,W:d.W,Z:d.Z,prov:d.prov}}
export const trkHuckM=g=>{if(g&&isN(g.hk)&&g.hk>=5&&g.hk<=100)return g.hk;const q=g&&FORMATI[g.mode];return g&&g.mode==='custom'?Math.max(5,Math.min(100,Math.round(trkFld(g).L*0.35))):q&&q.huck||35};   

export const trkCo=(c,n)=>Array.isArray(c)&&c.length===n*2&&c.every(v=>Number.isInteger(v)&&v>=0&&v<=TRK_MAX);
export const trkNorm=(fx,fy)=>[Math.round(Math.min(1,Math.max(0,fx))*TRK_MAX),Math.round(Math.min(1,Math.max(0,fy))*TRK_MAX)];   
export const trkEnc=c=>c.map(v=>v.toString(36).padStart(2,'0')).join('');
export function trkDec(s){if(typeof s!=='string'||!/^(?:[0-9a-z]{4})+$/.test(s))return null;const o=[];for(let i=0;i<s.length;i+=2){const v=parseInt(s.slice(i,i+2),36);if(v>TRK_MAX)return null;o.push(v)}return o}
export const trkC=e=>e&&e.c!=null?trkDec(e.c):null;   

export const trkFwd=(g,c)=>(c[2]-c[0])/TRK_MAX*trkFld(g).L;                                  
export const trkHuck=(g,c)=>trkCo(c,2)&&trkFwd(g,c)>=trkHuckM(g);                             
export function trkZona(g,x){const f=trkFld(g),z=f.Z/f.L*TRK_MAX;return x>=TRK_MAX-z?'att':x<=z?'dif':'mid'}   

export const trkGoalX=g=>{const f=trkFld(g);return Math.ceil(TRK_MAX-f.Z/f.L*TRK_MAX)-1};
export const trkRecov=(g,pt)=>pt&&pt[0]>trkGoalX(g)?[trkGoalX(g),pt[1]]:pt;

export function trkLen(e){   
 if(e.t==='ps')return 2;
 if(e.t==='goal')return e.a?2:1;            
 if(e.t==='to')return e.k==='s'?1:2;        
 if(e.t==='def'||e.t==='opp'||e.t==='pull')return 1;
 return 0}
const cOk=e=>{const n=trkLen(e),c=trkC(e);return !!n&&!!c&&(c.length===n*2||c.length===2)};   
export const trkEnd=e=>{const c=trkC(e);return c?[c[c.length-2],c[c.length-1]]:null;};   
export function trkEvOk(e){   
 if(e.c!=null&&!cOk(e))return 'coordinate non valide';
 if(e.t==='ps'&&!e.r)return 'passaggio senza ricevitore';
 if(e.y!=null&&!TRK_TIPI.includes(e.y))return 'tipo di lancio sconosciuto';
 if(e.q!=null&&!(Number.isInteger(e.q)&&e.q>0))return 'identificativo non valido';
 if(e.d!=null&&!(Number.isInteger(e.d)&&e.d>=0))return 'tempo non valido';
 return ''}
export function trkId(g,e){e.q=g.sq=(Number.isInteger(g.sq)?g.sq:0)+1;return e}   
export function trkStamp(g,p,e,now){trkId(g,e);if(isN(p.t0)){const d=((now==null?Date.now():now)-p.t0)/1000;if(d>=0)e.d=Math.round(d)}return e}

export function trkNormG(g){
 if(g.rec!==undefined&&g.rec!=='a')delete g.rec;
 if(g.fld!=null&&!(typeof g.fld==='object'&&isN(g.fld.L)&&isN(g.fld.W)))delete g.fld;
 if(g.hk!=null&&!(isN(g.hk)&&g.hk>=5&&g.hk<=100))delete g.hk;
 if(g.ty!==undefined&&g.ty!==1)delete g.ty;
 if(g.sl!==undefined&&g.sl!=='l')delete g.sl;
 let m=0;g.points.concat(g.cur?[g.cur]:[]).forEach(p=>p.events.forEach(e=>{if(Number.isInteger(e.q)&&e.q>m)m=e.q}));
 if(m||g.sq!=null)g.sq=Math.max(Number.isInteger(g.sq)?g.sq:0,m);   
 return g}
export function trkNormP(p){
 if(p.ra!=null&&!(Number.isInteger(p.ra)&&p.ra>=0))delete p.ra;
 if(p.rz!=null&&!(Number.isInteger(p.rz)&&p.rz>=0))delete p.rz;
 p.events.forEach(e=>{
  if(e.c!=null&&!cOk(e))delete e.c;
  if(e.y!=null&&!TRK_TIPI.includes(e.y))delete e.y;
  if(e.q!=null&&!(Number.isInteger(e.q)&&e.q>0))delete e.q;
  if(e.d!=null&&!(Number.isInteger(e.d)&&e.d>=0))delete e.d});
 return p}

export const trkPoss=p=>unaVolta('poss',p,possDi);
function possDi(p){
 const E=p.events,ra=p.ra==null?Infinity:p.ra,out=[];let cur=null;
 const tm=e=>isN(e.d)?e.d:null;
 const open=(di,from,a,t)=>{cur={di,from,a,b:null,n:0,end:null,tr:di==='us'&&a>=ra,t0:t,t1:null};out.push(cur)};
 const shut=(end,b,t)=>{cur.end=end;cur.b=b;cur.t1=t;cur=null};
 if(p.type==='O')open('us','start',0,null);
 else if(p.np&&!E.some(e=>e.t==='pull'))open('them','cont',0,null);   
 E.forEach((e,i)=>{
  if(e.t==='pull'){if(!cur)open('them','pull',i+1,tm(e))}
  else if(e.t==='ps'){if(cur&&cur.di==='us')cur.n++}
  else if(e.t==='goal'){
   if(cur&&cur.di==='us'){if(e.a)cur.n++;shut('goal',i,tm(e))}
   else if(cur){shut('callahan',i,tm(e));open('us','callahan',i,tm(e));shut('goal',i,tm(e))}}   
  else if(e.t==='to'){if(cur&&cur.di==='us'){shut('to',i,tm(e));open('them','to',i+1,tm(e))}}
  else if(e.t==='def'||e.t==='opp'){if(cur&&cur.di==='them'){shut(e.t,i,tm(e));open('us',e.t,i+1,tm(e))}}
  else if(e.t==='them'){if(cur&&cur.di==='them')shut('them',i,tm(e))}});
 if(p.rz!=null)out.forEach(q=>{if(q.b==null||q.b>=p.rz)q.tr=false});   
 return out}
export const trkDur=q=>q.t0!=null&&q.t1!=null&&q.t1>=q.t0?q.t1-q.t0:null;   
export function trkCover(pts){let pt=0,pk=0,poss=0,tr=0;
 pts.forEach(p=>{const Q=trkPoss(p).filter(q=>q.di==='us'),k=Q.filter(q=>q.tr).length;pt++;if(k)pk++;poss+=Q.length;tr+=k});
 return{pt,pk,poss,tr}}

export function trkThrows(p,g){const E=p.events,Q=trkPoss(p),out=[];
 Q.forEach((q,qi)=>{if(q.di!=='us')return;let h=null,pos=null;
  const o=q.a>0?E[q.a-1]:null;if(o&&(o.t==='def'||o.t==='opp'))pos=trkRecov(g,trkEnd(o));   
  for(let i=q.a;i<=(q.b==null?E.length-1:q.b);i++){const e=E[i],c=trkC(e),base={ei:i,q:qi,tr:q.tr};
   const geo=(f,prev)=>{const s=c&&c.length===4?[c[0],c[1]]:(!real(f)||!real(prev)||f===prev?pos:null),en=c?[c[c.length-2],c[c.length-1]]:null;pos=en;
    return{s,e:en,c:s&&en?[s[0],s[1],en[0],en[1]]:null}};
   if(e.t==='ps'){const f=e.f||h;out.push(Object.assign(base,{kind:'ps',ok:true,f:f||null,r:e.r},geo(f,h),{y:e.y||null,prev:h}));h=e.r}
   else if(e.t==='goal'&&e.a)out.push(Object.assign(base,{kind:'goal',ok:true,f:e.a,r:e.s},geo(e.a,h),{y:e.y||null,prev:h}));
   else if(e.t==='to'){
    if(e.k==='s')out.push(Object.assign(base,{kind:'stall',ok:null,f:e.p,r:null,s:null,e:null,c:null,at:c&&c.length===2?c:null}));
    else if(e.k==='p'){const f=e.f||h||null;out.push(Object.assign(base,{kind:'to',ok:false,err:'r',ek:'p',f,r:e.p},geo(f,h),{y:e.y||null,prev:h}))}
    else out.push(Object.assign(base,{kind:'to',ok:false,err:'t',ek:e.k||'l',f:e.p,r:e.r||null},geo(e.p,h),{y:e.y||null,prev:h}))}}});
 return out}

export function trkIssues(p,g){const o=[],E=p.events,Q=trkPoss(p),n=i=>'Azione '+(i+1)+': ';
 E.forEach((e,i)=>{const bad=trkEvOk(e);if(bad)o.push(n(i)+bad);
  if(e.t==='ps'&&!Q.some(q=>q.di==='us'&&i>=q.a&&(q.b==null||i<=q.b)))o.push(n(i)+'passaggio senza avere il disco')});
 trkThrows(p,g).forEach(t=>{if(!t.tr)return;const e=E[t.ei];
  if(t.kind==='ps'&&t.e&&trkZona(g,t.e[0])==='att')o.push(n(t.ei)+'passaggio con arrivo nella end zone che attacchiamo: chi riceve lì ha segnato (è una meta)');
  if((t.kind==='ps'||t.kind==='goal')&&t.s&&trkZona(g,t.s[0])==='att')o.push(n(t.ei)+'lancio che parte dalla end zone che attacchiamo: da lì non si passa');   
  if(t.kind==='ps'){
   if(!t.f)o.push(n(t.ei)+'passaggio senza lanciatore: il primo lancio di un possesso va indicato');
   else if(e.f&&real(e.f)&&real(t.prev)&&e.f!==t.prev)o.push(n(t.ei)+'il lanciatore non è chi ha ricevuto il passaggio precedente');
   if(real(t.f)&&t.f===t.r)o.push(n(t.ei)+'lanciatore e ricevitore coincidono')}
  else if(t.kind==='goal'&&real(t.f)&&real(t.prev)&&t.f!==t.prev)o.push(n(t.ei)+'chi fa assist non è chi ha ricevuto il passaggio precedente');
  else if(t.kind==='to'&&t.err==='t'&&real(t.f)&&real(t.prev)&&t.f!==t.prev)o.push(n(t.ei)+'chi lancia non è chi ha ricevuto il passaggio precedente');
  else if(t.kind==='to'&&t.err==='r'&&e.f&&real(e.f)&&real(t.prev)&&e.f!==t.prev)o.push(n(t.ei)+'chi lancia non è chi ha ricevuto il passaggio precedente')});
 return o}

export function trkDisc(p,g){const Q=trkPoss(p),E=p.events,l=Q.length?Q[Q.length-1]:null;
 if(!l||l.b!=null||l.di!=='us')return{us:false,h:null,x:null,q:null,ez:false};
 const o=l.a>0?E[l.a-1]:null;let h=null,x=o&&(o.t==='def'||o.t==='opp')?trkEnd(o):null,ez=!!x&&x[0]>trkGoalX(g);if(ez)x=trkRecov(g,x);   
 for(let i=l.a;i<E.length;i++){const e=E[i];if(e.t==='ps'){h=real(e.r)?e.r:null;x=trkEnd(e);ez=false}}   
 return{us:true,h,x,q:l,ez}}

export function trkKeep(old,ev){
 if(!old||!ev||old.t!==ev.t)return ev;
 ['q','d'].forEach(k=>{if(old[k]!=null&&ev[k]==null)ev[k]=old[k]});
 if(old.y!=null&&ev.y==null)ev.y=old.y;
 if(old.ic!=null&&ev.ic==null&&ev.t==='def')ev.ic=old.ic;
 if(old.t==='to'&&old.k===ev.k)['f','r'].forEach(k=>{if(old[k]!=null&&ev[k]==null)ev[k]=old[k]});
 if(old.c!=null&&ev.c==null&&(old.t!=='to'||(old.k==='s')===(ev.k==='s'))){const c=trkDec(old.c);if(c&&(c.length===trkLen(ev)*2||c.length===2))ev.c=old.c}   
 return ev}

export function trkScr(o,x,y){const a=x/TRK_MAX,b=y/TRK_MAX;
 return o==='l'?[1-a,1-b]:o==='u'?[b,1-a]:o==='d'?[1-b,a]:[a,b]}
export function trkUnscr(o,fx,fy){
 return o==='l'?trkNorm(1-fx,1-fy):o==='u'?trkNorm(1-fy,fx):o==='d'?trkNorm(fy,1-fx):trkNorm(fx,fy)}
