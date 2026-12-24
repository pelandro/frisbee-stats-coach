/* L'unica porta tra il codice Swift e la logica: FS_call(metodo, argomenti JSON) → risposta JSON.
   I comandi passano dagli stessi punti della PWA (tocco su un tasto `data-a`/`data-v`, scrittura in un campo, scelta di un file),
   così le regole, i controlli e il salvataggio sono esattamente quelli della PWA. */
import { events, emit, runTimers, nextTimer, displayTimers, fieldHook, fire, element, elements, settle, errors, b64ToBytes } from './env.js';
import { DOMParserShim } from './minidom.js';
import { screenBlocks, blocksOf, registerIcons, actionsIn } from './views/document.js';
import { svgI, ICTROPHY } from '../../../app/js/30-icone-navigazione.js';
import { empty } from '../../../app/js/17-stati-vuoti.js';
import { parseHtml } from './minidom.js';
import { repHtml } from '../../../app/js/20-report.js';
import { home, gameCard, pinnedGame } from './views/home.js';
import { live, gameHeader } from './views/live.js';
import { spaceNote } from '../../../app/js/34-persistenza-cloud.js';
import { syConfNote } from '../../../app/js/36b-sync-pannelli.js';
import { svAlerts } from '../../../app/js/34-persistenza-cloud.js';
import { repDoc } from '../../../app/js/20-report.js';
import { S, UI, SYS } from '../../../app/js/00a-stato.js';
import { DRAFT, OPEN } from '../../../app/js/26-filtri.js';
import { init02a } from '../../../app/js/02a-archivio-base.js';
import { init02b, archFlush } from '../../../app/js/02b-archivio-copie.js';
import { init03, IMG_OK } from '../../../app/js/03-stato-dati.js';
import { init32 } from './shims/render.js';
import { screenHtml, render } from './shims/render.js';
import { init33 } from '../../../app/js/33-gestore-click.js';
import { init33c } from '../../../app/js/33c-analisi-azioni.js';
import { init34 } from '../../../app/js/34-persistenza-cloud.js';
import { init34a } from '../../../app/js/34a-backup-importa.js';
import { init34b } from '../../../app/js/34b-sync-rete.js';
import { init34c } from '../../../app/js/34c-sync-motore.js';
import { init34d } from '../../../app/js/34d-account-multipli.js';
import { init36b } from '../../../app/js/36b-sync-pannelli.js';
import { init39 } from '../../../app/js/39-gestori-input.js';
import { init40 } from '../../../app/js/40-avvio.js';
import { save, G as gameOf } from '../../../app/js/05-helper-partita.js';
import { toast } from './shims/avvisi.js';
import { cloudSetup, cloudOn, cloudAutoLink, cloudLinking, cloudView, cloudText } from './cloud.js';
import { livG } from '../../../app/js/08-vista-home.js';
import { activity } from './views/live.js';

const G = globalThis;
G.DOMParser = DOMParserShim;
registerIcons({ svgI, trophy: ICTROPHY, empty });

/* campi di testo: ciò che è stato scritto e non ancora usato; il resto viene dalle bozze (DRAFT), come nella PWA */
const fields = new Map();
const fieldElement = (id, value, type) => { const t = element({ id, value, type: type || 'text' }); t.closest = sel => (sel === '#app' ? t : null); return t; };
/* il report che «Copia» legge dalla pagina (copyRep in 22-esporta-pdf.js) */
const reportElement = () => { const html = repDoc(UI.REP); return element({ id: 'repdoc', outerHTML: html, innerText: parseHtml(html.replace(/<\/(tr|div|h2|h3)>/g, '\n$&')).textContent.replace(/\n{3,}/g, '\n\n').trim() }); };
fieldHook.lookup = id => (id === 'repdoc' && UI.REP ? reportElement() : fields.has(id) ? fieldElement(id, fields.get(id).value, fields.get(id).type)
  : Object.prototype.hasOwnProperty.call(DRAFT, id) ? fieldElement(id, DRAFT[id]) : null);

/* «scegli un file» e «scegli una foto»: nel browser si apre il selettore di un campo nascosto; qui lo apre il nativo */
elements.pdfin.click = () => emit('pickFile', {});
elements.pimgin.click = () => emit('pickPhoto', { player: UI.PIMG || UI.PLY });

/* le stesse schede di 32-render.js (nessuna mentre si crea una partita) */
const tabsFor = g => (S.nf ? [] : g ? [['game', 'Partita'], ['stats', 'Statistiche']] : [['home', 'Partite'], ['all', 'Generali'], ['team', 'Squadra'], ['set', 'Impostazioni']])
  .map(([v, label]) => ({ a: 'tab', v, label, on: S.tab === v }));

let booted = false;
const api = {
  boot({ sync, cloud, reduceMotion, width, height, version, build } = {}) {
    if (booted) return false;
    booted = true;
    SYS.NATIVE = true;
    G.__prefs = { reduceMotion: !!reduceMotion };
    if (width) G.innerWidth = width;
    if (height) G.innerHeight = height;
    /* sincronizzazione: iCloud, oppure un servizio indicato (prove), oppure nessuna */
    G.FSC_SYNC = sync && sync.url && sync.key ? { url: sync.url, key: sync.key } : { url: '', key: '' };
    if (cloud && cloud.user) cloudSetup(cloud.user);
    if (version) SYS.APPVER = String(version);
    if (build) SYS.BUILD = String(build);
    init02a(); init02b(); init03(); init32(); init33(); displayTimers(init33c); init34(); init34a(); init34b(); init34c(); init34d(); init36b(); init39(); init40();
    return true;
  },
  /* `human`: l'ha toccato una persona. Come nella PWA, per un attimo dopo un cambio di schermata non si ascoltano altri tocchi:
     un doppio tocco non deve scegliere qualcosa nel foglio che si è appena aperto (33, LOCKT).
     `off`/`why`: il tasto è spento e dice perché (classe «off» e data-why nella PWA) */
  act({ a, v, i, r, x, y, off, why, human }) {
    const ds = { a: String(a) };
    if (v !== undefined && v !== null) ds.v = String(v);
    if (i !== undefined && i !== null) ds.i = String(i);
    if (r !== undefined && r !== null) ds.r = String(r);
    if (why != null) ds.why = String(why);
    const btn = element({ dataset: ds, parentElement: null });
    if (off) btn.classList.add('off');
    btn.closest = sel => (sel === '[data-a]' || sel === 'button' || sel === '#app' ? btn : null);
    btn.getBoundingClientRect = () => ({ left: 0, top: 0, right: 1, bottom: 1, width: 1, height: 1 });   /* per il campo: x e y sono frazioni 0…1 */
    fire('document', 'click', { target: btn, isTrusted: !!human, clientX: x, clientY: y, preventDefault() {}, stopPropagation() {} });
    fields.clear();
  },
  /* «Apri la partita in corso» (resume) e «Nuova partita» (create) da Siri, Spotlight o tasto Azione. Da qualunque schermata si parta:
     una scheda giocatore o un modulo aperti stanno sopra e nasconderebbero l'arrivo. Non sono tocchi: la protezione dal doppio tocco non c'entra. */
  shortcut({ what }) {
    const go = (a, v) => api.act({ a, v });
    if (what === 'create') {
      if (UI.PLY) go('plx');
      if (S.nf) return;   /* il modulo è già aperto: non si perde ciò che c'è scritto */
      if (S.gid) go('back');
      go('newg'); return;
    }
    const cur = activity(S.gid ? gameOf() : null, livG());
    if (!cur) { toast('Nessuna partita in corso'); return; }
    if (UI.PLY) go('plx');
    if (S.nf) go('nfx');
    if (S.gid === cur.id && UI.ED === null) go('tab', 'game'); else go('opg', cur.id);
  },
  input({ id, value, type }) {
    fields.set(String(id), { value: String(value), type: type || 'text' });
    fire('document', 'input', { target: fieldElement(String(id), String(value), type) });
  },
  change({ id, value, type }) {
    api.input({ id, value, type });
    fire('document', 'change', { target: fieldElement(String(id), String(value), type) });
  },
  key({ key }) { fire('document', 'keydown', { key, target: element(), preventDefault() {} }); },
  importFiles({ files }) {
    const list = (files || []).map(f => new G.File([b64ToBytes(f.b64)], f.name, { type: f.mime || 'application/octet-stream' }));
    elements.pdfin.dispatch('change', { target: { files: list, value: '' } });
  },
  /* la foto arriva già ritagliata e ridotta dal nativo (128 px, JPEG): si applica lo stesso controllo della PWA */
  setPhoto({ player, dataUrl }) {
    const p = S.roster.find(x => x.id === player);
    if (!p || !IMG_OK.test(String(dataUrl))) { toast('Non riesco a leggere questa foto: prova con un\'altra', { err: 1 }); return false; }
    p.img = String(dataUrl); save(); toast('Foto salvata ✓'); render(); return true;
  },
  tick() { runTimers(); },
  visibility({ state }) {
    const hidden = state === 'hidden';
    G.document.visibilityState = hidden ? 'hidden' : 'visible'; G.document.hidden = hidden;
    fire('document', 'visibilitychange', {});
    if (hidden) fire('window', 'pagehide', {});
    else render();
  },
  online({ value }) { G.navigator.onLine = !!value; fire('window', value ? 'online' : 'offline', {}); },
  flush() { archFlush(); },
  shareDone({ id, outcome }) { return settle(id, undefined, outcome === 'ok' ? null : errors.named(outcome === 'cancel' ? 'AbortError' : 'NotAllowedError')); },
  fetchDone({ id, status, body }) { return settle(id, { status, body: String(body == null ? '' : body) }); },
  fetchFail({ id }) { return settle(id, undefined, errors.named('TypeError', 'rete non raggiungibile')); },
  geoDone({ id, latitude, longitude }) { return latitude == null ? settle(id, undefined, errors.named('Error', 'posizione non disponibile')) : settle(id, { latitude, longitude }); },
  state() {
    const ui = {};
    for (const [k, v] of Object.entries(UI)) if (typeof v !== 'function') ui[k] = v;
    return { S, UI: ui, SYS: { SAVELOCK: SYS.SAVELOCK, BOOTST: SYS.BOOTST, localOk: SYS.localOk, stored: SYS.stored, cloud: SYS.cloud, cloudErr: SYS.cloudErr, newer: !!SYS.NEWER } };
  },
  screenHtml() { return screenHtml(); },
  /* ciò che SwiftUI disegna: una vista su misura (home, live) più l'eventuale pannello aperto, oppure la schermata in blocchi */
  view() {
    const g = S.gid ? gameOf() : null;
    /* la pagina di un evento è una schermata a blocchi; il modulo «Nuovo evento» si apre come foglio sopra le partite */
    const homeForm = !g && S.tab === 'home' && S.evId;
    const name = UI.PLY || S.nf || UI.ED !== null || homeForm ? 'document' : g ? (S.tab === 'stats' || g.tend ? 'document' : 'live') : S.tab === 'home' ? 'home' : 'document';
    const inGame = !!(g && !UI.PLY && !S.nf);
    const screen = screenBlocks(screenHtml(false), { dropHeader: inGame, dropAccount: cloudOn(), dropRetry: !cloudOn(), games: gameCard, pinned: pinnedGame });
    /* «indietro» e «Annulla» stanno nella barra di iOS, come il tasto «Modifica» della squadra (in 32-render.js) */
    const at = screen.blocks.findIndex(b => b.t === 'back');
    const back = at >= 0 ? screen.blocks.splice(at, 1)[0].action : S.nf && !UI.PLY ? { a: 'nfx', label: 'Annulla' } : null;
    const edit = !UI.PLY && !S.nf && !g && S.tab === 'team' ? { a: 'edm', label: UI.EDM ? 'Fine' : 'Modifica' } : null;
    if (UI.REP) screen.modal = { title: 'Riassunto', kind: 'report', dismiss: 'repx', blocks: blocksOf(repHtml()) };
    if (name === 'home' && OPEN.evnew && !screen.modal) {
      const form = screen.blocks.find(b => b.t === 'card' && actionsIn(b).some(i => i.a === 'evadd'));
      if (form) screen.modal = { title: 'Nuovo evento', kind: 'form', dismiss: 'open', value: 'evnew', blocks: form.blocks.filter(b => !(b.t === 'heading' && b.s === 'Nuovo evento')) };
    }
    /* i tasti rapidi da computer e il tasto destro sono della PWA: nell'app non ci sono */
    if (screen.modal && screen.modal.kind === 'help') screen.modal.blocks = screen.modal.blocks.filter(b => b.title !== 'Da computer');
    if (cloudLinking() && UI.SHEET && UI.SHEET.k === 'sylink') screen.modal = null;
    /* i campi mostrano ciò che è stato scritto e non ancora usato (bozze), come la PWA dopo un ridisegno */
    const drafts = x => { if (Array.isArray(x)) x.forEach(drafts); else if (x && typeof x === 'object') { if (x.t === 'field' && Object.prototype.hasOwnProperty.call(DRAFT, x.id)) x.value = DRAFT[x.id]; else Object.values(x).forEach(drafts); } };
    drafts(screen.blocks); if (screen.modal) drafts(screen.modal.blocks);
    const view = {
      name, tab: S.tab, tabs: tabsFor(g), inGame, form: !!S.nf && !UI.PLY, back, edit, editing: !!UI.EDM, modal: screen.modal, blocks: name === 'document' ? screen.blocks : [],
      /* avvisi sui dati (salvataggio non riuscito, spazio, conflitti): nella vista a blocchi ci sono già, qui servono alle viste su misura */
      notices: inGame ? screenBlocks(svAlerts(true)).blocks : name === 'document' ? [] : screenBlocks(svAlerts(false) + spaceNote() + syConfNote()).blocks,
      header: inGame ? gameHeader(g) : null,
      home: name === 'home' ? home() : null, live: name === 'live' ? live() : null,
      /* preferenze di questo dispositivo che l'interfaccia nativa deve rispettare (stessa regola di 31c per lo schermo acceso) */
      keepAwake: !!(g && !g.tend && !S.nwk), reducedEffects: !!S.fxr, highContrast: !!S.hic, textSize: S.tz === 1 || S.tz === 2 ? S.tz : 0,
      /* la partita in corso, ovunque si sia: serve al punteggio sul blocco schermo e al promemoria */
      activity: activity(g, livG())
    };
    return cloudOn() ? cloudView(view) : view;
  },
  /* il server di sincronizzazione configurato: l'app consente collegamenti solo a quello (e al servizio meteo) */
  syncHost() { const m = /^https:\/\/([^/:?#]+)/.exec((G.FSC_SYNC && G.FSC_SYNC.url) || ''); return m ? m[1] : ''; },
  report({ id }) { return repDoc(id); },   /* il testo del report (stessa funzione del PDF) */
  drain() {
    cloudAutoLink();
    const out = events.splice(0);
    if (cloudOn()) for (const e of out) if (e.type === 'toast') e.message = cloudText(String(e.message));
    return { events: out, nextTimer: nextTimer(!!(UI.AN && UI.AN.play)) };   /* il passo del play-by-play sveglia l'app solo mentre scorre */
  }
};

G.FS_register = (name, fn) => { api[name] = fn; };
G.FS_call = function (method, json) {
  try {
    const fn = api[method];
    if (!fn) throw new Error('metodo sconosciuto: ' + method);
    const result = fn(json ? JSON.parse(json) : {});
    return JSON.stringify({ ok: true, result: result === undefined ? null : result });
  } catch (e) {
    emit('error', { message: method + ': ' + (e && e.message) });
    return JSON.stringify({ ok: false, error: String(e && e.message || e), stack: String(e && e.stack || '') });
  }
};
