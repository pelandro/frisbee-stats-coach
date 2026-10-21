import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const file = process.argv[2];
const state = fs.readFileSync(process.argv[3],'utf8');
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
const mk = async (init) => { const ctx = await b.newContext({ viewport:{width:390,height:844}, reducedMotion:'reduce' }); const p = await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); if(init) await p.addInitScript(init.fn, init.arg); await p.goto('file://'+file); await p.waitForTimeout(250); return {p,errs}; };

// 1) dati corrotti in localStorage -> cosa succede dopo la prima azione?
{ const {p,errs} = await mk({fn:(s)=>{ localStorage.setItem('ult-stats2', s.slice(0, Math.floor(s.length/2))); }, arg: state});
  const before = await p.evaluate(()=>localStorage.getItem('ult-stats2').length);
  await p.evaluate(()=>document.querySelector('[data-a=tab][data-v=team]').click()); await p.waitForTimeout(100);
  const after = await p.evaluate(()=>localStorage.getItem('ult-stats2').length);
  console.log('1) JSON corrotto -> lunghezza salvata prima/dopo la prima azione:', before, '->', after, '| giochi visibili:', await p.evaluate(()=>S.games.length), '| errori:', errs.length); }

// 1b) JSON valido ma con struttura inattesa (games: "x")
{ const {p,errs} = await mk({fn:()=>{ localStorage.setItem('ult-stats2', JSON.stringify({games:[{id:'g1',points:[{players:null,events:[{t:'goal'}]}],roster:[{id:'a'}]}], roster:null})); }});
  const ok = await p.evaluate(()=>!!document.getElementById('app').innerHTML.length);
  console.log('1b) struttura inattesa -> app renderizza:', ok, '| errori pagina:', errs.slice(0,2)); }

// 2) costo di save() al crescere dei dati (Chromium desktop)
{ const {p} = await mk({fn:(s)=>{ localStorage.setItem('ult-stats2', s); }, arg: state});
  const r = await p.evaluate(()=>{ const g0=S.games[0]; const out=[]; for (const N of [1,30,60,120]) { S.games = []; for (let i=0;i<N;i++){ const g=JSON.parse(JSON.stringify(g0)); g.id='g17924832'+String(i).padStart(5,'0'); for(let k=0;k<3;k++) g.points=g.points.concat(JSON.parse(JSON.stringify(g0.points))); S.games.push(g);} 
      const t=performance.now(); for(let k=0;k<20;k++) save(); const ms=(performance.now()-t)/20; out.push({games:N, points:S.games.reduce((a,g)=>a+g.points.length,0), kb:Math.round(JSON.stringify(S).length/1024), saveMs:+ms.toFixed(2)}); }
    const t2=performance.now(); render(); out.push({renderStatsAllMs: 0}); S.tab='all'; const t3=performance.now(); render(); out[out.length-1].renderStatsAllMs=+(performance.now()-t3).toFixed(1); return out; });
  console.log('2) costo save()/render al crescere dei dati:'); console.table(r); }

// 3) HTML injection tramite id importato
{ const {p} = await mk({fn:(s)=>{ localStorage.setItem('ult-stats2', s); }, arg: state});
  const inj = await p.evaluate(()=>{ const g=JSON.parse(JSON.stringify(S.games[0])); g.id='g9"><i id="pwn"></i><b x="'; S.games.push(g); S.tab='home'; S.gid=null; render(); return !!document.getElementById('pwn'); });
  console.log('3) elemento iniettato tramite id non sanificato:', inj); }
await b.close();
