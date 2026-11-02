// Tiene attivo il progetto Supabase del piano gratuito (che va in pausa dopo circa una settimana senza richieste):
// chiama la funzione public.ping() (docs/supabase/attivita-settimanale.sql), che esegue una query sul database e risponde 1.
// Usa solo l'indirizzo e la chiave PUBBLICA già scritti in app/sync-config.js: nessun segreto. Lo lancia GitHub due volte a settimana
// (.github/workflows/supabase-attivo.yml, ramo main). Se fallisce esce con errore: GitHub manda un'email, e di solito vuol dire che
// il progetto è già in pausa («Restore project» nel pannello Supabase) o che manca la funzione ping.
// Uso: node tools/keepalive-supabase.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// legge FSC_SYNC da app/sync-config.js (è codice del browser: lo si esegue in un contesto isolato con un finto `window`)
export function readConfig(text) {
  const win = {};
  vm.runInNewContext(text, { window: win });
  const c = win.FSC_SYNC;
  if (!c || !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(c.url || '') || !c.key) throw new Error('app/sync-config.js: indirizzo (https://….supabase.co) o chiave pubblica mancanti');
  return { url: c.url.replace(/\/$/, ''), key: c.key };
}

// una chiamata; con più tentativi (rete o servizio che si sveglia) prima di dichiarare il fallimento
export async function keepAlive({ url, key, fetchImpl = fetch, attempts = 3, waitMs = 5000, timeoutMs = 20000 }) {
  let last;
  for (let i = 1; i <= attempts; i++) {
    try {
      const r = await fetchImpl(url + '/rest/v1/rpc/ping', { method: 'POST', headers: { apikey: key, 'content-type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(timeoutMs) });
      const t = (await r.text()).trim();
      if (r.ok && t === '1') return { attempts: i };
      if (r.status === 404 || /PGRST202/.test(t)) throw Object.assign(new Error('manca la funzione ping: esegui docs/supabase/attivita-settimanale.sql nel SQL Editor di Supabase'), { final: true });
      throw new Error(r.ok ? `risposta inattesa: ${t.slice(0, 100)}` : `risposta ${r.status}: ${t.slice(0, 150)}`);
    } catch (e) {
      last = e;
      if (e.final) break;
      if (i < attempts) await new Promise(res => setTimeout(res, waitMs));
    }
  }
  const pausa = last.final ? '' : ' — il progetto potrebbe essere in pausa o non raggiungibile: nel pannello Supabase cerca «Restore project»';
  throw new Error(last.message + pausa);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const cfg = readConfig(fs.readFileSync(path.join(ROOT, 'app/sync-config.js'), 'utf8'));
    const r = await keepAlive(cfg);
    console.log(`✓ Supabase risponde (${cfg.url}), tentativi: ${r.attempts}`);
  } catch (e) {
    console.error('✗ ' + e.message);
    process.exit(1);
  }
}
