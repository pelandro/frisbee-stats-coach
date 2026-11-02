import {ARCH, archBoot} from './02b-archivio-copie.js';
import {render} from './32-render.js';
import {syBoot} from './34c-sync-motore.js';


/* istruzioni di avvio di questo file: eseguite da js/main.js dopo il caricamento di tutti i moduli, nell'ordine degli script originali */
export function init40(){
render();
ARCH.boot=archBoot();
syBoot();   /* seconda copia nel browser: asincrona, parte dopo il primo disegno */
}
