import {ARCH, archBoot} from './02b-archivio-copie.js';
import {render} from './32-render.js';
import {syBoot} from './34c-sync-motore.js';


export function init40(){
render();
ARCH.boot=archBoot();
syBoot();   
}
