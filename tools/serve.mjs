// Server statico minimale (nessuna dipendenza). Serve la radice del repository.
// Uso: node tools/serve.mjs [porta]   |   import { startServer } from './serve.mjs'
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.pdf': 'application/pdf', '.txt': 'text/plain; charset=utf-8'
};

// prefix: serve il sito sotto un sottopercorso (es. '/frisbee-stats-coach'), come su GitHub Pages; fuori dal prefisso → 404.
// server.setRoot(dir) cambia la cartella servita al volo (per provare gli aggiornamenti).
// instrument: funzione (percorso, testo) → testo, applicata ai file .js serviti (solo per i test: vedi tools/instrument.mjs).
export function startServer(port = 0, root = ROOT, { prefix = '', instrument = null } = {}) {
  let current = root, offline = false, canonical = false;
  const server = http.createServer((req, res) => {
    if (offline) { req.socket.destroy(); return; }   // rete assente: la connessione cade, come senza internet
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (prefix) { if (p === prefix) { res.writeHead(301, { location: prefix + '/' }).end(); return; } if (!p.startsWith(prefix + '/')) { res.writeHead(404, { 'content-type': 'text/plain' }).end('not found'); return; } p = p.slice(prefix.length); }
    if (canonical && p.endsWith('/index.html')) { res.writeHead(307, { location: prefix + p.slice(0, -'index.html'.length) }).end(); return; }   // come Cloudflare: /index.html → /
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(current, p);
    if (!file.startsWith(current)) { res.writeHead(403).end('forbidden'); return; }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404, { 'content-type': 'text/plain' }).end('not found'); return; }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(instrument && path.extname(file) === '.js' ? instrument(file, buf.toString('utf8')) : buf);
    });
  });
  server.setRoot = dir => { current = dir; };
  server.setOffline = v => { offline = !!v; };
  server.setCanonicalIndex = v => { canonical = !!v; };
  return new Promise(resolve => server.listen(port, '127.0.0.1', () => resolve({ server, port: server.address().port, url: `http://127.0.0.1:${server.address().port}${prefix}` })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { url } = await startServer(Number(process.argv[2]) || 8080);
  console.log('Server su', url, '(Ctrl+C per fermare)');
}
