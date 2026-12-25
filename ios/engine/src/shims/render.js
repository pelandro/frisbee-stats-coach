/* Sostituisce 32-render.js nel motore iOS: stessi effetti sullo STATO, nessun disegno della pagina.
   Le funzioni che costruiscono l'HTML vengono chiamate comunque (e il risultato buttato): alcune sistemano valori mancanti mentre
   disegnano, e l'app iOS deve partire dagli stessi identici dati della PWA. L'ordine segue render() di 32-render.js. */
import { S, UI, SYS } from '../../../../app/js/00a-stato.js';
import { perDisegno } from '../../../../app/js/01-util.js';
import { G } from '../../../../app/js/05-helper-partita.js';
import { cfmOk, cfmHtml, pickerHtml } from '../../../../app/js/15-conferme-selettori.js';
import { fixP } from '../../../../app/js/29-regole-varie.js';
import { playerHtml, editHtml } from '../../../../app/js/37-vista-modifica.js';
import { newHtml } from '../../../../app/js/10-vista-nuova-partita.js';
import { hdr, homeX } from '../../../../app/js/08-vista-home.js';
import { statsHtml } from '../../../../app/js/12-vista-statistiche.js';
import { gameHtml } from '../../../../app/js/11-vista-partita.js';
import { teamHtml } from '../../../../app/js/09-vista-squadra.js';
import { lookCard, saveCard, svAlerts } from '../../../../app/js/34-persistenza-cloud.js';
import { allHtml } from '../../../../app/js/19-vista-generali.js';
import { sheetHtml } from '../../../../app/js/36a-archivio-pannelli.js';
import { repHtml } from '../../../../app/js/20-report.js';
import { score } from '../../../../app/js/06-regole-partita.js';
import { SV } from '../../../../app/js/02a-archivio-base.js';
import { toast } from './avvisi.js';
import { emit } from '../env.js';

/* con `strict` un errore nella costruzione della schermata viene segnalato al nativo (nella PWA comparirebbe in console) */
export const screenHtml = (withReport = true) => perDisegno(() => buildHtml(withReport));
function buildHtml(withReport) {
  const g = S.gid ? G() : null;
  let h = UI.PLY ? playerHtml() : S.nf ? newHtml() : g ? (hdr(g) + (UI.ED !== null ? editHtml(g) : S.tab === 'stats' ? statsHtml(g) : gameHtml(g))) : S.tab === 'team' ? teamHtml() : S.tab === 'set' ? lookCard() + saveCard() : S.tab === 'all' ? allHtml() : homeX();
  if (!(g && !UI.PLY && !S.nf)) h = svAlerts(false) + h;
  if (UI.P && g) h += pickerHtml(g); else if (UI.CFM) h += cfmHtml(); else if (UI.SHEET) h += sheetHtml();
  if (UI.REP && withReport) h += repHtml();
  return h;
}
export function render() {
  let g = S.gid ? G() : null;
  if (S.gid && !g) { S.gid = null; S.tab = 'home'; g = null; }
  if (UI.CFM && !cfmOk()) UI.CFM = null;
  fixP(g);
  try { screenHtml(); } catch (e) { emit('error', { message: 'schermata: ' + (e && e.message) }); }
  UI.PENDR = false; UI.NAVY = null; UI.NAVSM = false; UI.NAV = null; UI.XPD = null; UI.LVDIR = 0; UI.SELFX = false; UI.ENTNEW = false; UI.OPA = null;
  UI.MOREGO = null;
  if (UI.ENDFX) { UI.ENDFX = false; emit('haptic', { kind: 'success' }); }
  if (g) void score(g);
  emit('changed', {});
}
export const typing = () => false;
export function renderKeep() { render(); }
export function shakeEl() {}
/* come init32: l'esito del salvataggio ridisegna la schermata */
export function init32() {
  SV.hook = ev => { try { if (ev === 'recovered') toast('Salvataggio ripristinato ✓'); render(); } catch (e) {} };
}
