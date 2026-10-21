function act2(b){
 const a=b.dataset.a,v=b.dataset.v,g=S.gid?G():null,i=b.dataset.i!=null?+b.dataset.i:null;
 if((a==='pl'&&!PLY)||(a==='ed'&&ED===null))BACKY=window.scrollY;
 if(['tab','opg','back','evo','evx','ed','pl','nfc','newg'].includes(a))NAVY=0;
 else if(a==='plx'||a==='edx'){NAVY=BACKY||0;BACKY=null}
 if(a==='tab'||a==='back'||a==='opg'){ED=null;PLY=null}
 if(a==='pl'){PLY=v}
 else if(a==='plx'){PLY=null}
 else if(a==='sort'){SORT=SORT.k===v?{k:v,d:-SORT.d}:{k:v,d:v==='name'?1:-1}}
 else if(g){
  const p=ED!==null?allPts(g)[ED]:null;
  if(a==='ed'){ED=i;P=null}
  else if(a==='edx'){ED=null;P=null}
  else if(p&&a==='etyp'){p.type=v;if(ED===0){g.first=v;retype(g)}}
  else if(p&&a==='ezone')p.z=(v==='z');
  else if(p&&a==='epl'){if(p.players.includes(v)){p.players=p.players.filter(x=>x!==v);if(p===g.cur)p.field=p.field.filter(x=>x!==v)}else{p.players.push(v);if(p===g.cur&&p.field.length<(g.maxp||5))p.field.push(v)}}
  else if(p&&a==='edel'){const e=p.events[i];if(e&&!(isEnd(p)&&i===p.events.length-1)){const ps=JSON.stringify(p),nm0=EVN[e.t]||['Evento',0];if(e.t==='inj'&&p===g.cur){p.field=p.field.map(x=>x===e.i?e.o:x);if(e.n)p.players=p.players.filter(x=>x!==e.i)}p.events.splice(i,1);haptic(1);toast(nm0[0]+(nm0[1]?' eliminata':' eliminato'),{undo:()=>{const o=JSON.parse(ps);Object.keys(p).forEach(k=>delete p[k]);Object.assign(p,o)}})}}
  else if(p&&a==='eup'){if(i>0){const t=p.events[i-1];p.events[i-1]=p.events[i];p.events[i]=t}}
  else if(p&&a==='edown'){const lim=isEnd(p)?p.events.length-2:p.events.length-1;if(i<lim){const t=p.events[i+1];p.events[i+1]=p.events[i];p.events[i]=t}}
  else if(p&&a==='eedit'){const e=p.events[i];P={k:e.t==='to'?'to1':e.t==='goal'?'g1':e.t==='pull'?'pl1':e.t==='inj'?'in1':'d1',ed:{pi:ED,ei:i}}}
  else if(p&&a==='eadd'){const ed={pi:ED,ei:-1};if(v==='opp')putEv(p,ed,{t:'opp'});else P={k:v==='to'?'to1':v==='def'?'d1':v==='inj'?'in1':'pl1',ed}}
  else if(p&&a==='eres'){if(v==='them'&&sc(p)){p.events[p.events.length-1]={t:'them'};retype(g)}else if(v==='goal'&&!sc(p))P={k:'g1',ed:{pi:ED,ei:p.events.length-1}}}
  else if(p&&a==='epdel')CFM=mkCfm('epdel',ED);
  else if(a==='etmo'){if(ED!==null&&tmoCan(g,v,ED))g.tos.push({team:v,pt:ED,h:tmoH(g,ED)})}
  else if(a==='gadd'){const r=S.roster.find(x=>x.id===v);if(r&&!g.roster.some(x=>x.id===r.id))g.roster.push({id:r.id,name:r.name,num:gnum(g,r),role:r.role||null,line:r.line||null,gen:r.gen||null})}
  else if(a==='gname'){const n=((document.getElementById('gn2')||{}).value||'').trim();if(n)g.name=n;g.date=fromISO(((document.getElementById('gd2')||{}).value||'').trim());g.time=((document.getElementById('gt2')||{}).value||'').trim()||null;['gn2','gd2','gt2'].forEach(k=>delete DRAFT[k]);toast('Dati partita salvati ✓')}
  else if(a==='gev'){g.ev=v||null;g.day=v?(g.day||defDay(v)):null}
  else if(a==='gday'){g.day=Math.max(1,Math.min(30,(g.day||1)+(v==='+'?1:-1)))}
  else if(a==='gtmax')g.tmax=Math.max(0,Math.min(2,g.tmax+(v==='+'?1:-1)));
  else if(a==='gtdel'){const x=g.tos[i];if(x){g.tos.splice(i,1);toast('Timeout rimosso',{undo:()=>{g.tos.splice(Math.min(i,g.tos.length),0,x)}})}}
  else if(a==='gtm'){g.team=v||null;const T=TM(g.team);g.roster.forEach(r=>{const p=S.roster.find(x=>x.id===r.id);if(p)r.num=tnum(T,p)})}
  else if(a==='gcat'){g.cat=v==='M'?'M':'O';g.mj=null}
  else if(a==='gmode'){g.mode=v;g.maxp=v==='beach'?5:7;g.cap=v==='beach'?13:15}
  else if(a==='gfirst'){g.first=v;if(g.points[0])g.points[0].type=v;else if(g.cur)g.cur.type=v;retype(g)}
  else if(a==='ghalf'){const n=g.points.length;let h=g.half==null?0:g.half;h=v==='+'?Math.min(n,h+1):h-1;g.half=h>0?h:null;retype(g)}
  else if((a==='mku'||a==='mkd')&&P&&P.k==='mk'){const pt=allPts(g)[P.i];pt.marks=pt.marks||{};const l=(pt.marks[P.s]||[]).slice();if(a==='mku')l.push(v);else{const k=l.lastIndexOf(v);if(k>=0)l.splice(k,1)}pt.marks[P.s]=l}
  else if(a==='reopen'){if(g.tend)CFM=mkCfm('reopen',g.id)}
 }
}
