// Fase 1 — Divide il documento originale in index.html + css/*.css + js/*.js SENZA modificare nessuna riga.
// I file sono blocchi contigui, nello stesso ordine dell'originale; sono script classici (stesso ambito globale).
// Uso: node tools/split-original.mjs        (rigenera app/ dall'originale congelato)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'original/frisbee-stats-coach-original.html');
const OUT = path.join(ROOT, 'app');

// [nome file, prima riga del blocco (testo esatto dell'inizio riga)] — i commenti/righe vuote subito sopra passano al blocco successivo
export const CSS_CUTS = [
  ['01-base', null],
  ['02-stile-ios', '/* ===== stile iOS ===== */'],
  ['03-colori-dettagli', '/* ===== colori e dettagli ===== */'],
  ['04-schermi-larghi-esiti', '/* schermi grandi e orizzontali */'],
  ['05-liquid-glass', '/* ===================== iOS 27 · LIQUID GLASS ===================== */'],
  ['06-ux-fase2-motivi-aiuto', '/* ===== Progetto UX/UI · fase 2'],
  ['07-ux-fase3-conferma', '/* ===== Progetto UX/UI · fase 3'],
  ['08-ux-fase4-menu-scorrimento', '/* ===== Progetto UX/UI · fase 4'],
  ['09-ux-fase5-token', '/* ====== Progetto UX/UI · fase 5'],
  ['10-ux-fase6-statistiche', '/* ====== Progetto UX/UI · fase 6'],
  ['11-numeri-ripetuti', '/* ====== numeri di maglia ripetuti'],
  ['12-partita-in-corso', '/* ====== Partita in corso fissata in Home'],
  ['13-intestazione-partita', '/* ====== intestazione partita: ⓘ non tocca']
];
export const JS_CUTS = [
  ['01-util', null], ['02-molle-ios', 'const SPR='], ['03-stato-dati', 'let S={roster'], ['04-tema', 'const PFC='],
  ['05-helper-partita', 'const save='], ['06-regole-partita', 'function score(g)'], ['07-statistiche', 'function stats(g)'],
  ['08-vista-home', 'function evText(e)'], ['09-vista-squadra', 'function teamHtml()'], ['10-vista-nuova-partita', 'function newHtml()'],
  ['11-vista-partita', 'function gameHtml(g)'], ['12-vista-statistiche', 'const CTXN='], ['13-aiuto', 'const HELP='],
  ['14-scorrimento-menu', 'const EVN='], ['15-conferme-selettori', 'function mkCfm('], ['16-aggregati-linee', 'const curCat='],
  ['17-stati-vuoti', 'const EMI={'], ['18-vista-andamento', 'let LEAD'], ['19-vista-generali', 'let GRP=[];'], ['20-report', 'function repDoc(id)'],
  ['21-avvisi', 'let TOASTUNDO'], ['22-esporta-pdf', 'const MiniPDF'], ['23-vista-partita-finita', 'function finishedHtml('],
  ['24-regole-mixed', 'const dn='], ['25-vista-recap', 'function recapCard('], ['26-filtri', "let PER='all'"], ['27-statistiche-avanzate', 'function cmpData('],
  ['28-vista-linea', 'function lineup('], ['29-regole-varie', 'function fixNums()'], ['30-icone-navigazione', 'const SVG='],
  ['31-effetti', 'let TAP=null,STARTOK=null;'], ['32-render', 'const typing='], ['33-gestore-click', "document.addEventListener('click',ev=>{"],
  ['34-persistenza-cloud', 'let localOk=null'], ['35-vista-tabella-giocatori', 'let ED=null,PLY=null'], ['36-regole-modifica', 'function putEv('],
  ['37-vista-modifica', 'function editHtml('], ['38-azioni-modifica', 'function act2('], ['39-gestori-input', 'const cnt='], ['40-avvio', 'render();\ninitDb();']
];

function offsets(text, cuts, what) {
  const offs = cuts.map(([name, marker], i) => {
    if (marker == null) return 0;
    const hits = []; let from = 0, k;
    while ((k = text.indexOf('\n' + marker, from)) !== -1) { hits.push(k + 1); from = k + 1; }
    if (hits.length !== 1) throw new Error(`${what}: marcatore "${marker.slice(0, 40)}" trovato ${hits.length} volte (${name})`);
    let pos = hits[0];
    for (;;) {   // porta nel blocco i commenti e le righe vuote che stanno subito sopra
      if (pos === 0) break;
      const ps = text.lastIndexOf('\n', pos - 2) + 1, prev = text.slice(ps, pos - 1);
      if (/^\s*$/.test(prev) || /^\s*\/\*.*\*\/\s*$/.test(prev)) pos = ps; else break;
    }
    return pos;
  });
  for (let i = 1; i < offs.length; i++) if (offs[i] <= offs[i - 1]) throw new Error(`${what}: ordine dei tagli non valido (${cuts[i][0]})`);
  return offs;
}
function cutText(text, cuts, what) {
  const offs = offsets(text, cuts, what);
  return cuts.map(([name], i) => ({ name, text: text.slice(offs[i], i + 1 < cuts.length ? offs[i + 1] : text.length) }));
}

export function parseOriginal(html) {
  const s0 = html.indexOf('<style>'), s1 = html.indexOf('</style>'), j0 = html.indexOf('<script>'), j1 = html.lastIndexOf('</script>');
  if ([s0, s1, j0, j1].some(x => x < 0)) throw new Error('struttura dell\'originale inattesa');
  return { css: html.slice(s0 + 7, s1), js: html.slice(j0 + 8, j1), s0, s1, j0, j1 };
}

export function buildSplit(html) {
  const P = parseOriginal(html);
  const css = cutText(P.css, CSS_CUTS, 'CSS'), js = cutText(P.js, JS_CUTS, 'JS');
  const links = css.map(c => `<link rel="stylesheet" href="css/${c.name}.css">`).join('\n');
  const scripts = js.map(c => `<script src="js/${c.name}.js"></script>`).join('\n');
  return { css, js, index: html.slice(0, P.s0) + links + html.slice(P.s1 + 8, P.j0) + scripts + html.slice(P.j1 + 9) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const html = fs.readFileSync(SRC, 'utf8'), P = parseOriginal(html);
  const css = cutText(P.css, CSS_CUTS, 'CSS'), js = cutText(P.js, JS_CUTS, 'JS');
  if (fs.existsSync(path.join(OUT, 'index.html')) && !process.argv.includes('--force')) { console.error('app/ esiste già e può contenere modifiche successive alla Fase 1: usa --force solo per rigenerare la divisione originale.'); process.exit(2); }
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, 'css'), { recursive: true }); fs.mkdirSync(path.join(OUT, 'js'), { recursive: true });
  css.forEach(c => fs.writeFileSync(path.join(OUT, 'css', c.name + '.css'), c.text));
  js.forEach(c => fs.writeFileSync(path.join(OUT, 'js', c.name + '.js'), c.text));
  // index.html = originale con <style> e <script> sostituiti da riferimenti ai file (tutto il resto invariato)
  const links = css.map(c => `<link rel="stylesheet" href="css/${c.name}.css">`).join('\n');
  const scripts = js.map(c => `<script src="js/${c.name}.js"></script>`).join('\n');
  const index = html.slice(0, P.s0) + links + html.slice(P.s1 + 8, P.j0) + scripts + html.slice(P.j1 + 9);
  fs.writeFileSync(path.join(OUT, 'index.html'), index);
  console.log(`Creati ${css.length} file CSS, ${js.length} file JS e app/index.html`);
  js.forEach(c => console.log(`  js/${c.name}.js`.padEnd(40) + `${c.text.split('\n').length - 1} righe`));
}
