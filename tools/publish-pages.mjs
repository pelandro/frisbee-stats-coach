// Pubblica l'app sul ramo `gh-pages` (da cui GitHub Pages la serve): costruisce dist/ e ne fa un commit sul ramo, senza forzare.
// Uso: node tools/publish-pages.mjs [--dry-run]       (--dry-run: prepara e mostra, senza fare push)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildDist } from './build-dist.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dry = process.argv.includes('--dry-run');
const git = (args, cwd = ROOT, opts = {}) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts }).trim();

const dirty = git(['status', '--porcelain', '--', 'app', 'tools']);
if (dirty) { console.error('Ci sono modifiche non salvate in app/ o tools/: fai prima il commit, così la versione pubblicata corrisponde a un commit preciso.\n' + dirty); process.exit(2); }
const src = git(['rev-parse', '--short', 'HEAD']), branch = git(['branch', '--show-current']);
const r = buildDist();
console.log(`Costruita la versione ${r.version} (${r.files} file) dal commit ${src} (${branch})`);

const wt = fs.mkdtempSync(path.join(os.tmpdir(), 'fsc-pages-'));
try {
  let remote = '';
  try { remote = git(['ls-remote', '--heads', 'origin', 'gh-pages']); } catch (e) { console.log('(nessun accesso al remoto: lavoro in locale)'); }
  const local = git(['branch', '--list', 'gh-pages']);
  if (remote) { git(['fetch', 'origin', 'gh-pages']); git(['worktree', 'add', '-B', 'gh-pages', wt, 'origin/gh-pages']); }
  else if (local) git(['worktree', 'add', wt, 'gh-pages']);                       // ramo già creato in locale (es. da un --dry-run)
  else { git(['worktree', 'add', '--detach', wt, 'HEAD']); git(['checkout', '--orphan', 'gh-pages'], wt); git(['rm', '-rfq', '.'], wt); }
  for (const n of fs.readdirSync(wt)) if (n !== '.git') fs.rmSync(path.join(wt, n), { recursive: true, force: true });
  fs.cpSync(r.out, wt, { recursive: true });
  git(['add', '-A'], wt);
  if (git(['status', '--porcelain'], wt)) {
    git(['-c', 'user.name=Claude', '-c', 'user.email=noreply@anthropic.com', 'commit', '-q', '-m', `Pubblica versione ${r.version} (dal commit ${src})\n\nCo-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`], wt);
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
