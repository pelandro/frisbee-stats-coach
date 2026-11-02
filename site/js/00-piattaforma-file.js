
function downloadBlob(filename,blob){
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=filename;a.rel='noopener';a.style.display='none';
  document.body.appendChild(a);a.click();
  setTimeout(()=>{a.remove();URL.revokeObjectURL(url)},60000);
  return {status:'downloaded'}}
export function saveFile(filename,blob){
  const mk=t=>{try{return new File([blob],filename,{type:t})}catch(e){return null}},t0=blob.type||'application/octet-stream';
  const cands=[mk(t0)];if(/^application\//.test(t0)&&t0!=='application/pdf')cands.push(mk('text/plain'));
  let file=null;try{if(navigator.share&&navigator.canShare)file=cands.find(f=>f&&navigator.canShare({files:[f]}))||null}catch(e){}
  if(file)return navigator.share({files:[file],title:filename}).then(()=>({status:'shared'}),e=>{
    if(e&&e.name==='AbortError')return {status:'declined'};
    return downloadBlob(filename,blob)});
  try{return Promise.resolve(downloadBlob(filename,blob))}catch(e){return Promise.reject(e)}}
