import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import fs from 'node:fs'; import crypto from 'node:crypto';
const file = process.argv[2], outJson = process.argv[3];
const sha = s => crypto.createHash('sha256').update(s).digest('hex').slice(0,12);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
const ctx = await b.newContext({ viewport:{width:390,height:844}, deviceScaleFactor:1, isMobile:true, hasTouch:true, locale:'it-IT', timezoneId:'Europe/Rome', colorScheme:'light', reducedMotion:'reduce' });
const page = await ctx.newPage();
const errs=[]; page.on('pageerror',e=>errs.push(e.message));
await page.addInitScript(() => {
  let a = 42; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  window.__saved = [];
  window.claude = { use: async (n) => n==='downloads' ? { save: async ({filename,data}) => { const buf = new Uint8Array(await data.arrayBuffer()); let s=''; for(let i=0;i<buf.length;i+=8192) s+=String.fromCharCode.apply(null,buf.subarray(i,i+8192)); window.__saved.push({filename, len:buf.length, b64:btoa(s)}); return {status:'saved'}; } } : null };
});
let T = Date.parse('2026-10-20T10:00:00+02:00'); await page.clock.install({ time: T }); await page.clock.setFixedTime(T); 
const tick = async (ms=15000) => { T += ms; await page.clock.setFixedTime(T); };
await page.goto('file://'+file); await page.waitForTimeout(300);
const snaps = {}; let n = 0;
const snap = async (label) => { await page.waitForTimeout(60); const html = await page.evaluate(()=>document.getElementById('app').innerHTML + '|' + document.getElementById('tabs').innerHTML + '|' + document.getElementById('nb').innerHTML + '|' + document.getElementById('rep').innerHTML); snaps[String(++n).padStart(2,'0')+'_'+label] = { len: html.length, h: sha(html) }; };
const click = async (sel) => { await page.evaluate(s=>{const e=document.querySelector(s); if(!e) throw new Error('missing '+s); e.click()}, sel); await page.waitForTimeout(25); };
const setv = async (sel,v) => page.evaluate(([s,v])=>{const e=document.querySelector(s); e.value=v; e.dispatchEvent(new Event('input',{bubbles:true}))},[sel,v]);
const ids = async () => page.evaluate(()=>S.roster.map(p=>p.id));
await snap('home-empty');
await click('[data-a=tab][data-v=team]'); await snap('team-empty');
const names=['Anna','Bruno','Carla','Dario','Elena','Fabio','Giulia','Hugo']; 
for (let i=0;i<names.length;i++){ await setv('#np',names[i]); await setv('#npn',String(i+1)); await click('[data-a=add]'); }
await snap('team-8players');
await click('[data-a=tab][data-v=home]'); await click('[data-a=newg]'); await setv('#nn','vs Torino'); await click('[data-a=nfm][data-v=grass]'); await click('[data-a=nff][data-v=O]'); await snap('newgame-form');
await click('[data-a=nfc]'); await tick(); await snap('game-created');
const I = await ids();
const sel = async (list) => { for (const i of list) await click(`[data-a=tog][data-v="${i}"]`) };
const pick = async (v) => click(`[data-a=pick][data-v="${v}"]`);
const line1 = I.slice(0,7), line2 = [I[7],...I.slice(0,6)];
// meta1 (attacco): goal Anna<-Bruno
await sel(line1); await snap('sel-line'); await click('[data-a=start]'); await tick(); await snap('p1-started');
await click('[data-a=to]'); await pick(I[2]); await pick('p'); await pick('c'); await tick(); await snap('p1-turnover');   // TO presa centro (Carla)
await click('[data-a=def]'); await pick(I[3]); await pick('t'); await tick(); await snap('p1-def');                       // difesa in tuffo (Dario)
await click('[data-a=goal]'); await pick(I[0]); await pick(I[1]); await pick('s'); await tick(); await snap('p1-goal-assist-sparo'); // goal Anna, assist Bruno sparo
// meta2 (difesa): pull, def, goal
await sel(line2); await click('[data-a=start]'); await tick(); await click('[data-a=pull]'); await pick(I[7]); await pick('in'); await snap('p2-pull');
await click('[data-a=def]'); await pick(I[4]); await pick('n'); await tick();
await click('[data-a=goal]'); await pick(I[5]); await pick(I[4]); await pick('n'); await tick(); await snap('p2-break');
// meta3 (difesa): pull fuori, meta subita
await sel(line1); await click('[data-a=start]'); await click('[data-a=pull]'); await pick(I[0]); await pick('out'); await click('[data-a=them]'); await tick(); await snap('p3-subita');
// meta4 (attacco): timeout, callahan
await click('[data-a=tmo][data-v=us]'); await sel(line2); await click('[data-a=start]'); await click('[data-a=to]'); await pick(I[2]); await pick('l'); await pick('m'); await click('[data-a=goal]'); await pick(I[3]); await pick('ok'); await tick(); await snap('p4-callahan');
// meta5: goal con "non ricordo"
await sel(line1); await click('[data-a=start]'); await click('[data-a=pull]'); await pick(I[0]); await pick('in'); await click('[data-a=def]'); await pick(I[3]); await pick('n'); await click('[data-a=to]'); await pick(I[1]); await pick('p'); await pick('n'); await click('[data-a=to]'); await snap('p5-opp-error'); await click('[data-a=goal]'); await pick('unk'); await pick('unk'); await tick(); await snap('p5-goal-unk');
await click('[data-a=undo]'); await snap('undo');
await click('[data-a=goal]'); await pick(I[6]); await pick(I[0]); await pick('n'); await snap('p5-goal-again');
// fine partita
await click('[data-a=endg]'); await page.waitForTimeout(320); await snap('cfm-end'); await click('[data-a=cfmgo]'); await tick(); await snap('game-finished');
await click('[data-a=tab][data-v=stats]'); await snap('stats-base'); await click('[data-a=view][data-v=a]'); await snap('stats-adv');
await click('[data-a=per][data-v=h1]'); await snap('stats-h1'); await click('[data-a=per][data-v=all]');
await click('[data-a=sort][data-v=g]'); await snap('stats-sorted');
await click('[data-a=rep]'); await snap('report-preview'); await click('[data-a=repx]');
await click('[data-a=back]'); await click('[data-a=tab][data-v=all]'); await snap('generali'); await click('[data-a=view][data-v=a]'); await snap('generali-adv');
// export
const gid = await page.evaluate(()=>S.games[0].id);
const txt = await page.evaluate(()=>textExport(S.games[0])); 
await page.evaluate(()=>{ window.__r1 = null; }); await click('[data-a=tab][data-v=team]'); await click('[data-a=bkdl]'); await page.waitForTimeout(150);
await page.evaluate((g)=>pdfDownload(g), gid); await page.waitForTimeout(150);
const saved = await page.evaluate(()=>window.__saved.map(x=>({filename:x.filename,len:x.len,b64:x.b64})));
const state = await page.evaluate(()=>localStorage.getItem('ult-stats2'));
const res = { snaps, textExportHash: sha(txt), textExportLen: txt.length, files: saved.map(f=>({filename:f.filename,len:f.len,h:sha(f.b64)})), stateLen: state.length, stateHash: sha(state), errs };
fs.writeFileSync(outJson, JSON.stringify(res,null,1));
fs.writeFileSync(outJson.replace('.json','.state.json'), state);
if (saved[1]) fs.writeFileSync(outJson.replace('.json','.pdf'), Buffer.from(saved[1].b64,'base64'));
console.log('steps:',Object.keys(snaps).length,'errors:',errs.length, errs.slice(0,3));
await b.close();
