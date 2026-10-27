// Prepara la cartella da pubblicare (dist/): copia app/ e inserisce nel service worker la versione e l'elenco dei file da precaricare.
// La versione è l'hash dei contenuti: cambia solo se cambia un file. Uso: node tools/build-dist.mjs [cartella-di-uscita]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export function buildDist({ src = path.join(ROOT, 'app'), out = path.join(ROOT, 'dist'), build = null } = {}) {   // build = {n, v}: numero progressivo (tools/build-number.mjs); fuori dall'hash, quindi non cambia il codice della versione
  const files = [];
  (function walk(d) { for (const n of fs.readdirSync(d).sort()) { const p = path.join(d, n), rel = path.relative(src, p).split(path.sep).join('/'); if (fs.statSync(p).isDirectory()) walk(p); else if (rel !== 'sw.js' && !n.startsWith('.')) files.push(rel); } })(src);
  // Non precaricati: configurazione dell'hosting (non serviti ai visitatori), robots.txt, e index.html (la pagina è già './';
  // su Cloudflare /index.html risponde con un reindirizzamento a / e una risposta reindirizzata non può servire una navigazione offline)
  const NO_PRECACHE = new Set(['_headers', 'robots.txt', 'index.html']);
  const h = crypto.createHash('sha256');
  for (const f of files) { h.update(f + '\0'); h.update(fs.readFileSync(path.join(src, f))); h.update('\0'); }
  const version = h.digest('hex').slice(0, 12);
  fs.rmSync(out, { recursive: true, force: true });
  for (const f of files) { fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true }); fs.copyFileSync(path.join(src, f), path.join(out, f)); }
  const assets = ['./', ...files.filter(f => !NO_PRECACHE.has(f))];
  fs.writeFileSync(path.join(out, 'build.json'), JSON.stringify({ n: build ? build.n : 0, v: build ? build.v : version }) + '\n'); if (!assets.includes('build.json')) assets.push('build.json');   // sempre presente (senza 404); n = 0: nessun numero, l'app non lo mostra
  let sw = fs.readFileSync(path.join(src, 'sw.js'), 'utf8');
  const a = "/*__VERSION__*/ 'dev'", b = '/*__ASSETS__*/ []';
  if (!sw.includes(a) || !sw.includes(b)) throw new Error('sw.js: segnaposto di versione/elenco non trovati');
  sw = sw.replace(a, JSON.stringify(version)).replace(b, JSON.stringify(assets));
  fs.writeFileSync(path.join(out, 'sw.js'), sw);
  fs.writeFileSync(path.join(out, '.nojekyll'), '');   // GitHub Pages: nessuna elaborazione Jekyll
  const bytes = files.reduce((s, f) => s + fs.statSync(path.join(src, f)).size, 0);
  return { version, files: files.length, bytes, assets, out };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = buildDist(process.argv[2] ? { out: path.resolve(process.argv[2]) } : {});
  console.log(`dist pronta: ${r.assets.length - 1} file precaricati (${r.files} in totale), ${(r.bytes / 1024).toFixed(0)} KB, versione ${r.version} → ${path.relative(ROOT, r.out)}/`);
}
