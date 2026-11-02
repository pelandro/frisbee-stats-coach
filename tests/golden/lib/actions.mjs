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

export function universe(target = 'original') {
  const h = fs.readFileSync(ORIG, 'utf8');
  const js = h.slice(h.indexOf('<script>') + 8, h.lastIndexOf('</script>'));
  const set = new Set([...js.matchAll(/data-a=(?:\\?["'])([a-z0-9_]+)/gi)].map(m => m[1]));
  DINAMICHE.forEach(a => set.add(a));
  IRRAGGIUNGIBILI.forEach(a => set.delete(a));
  if (target === 'app') {   // azioni che esistono solo nell'app (Fase 3 in poi): anche queste devono essere toccate dai test
    const dir = path.join(ROOT, 'app/js');
    for (const f of fs.readdirSync(dir)) if (f.endsWith('.js')) for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/data-a=(?:\\?["'])([a-z0-9_]+)/gi)) set.add(m[1]);
    for (const m of fs.readFileSync(path.join(dir, '33-gestore-click.js'), 'utf8').matchAll(/a==='([a-z0-9]+)'/g)) if (/^(rcv|snap|shx|savenow|retrydb)/.test(m[1])) set.add(m[1]);
    IRRAGGIUNGIBILI.forEach(a => set.delete(a));
  }
  return [...set].sort();
}
