document.addEventListener('click',ev=>{
 if(ev.target.closest('[data-stop]')&&!ev.target.closest('button'))return;
 const b=ev.target.closest('[data-a]');if(!b)return;
 if(ev.isTrusted&&performance.now()<LOCKT)return;
 if(b.classList.contains('off')){shakeEl(b);if(b.dataset.why)toast(b.dataset.why,{why:true});return}
 if(b.dataset.a==='tundo'){const f=TOASTUNDO;TOASTUNDO=null;toastHide();if(f){f();save();render();toast('Ripristinato')}return}
 if(b.dataset.a==='swo'){swToggle(b.dataset.v);return}
 if(b.dataset.a==='go'){goSec(b.dataset.v);return}
 if(b.dataset.a==='edm'){EDM=!EDM;document.body.classList.toggle('edm',EDM);document.querySelectorAll('#app [data-a=edm]').forEach(x=>{x.textContent=EDM?'Fine':'Modifica'});if(!EDM)swClose();return}
 if(b.dataset.a==='menu'){LASTB={a:'menu',v:b.dataset.v};menuToggle(b,b.dataset.v);return}
 if((LPD||performance.now()<LPX)&&(b.dataset.a==='mclose'||b.closest('.gc,#ctxm')))return;
 const mnuId=MENU&&b.closest('#ctxm')?MENU.id:null;
 if(MENU){menuClose();if(b.dataset.a==='mclose')return}
 if(SWP&&!b.closest('.swpa')){const o=document.querySelector('#app .swp.opn');if(o){swClose();if(o.contains(b))return}else SWP=null}
 SWP=null;
 const k0=skey();
 const a=b.dataset.a,v=b.dataset.v,g=S.gid?G():null,st0=g?(g.cur?1:0)+'|'+g.points.length:null;
 const fx0=fxN(g);if(['goal','to','def','them','pull','inj','tmo'].includes(a))FXO={a,r:b.getBoundingClientRect()};
 preTap(b);
 NAV=['opg','evo','newg','pl','ed','nfc'].includes(a)?'push':['back','evx','nfx','plx','edx'].includes(a)?'pop':a==='tab'&&v!==S.tab?'fade':null;if(a==='tab'&&v===S.tab)NAVSM=true;
 if(P&&!['pick','close','mku','mkd'].includes(a))P=null;
 if(SHEET&&!SHEETKEEP.includes(a))SHEET=null;
 if(S.nf){const i=document.getElementById('nn');if(i)S.nf.name=i.value;}
 if(['tab','back','opg','evo','evx','newg','nfx','nfc','pl','plx','tmsel','tmnew','tmdel','tmrm','tmadd'].includes(a))Object.keys(DRAFT).forEach(k=>delete DRAFT[k]);
 const C0=CFM;CFM=null;if(mnuId)LASTB={a:'menu',v:mnuId};else if(!b.closest('.modal'))LASTB={a,v,i:b.dataset.i};let scrt=null;if(['tab','back','opg','ed','edx','pl','plx','evo','evx','newg','nfx','nfc'].includes(a))EDM=false;
 if(a!=='tog')msg='';
 if(a==='tab'){S.tab=v;P=null;cpy=''}
 else if(a==='back'){S.gid=null;S.tab='home';P=null;cpy=''}
 else if(a==='add'){const n=((document.getElementById('np')||{}).value||'').trim(),nu=((document.getElementById('npn')||{}).value||'').trim();if(n){{const q={id:'p'+Date.now()+Math.floor(Math.random()*999),name:n,num:nu===''?null:+nu,role:NR,line:NL,gen:NG};S.roster.push(q);const T=TM(S.tm);if(T){T.mem.push(q.id);if(nu!=='')T.nums[q.id]=+nu}const dm=nu===''?'':dupMsg(rosDup().filter(([k])=>+k===+nu));if(dm)setTimeout(()=>toast(dm),0)}NR=null;NL=null;NG=null;delete DRAFT.np;delete DRAFT.npn}else toast('Scrivi prima il nome del giocatore')}
 else if(a==='tsort'){TSORT=v}
 else if(a==='tmsel'){S.tm=v||null}
 else if(a==='tmnew'){const t={id:'t'+Date.now(),name:'Squadra '+(S.teams.length+1),cat:'O',mode:null,mem:[],nums:{}};S.teams.push(t);S.tm=t.id}
 else if(a==='tmcat'){const t=TM(S.tm);if(t)t.cat=v}
 else if(a==='tmmode'){const t=TM(S.tm);if(t)t.mode=t.mode===v?null:v}
 else if(a==='tmdel'){const t=TM(S.tm);if(t)CFM=mkCfm('tmdel',t.id)}
 else if(a==='tmadd'){const t=TM(S.tm);if(t){(v==='*'?S.roster.map(p=>p.id):[v]).forEach(i=>{if(!t.mem.includes(i))t.mem.push(i)})}}
 else if(a==='tmrm'){const t=TM(S.tm);if(t&&t.mem.includes(v)){const ix=t.mem.indexOf(v),hn=Object.prototype.hasOwnProperty.call(t.nums,v),nn=t.nums[v],q=S.roster.find(x=>x.id===v);t.mem=t.mem.filter(i=>i!==v);delete t.nums[v];toast(String(q?q.name:'Giocatore').replace(/^#\S+\s/,'')+' tolto da '+t.name,{undo:()=>{if(!t.mem.includes(v)){t.mem.splice(Math.min(ix,t.mem.length),0,v);if(hn)t.nums[v]=nn}}})}}
 else if(a==='nrole'||a==='nline'||a==='ngen'){if(a==='nrole')NR=NR===v?null:v;else if(a==='nline')NL=NL===v?null:v;else NG=NG===v?null:v}
 else if(a==='prole'||a==='pline'||a==='pgen'){const q=S.roster.find(x=>x.id===v);if(q){const f=a==='prole'?'role':a==='pline'?'line':'gen',r=b.dataset.r;q[f]=q[f]===r?null:r;S.games.forEach(g=>g.roster.forEach(z=>{if(z.id===q.id)z[f]=q[f]}))}}
 else if(a==='del'){if(S.roster.some(p=>p.id===v))CFM=mkCfm('del',v)}
 else if(a==='open'){OPEN[v]=!OPEN[v];if(OPEN[v])OPA=v;else if(v==='evnew'){EVF={cat:null,mode:null,tmax:null,team:null};delete DRAFT.en}}
 else if(a==='lead'){LEAD=v}
 else if(a==='newg'){S.nf={name:'',cat:'O',first:null,mode:null,tmax:2,team:null,ev:S.evId||null,day:S.evId?defDay(S.evId):1,sel:S.roster.map(p=>p.id)};{const e0=S.events.find(e=>e.id===S.evId);if(e0&&e0.team&&TM(e0.team)){S.nf.team=e0.team;applyTm(S.nf,TM(e0.team))}applyEv(S.nf,e0)}}
 else if(a==='per'){PER=v}
 else if(a==='ctx'){CTX=v}
 else if(a==='savenote'){const el=document.getElementById('gnote');if(g&&el){g.notes=el.value;toast('Note salvate ✓')}}
 else if(a==='selopen'){SELOPEN=!SELOPEN;if(SELOPEN)OPA='selopen'}
 else if(a==='cat'){S.cat=v;GEN='all';S.tf=null}
 else if(a==='tf'){S.tf=v||null}
 else if(a==='gen'){GEN=v}
 else if(a==='selall'){S.exc=[]}
 else if(a==='selnone'){S.exc=S.games.map(g=>g.id)}
 else if(a==='exct'){const e=S.exc||[];S.exc=e.includes(v)?e.filter(x=>x!==v):e.concat([v])}
 else if(a==='exev'){S.exc=S.games.filter(g=>g.ev!==v).map(g=>g.id)}
 else if(a==='showx'||a==='view'){const nv=a==='view'?v==='a':!SHOWX;if(nv!==SHOWX){if(!nv){const w=document.querySelector('#app .advwrap');if(w&&w.getBoundingClientRect().top<innerHeight*.5)BASEGO=true}SHOWX=nv;if(SHOWX)ADVGO=true}}
 else if(a==='grp'){const ids=GRP[+v]||[],c=curCat(),cg=S.games.filter(x=>catOf(x)===c).map(x=>x.id);S.exc=(S.exc||[]).filter(id=>!cg.includes(id)).concat(cg.filter(id=>!ids.includes(id)))}
 else if(a==='conall'){if(CONALL)MOREGO='conh';else XPD='con';CONALL=!CONALL}
 else if(a==='lnall'){if(LNALL)MOREGO='lnh';else XPD='ln';LNALL=!LNALL}
 else if(a==='lnv'){LNV=v;LNALL=false}
 else if(a==='fixnums'){const n=fixNums();toast(n?n+' nomi sistemati ✓':'Nessun nome da sistemare')}
 else if(a==='savenums'){const T=TM(S.tm);S.roster.forEach(p=>{const el=document.getElementById('rn_'+p.id);if(el){const v=String(el.value||'').trim();if(T){if(v==='')delete T.nums[p.id];else T.nums[p.id]=+v}else p.num=v===''?null:+v;delete DRAFT['rn_'+p.id]}});S.games.forEach(g=>g.roster.forEach(r=>{const p=S.roster.find(x=>x.id===r.id);if(p)r.num=gnum(g,p)}));toast('Numeri salvati ✓')}
 else if(a==='savenow'){persistLocal();storPersist().then(storRefresh);archFlush();toast(SAVELOCK?'Salvataggio sospeso: prima scegli cosa fare dei dati illeggibili':localOk?'Salvato sul telefono ✓':'Salvataggio non riuscito: scarica un backup da Squadra')}
 else if(a==='shx'){SHEET=null}
 else if(a==='rcvno'){}
 else if(a==='rcvnew'){recoverNew()}
 else if(a==='rcvraw'){recoverRaw()}
 else if(a==='rcvskip'){recoverSkip()}
 else if(a==='rcvidb'){const o=ARCH.offer;if(o)archRestore(o.id).then(ok=>{if(ok)toast('Dati ripristinati dalla copia del '+archWhen(o.t)+' ✓');else{ARCH.offer=null;if(RECOVER){delete RECOVER.copy;SHEET={k:'rcv',lock:1}}else{SAVELOCK=false;archResume()}toast('Non riesco a leggere la copia')}render()})}
 else if(a==='snaplist'){SHEET={k:'snaps'}}
 else if(a==='impmerge'){impApply('merge')}
 else if(a==='impall'){impApply('restore')}
 else if(a==='impno'){IMP=null}
 else if(a==='snapq'){SHEET={k:'snapq',id:v}}
 else if(a==='snapgo'){archRestore(v).then(ok=>{toast(ok?'Copia ripristinata ✓':'Non riesco a leggere questa copia');render()})}
 else if(a==='retrydb'){syUiRetry()}
 else if(a==='syin'){SYUI.err='';SYUI.stage='syin';SHEET={k:'syin'}}
 else if(a==='sypw'){syUiPw()}
 else if(a==='sysend'){syUiSend()}
 else if(a==='syver'){syUiVerify()}
 else if(a==='syout'){syUiOut()}
 else if(a==='sylink'){syUiLink()}
 else if(a==='synolink'){syUiNoLink()}
 else if(a==='sybk'){}
 else if(a==='bkdl'){backupDl().then(m=>{toast(m);if(m==='Backup pronto ✓')render()})}
 else if(a==='nfe'){S.nf.ev=v||null;S.nf.day=v?defDay(v):1;{const e1=S.events.find(e=>e.id===v);if(e1&&e1.team&&TM(e1.team)){S.nf.team=e1.team;applyTm(S.nf,TM(e1.team))}applyEv(S.nf,e1)}}
 else if(a==='nfd')S.nf.day=Math.max(1,Math.min(30,(S.nf.day||1)+(v==='+'?1:-1)));
 else if(a==='evo'){S.evId=v}
 else if(a==='evx'){S.evId=null}
 else if(a==='egadd'){const x=S.games.find(y=>y.id===v);if(x&&S.evId){const d=defDay(S.evId);x.ev=S.evId;x.day=d}}
 else if(a==='egd'){const x=S.games.find(y=>y.id===v);if(x)x.day=Math.max(1,Math.min(30,(x.day||1)+(+b.dataset.i)))}
 else if(a==='egx'){const x=S.games.find(y=>y.id===v);if(x){const e0=x.ev,d0=x.day;x.ev=null;x.day=null;toast(x.name+' tolta dall\u2019evento',{undo:()=>{x.ev=e0;x.day=d0}})}}
 else if(a==='evcat'||a==='evmode'||a==='evtmo'){const o=evTarget();if(a==='evtmo')o.tmax=Math.max(0,Math.min(2,(o.tmax==null?2:o.tmax)+(v==='+'?1:-1)));else{const k=a==='evcat'?'cat':'mode';o[k]=o[k]===v?null:v;if(k==='mode'&&o.mode)o.tmax=o.mode==='beach'?1:2}}
 else if(a==='evtm'){const o=evTarget();o.team=v||null;const T=TM(v);if(T){if(T.cat)o.cat=T.cat;if(T.mode){o.mode=T.mode;o.tmax=T.mode==='beach'?1:2}}if(!o.team&&o!==EVF)delete o.team}
 else if(a==='evadd'){const n=((document.getElementById('en')||{}).value||'').trim();if(n){const e={id:'e'+Date.now(),name:n};if(EVF.cat)e.cat=EVF.cat;if(EVF.mode)e.mode=EVF.mode;if(EVF.tmax!=null)e.tmax=EVF.tmax;if(EVF.team&&TM(EVF.team))e.team=EVF.team;EVF={cat:null,mode:null,tmax:null,team:null};S.events.unshift(e);S.evId=e.id;OPEN.evnew=false;delete DRAFT.en}else toast('Scrivi prima il nome dell\u2019evento')}
 else if(a==='evren'){const n=((document.getElementById('er')||{}).value||'').trim();const e=S.events.find(x=>x.id===S.evId);if(e&&n){e.name=n;delete DRAFT.er;toast('Nome salvato ✓')}}
 else if(a==='evdel'){if(S.events.some(e=>e.id===v))CFM=mkCfm('evdel',v)}
 else if(a==='nff')S.nf.first=v;
 else if(a==='nfcat')S.nf.cat=v;
 else if(a==='nftm'){S.nf.team=v||null;const T=TM(v);if(T)applyTm(S.nf,T);else S.nf.sel=S.roster.map(p=>p.id);applyEv(S.nf,S.events.find(e=>e.id===S.nf.ev))}
 else if(a==='nfm'){S.nf.mode=v;S.nf.tmax=v==='beach'?1:2}
 else if(a==='nft')S.nf.tmax=Math.max(0,Math.min(2,S.nf.tmax+(v==='+'?1:-1)));
 else if(a==='nfs')S.nf.sel=S.nf.sel.includes(v)?S.nf.sel.filter(i=>i!==v):S.nf.sel.concat([v]);
 else if(a==='nfx')S.nf=null;
 else if(a==='nfc'){const f=S.nf;let dt='';try{dt=new Date().toLocaleDateString('it-IT')}catch(e){}
  const ng={id:'g'+Date.now(),name:(f.name||'').trim()||'Partita '+(S.games.length+1),date:dt,team:TM(f.team)?f.team:null,roster:S.roster.filter(p=>f.sel.includes(p.id)).map(p=>({id:p.id,name:p.name,num:tnum(TM(f.team),p),role:p.role||null,line:p.line||null,gen:p.gen||null})),cat:f.cat==='M'?'M':'O',first:f.first,ev:f.ev||null,day:f.ev?(f.day||1):null,time:null,mode:f.mode,maxp:f.mode==='beach'?5:7,cap:f.mode==='beach'?13:15,half:null,ov:null,sel:[],points:[],cur:null,tmax:f.tmax,tos:[],t0:null,tend:null};
  S.games.unshift(ng);S.gid=ng.id;S.nf=null;S.tab='game'}
 else if(a==='impick'){document.getElementById('pdfin').click()}
 else if(a==='rep'){REP=v;repMsg=''}
 else if(a==='repx'){REP=null;repMsg=''}
 else if(a==='copyrep'){copyRep().then(r=>{repMsg=r==='ok'?'Copiato ✓ Ora incolla dove vuoi.':'Copia non riuscita: tieni premuto sul testo per selezionarlo.';render()})}
 else if(a==='pdf'){toast('Creo il PDF…');pdfDownload(v).then(toast)}
 else if(a==='opg'){S.gid=v;S.tab='game';P=null;cpy=''}
 else if(a==='delg'){if(S.games.some(x=>x.id===v))CFM=mkCfm('delg',v)}
 else if(a==='cfmgo'){if(C0){if(performance.now()-C0.t<250)CFM=C0;else{cfmRun(C0);scrt=C0.k}}}
 else if(g){
  if(a==='tog'){if(g.sel.includes(v))g.sel=g.sel.filter(i=>i!==v);else if(g.sel.length>=(g.maxp||5))msg='Massimo '+(g.maxp||5)+' giocatori in campo';else g.sel.push(v)}
  else if(a==='zone'){if(g.cur)g.cur.z=(v==='z')}
  else if(a==='sellast'){const lp=g.points[g.points.length-1];if(lp&&!g.cur){SELFX=true;g.sel=(lp.field&&lp.field.length?lp.field:startLine(lp)).filter(id=>g.roster.some(p=>p.id===id)).slice(0,g.maxp||5)}}
  else if(a==='selclr'){if(!g.cur)g.sel=[]}
  else if(a==='maj'){g.mj=g.mj===v?null:v}
  else if(a==='typ'){if(!g.points.length)g.ov=v}
  else if(a==='half'){g.half=g.half===g.points.length?null:g.points.length;g.ov=null}
  else if(a==='start'){const ty=selType(g);if(g.sel.length===needN(g)&&ty&&mxOk(g).ok&&!score(g).some(x=>x>=(g.cap||15))){if(!g.points.length)g.first=ty;if(!g.t0){g.t0=Date.now();try{g.time=new Date(g.t0).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'})}catch(e){}}g.cur={players:g.sel.slice(),field:g.sel.slice(),events:[],type:ty,t0:Date.now()};if(isMx(g)&&needN(g)>=(g.maxp||5)){const mj=effMaj(g);g.cur.maj=mj;if(!g.A)g.A=mj}g.mj=null;g.ov=null}}
  else if(a==='to'){if(g.cur&&!locked(g.cur)){if(poss(g.cur))P={k:'to1'};else{g.cur.events.push({t:'opp'});toast('Errore avversario registrato ✓')}}}
  else if(a==='goal'){if(g.cur&&!locked(g.cur))P={k:'g1'}}
  else if(a==='pull')P={k:'pl1'};
  else if(a==='inj')P={k:'in1'};
  else if(a==='def'){if(g.cur&&!locked(g.cur)&&!poss(g.cur))P={k:'d1'}}
  else if(a==='them'){if(g.cur&&!locked(g.cur)&&!poss(g.cur)){g.cur.events.push({t:'them'});endCheck(g)}}
  else if(a==='undo'){const m=undoLabel(g);undo(g);if(m)toast(m)}
  else if(a==='close')P=null;
  else if(a==='help')P={k:'help'};
  else if(a==='pick')pick(g,v);
  else if(a==='mk')P={k:'mk',i:+b.dataset.i,s:v};
  else if(a==='tmo'){if(tmoCan(g,v,g.points.length)&&tmoOk(g,v))g.tos.push({team:v,pt:g.points.length,h:tmoH(g,g.points.length)})}
  else if(a==='tmundo')g.tos.pop();
  else if(a==='endg'){if(!g.tend&&score(g)[0]!==score(g)[1])CFM=mkCfm('endg',g.id)}
  else if(a==='copy'){cpy=textExport(g);const no=()=>toast('Copia automatica non riuscita: tieni premuto sul testo qui sotto per copiarlo');try{navigator.clipboard.writeText(cpy).then(()=>toast('Testo copiato ✓'),no)}catch(e){no()}}
 }
 act2(b);
 save();
 if((NAV==='push'||NAV==='pop')&&document.startViewTransition&&!window.__noVT&&!RM()&&!document.querySelector('#app .modal')){const dir=NAV,de=document.documentElement;NAV='vt';de.classList.add('vt-'+dir);LOCKT=performance.now()+420;
  try{const vt=document.startViewTransition(()=>{render()});vt.finished.finally(()=>de.classList.remove('vt-'+dir))}catch(e){de.classList.remove('vt-'+dir);render()}return}
 render();
 if(skey()!==k0)LOCKT=performance.now()+260;
 fxAfter(fx0);
 {const g1=S.gid?G():null;if(g&&g1===g&&S.tab==='game'&&ED===null&&!PLY&&!P&&(st0!==(g.cur?1:0)+'|'+g.points.length||scrt==='reopen'||(scrt==='endg'&&g.tend))&&window.scrollY>4)window.scrollTo({top:0,behavior:RM()?'auto':'smooth'})}
});
setInterval(()=>{const pn=document.getElementById('pint');if(pn&&!S.gid){const L=livG();if(L[0]&&L[0].t0)pn.textContent=fmt(Date.now()-L[0].t0)}const g=S.gid&&G();if(!g||g.tend)return;const a=document.getElementById('gt'),b=document.getElementById('pt');if(a&&g.t0)a.textContent=fmt(Date.now()-g.t0);if(b&&g.cur)b.textContent=fmt(Date.now()-g.cur.t0)},1000);
