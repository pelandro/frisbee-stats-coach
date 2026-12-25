// Codice che gira DENTRO la pagina (page.evaluate da run.mjs): fotografa e rimette uno stato, elenca i tasti visibili, dice se qualcosa è cambiato.
/* global S, UI, OPEN, DRAFT, G, setS, save, render */
(() => {
  const cl = x => { if (x === null || typeof x !== 'object') return x; if (x instanceof Node || x instanceof Event) return null; try { return structuredClone(x); } catch (e) { return x; } };
  const dump = o => Object.fromEntries(Object.keys(o).map(k => [k, cl(o[k])]));
  const W = window; W.__err = []; W.__st = []; W.__file = 0;
  addEventListener('error', e => __err.push(e.message)); addEventListener('unhandledrejection', e => __err.push('promessa: ' + ((e.reason && e.reason.message) || e.reason)));
  const ce = console.error; console.error = (...a) => { __err.push(a.join(' ')); ce(...a); };
  const ic = HTMLInputElement.prototype.click; HTMLInputElement.prototype.click = function () { if (this.type === 'file') W.__file++; else ic.call(this); };   // la scelta di un file si conta, non si apre
  W.__snap = () => __st.push({ S: JSON.stringify(S), UI: dump(UI), OPEN: dump(OPEN), DRAFT: dump(DRAFT) }) - 1;
  W.__rest = i => {
    const s = __st[i]; document.querySelectorAll('#ctxm,#ctxb,.ctxm,.modal.closing').forEach(e => e.remove()); if (document.activeElement) document.activeElement.blur();
    setS(JSON.parse(s.S)); for (const [k, v] of Object.entries(s.UI)) UI[k] = cl(v);
    Object.assign(UI, { LOCKT: 0, TOASTUNDO: null, MODAL: false, LASTB: null, FOCO: null, MENU: null, SWP: null });
    for (const [o, d] of [[OPEN, s.OPEN], [DRAFT, s.DRAFT]]) { for (const k of Object.keys(o)) delete o[k]; Object.assign(o, dump(d)); }
    const t = document.getElementById('toast'); if (t) { t.classList.remove('in'); t.style.display = 'none'; t.innerHTML = ''; }
    save(); render(); document.querySelectorAll('.modal.closing').forEach(e => e.remove()); scrollTo(0, 0);
  };
  const vis = e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.pointerEvents !== 'none'; };
  const top = () => document.getElementById('ctxm') || [...document.querySelectorAll('.modal')].filter(e => !e.classList.contains('closing') && e.getClientRects().length).pop() || null;
  W.__items = () => { const t = top(), rep = document.getElementById('rep')?.firstElementChild; return [...(t || (rep && vis(rep) ? rep : document.body)).querySelectorAll('[data-a],button,summary,a[href]')].filter(e => vis(e) && !e.closest('[inert],.swpa')); };   // .swpa = tasti dietro una riga da scorrere: si provano nei golden
  W.__key = e => [e.dataset.a || e.tagName.toLowerCase(), e.dataset.v || '', e.dataset.i || '', e.dataset.r || ''].join('|');
  W.__act = e => (/^(open|menu|tab|lv\w?)$/.test(e.dataset.a) ? e.dataset.a + ':' + e.dataset.v : e.dataset.a || e.tagName.toLowerCase());   // ogni riquadro, menu e livello mostra cose diverse: si aprono tutti
  /* «che schermata è»: scheda, foglio aperto e azioni disponibili (non i valori) */
  W.__sig = () => { const st = S.tab === 'stats' || S.tab === 'all', g = S.gid && G(), t = top();
    return [S.tab, g ? (g.tend ? 'finita' : g.cur ? 'meta' : 'linea') : '', st ? [UI.LV, UI.LV === 'a' && UI.LVS, UI.LV === 'g' && UI.LVG].join('/') : '', (UI.P && UI.P.k) || '', t ? t.id || t.className : '', [...new Set(__items().map(__act))].sort().join(',')].join('§'); };
  const face = () => ['app', 'tabs', 'nb', 'rep', 'toast', 'ctxm'].map(i => { const e = document.getElementById(i); return e && (i !== 'toast' || e.classList.contains('in')) ? e.innerHTML : ''; }).join('¦') + [...document.documentElement.attributes].map(a => a.name + a.value).join() + document.body.className;
  const now = () => ({ f: face(), s: JSON.stringify(S), o: [scrollY, __saved.length, __shares, __file].join(), ae: document.activeElement });
  /* preme il tasto ix; torna null se non c'è più */
  W.__press = (i, ix, k) => {
    __rest(i); const e = __items()[ix]; if (!e || __key(e) !== k) return null; __err.length = 0;
    e.scrollIntoView({ block: 'center', inline: 'center' }); const b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, at = document.elementFromPoint(x, y); let cov = null;
    if (!at) cov = 'fuori dallo schermo'; else if (at !== e && !e.contains(at) && at.closest('[data-a]') !== e) cov = String(at.id || (at.className.baseVal ?? at.className) || at.tagName);
    // lo stesso comando raggiungibile altrove nella schermata (barra in alto) non è un problema
    if (cov && __items().some(o => { if (o === e || __act(o) !== __act(e) || o.dataset.v !== e.dataset.v) return false; const r = o.getBoundingClientRect(), p = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return p && o.contains(p); })) cov = null;
    W.__b4 = now(); const on = ['aria-pressed', 'aria-selected', 'aria-checked'].some(a => e.getAttribute(a) === 'true') || e.getAttribute('aria-current') || e.classList.contains('on'), off = e.disabled || e.getAttribute('aria-disabled') === 'true';
    if (e instanceof SVGElement) e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y })); else e.click();
    return { cov, idle: on || off };
  };
  const strip = s => JSON.stringify(JSON.parse(s), (k, v) => (['u', 'ru', 'del', 'gid', 'tab', 'evId', 'sq'].includes(k) || (k === 'lines' && Array.isArray(v) && !v.length) ? undefined : v));   // orologi di modifica, contatore dei possessi e schermata aperta non sono dati
  W.__after = () => { const a = now(), b = __b4, t = document.getElementById('toast'), u = t && t.classList.contains('in') && t.querySelector('button');
    return { same: a.f === b.f && a.s === b.s && a.o === b.o && a.ae === b.ae, err: __err.slice(), undo: !!u && u.textContent.trim() === 'Annulla' && a.s !== b.s }; };
  W.__undo = () => { __err.length = 0; document.querySelector('#toast button').click(); };
  W.__undone = () => { const a = strip(JSON.stringify(S)), b = strip(__b4.s); if (__err.length) return __err[0]; if (a === b) return null; let i = 0; while (a[i] === b[i]) i++; return 'prima ' + b.slice(Math.max(0, i - 50), i + 50) + ' · dopo ' + a.slice(Math.max(0, i - 50), i + 50); };
})();
