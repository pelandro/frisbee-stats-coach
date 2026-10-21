// Universo delle azioni dell'interfaccia (data-a), ricavato dall'originale.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const ORIG = path.join(ROOT, 'original/frisbee-stats-coach-original.html');

// Azioni create con template dinamici (data-a="${a}"): non compaiono come stringa letterale.
const DINAMICHE = ['prole', 'pline', 'pgen', 'tmsel', 'tmadd', 'nrole', 'nline', 'ngen', 'delg', 'edel', 'gtdel', 'del', 'tmrm', 'mclose', 'egx'];
// Azioni presenti nel codice ma NON raggiungibili dall'interfaccia (codice mai usato: vedi docs, M3).
export const IRRAGGIUNGIBILI = ['lead'];

export function universe() {
  const h = fs.readFileSync(ORIG, 'utf8');
  const js = h.slice(h.indexOf('<script>') + 8, h.lastIndexOf('</script>'));
  const set = new Set([...js.matchAll(/data-a=(?:\\?["'])([a-z0-9]+)/gi)].map(m => m[1]));
  DINAMICHE.forEach(a => set.add(a));
  IRRAGGIUNGIBILI.forEach(a => set.delete(a));
  return [...set].sort();
}
