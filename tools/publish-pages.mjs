// Pubblica l'app sul ramo `gh-pages` (da cui GitHub Pages la serve): costruisce dist/ e ne fa un commit sul ramo, senza forzare.
// Uso: node tools/publish-pages.mjs [--layout=worker|flat] [--dry-run]
//   --layout=worker (default)  Cloudflare Workers (Static Assets): wrangler.jsonc alla radice + file del sito in site/
//   --layout=flat              file del sito alla radice (GitHub Pages, Cloudflare Pages, Netlify)
//   --dry-run                  prepara e mostra, senza fare push
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildDist } from './build-dist.mjs';
import { nextBuild, prevFromLog } from './build-number.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dry = process.argv.includes('--dry-run');
const layout = (process.argv.find(a => a.startsWith('--layout=')) || '--layout=worker').split('=')[1];
if (!['worker', 'flat'].includes(layout)) { console.error('--layout deve essere worker o flat'); process.exit(2); }
const hosting = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/hosting.json'), 'utf8'));
const git = (args, cwd = ROOT, opts = {}) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts }).trim();

const dirty = git(['status', '--porcelain', '--', 'app', 'tools']);
if (dirty) { console.error('Ci sono modifiche non salvate in app/ o tools/: fai prima il commit, così la versione pubblicata corrisponde a un commit preciso.\n' + dirty); process.exit(2); }
const src = git(['rev-parse', '--short', 'HEAD']), branch = git(['branch', '--show-current']);
const r = buildDist();
console.log(`Costruita la versione ${r.version} (${r.files} file) dal commit ${src} (${branch}); layout ${layout}`);

const wt = fs.mkdtempSync(path.join(os.tmpdir(), 'fsc-pages-'));
try {
  let remote = '';
  try { remote = git(['ls-remote', '--heads', 'origin', 'gh-pages']); } catch (e) { console.log('(nessun accesso al remoto: lavoro in locale)'); }
  const local = git(['branch', '--list', 'gh-pages']);
  if (remote) { git(['fetch', 'origin', 'gh-pages']); git(['worktree', 'add', '-B', 'gh-pages', wt, 'origin/gh-pages']); }
  else if (local) git(['worktree', 'add', wt, 'gh-pages']);                       // ramo già creato in locale (es. da un --dry-run)
  else { git(['worktree', 'add', '--detach', wt, 'HEAD']); git(['checkout', '--orphan', 'gh-pages'], wt); git(['rm', '-rfq', '.'], wt); }
  // numero progressivo della versione: dal build.json del sito già pubblicato, o (la prima volta) contando le pubblicazioni passate
  let prev = null;
  try { prev = JSON.parse(fs.readFileSync(path.join(wt, layout === 'flat' ? 'build.json' : 'site/build.json'), 'utf8')); } catch (e) {}
  if (!(prev && Number.isInteger(prev.n))) { try { prev = prevFromLog(git(['log', '--format=%s'], wt).split('\n'), hosting.buildBase || 0); } catch (e) { prev = null; } }
  const N = nextBuild(prev, r.version, hosting.buildBase || 0);
  buildDist({ build: { n: N, v: r.version } });
  console.log(`Numero di versione: ${N}${prev && prev.v === r.version ? ' (stesso contenuto già pubblicato)' : ''}`);
  for (const n of fs.readdirSync(wt)) if (n !== '.git') fs.rmSync(path.join(wt, n), { recursive: true, force: true });
  if (layout === 'flat') fs.cpSync(r.out, wt, { recursive: true });
  else {
    fs.cpSync(r.out, path.join(wt, 'site'), { recursive: true });
    fs.writeFileSync(path.join(wt, 'wrangler.jsonc'), `// Generato da tools/publish-pages.mjs: serve la cartella site/ come sito statico (Cloudflare Workers, Static Assets).
// "name" deve coincidere con il nome del Worker in Cloudflare (tools/hosting.json nel ramo sviluppo).
{
  "name": ${JSON.stringify(hosting.workerName)},
  "compatibility_date": ${JSON.stringify(hosting.compatibilityDate)},
  "workers_dev": true,
  "assets": { "directory": "./site" }
}
`);
    fs.writeFileSync(path.join(wt, 'LEGGIMI.txt'), `Ramo generato da tools/publish-pages.mjs: non modificarlo a mano.\nContiene l'app pronta da servire (site/) e la configurazione per Cloudflare Workers (wrangler.jsonc).\n\nUltima pubblicazione: versione ${r.version} (n. ${N}), dal commit ${src}.\n`);
  }
  git(['add', '-A'], wt);
  if (git(['status', '--porcelain'], wt)) {
    git(['-c', 'user.name=Claude', '-c', 'user.email=noreply@anthropic.com', 'commit', '-q', '-m', `Pubblica versione ${r.version} (n. ${N}, dal commit ${src}, layout ${layout})\n\nCo-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`], wt);
    console.log(`✓ commit su gh-pages: ${git(['rev-parse', '--short', 'HEAD'], wt)}`);
  } else console.log('✓ i file di gh-pages coincidono già con questa versione');
  const head = git(['rev-parse', 'HEAD'], wt), remoteHead = remote ? remote.split('\t')[0] : '';
  if (head === remoteHead) console.log('✓ origin/gh-pages è già aggiornata: niente da pubblicare.');
  else if (dry) console.log('(--dry-run: nessun push)');
  else {
    for (const wait of [0, 2, 4, 8]) {
      try { if (wait) await new Promise(r2 => setTimeout(r2, wait * 1000)); git(['push', 'origin', 'gh-pages'], wt); console.log('✓ pubblicata su origin/gh-pages'); break; }
      catch (e) { if (wait === 8) { console.error('Push non riuscito:\n' + e.stderr); process.exitCode = 1; } }
    }
  }
} finally {
  try { git(['worktree', 'remove', '--force', wt]); } catch (e) { fs.rmSync(wt, { recursive: true, force: true }); }
  try { git(['worktree', 'prune']); } catch (e) {}
}
