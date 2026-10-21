/* ---- pannelli dell'archivio (stesso stile dei pannelli di conferma) e recupero dei dati illeggibili ---- */
function sheetHtml(){const sh=SHEET;if(!sh)return '';
 if(sh.k==='rcv'){const c=RECOVER||{},kb=Math.max(1,Math.round((c.raw||'').length/1024));
  return `<div class="modal" data-a="rcvno"><div class="sheet cfm" data-stop="1" role="alertdialog" aria-modal="true" aria-labelledby="sht" aria-describedby="cfmm"><h3 id="sht">Dati non leggibili</h3><p class="cm" id="cfmm">L'archivio di questo telefono è danneggiato e non si può leggere. Non l'ho cancellato: ne ho messo da parte una copia (${kb} KB).</p><button class="big cfa ok" data-a="rcvnew">Ricomincia da zero</button><button class="big cfc" data-a="rcvraw">⬇ Salva copia dei dati illeggibili</button></div></div>`}
 return ''}
/* "Ricomincia da zero": si torna a scrivere; il valore illeggibile resta conservato a parte (chiave ult-stats2.corrupt-…) */
function recoverNew(){RECOVER=null;SAVELOCK=false;SHEET=null;S.tab='home';S.gid=null;persistLocal();toast('Ho ricominciato da zero: i dati illeggibili restano conservati')}
/* chiamata dentro al tocco dell'utente (requisito del foglio di condivisione di iOS) */
function recoverRaw(){if(!RECOVER)return;
 saveFile('frisbee-dati-illeggibili-'+new Date().toISOString().slice(0,10)+'.json',new Blob([RECOVER.raw],{type:'application/json'})).then(r=>toast(r.status==='declined'?'Download annullato':'Copia pronta ✓'),()=>toast('Non sono riuscito a salvare la copia'))}
