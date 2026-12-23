/* ---- mini generatore PDF (offline, nessuna libreria esterna) ---- */
import {S} from './00a-stato.js';
import {saveFile} from './00-piattaforma-file.js';
import {accCol, hx} from './04-tema.js';
import {inc} from './16-aggregati-linee.js';
import {repDoc} from './20-report.js';
import {b64e} from './34-persistenza-cloud.js';

const MiniPDF=(()=>{
const WR=[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],WB=[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,500,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556];
const B=s=>{const u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i)&255;return u};
const esc=s=>{let o='';for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);if(c===40||c===41||c===92)o+='\\'+s[i];else if(c<32||c>126)o+='\\'+(c&255).toString(8).padStart(3,'0');else o+=s[i]}return o};
const num=v=>(Math.round(v*100)/100).toString();
const col=a=>{if(Array.isArray(a[0]))a=a[0];if(a.length===1)a=[a[0],a[0],a[0]];return a.slice(0,3).map(x=>num(x/255)).join(' ')};
class Doc{
 constructor(){this.W=595.28;this.H=841.89;this.pages=[];this.imgs=[];this.fs=10;this.bold=false;this.fc='0 0 0';this.tc='0 0 0';this.dc='0 0 0';this.lw=1;this.props={};this.lastAutoTable={finalY:0};this.internal={pageSize:{getWidth:()=>this.W,getHeight:()=>this.H}};this.addPage()}
 get cur(){return this.pages[this.ci]}
 addPage(){this.pages.push({ops:[],im:{}});this.ci=this.pages.length-1;return this}
 getNumberOfPages(){return this.pages.length}
 setPage(i){this.ci=Math.max(0,Math.min(this.pages.length-1,i-1));return this}
 setFillColor(...a){this.fc=col(a);return this}
 setTextColor(...a){this.tc=col(a);return this}
 setDrawColor(...a){this.dc=col(a);return this}
 setLineWidth(w){this.lw=w;return this}
 setFont(f,s){this.bold=/bold/i.test(s||'');return this}
 setFontSize(s){this.fs=s;return this}
 setProperties(p){Object.assign(this.props,p);return this}
 tw(t,fs,bold){const W=bold?WB:WR;let s=0;for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);s+=(c>=32&&c<=255?W[c-32]:500)}return s*(fs||this.fs)/1000}
 split(t,maxW,fs,bold){const out=[];String(t).split('\n').forEach(par=>{let cur='';par.split(' ').forEach(w=>{
   while(this.tw(w,fs,bold)>maxW+.5&&w.length>1){let k=w.length-1;while(k>1&&this.tw(w.slice(0,k),fs,bold)>maxW+.5)k--;if(cur){out.push(cur);cur=''}out.push(w.slice(0,k));w=w.slice(k)}
   const tt=cur?cur+' '+w:w;if(cur&&this.tw(tt,fs,bold)>maxW+.5){out.push(cur);cur=w}else cur=tt});out.push(cur)});return out}
 splitTextToSize(t,w){return this.split(t,w,this.fs,this.bold)}
 rect(x,y,w,h,st){this.cur.ops.push(this.fc+' rg '+num(x)+' '+num(this.H-y-h)+' '+num(w)+' '+num(h)+' re '+(st==='S'?'S':'f'));return this}
 rrect(x,y,w,h,r,st){r=Math.min(r,w/2,h/2);const k=.5523*r,X=x,Y=this.H-y-h,o=[];
  o.push(num(X+r)+' '+num(Y)+' m',num(X+w-r)+' '+num(Y)+' l',num(X+w-r+k)+' '+num(Y)+' '+num(X+w)+' '+num(Y+r-k)+' '+num(X+w)+' '+num(Y+r)+' c',num(X+w)+' '+num(Y+h-r)+' l',num(X+w)+' '+num(Y+h-r+k)+' '+num(X+w-r+k)+' '+num(Y+h)+' '+num(X+w-r)+' '+num(Y+h)+' c',num(X+r)+' '+num(Y+h)+' l',num(X+r-k)+' '+num(Y+h)+' '+num(X)+' '+num(Y+h-r+k)+' '+num(X)+' '+num(Y+h-r)+' c',num(X)+' '+num(Y+r)+' l',num(X)+' '+num(Y+r-k)+' '+num(X+r-k)+' '+num(Y)+' '+num(X+r)+' '+num(Y)+' c h');
  this.cur.ops.push(this.fc+' rg '+o.join(' ')+' f');return this}
 circle(cx,cy,r){const k=.5523*r,X=cx,Y=this.H-cy;this.cur.ops.push(this.fc+' rg '+[num(X+r)+' '+num(Y)+' m',num(X+r)+' '+num(Y+k)+' '+num(X+k)+' '+num(Y+r)+' '+num(X)+' '+num(Y+r)+' c',num(X-k)+' '+num(Y+r)+' '+num(X-r)+' '+num(Y+k)+' '+num(X-r)+' '+num(Y)+' c',num(X-r)+' '+num(Y-k)+' '+num(X-k)+' '+num(Y-r)+' '+num(X)+' '+num(Y-r)+' c',num(X+k)+' '+num(Y-r)+' '+num(X+r)+' '+num(Y-k)+' '+num(X+r)+' '+num(Y)+' c f'].join(' '));return this}
 line(x1,y1,x2,y2){this.cur.ops.push(this.dc+' RG '+num(this.lw)+' w '+num(x1)+' '+num(this.H-y1)+' m '+num(x2)+' '+num(this.H-y2)+' l S');return this}
 text(t,x,y,o){const L=Array.isArray(t)?t:[t],al=(o&&o.align)||'left';L.forEach((l,i)=>{l=String(l);let X=x;const w=this.tw(l,this.fs,this.bold);if(al==='right')X=x-w;else if(al==='center')X=x-w/2;
   this.cur.ops.push(this.tc+' rg BT /'+(this.bold?'F2':'F1')+' '+num(this.fs)+' Tf '+num(X)+' '+num(this.H-(y+i*this.fs*1.15))+' Td ('+esc(l)+') Tj ET')});return this}
 addJpeg(bytes,wpx,hpx,x,y,w,h){const id=this.imgs.push({bytes,wpx,hpx})-1;this.cur.im['Im'+id]=id;this.cur.ops.push('q '+num(w)+' 0 0 '+num(h)+' '+num(x)+' '+num(this.H-y-h)+' cm /Im'+id+' Do Q');return this}
 autoTable(o){
  const d=this,m=o.margin||{},ML=m.left==null?40:m.left,MR=m.right==null?40:m.right,MT=m.top==null?40:m.top,MB=m.bottom==null?40:m.bottom;
  const st=o.styles||{},pad=st.cellPadding==null?4:st.cellPadding,fs0=st.fontSize||10,head=o.head[0],body=o.body,n=head.length,avail=d.W-ML-MR;
  const mk=(sec,ri,ci,txt)=>{const s=Object.assign({fontSize:fs0,textColor:st.textColor||[0],fillColor:null,fontStyle:'normal',halign:'left'},sec==='head'?(o.headStyles||{}):{});
   if(sec==='body'&&o.alternateRowStyles&&ri%2===1)Object.assign(s,o.alternateRowStyles);Object.assign(s,(o.columnStyles||{})[ci]||{});
   if(sec==='head'&&!s.fontStyle)s.fontStyle='bold';return {raw:String(txt),styles:s,text:[]}};
  const H=head.map((t,ci)=>mk('head',0,ci,t)),R=body.map((r,ri)=>r.map((t,ci)=>{const c=mk('body',ri,ci,t);if(o.didParseCell)o.didParseCell({section:'body',row:{index:ri},column:{index:ci},cell:c});return c}));
  const all=[H].concat(R),nat=Array(n).fill(0),mn=Array(n).fill(0);
  all.forEach(r=>r.forEach((c,ci)=>{const b=c.styles.fontStyle==='bold',fs=c.styles.fontSize;const t=c.raw.split('\n');nat[ci]=Math.max(nat[ci],...t.map(l=>d.tw(l,fs,b)))+0;
   mn[ci]=Math.max(mn[ci],...c.raw.split(/[\s\n]+/).map(w=>d.tw(w,fs,b)))}));
  nat.forEach((v,i)=>{nat[i]=v+2*pad;mn[i]=Math.min(mn[i]+2*pad,nat[i])});
  const sn=nat.reduce((a,b)=>a+b,0),sm=mn.reduce((a,b)=>a+b,0);let cw;
  if(sn<=avail)cw=nat.map(v=>v+(avail-sn)*v/sn);
  else if(sm>=avail)cw=mn.map(v=>v*avail/sm);
  else{const ex=avail-sm,tot=sn-sm;cw=mn.map((v,i)=>v+(nat[i]-v)*ex/tot)}
  all.forEach(r=>r.forEach((c,ci)=>{c.text=d.split(c.raw,cw[ci]-2*pad,c.styles.fontSize,c.styles.fontStyle==='bold')}));
  const rh=r=>Math.max(...r.map(c=>c.text.length*c.styles.fontSize*1.15+2*pad));
  let y=o.startY==null?MT:o.startY;
  const draw=r=>{let x=ML;const h=rh(r);r.forEach((c,ci)=>{const s=c.styles,w=cw[ci];
    if(s.fillColor){d.fc=col([s.fillColor]);d.rect(x,y,w,h)}
    d.cur.ops.push(col([st.lineColor||[200]])+' RG '+num(st.lineWidth==null?.5:st.lineWidth)+' w '+num(x)+' '+num(d.H-y-h)+' '+num(w)+' '+num(h)+' re S');
    const fs=s.fontSize,blk=c.text.length*fs*1.15,y0=y+(h-blk)/2;
    c.text.forEach((l,i)=>{const tx=s.halign==='center'?x+w/2:s.halign==='right'?x+w-pad:x+pad;d.fs=fs;d.bold=s.fontStyle==='bold';d.tc=col([s.textColor]);d.text(l,tx,y0+i*fs*1.15+fs*.88,{align:s.halign==='center'?'center':s.halign==='right'?'right':'left'})});x+=w});y+=h};
  const hh=rh(H);
  if(y+hh+rh(R[0]||H)>d.H-MB){d.addPage();y=MT}
  draw(H);
  R.forEach(r=>{if(y+rh(r)>d.H-MB){d.addPage();y=MT;draw(H)}draw(r)});
  d.lastAutoTable={finalY:y}}
 output(){const ch=[],off=[];let len=0;const put=x=>{const u=typeof x==='string'?B(x):x;ch.push(u);len+=u.length};
  const np=this.pages.length,ni=this.imgs.length;
  const idF1=3,idF2=4,idInfo=5,idIm=6,idPg=6+ni;
  put('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const obj=(id,body)=>{off[id]=len;put(id+' 0 obj\n');put(body);put('\nendobj\n')};
  obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
  obj(2,'<< /Type /Pages /Count '+np+' /Kids ['+this.pages.map((_,i)=>(idPg+i*2)+' 0 R').join(' ')+'] >>');
  obj(idF1,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  obj(idF2,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const P=this.props;obj(idInfo,'<< /Title ('+esc(P.title||'')+') /Subject ('+esc(P.subject||'')+') /Keywords ('+esc(P.keywords||'')+') /Creator (Ultimate Stats) /Producer (Ultimate Stats) >>');
  this.imgs.forEach((im,i)=>{off[idIm+i]=len;put((idIm+i)+' 0 obj\n<< /Type /XObject /Subtype /Image /Width '+im.wpx+' /Height '+im.hpx+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+im.bytes.length+' >>\nstream\n');put(im.bytes);put('\nendstream\nendobj\n')});
  this.pages.forEach((pg,i)=>{const pid=idPg+i*2,cid=pid+1,xo=Object.keys(pg.im).map(k=>'/'+k+' '+(idIm+pg.im[k])+' 0 R').join(' ');
   obj(pid,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+num(this.W)+' '+num(this.H)+'] /Resources << /Font << /F1 '+idF1+' 0 R /F2 '+idF2+' 0 R >>'+(xo?' /XObject << '+xo+' >>':'')+' >> /Contents '+cid+' 0 R >>');
   const c=pg.ops.join('\n');off[cid]=len;put(cid+' 0 obj\n<< /Length '+c.length+' >>\nstream\n');put(c);put('\nendstream\nendobj\n')});
  const total=idPg+np*2,xr=len;let x='xref\n0 '+total+'\n0000000000 65535 f \n';for(let i=1;i<total;i++)x+=String(off[i]).padStart(10,'0')+' 00000 n \n';
  put(x+'trailer\n<< /Size '+total+' /Root 1 0 R /Info '+idInfo+' 0 R >>\nstartxref\n'+xr+'\n%%EOF');
  return new Blob(ch,{type:'application/pdf'})}
}
return Doc})();
const EM=[['’',"'"],['‘',"'"],['“','"'],['”','"'],['−','-'],['🥏 ',''],['🎯 ',''],['🛡 ','Difesa: '],['↻ ','Turnover: '],['🩹 ','Infortunio: '],['→','->'],['⭐','[stella]'],['💀','[teschio]'],['⏸ ',''],['–','-'],['—','-']];
const clean=s=>{let r=String(s);EM.forEach(([a,b])=>{r=r.split(a).join(b)});return r.replace(/[^\x20-\x7E\xA0-\xFF\n]/g,'').replace(/[ \t]+/g,' ').trim()};
export async function pdfDownload(id){
 try{
  const d=new MiniPDF();
  const root=new DOMParser().parseFromString(repDoc(id),'text/html').getElementById('repdoc');
  const tx=el=>{el.querySelectorAll('br').forEach(b=>b.replaceWith('\n'));return clean(el.textContent)};
  const M=40,W=d.internal.pageSize.getWidth(),Hh=d.internal.pageSize.getHeight();let y=52;
  const g=id==='all'?null:S.games.find(x=>x.id===id);
  const PAL=[hx(accCol()[0]),[10,100,210],[88,86,214],[196,98,0],[14,128,140],[200,40,85]];let sc=PAL[0],si=0;
  [...root.children].forEach(el=>{const tg=el.tagName,k=el.getAttribute('data-k');
   if(tg==='H2'){d.setFillColor(...PAL[0]);d.rect(0,0,W,82,'F');d.setTextColor(255);const lw=0;
    d.setTextColor(255);d.setFont('helvetica','bold');d.setFontSize(19);d.text(d.splitTextToSize(tx(el),W-2*M-lw)[0],M,38);y=96}
   else if(tg==='DIV'&&k==='sub'){d.setFont('helvetica','normal');d.setFontSize(10);d.setTextColor(255);d.text(d.splitTextToSize(tx(el),W-2*M).slice(0,2),M,58);d.setTextColor(0);y=100}
   else if(tg==='DIV'&&k==='hm'){const o=JSON.parse(el.getAttribute('data-d')),fw=W-2*M,fh=Math.round(fw*o.W/o.L),z=fw*o.Z/o.L,nx=o.c[0].length,ny=o.c.length,cw=fw/nx,chh=fh/ny;
    if(y+fh+30>Hh-50){d.addPage();y=52}
    d.setFillColor(210,232,220);d.rect(M,y,fw,fh,'F');d.setFillColor(195,214,234);d.rect(M,y,z,fh,'F');d.setFillColor(169,220,192);d.rect(M+fw-z,y,z,fh,'F');
    o.c.forEach((r,iy)=>r.forEach((v,ix)=>{if(!v)return;const a=.25+.75*v/o.mx;d.setFillColor(...o.col.map(q=>Math.round(255-(255-q)*a)));d.rect(M+ix*cw,y+iy*chh,cw,chh,'F')}));
    d.setDrawColor(90,110,100);d.setLineWidth(.8);d.line(M,y,M+fw,y);d.line(M,y+fh,M+fw,y+fh);d.line(M,y,M,y+fh);d.line(M+fw,y,M+fw,y+fh);d.line(M+z,y,M+z,y+fh);d.line(M+fw-z,y,M+fw-z,y+fh);
    d.setFont('helvetica','normal');d.setFontSize(8);d.setTextColor(95);d.text(o.n+' eventi con posizione su '+o.t+' · attacco verso destra · più scuro = più eventi',M,y+fh+11);d.setTextColor(0);y+=fh+24}
   else if(tg==='DIV'){const fs=k==='p'?10.5:8;d.setFont('helvetica','normal');d.setFontSize(fs);d.setTextColor(k==='p'?25:95);d.splitTextToSize(tx(el),W-2*M).forEach(L=>{if(y>Hh-50){d.addPage();y=52}d.text(L,M,y+fs);y+=fs*1.4});y+=6;d.setTextColor(0)}
   else if(tg==='H3'){if(y>Hh-120){d.addPage();y=52}y+=14;sc=PAL[si++%PAL.length];d.setFillColor(sc[0],sc[1],sc[2]);d.rect(M,y-10,4,13,'F');d.setFont('helvetica','bold');d.setFontSize(12.5);d.setTextColor(Math.round(sc[0]*.8),Math.round(sc[1]*.8),Math.round(sc[2]*.8));d.text(tx(el),M+10,y);d.setDrawColor(sc[0],sc[1],sc[2]);d.setLineWidth(1);d.line(M,y+5,W-M,y+5);d.setTextColor(0);y+=13}
   else if(tg==='TABLE'){const al=el.getAttribute('data-al')||'c',rows=[...el.rows].map(r=>[...r.cells].map(tx)),bks=[...el.rows].slice(1).map(r=>r.getAttribute('data-bk')||'');
    d.autoTable({startY:y,head:[rows[0]],body:rows.slice(1),theme:'grid',margin:{left:M,right:M,top:50,bottom:46},styles:{fontSize:8.5,cellPadding:4,overflow:'linebreak',lineColor:[214,218,224],lineWidth:.5,textColor:[20,24,30],valign:'middle'},headStyles:{fillColor:sc,textColor:255,fontStyle:'bold',fontSize:8,valign:'middle'},alternateRowStyles:{fillColor:[245,247,249]},columnStyles:{0:{fontStyle:'bold',halign:'left'}},
     didParseCell:h=>{if(al!=='l'&&h.column.index>0)h.cell.styles.halign='center';if(h.section==='body'){const b=bks[h.row.index];if(b)h.cell.styles.fillColor=b==='f'?[217,242,230]:[251,224,221]}}});y=d.lastAutoTable.finalY+6}
  });
  const pc=d.getNumberOfPages();for(let i=1;i<=pc;i++){d.setPage(i);d.setFont('helvetica','normal');d.setFontSize(8);d.setTextColor(140);d.setDrawColor(220);d.setLineWidth(.5);d.line(M,Hh-34,W-M,Hh-34);d.text(clean('Ultimate Stats · '+(g?g.name:'Statistiche generali')),M,Hh-22);d.text('Pagina '+i+' di '+pc,W-M,Hh-22,{align:'right'})}
  const slug=(g?g.name:'generali').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-|-$/g,'')||'riassunto';
  const gs=(g?[g]:inc()).map(x=>Object.assign({},x,{cur:null,sel:[],ov:null,evo:S.events.find(e=>e.id===x.ev)||null}));
  d.setProperties({title:clean('Ultimate Stats - '+(g?g.name:'Generali')),subject:'Riassunto partita',keywords:'FRISBEESTATS1:'+b64e(JSON.stringify({v:1,games:gs}))});
  const r=await saveFile('ultimate-'+slug+'.pdf',d.output('blob'));
  return r.status==='declined'?'Download annullato':'PDF pronto ✓';
 }catch(e){return 'Errore nel creare il PDF'+(e&&e.message?': '+e.message:'')}
}
export function copyRep(){const el=document.getElementById('repdoc');let ok=false;
 try{const r=document.createRange();r.selectNodeContents(el);const s=getSelection();s.removeAllRanges();s.addRange(r);ok=document.execCommand('copy');s.removeAllRanges()}catch(e){}
 if(ok)return Promise.resolve('ok');
 try{return navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([el.outerHTML],{type:'text/html'}),'text/plain':new Blob([el.innerText],{type:'text/plain'})})]).then(()=>'ok',()=>'no')}catch(e){return Promise.resolve('no')}}
