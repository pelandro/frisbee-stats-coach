/* ---- salvataggio di file (PDF, backup): sostituisce window.claude.use('downloads') degli Artifacts ----
   Su iPhone/Android apre il foglio di condivisione di sistema (Salva su File → iCloud Drive, AirDrop, Mail…);
   dove non è disponibile scarica il file normalmente.
   IMPORTANTE: va chiamata in modo SINCRONO dentro il gesto dell'utente (nessun await prima): iOS rifiuta la condivisione fuori dal tocco.
   Restituisce una Promise con {status:'shared'|'downloaded'|'declined'}; 'declined' = l'utente ha annullato. */

function downloadBlob(filename,blob){
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=filename;a.rel='noopener';a.style.display='none';
  document.body.appendChild(a);a.click();
  setTimeout(()=>{a.remove();URL.revokeObjectURL(url)},60000);
  return {status:'downloaded'}}
export function saveFile(filename,blob){
  const mk=t=>{try{return new File([blob],filename,{type:t})}catch(e){return null}},t0=blob.type||'application/octet-stream';
  /* Safari accetta in condivisione solo alcuni tipi (PDF, immagini, testo…): per gli altri (es. JSON) riprova come testo semplice, il nome .json resta */
  const cands=[mk(t0)];if(/^application\//.test(t0)&&t0!=='application/pdf')cands.push(mk('text/plain'));
  let file=null;try{if(navigator.share&&navigator.canShare)file=cands.find(f=>f&&navigator.canShare({files:[f]}))||null}catch(e){}
  if(file)return navigator.share({files:[file],title:filename}).then(()=>({status:'shared'}),e=>{
    if(e&&e.name==='AbortError')return {status:'declined'};
    return downloadBlob(filename,blob)});   // gesto scaduto (NotAllowedError) o altro errore: download normale
  try{return Promise.resolve(downloadBlob(filename,blob))}catch(e){return Promise.reject(e)}}
