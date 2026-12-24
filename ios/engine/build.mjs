// Impacchetta la logica della PWA in un solo script per JavaScriptCore.
//   node build.mjs          scrive il file
//   node build.mjs --check  fallisce se il file nel repository non corrisponde ai sorgenti (va ricostruito)
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const OUT = path.join(HERE, '../UltimateCore/Sources/UltimateCore/Resources/engine.js');
/* i tre moduli che disegnano nella pagina sono sostituiti; tutto il resto è il codice della PWA, identico */
const SHIMS = { '32-render.js': 'render.js', '21-avvisi.js': 'avvisi.js', '31-effetti.js': 'effetti.js' };
const shim = {
  name: 'shim',
  setup(b) {
    b.onResolve({ filter: /(32-render|21-avvisi|31-effetti)\.js$/ }, a => ({ path: path.join(HERE, 'src/shims', SHIMS[path.basename(a.path)]) }));
  }
};

/* un'altra copia dell'app al posto di app/ (solo per le prove: tools/mutation-check-app.mjs ci mette un difetto alla volta) */
const APP = path.join(HERE, '../../app') + path.sep;
const from = dir => ({
  name: 'from',
  setup(b) {
    b.onResolve({ filter: /\.js$/ }, a => { const f = path.resolve(a.resolveDir, a.path); return f.startsWith(APP) ? { path: path.join(dir, f.slice(APP.length)) } : undefined; });
  }
});

export async function bundle({ app = null } = {}) {
  const r = await esbuild.build({
    entryPoints: [path.join(HERE, 'src/index.js')], bundle: true, format: 'iife', target: 'es2020', write: false, plugins: app ? [shim, from(path.resolve(app))] : [shim],
    charset: 'utf8', legalComments: 'none', minifyWhitespace: true, minifySyntax: false, minifyIdentifiers: false, absWorkingDir: HERE,
    banner: { js: '/* FILE GENERATO da ios/engine/build.mjs: non modificare a mano (i sorgenti sono app/js e ios/engine/src). */' }
  });
  return r.outputFiles[0].text;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const code = await bundle();
  if (process.argv.includes('--check')) {
    if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== code) { console.error('engine.js non è aggiornato: eseguire npm run build in ios/engine'); process.exit(1); }
    console.log('engine.js aggiornato');
  } else {
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, code);
    console.log(`engine.js: ${(code.length / 1024).toFixed(0)} KB`);
  }
}
