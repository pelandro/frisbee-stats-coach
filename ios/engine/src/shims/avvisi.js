/* Sostituisce 21-avvisi.js: l'avviso lo mostra l'interfaccia nativa. */
import { UI } from '../../../../app/js/00a-stato.js';
import { emit } from '../env.js';

export function toastHide() { emit('toastHide', {}); }
export function toast(m, o) {
  o = o || {};
  UI.TOASTUNDO = o.undo || null;
  emit('toast', { message: String(m), undo: !!o.undo, label: o.undo ? o.label || 'Annulla' : undefined, error: !!o.err, why: !!o.why });
}
