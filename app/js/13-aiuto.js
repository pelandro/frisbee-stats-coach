import {svgI} from './30-icone-navigazione.js';

const HELP=[['disc','Possesso','La capsula accanto al titolo dice chi ha il disco. Con il disco registri Goal o Turnover. Senza disco registri Difesa, Meta subita, Loro errore (se lo perdono da soli) o Callahan.'],
 ['run','Pull','Ogni meta in difesa inizia con il vostro pull: registralo per sbloccare gli altri tasti. Nel Mixed il pull lo fa chi appartiene alla maggioranza della meta. Nelle partite personalizzate con «Continuous play» il pull c\u2019è solo alla prima meta: poi chi segna lascia il disco a terra e lo raccoglie l\u2019altra squadra, quindi le mete in difesa partono senza pull.'],
 ['bolt','Callahan','Il tasto compare al posto di Goal quando il disco è degli avversari: un goal segnato lì vale solo come Callahan, senza assist. Conta come goal e come assist.'],
 ['timer','Timeout','Si chiama quando avete il disco, oppure tra una meta e l\u2019altra. Con 2 timeout a squadra, al massimo 1 per tempo.'],
 ['sync','Half','Segna l\u2019half tra due mete: il possesso della meta successiva si inverte. Si può annullare finché non inizia la meta.'],
 ['people','Mixed','L\u2019app propone la maggioranza A-B-B-A. Il tasto Inizia meta si accende solo con il rapporto giusto.'],
 ['hash','Mete giocate','\u201c3 su 8\u201d sotto un nome vuol dire 3 mete giocate sulle 8 della partita.'],
 ['hash','Registrare in fretta','Ogni azione ha un solo foglio: prima le opzioni (tipo di difesa, tipo di assist, tipo e dove del turnover, pull dentro o fuori), poi il giocatore, che registra. Il valore già evidenziato è quello di partenza: se va bene tocca solo il nome.'],
 ['undo','Correggere','Annulla toglie l\u2019ultima azione. Il \u270f accanto a ogni evento della meta in corso lo corregge subito. Modifica meta permette di cambiare giocatori, eventi, timeout ed esito di qualsiasi meta.'],
 ['info','Da computer','Tasti rapidi in partita: G goal · T turnover · D difesa · M meta subita · P pull · U annulla. Sulle righe (partite, giocatori) si trascina con il mouse oppure si preme il tasto destro per mostrare Elimina.'],
 ['info','Parole','Meta è sia il punto giocato sia il punto segnato. Hold: meta segnata partendo in attacco; Clean hold: senza turnover. Break: meta segnata partendo in difesa; Break chance: disco recuperato in una meta partita in difesa.']];
export const helpHtml=()=>`<div class="modal" data-a="close"><div class="sheet hlp" data-stop="1" role="dialog" aria-modal="true" aria-labelledby="sht"><div class="hlph"><h3 id="sht">Come funziona</h3><button class="lnk" data-a="close">Fine</button></div><div class="hlpb">${HELP.map(([i,t,x])=>`<div class="hs"><span class="hsi">${svgI(i)}</span><div><b>${t}</b><p>${x}</p></div></div>`).join('')}</div></div></div>`;
