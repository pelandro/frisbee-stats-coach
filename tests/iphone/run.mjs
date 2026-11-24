// Prove «iPhone» del vetro liquido e della navigazione, con il motore di Safari (WebKit) come riferimento. Uso: node tests/iphone/run.mjs
//   FSC_ENGINE=chromium node tests/iphone/run.mjs   → stesse prove con Chromium (controllo secondario)
// Cosa NON provano: la resa della sfocatura (Playwright WebKit su Linux non disegna backdrop-filter; Chromium senza finestra non la disegna con
// deviceScaleFactor ≥ 2), la barra di Safari, la PWA installata, la tastiera, i gesti di sistema. Quelli vanno visti su un iPhone vero (docs/CHECKLIST-IPHONE.md).
// La Safe Area non si può simulare in Playwright: i fogli serviti vengono riscritti sostituendo env(safe-area-inset-*) con i valori di un iPhone con Face ID.
process.env.FSC_ENGINE = process.env.FSC_ENGINE || 'webkit';
const { createHarness, shutdown } = await import('../golden/lib/harness.mjs');
const { ENGINE, isWebKit } = await import('../helpers/motore.mjs');
const { default: sc } = await import('../golden/scenarios/s3-eventi-squadre-generali.mjs');
const { gid } = await import('../fixtures/builders.mjs');

let bad = 0, n = 0;
const ok = (name, cond, detail = '') => { n++; if (cond) console.log(`  ✓ ${name}`); else { bad++; console.log(`  ✗ ${name}${detail ? ' — ' + detail : ''}`); } };
const near = (a, b, t = 2) => Math.abs(a - b) <= t;
console.log(`Motore: ${ENGINE}`);

async function open({ w = 393, h = 852, scheme = 'light', ins = { top: 0, bottom: 34, left: 0, right: 0 }, rm = false } = {}) {
  const hh = await createHarness({ target: 'app', seed: sc.seed, viewport: { width: w, height: h }, colorScheme: scheme, scale: 1 });
  await hh.page.context().route(/\.css(\?|$)/, async route => { const r = await route.fetch(); const css = (await r.text()).replace(/env\(\s*safe-area-inset-(top|bottom|left|right)\s*(,[^)]*)?\)/g, (m, k) => ins[k] + 'px'); await route.fulfill({ response: r, body: css }); });
  if (!rm) await hh.page.emulateMedia({ reducedMotion: 'no-preference' });
  await hh.page.reload(); await hh.tick(400);
  return hh;
}
const settle = async (h, ms = 350) => { await h.page.waitForTimeout(ms); await h.tick(300); await h.page.waitForTimeout(80); await idle(h); };
// le animazioni CSS e Web Animations corrono sul tempo reale del browser: si aspetta che finiscano (al massimo 3 s) prima di misurare posizioni
const idle = h => h.page.evaluate(() => Promise.race([Promise.all(document.getAnimations().filter(a => a.effect && a.effect.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))), new Promise(r => setTimeout(r, 3000))]));
const scrollTo = async (h, y) => { await h.page.evaluate(v => window.scrollTo(0, v), y); await settle(h, 300); };
// colore composto di un elemento sul fondo pagina (per il contrasto del testo della barra): fondo della barra (rgba) sopra il fondo pagina
const contrastOf = (h, sel) => h.page.evaluate(sel => {
  const P = c => { const m = c.match(/(?:rgba?|color)\(([^)]+)\)/); if (!m) return null; const p = m[1].replace(/srgb\s*/, '').split(/[\s,/]+/).filter(Boolean).map(Number); const k = /color\(/.test(c) ? 255 : 1; return { r: p[0] * k, g: p[1] * k, b: p[2] * k, a: p.length > 3 ? p[3] : 1 }; };
  const L = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
  const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const el = document.querySelector(sel), bar = document.getElementById('tabs');
  let bg = P(getComputedStyle(document.body).backgroundColor); bg = over(P(getComputedStyle(bar).backgroundColor), bg);
  const pill = el.closest('.act') && document.getElementById('tpill'); if (pill) bg = over(P(getComputedStyle(pill).backgroundColor), bg);
  const fg = over(P(getComputedStyle(el).color), bg), a = L(fg), b = L(bg);
  return { ratio: +((Math.max(a, b) + .05) / (Math.min(a, b) + .05)).toFixed(2), barLum: +b.toFixed(2) };
}, sel);

// ---------- 1. materiale: livello, prefissi, niente filtri SVG su Safari ----------
console.log('▸ Materiale del vetro');
{
  const h = await open();
  const r = await h.page.evaluate(() => {
    const els = [...document.querySelectorAll('*')].filter(e => { const c = getComputedStyle(e); return (c.backdropFilter && c.backdropFilter !== 'none') || (c.webkitBackdropFilter && c.webkitBackdropFilter !== 'none'); });
    return { lg: document.documentElement.dataset.lg, n: els.length, url: els.filter(e => /url\(/.test(getComputedStyle(e).backdropFilter || '') || /url\(/.test(getComputedStyle(e).webkitBackdropFilter || '')).map(e => e.id || e.className), sheets: [...document.styleSheets].length };
  });
  if (isWebKit) ok('WebKit usa il livello «css» (niente rifrazione SVG, che Safari non applica al fondo)', r.lg === 'css', r.lg);
  else ok('Chromium usa la rifrazione («refract»)', r.lg === 'refract', r.lg);
  if (isWebKit) ok('nessun backdrop-filter con url(#filtro) su WebKit (cancellerebbe anche la sfocatura)', r.url.length === 0, r.url.join(','));
  // prefisso: ogni regola con backdrop-filter ha anche -webkit-backdrop-filter (Safari prima della 18 conosceva solo quello col prefisso)
  const css = await h.page.evaluate(async () => { const out = []; for (const l of document.querySelectorAll('link[rel=stylesheet]')) { const t = await (await fetch(l.href)).text(); t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/[^{}]+\{[^}]*\}/g, b => { if (/(^|[;{\s])backdrop-filter\s*:/.test(b) && !/-webkit-backdrop-filter\s*:/.test(b)) out.push(l.href.split('/').pop() + ': ' + b.trim().slice(0, 70)); }); } return out; });
  ok('ogni regola con backdrop-filter ha anche la versione -webkit-', css.length === 0, css.slice(0, 3).join(' | '));
  await h.close();
}

// ---------- 2. barra delle schede: materiale adattivo, colori, contrasto, allineamento ----------
for (const scheme of ['light', 'dark']) {
  console.log(`▸ Barra delle schede · tema ${scheme === 'light' ? 'chiaro' : 'scuro'}`);
  const h = await open({ scheme });
  const c = await contrastOf(h, '#tabs .act span'), u = await contrastOf(h, '#tabs .tb>button:not(.act) span');
  ok(scheme === 'light' ? 'il vetro della barra è chiaro col tema chiaro (come la tab bar di iOS)' : 'il vetro della barra è scuro col tema scuro', scheme === 'light' ? c.barLum > .6 : c.barLum < .2, 'luminanza ' + c.barLum);
  ok('scheda attiva: etichetta leggibile (almeno 4,5:1 sul vetro)', c.ratio >= 4.5, c.ratio);
  ok('schede non attive: etichette leggibili (almeno 4,5:1)', u.ratio >= 4.5, u.ratio);
  const g = await h.page.evaluate(() => { const p = getComputedStyle(document.getElementById('tpill')), a = document.querySelector('#tabs .act'), s = getComputedStyle(a);
    return { sh: p.boxShadow, act: s.color, acc: getComputedStyle(document.documentElement).getPropertyValue('--ac-tx').trim(), lgAcc: getComputedStyle(a).getPropertyValue('--ac-tx').trim() }; });
  ok('capsula della scheda attiva senza alone colorato sotto', !/rgba?\((?!0, 0, 0)[^)]*\)\s+0px\s+6px\s+16px/.test(g.sh), g.sh);
  // allineamento: in ogni scheda icona ed etichetta centrate sullo stesso asse; capsula sotto la scheda attiva
  const al = await h.page.evaluate(() => [...document.querySelectorAll('#tabs .tb>button')].map(b => { const i = b.querySelector('svg').getBoundingClientRect(), t = b.querySelector('span').getBoundingClientRect(), r = b.getBoundingClientRect(); return { di: Math.abs((i.left + i.width / 2) - (r.left + r.width / 2)), dt: Math.abs((t.left + t.width / 2) - (r.left + r.width / 2)) }; }));
  ok('icone ed etichette centrate nella loro scheda (scarto ≤ 1,5 px)', al.every(x => x.di <= 1.5 && x.dt <= 1.5), JSON.stringify(al));
  const pc = await h.page.evaluate(() => { const p = document.getElementById('tpill').getBoundingClientRect(), a = document.querySelector('#tabs .act').getBoundingClientRect(); return Math.abs((p.left + p.width / 2) - (a.left + a.width / 2)); });
  ok('la capsula sta sotto la scheda attiva', pc <= 2, pc);
  // navigazione: tocco su ogni scheda
  const names = await h.page.evaluate(() => [...document.querySelectorAll('#tabs .tb>button')].map(b => b.dataset.v));
  let allOk = true; const log = [];
  for (const v of names) { const p = await h.page.evaluate(v => { const r = document.querySelector(`#tabs [data-v="${v}"]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, v);
    await h.page.touchscreen.tap(p.x, p.y); await settle(h, 500);
    const s = await h.page.evaluate(() => ({ act: document.querySelector('#tabs .act').dataset.v, d: (() => { const p = document.getElementById('tpill').getBoundingClientRect(), a = document.querySelector('#tabs .act').getBoundingClientRect(); return Math.round(Math.abs((p.left + p.width / 2) - (a.left + a.width / 2))); })() }));
    log.push(v + '→' + s.act + '/' + s.d); if (s.act !== v || s.d > 2) allOk = false; }
  ok('un tocco su ogni scheda la apre e la capsula la raggiunge', allOk, log.join(' '));
  await h.close();
}

// ---------- 3. Safe Area, scorrimento, bordo di scorrimento ----------
console.log('▸ Safe Area e scorrimento (verticale: indicatore Home 34 px)');
{
  const h = await open();
  const g = await h.page.evaluate(() => { const t = document.getElementById('tabs').getBoundingClientRect(); return { gap: Math.round(innerHeight - t.bottom), l: Math.round(t.left), r: Math.round(innerWidth - t.right) }; });
  ok('la barra sta sopra l’indicatore Home (34 px + margine)', g.gap >= 34 + 6, JSON.stringify(g));
  await scrollTo(h, 500);
  const m = await h.page.evaluate(() => ({ min: document.getElementById('tabs').classList.contains('tbmin'), nb: document.getElementById('nb').classList.contains('show') }));
  ok('scorrendo verso il basso la barra si riduce e compare la barra del titolo', m.min && m.nb, JSON.stringify(m));
  await scrollTo(h, 0);
  const m2 = await h.page.evaluate(() => ({ min: document.getElementById('tabs').classList.contains('tbmin'), nb: document.getElementById('nb').classList.contains('show') }));
  ok('tornando in cima la barra torna intera e il titolo piccolo sparisce', !m2.min && !m2.nb, JSON.stringify(m2));
  const e = await h.page.evaluate(() => { const c = getComputedStyle(document.body, '::after'), z = s => { const el = document.querySelector(s); return el ? +getComputedStyle(el).zIndex || 0 : null; };
    return { shown: c.display !== 'none' && c.content !== 'none', pe: c.pointerEvents, z: +c.zIndex, h: parseFloat(c.height), stick: z('.stick') }; });
  ok('bordo di scorrimento in basso presente, non tocca i tocchi, sta sotto i pulsanti fissi', e.shown && e.pe === 'none' && e.z < 5, JSON.stringify(e));
  ok('…e copre la zona della barra più l’indicatore Home', e.h >= 34 + 56, e.h);
  // a fine pagina il contenuto finisce sopra la barra, in ogni scheda principale
  const tabs = ['home', 'all', 'team', 'set']; const out = [];
  for (const t of tabs) { await h.page.evaluate(t => { S.gid = null; S.tab = t; render(); }, t); await h.tick(300); await scrollTo(h, 1e6);
    out.push(await h.page.evaluate(t => { const tb = document.getElementById('tabs').getBoundingClientRect(); let lb = 0; for (const e of document.querySelectorAll('#app *')) { const b = e.getBoundingClientRect(); if (b.height && getComputedStyle(e).position !== 'fixed') lb = Math.max(lb, b.bottom); } return { t, free: Math.round(tb.top - lb) }; }, t)); }
  ok('a fine pagina l’ultimo contenuto finisce sopra la barra (Partite, Generali, Squadra, Impostazioni)', out.every(o => o.free >= 8), JSON.stringify(out));
  ok('nessuno scorrimento orizzontale della pagina', await h.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  // partita: intestazione fissa in alto, azioni fisse sopra la barra
  await h.page.evaluate(id => { S.gid = id; S.tab = 'game'; render(); }, gid(0)); await h.tick(400); await scrollTo(h, 0);
  const lv = await h.page.evaluate(() => { const t = document.getElementById('tabs').getBoundingClientRect(), r = document.querySelector('.lvR,.lvQ'); const b = r && r.getBoundingClientRect(); return { gap: b ? Math.round(t.top - b.bottom) : null, pos: r && getComputedStyle(r).position }; });
  ok('partita: il blocco delle azioni fisso non finisce sotto la barra', lv.gap != null && lv.gap >= 4, JSON.stringify(lv));
  await scrollTo(h, 900);
  const hd = await h.page.evaluate(() => { const e = document.querySelector('#app .hdr'), b = e.getBoundingClientRect(); return { top: Math.round(b.top), pos: getComputedStyle(e).position }; });
  ok('partita scorsa: l’intestazione con il punteggio resta in cima', hd.pos === 'sticky' && near(hd.top, 0, 1), JSON.stringify(hd));
  ok('nessun errore nella pagina', h.errors.length === 0, h.errors.join(' | '));
  await h.close();
}
console.log('▸ Safe Area in orizzontale (tacca a sinistra e a destra 59 px, indicatore 21 px)');
{
  const h = await open({ w: 852, h: 393, ins: { top: 0, bottom: 21, left: 59, right: 59 } });
  const g = await h.page.evaluate(() => { const t = document.getElementById('tabs').getBoundingClientRect(), a = document.getElementById('app').getBoundingClientRect(); let minL = 1e9, maxR = 0; for (const e of document.querySelectorAll('#app .card,#app h2,#app .lt')) { const b = e.getBoundingClientRect(); if (b.width) { minL = Math.min(minL, b.left); maxR = Math.max(maxR, b.right); } } return { tl: Math.round(t.left), tr: Math.round(innerWidth - t.right), gap: Math.round(innerHeight - t.bottom), minL: Math.round(minL), maxR: Math.round(innerWidth - maxR) }; });
  ok('barra dentro la zona sicura (non sotto la tacca) e sopra l’indicatore', g.tl >= 59 && g.tr >= 59 && g.gap >= 21, JSON.stringify(g));
  ok('il contenuto non finisce sotto la tacca', g.minL >= 59 && g.maxR >= 59, JSON.stringify(g));
  await h.close();
}

// ---------- 4. pannelli, menu, movimento ridotto, modalità solida ----------
console.log('▸ Pannelli, menu e avvisi');
{
  const h = await open();
  await h.page.evaluate(id => { S.gid = id; S.tab = 'game'; render(); }, gid(0)); await h.tick(400);
  await h.act('goal').catch(() => {}); await settle(h, 500);
  const s = await h.page.evaluate(() => { const m = document.querySelector('#app .modal'), sh = m && m.querySelector('.sheet'); if (!sh) return null; const b = sh.getBoundingClientRect(), c = getComputedStyle(sh); return { bottomGap: Math.round(innerHeight - b.bottom), top: Math.round(b.top), bf: c.backdropFilter || c.webkitBackdropFilter, role: sh.getAttribute('role'), modal: sh.getAttribute('aria-modal') }; });
  ok('il foglio si apre dal basso, sopra l’indicatore Home, in vetro', s && s.bottomGap >= 34 && s.top > 0 && /blur/.test(s.bf || ''), JSON.stringify(s));
  ok('il foglio è un dialogo modale per VoiceOver', s && s.role === 'dialog' && s.modal === 'true', JSON.stringify(s));
  await h.page.evaluate(() => { const b = [...document.querySelectorAll('#app .modal button')].find(x => /Annulla/.test(x.textContent)); b && b.click(); }); await settle(h, 600);
  ok('…e si chiude (nessun foglio rimasto, neanche quello in uscita)', await h.page.evaluate(() => !document.querySelector('.modal')));
  await h.page.evaluate(() => { S.gid = null; S.tab = 'home'; render(); scrollTo(0, 0); }); await h.tick(300);
  const mb = await h.page.evaluate(() => { const b = document.querySelector('#app .mre'); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await h.page.touchscreen.tap(mb.x, mb.y); await settle(h, 400);
  const mn = await h.page.evaluate(() => { const m = document.getElementById('ctxm'), t = document.getElementById('tabs').getBoundingClientRect(); if (!m) return null; const b = m.getBoundingClientRect(), c = getComputedStyle(m); return { l: Math.round(b.left), r: Math.round(innerWidth - b.right), top: Math.round(b.top), over: Math.round(b.bottom - t.top), bf: c.backdropFilter || c.webkitBackdropFilter, role: m.getAttribute('role') }; });
  ok('il menu «…» si apre dentro lo schermo, sopra la barra, in vetro', mn && mn.l >= 8 && mn.r >= 8 && mn.top >= 8 && mn.over <= 0 && /blur/.test(mn.bf || ''), JSON.stringify(mn));
  await h.page.evaluate(() => { const b = document.getElementById('ctxb'); b && b.click(); }); await settle(h, 400);
  ok('…e si chiude toccando fuori', await h.page.evaluate(() => !document.getElementById('ctxm') || getComputedStyle(document.getElementById('ctxm')).opacity === '0'));
  await h.page.evaluate(() => toast('Prova ✓')); await h.tick(250); await h.page.waitForTimeout(100); await idle(h);
  const t = await h.page.evaluate(() => { const e = document.getElementById('toast'), b = e.getBoundingClientRect(); return { top: Math.round(b.top), l: Math.round(b.left), r: Math.round(innerWidth - b.right), v: getComputedStyle(e).display }; });
  ok('l’avviso compare in alto, dentro lo schermo', t.v !== 'none' && t.top >= 0 && t.l >= 0 && t.r >= 0, JSON.stringify(t));
  ok('nessun errore nella pagina', h.errors.length === 0, h.errors.join(' | '));
  await h.close();
}
console.log('▸ Movimento ridotto e superfici piene');
{
  const h = await open({ rm: true });
  const p = await h.page.evaluate(() => { const r = document.querySelector('#tabs [data-v="all"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await h.page.touchscreen.tap(p.x, p.y); await h.page.waitForTimeout(60);
  const a = await h.page.evaluate(() => document.getAnimations().filter(x => x.playState === 'running').map(x => x.animationName || x.constructor.name));
  ok('con «Riduci movimento» il cambio di scheda non avvia animazioni', a.length === 0, a.join(','));
  await h.page.evaluate(() => { S.fxr = true; render(); }); await h.tick(200);
  const s = await h.page.evaluate(() => ({ lg: document.documentElement.dataset.lg, bf: [...document.querySelectorAll('#tabs,#nb,.hdr')].map(e => getComputedStyle(e).backdropFilter || getComputedStyle(e).webkitBackdropFilter || 'none') }));
  ok('«Trasparenze ridotte» (Modalità campo): superfici piene, nessuna sfocatura', s.lg === 'solid' && s.bf.every(x => x === 'none'), JSON.stringify(s));
  await h.close();
}

await shutdown();
console.log(bad ? `\n✗ ${bad} controlli falliti su ${n} (${ENGINE})` : `\n✓ iPhone (${ENGINE}): ${n} controlli superati`);
process.exit(bad ? 1 : 0);
