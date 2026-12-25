// Accessibilità (solo app): contrasto del testo (WCAG AA: 4,5 per il testo normale, 3 per quello grande) nelle schermate principali in chiaro e in scuro,
// nessun testo che esce dallo schermo con «Molto grande», e la «Modalità campo» raggiungibile dalla partita (☀).
// Misura i colori calcolati dal browser (Chromium): non sostituisce la prova con VoiceOver e il sole su un iPhone vero.   Uso: node tests/accessibilita/run.mjs
import { createHarness, shutdown } from '../golden/lib/harness.mjs';
import { makeRoster, makeState, genGame, gid, tid, BASE_TS } from '../fixtures/builders.mjs';
import { toAvanzata } from '../fixtures/avanzata.mjs';
let bad = 0, n = 0;
const ok = (name, cond, detail = '') => { n++; if (cond) console.log(`  ✓ ${name}`); else { bad++; console.log(`  ✗ ${name}${detail ? ' — ' + detail : ''}`); } };
const roster = makeRoster(12, { gender: false });
const team = { id: tid(1), name: 'Open A', cat: 'O', mode: 'grass', mem: roster.map(p => p.id), nums: {}, ov: {} };
const g0 = Object.assign(genGame({ id: gid(1), name: 'vs Torino', roster, date: '18/10/2026', startTs: BASE_TS - 86400000, seed: 12, nPoints: 18, team: tid(1) }), { u: 1 });
const g = toAvanzata(g0, { seed: 3, full: true });
const gLive = genGame({ id: gid(2), name: 'vs Verona', roster, date: '20/10/2026', startTs: BASE_TS - 3600000, seed: 19, nPoints: 5, live: true, team: tid(1) });   // meta in corso con il disco avversario (pillola rossa «Disco avversario»)
// elementi con sfondo sfumato (banner, pulsanti pieni) non si misurano: il colore di sfondo non è uno solo
const fn = () => {
  const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[, /]+/).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
  const bgOf = el => { const st = []; for (let e = el; e; e = e.parentElement) { if (getComputedStyle(e).backgroundImage !== 'none' && /gradient/.test(getComputedStyle(e).backgroundImage)) return null; const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0) { st.push(c); if (c.a >= 1) break; } } let b = { r: 255, g: 255, b: 255, a: 1 }; const root = parse(getComputedStyle(document.body).backgroundColor); if (root && root.a > 0) b = over(root, b); for (let i = st.length - 1; i >= 0; i--) b = over(st[i], b); return b; };
  const out = [];
  const w = document.createTreeWalker(document.getElementById('app'), NodeFilter.SHOW_TEXT);
  const seen = new Set();
  while (w.nextNode()) { const n = w.currentNode, t = n.textContent.trim(); if (!t) continue; const el = n.parentElement; if (!el || seen.has(el)) continue; seen.add(el);
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue; const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) continue;
    let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity; if (op < .6) continue;   // elementi spenti (disabilitati)
    let fg = parse(cs.color); if (!fg) continue; const bg = bgOf(el); if (!bg) continue; fg = over(Object.assign({}, fg, { a: fg.a * op }), bg);
    const L1 = lum(fg), L2 = lum(bg), ratio = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
    const px = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700, large = px >= 24 || (px >= 18.66 && bold), need = large ? 3 : 4.5;
    if (ratio < need) out.push({ t: t.slice(0, 28), r: +ratio.toFixed(2), need, px: Math.round(px), cls: (el.className || el.tagName).toString().slice(0, 30) });
  }
  return out;
};

const screens = {
  'Partite': async h => { await h.act('tab', 'home'); },
  'Partita in corso': async h => { await h.act('opg', gid(1)); await h.act('tab', 'game'); },
  'Riepilogo': async h => { await h.act('opg', gid(1)); await h.act('tab', 'stats'); await h.act('lv', 'r'); },
  'Riepilogo generale': async h => { await h.act('tab', 'all'); await h.act('lv', 'r'); },
  ...Object.fromEntries([['at', 'Attacco'], ['di', 'Difesa'], ['to', 'Turnover'], ['zo', 'Zona'], ['pa', 'Passaggi']].map(([k, l]) => ['Analisi · ' + l, async h => { await h.act('opg', gid(1)); await h.act('tab', 'stats'); await h.act('lv', 'a'); await h.act('lvs', k); }])),
  'Giocatori': async h => { await h.act('opg', gid(1)); await h.act('tab', 'stats'); await h.act('lv', 'g'); await h.act('tbc', 'x'); },
  'Mete (una aperta)': async h => { await h.act('opg', gid(1)); await h.act('tab', 'stats'); await h.act('lv', 'm'); await h.act('mop', '0'); },
  'Storico': async h => { await h.act('tab', 'all'); await h.act('lv', 'm'); },
  'Scheda del giocatore': async h => { await h.act('opg', gid(1)); await h.act('tab', 'stats'); await h.act('lv', 'g'); await h.act('pl', roster[0].id); },
  'Squadra': async h => { await h.act('tab', 'team'); },
  'Impostazioni': async h => { await h.act('tab', 'set'); }
};
const home = h => h.page.evaluate(() => { S.gid = null; S.tab = 'home'; UI.PLY = null; UI.SHEET = null; render(); });
for (const scheme of ['light', 'dark']) {
  console.log(`▸ Contrasto del testo, tema ${scheme === 'light' ? 'chiaro' : 'scuro'}`);
  const h = await createHarness({ target: 'app', seed: makeState({ roster, games: [g, gLive], teams: [team], extra: { ru: 1 } }), viewport: { width: 390, height: 844 }, colorScheme: scheme, scale: 1 });
  for (const [k, f] of Object.entries(screens)) {
    await home(h); await f(h); await h.tick(400);
    const r = await h.page.evaluate(fn), agg = {}; r.forEach(x => { agg[x.t + '|' + x.cls] = x; });
    ok(`${k}: nessun testo sotto soglia`, !Object.keys(agg).length, Object.values(agg).slice(0, 4).map(x => `${x.r}<${x.need} «${x.t}»`).join('; '));
  }
  // la pillola rossa «Disco avversario» sta su un fondo che il confronto qui sopra salta (sfumato): si misura a parte, sul colore pieno della card
  await home(h); await h.act('opg', gid(2)); await h.act('tab', 'game'); await h.tick(400);
  const rp = await h.page.evaluate(() => {
    const el = document.querySelector('.pill.them'); if (!el) return null;
    const P = c => { const m = c.match(/rgba?\(([^)]+)\)/), p = m[1].split(/[, /]+/).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
    const L = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
    let base = { r: 255, g: 255, b: 255, a: 1 }; for (let e = el.parentElement; e; e = e.parentElement) { const c = P(getComputedStyle(e).backgroundColor); if (c.a > .5) { base = c; break; } }
    const f = P(getComputedStyle(el).backgroundColor), bg = { r: f.r * f.a + base.r * (1 - f.a), g: f.g * f.a + base.g * (1 - f.a), b: f.b * f.a + base.b * (1 - f.a) };
    const t = P(getComputedStyle(el).color), a = L(t), b = L(bg); return +((Math.max(a, b) + .05) / (Math.min(a, b) + .05)).toFixed(2);
  });
  ok(`Disco avversario (pillola rossa): contrasto almeno 4,5 (${rp})`, rp !== null && rp >= 4.5, 'misurato ' + rp);
  await h.close();
}
console.log('▸ Testo «Molto grande»: niente esce dallo schermo');
{
  const h = await createHarness({ target: 'app', seed: makeState({ roster, games: [g, gLive], teams: [team], extra: { ru: 1, tz: 2 } }), viewport: { width: 390, height: 844 }, colorScheme: 'light', scale: 1 });
  ok('l\'attributo data-tz="2" è sull\'elemento radice', await h.page.evaluate(() => document.documentElement.getAttribute('data-tz') === '2'));
  for (const [k, f] of Object.entries(screens)) {
    await home(h); await f(h); await h.tick(400);
    const w = await h.page.evaluate(() => { const bad = []; document.querySelectorAll('#app *').forEach(e => { if (e.closest('.wrap,.secx,.avy,.chips,.tabs,.swpa')) return; const r = e.getBoundingClientRect(); if (r.width > 0 && r.right > innerWidth + 1) bad.push((e.className || e.tagName).toString().slice(0, 24)); }); return bad.slice(0, 4); });
    ok(`${k}: niente fuori dal bordo destro`, !w.length, w.join(', '));
  }
  await h.close();
}
console.log('▸ Modalità campo dalla partita');
{
  const h = await createHarness({ target: 'app', seed: makeState({ roster, games: [g, gLive], teams: [team], extra: { ru: 1 } }), viewport: { width: 390, height: 844 }, colorScheme: 'light', scale: 1 });
  await h.act('opg', gid(1)); await h.act('tab', 'game'); await h.tick(300);
  ok('il tasto ☀ c\'è nell\'intestazione della partita, con il nome per VoiceOver', await h.page.evaluate(() => { const b = document.querySelector('.hdr [data-a="fldm"]'); return !!b && /Modalità campo/.test(b.getAttribute('aria-label') || ''); }));
  await h.act('fldm'); await h.tick(200);
  ok('si apre il foglio con i due interruttori e la dimensione del testo', await h.page.evaluate(() => { const t = document.querySelector('.sheet') && document.querySelector('.sheet').innerText; return !!t && /Trasparenze e animazioni ridotte/.test(t) && /Contrasto alto/.test(t) && /Dimensione del testo/.test(t); }));
  await h.act('fld', 'hc:1'); await h.act('fld', 'tz:1'); await h.tick(200);
  ok('contrasto alto e testo grande si applicano subito', await h.page.evaluate(() => document.documentElement.getAttribute('data-hc') === '1' && document.documentElement.getAttribute('data-tz') === '1'));
  await h.act('shx'); await h.tick(400);
  ok('il foglio si chiude e la partita è dov\'era', await h.page.evaluate(() => !document.querySelector('.sheet') && !!document.querySelector('.hdr')));
  ok('contrasto alto: nella Home la riga della partita in corso è chiara su scuro', await h.page.evaluate(() => { const d = document.createElement('div'); d.innerHTML = '<button class="pinl"><span class="pis mu">Meta 5 in corso</span></button>'; document.body.appendChild(d); const c = getComputedStyle(d.querySelector('.pis')).color.match(/[\d.]+/g).map(Number); d.remove(); return Math.min(c[0], c[1], c[2]) > 200; }));
  ok('contrasto alto: il nome di chi ha il disco resta a colore pieno', await h.page.evaluate(() => { const d = document.createElement('div'); d.className = 'avp'; d.innerHTML = '<button class="on off">#4</button><button class="off">#5</button>'; document.body.append(d); const [a, b] = [...d.children].map(x => getComputedStyle(x).opacity); d.remove(); return a === '1' && +b < 1; }));
  await h.act('fldm'); await h.act('fld', 'hc:0'); await h.act('fld', 'tz:0'); await h.tick(200);
  ok('si torna alle impostazioni di prima', await h.page.evaluate(() => !document.documentElement.hasAttribute('data-hc') && !document.documentElement.hasAttribute('data-tz')));
  await h.close();
}
console.log('▸ Tasto «Indietro» sempre visibile');
{
  const h = await createHarness({ target: 'app', seed: makeState({ roster, games: [g, gLive], teams: [team], extra: { ru: 1 } }), viewport: { width: 390, height: 844 }, colorScheme: 'light', scale: 1 });
  const vis = sel => h.page.evaluate(s => [...document.querySelectorAll(s)].some(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.top < 80 && r.bottom <= innerHeight; }), sel);
  const scrolled = async () => { await h.page.evaluate(() => window.scrollTo(0, 1200)); await h.tick(400); return await h.page.evaluate(() => scrollY); };
  await h.act('tab', 'team'); await h.act('pl', roster[0].id); await h.tick(300);
  ok('scheda del giocatore: il tasto ‹ resta in alto anche dopo aver scorso', (await scrolled()) > 300 && await vis('[data-a=plx]'));
  await h.act('plx'); await h.act('tab', 'home'); await h.page.evaluate(id => { S.gid = id; S.tab = 'stats'; UI.LV = 'd'; render(); }, gid(1)); await h.tick(300);
  ok('statistiche della partita: il tasto ‹ resta in alto anche dopo aver scorso', (await scrolled()) > 300 && await vis('.hdr [data-a=back]'));
  await h.page.evaluate(id => { S.tab = 'game'; render(); }, gid(1)); await h.tick(300);
  ok('partita: il tasto ‹ resta in alto', await vis('.hdr [data-a=back]'));
  await h.page.evaluate(() => { S.gid = null; S.tab = 'home'; render(); }); await h.act('newg'); await h.tick(300); await scrolled();
  ok('nuova partita: il tasto «Annulla» resta in alto anche dopo aver scorso', await vis('[data-a=nfx]'));
  await h.close();
}

/* ---- Semantica: ciò che si tocca è un vero pulsante, i campi hanno un nome, i pulsanti a stato dicono il loro stato ---- */
console.log('▸ Semantica, nomi accessibili e tastiera');
const audit = () => ({ fn: () => {
  const out = [], vis = e => e.getClientRects().length > 0;
  const name = e => { const al = e.getAttribute('aria-label'); if (al && al.trim()) return al; const lb = e.getAttribute('aria-labelledby'); if (lb && lb.split(/\s+/).some(i => (document.getElementById(i) || {}).textContent)) return 'lb'; if (e.id && document.querySelector(`label[for="${e.id}"]`)) return 'label'; if (e.closest('label')) return 'wrap'; if (e.getAttribute('title')) return e.getAttribute('title'); return (e.textContent || '').trim(); };
  const d = e => (e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.dataset && e.dataset.a ? '[' + e.dataset.a + (e.dataset.v ? '=' + e.dataset.v : '') + ']' : '')).slice(0, 60);
  document.querySelectorAll('#app input:not([type=hidden]),#app select,#app textarea').forEach(e => { if (vis(e) && !name(e)) out.push('campo senza nome ' + d(e)); });
  document.querySelectorAll('#app button,#nb button').forEach(e => { if (vis(e) && !name(e)) out.push('pulsante senza nome ' + d(e)); });
  document.querySelectorAll('#app [data-a],#nb [data-a]').forEach(e => { if (vis(e) && !/^(BUTTON|INPUT|A|SELECT|TEXTAREA|LABEL)$/.test(e.tagName) && !e.classList.contains('modal')) out.push('non semantico ' + d(e)); });
  document.querySelectorAll('#app button.on,.modal button.on').forEach(e => { if (vis(e) && !['aria-pressed', 'aria-selected', 'aria-current', 'aria-checked', 'aria-expanded'].some(a => e.hasAttribute(a))) out.push('stato senza ARIA ' + d(e)); });
  document.querySelectorAll('[role=tablist] button').forEach(b => { if (b.getAttribute('role') !== 'tab' || !b.hasAttribute('aria-selected')) out.push('tab incompleto ' + d(b)); });
  const ids = {}; document.querySelectorAll('[id]').forEach(e => { ids[e.id] = (ids[e.id] || 0) + 1; }); Object.entries(ids).filter(([, c]) => c > 1).forEach(([i]) => out.push('id duplicato ' + i));
  return out;
} });
{
  const h = await createHarness({ target: 'app', seed: makeState({ roster, games: [g], teams: [team], events: [{ id: 'e1', name: 'Coppa', team: null }], extra: { ru: 1 } }), viewport: { width: 390, height: 844 }, colorScheme: 'light', scale: 1 });
  const aud = () => h.page.evaluate(audit().fn);
  const backHome = () => h.page.evaluate(() => { S.gid = null; S.tab = 'home'; S.nf = null; UI.PLY = null; UI.SHEET = null; UI.P = null; render(); });
  const SC = {
    'Partite': async () => {}, 'Nuova partita': async () => { await h.act('newg'); }, 'Nuova partita (regole aperte)': async () => { await h.act('newg'); await h.act('open', 'nfo'); await h.act('open', 'nfx'); },
    'Squadra': async () => { await h.act('tab', 'team'); }, 'Squadra (Modifica)': async () => { await h.act('tab', 'team'); await h.act('edm'); },
    'Generali': async () => { await h.act('tab', 'all'); }, 'Generali (Storico)': async () => { await h.act('tab', 'all'); await h.act('lv', 'm'); },
    'Impostazioni': async () => { await h.act('tab', 'set'); }, 'Nuovo evento': async () => { await h.act('open', 'evnew'); },
    'Partita': async () => { await h.act('opg', gid(1)); await h.act('tab', 'game'); }, 'Statistiche partita': async () => { await h.act('opg', gid(1)); await h.act('tab', 'stats'); },
    ...Object.fromEntries([['a', 'Analisi'], ['g', 'Giocatori'], ['m', 'Mete']].map(([k, l]) => [l, async () => { await h.act('opg', gid(1)); await h.act('tab', 'stats'); await h.act('lv', k); }])),
    'Completa i turnover': async () => { await h.act('opg', gid(1)); await h.page.evaluate(() => { const e = G().points.flatMap(p => p.events).find(e => e.t === 'to'); delete e.k; delete e.loc; render(); }); await h.act('tab', 'stats'); await h.act('lv', 'r'); await h.act('fill'); }
  };
  for (const [k, f] of Object.entries(SC)) {
    await backHome(); await f(); await h.tick(400);
    const r = [...new Set(await aud())];
    ok(`${k}: pulsanti veri, nomi e stati accessibili`, !r.length, r.slice(0, 4).join('; '));
  }
  await backHome(); await h.tick(300);
  // tastiera: il nome della partita è un pulsante che si attiva con Invio, e tutta la scheda risponde al tocco
  const gcb = h.page.locator('#app .gc button[data-a=opg]').first();
  ok('Partite: il nome della partita è un pulsante e la scheda non ha tabindex né data-a', await h.page.evaluate(() => { const c = document.querySelector('#app .gc'); return !!c && !c.hasAttribute('data-a') && !c.hasAttribute('tabindex') && !!c.querySelector('button[data-a=opg]'); }));
  await gcb.focus(); await h.page.keyboard.press('Enter'); await h.tick(300);
  ok('Partite: Invio sul nome apre la partita', await h.page.evaluate(id => S.gid === id, gid(1)));
  await backHome(); await h.tick(300);
  const card = h.page.locator('#app .gc').first(), box = await card.boundingBox();
  await card.click({ position: { x: box.width / 2, y: box.height - 8 } }); await h.tick(300);   // tocco in basso nella scheda, lontano dal nome
  ok('Partite: toccare un punto qualsiasi della scheda apre la partita', await h.page.evaluate(id => S.gid === id, gid(1)));
  // tabelle: intestazioni ordinabili = pulsanti con aria-sort, nome del giocatore = pulsante
  await backHome(); await h.act('opg', gid(1)); await h.act('tab', 'stats'); await h.act('lv', 'g'); await h.tick(400);
  const sb = h.page.locator('#app th button[data-a=sort]').nth(2); await sb.focus(); await h.page.keyboard.press('Enter'); await h.tick(300);
  ok('Tabella: Invio su un’intestazione ordina e la colonna dichiara aria-sort', await h.page.evaluate(() => document.querySelectorAll('#app th[aria-sort]').length === 1));
  await h.page.keyboard.press('Space'); await h.tick(300);
  ok('Tabella: Spazio sullo stesso pulsante inverte l’ordine', await h.page.evaluate(() => /descending|ascending/.test(document.querySelector('#app th[aria-sort]').getAttribute('aria-sort'))));
  const nb = h.page.locator('#app td.pname button[data-a=pl]').first(); await nb.focus(); await h.page.keyboard.press('Enter'); await h.tick(300);
  ok('Tabella: Invio sul nome del giocatore ne apre la scheda', await h.page.evaluate(() => !!document.querySelector('#app [data-a=plx]')));
  // squadra: fuori da «Modifica» la riga è un solo pulsante raggiungibile da tastiera; in «Modifica» i campi tornano modificabili
  await backHome(); await h.act('tab', 'team'); await h.tick(300);
  ok('Squadra: fuori da Modifica foto, numero e nome non sono raggiungibili con Tab (un solo pulsante per giocatore)', await h.page.evaluate(() => { const r = document.querySelector('#app .rost .pr'); return !!r && r.querySelector('button.prop[data-a=pl]') && r.querySelector('.prt').hasAttribute('inert'); }));
  // tocco VERO (non element.click()): il pulsante che copre la riga deve avere un'area, altrimenti la riga non si tocca (difetto reale della versione 141: pulsante alto 0)
  { const rc = await h.page.evaluate(() => { const r = document.querySelector('#app .rost .pr').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
    const hit = await h.page.evaluate(([l, t, w, hh]) => [.12, .5, .9].map(f => { const e = document.elementFromPoint(l + w * f, t + hh / 2); return !!(e && e.closest('button.prop[data-a=pl]')); }), rc);
    ok('Squadra: un tocco vero in qualunque punto della riga (foto, centro, destra) arriva al pulsante «Apri la scheda»', hit.every(Boolean), JSON.stringify(hit));
    await h.page.mouse.click(rc[0] + rc[2] * .5, rc[1] + rc[3] / 2); await h.tick(500);
    ok('Squadra: toccando la riga si apre la scheda del giocatore', await h.page.evaluate(() => !!document.querySelector('#app [data-a=plx]')));
    await h.act('plx'); await h.tick(300); }
  await h.act('edm'); await h.tick(300);
  ok('Squadra: in Modifica i campi tornano raggiungibili', await h.page.evaluate(() => { const r = document.querySelector('#app .rost .pr'); return !r.querySelector('.prt').hasAttribute('inert') && getComputedStyle(r.querySelector('.prop')).display === 'none'; }));
  await h.act('edm');
  // fogli: il focus entra nel foglio e, alla chiusura con Esc, torna al pulsante che l'aveva aperto
  await backHome(); await h.act('opg', gid(1)); await h.act('tab', 'game'); await h.tick(300);
  await h.page.locator('#app [data-a=help]').first().focus(); await h.act('help'); await h.tick(300);
  ok('Aiuto: il foglio è un dialogo modale e il focus è al suo interno', await h.page.evaluate(() => { const s = document.querySelector('.modal .sheet'); return !!s && s.getAttribute('role') === 'dialog' && s.getAttribute('aria-modal') === 'true' && s.contains(document.activeElement); }));
  await h.page.keyboard.press('Escape'); await h.tick(300);
  ok('Aiuto: con Esc il foglio si chiude e il focus torna sul pulsante di prima', await h.page.evaluate(() => !document.querySelector('.modal') && document.activeElement && document.activeElement.dataset.a === 'help'));
  await h.close();
}

/* ---- Mete che si aprono e tabelle dense ---- */
console.log('▸ Mete e tabelle');
{
  const h = await createHarness({ target: 'app', seed: makeState({ roster, games: [g, gLive], teams: [team], extra: { ru: 1 } }), viewport: { width: 390, height: 844 }, colorScheme: 'light', scale: 1 });
  const p = h.page, wide = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
  await h.act('opg', gid(1)); await h.act('tab', 'stats'); await h.act('lv', 'm'); await h.tick(400);
  const exp = i => p.evaluate(i => { const b = document.querySelector(`[data-a=mop][data-v="${i}"]`); return b ? b.getAttribute('aria-expanded') : 'manca'; }, i), focused = i => p.evaluate(i => document.activeElement && document.activeElement.dataset.a === 'mop' && document.activeElement.dataset.v === String(i), i);
  ok('Mete: a partita finita sono tutte chiuse, una riga per meta', await p.evaluate(() => { const L = [...document.querySelectorAll('[data-a=mop]')]; return L.length === G().points.length && L.every(b => b.getAttribute('aria-expanded') === 'false'); }));
  await p.locator('[data-a=mop][data-v="1"]').focus(); await p.keyboard.press('Enter'); await h.tick(300);
  ok('Invio sulla riga apre la meta e il focus resta lì', (await exp(1)) === 'true' && await focused(1));
  await p.keyboard.press('Space'); await h.tick(300); ok('Spazio la richiude', (await exp(1)) === 'false' && await focused(1));
  await h.act('mop', '1'); await h.act('mop', '2'); await h.tick(300); ok('una meta aperta alla volta', (await exp(1)) === 'false' && (await exp(2)) === 'true');
  ok('nessuno scorrimento orizzontale della pagina', await wide());
  // ogni livello e ogni sezione stanno nella larghezza del telefono
  const fuori = []; for (const [lv, a, L] of [['r', null, ['']], ['a', 'lvs', ['at', 'di', 'to', 'zo', 'pa']], ['g', 'lvg', ['ta', 'cp', 'ln']], ['m', null, ['']]]) { await h.act('lv', lv); for (const k of L) { if (a) await h.act(a, k); await h.tick(200); if (!await wide()) fuori.push(lv + k); } }
  ok('nessuna sezione delle statistiche esce di lato', !fuori.length, fuori.join(' '));
  await h.act('lvg', 'ta').catch(() => {}); await h.act('lv', 'g'); await h.act('lvg', 'ta'); await h.act('tbc', 'p'); await h.tick(300);
  ok('Giocatori: le colonne principali stanno tutte nello schermo', await p.evaluate(() => { const w = document.querySelector('#app .wrap.pw'); return w.scrollWidth <= w.clientWidth + 1; }));
  await h.act('tbc', 'x'); await h.tick(300);
  // tabella scorsa di lato: non torna a sinistra quando la vista si ridisegna (apre la Legenda)
  const sc = await p.evaluate(() => { const w = document.querySelector('#app .wrap.pw'); if (!w) return null; w.scrollLeft = 150; return w.scrollWidth > w.clientWidth; });
  ok('Giocatori, «Tutte»: la tabella è più larga dello schermo e scorre di lato', sc === true);
  await h.settle(); await h.tick(200); await p.evaluate(() => { OPEN.leg = true; render(); }); await h.tick(300);   // settle: l'evento di scorrimento (che mette «scl») arriva al fotogramma successivo, in tempo reale
  ok('Giocatori, «Tutte»: dopo un ridisegno la tabella resta dov\'era (non torna a sinistra)', await p.evaluate(() => { const w = document.querySelector('#app .wrap.pw'); return w.scrollLeft > 100 && w.classList.contains('scl'); }));
  ok('Giocatori, «Tutte»: il nome resta fermo mentre la tabella scorre', await p.evaluate(() => { const w = document.querySelector('#app .wrap.pw'), c = w.querySelector('td.pname'); return getComputedStyle(c).position === 'sticky' && Math.abs(c.getBoundingClientRect().left - w.getBoundingClientRect().left) < 2; }));
  ok('Giocatori, «Tutte»: le colonne abbreviate hanno il nome esteso (tooltip e nome accessibile)', await p.evaluate(() => { const b = document.querySelector('#app th button[data-v=pa]'); return !!b && /attacco/.test(b.title) && b.getAttribute('aria-label').startsWith('M.Att'); }));
  ok('Giocatori, «Tutte»: la colonna ordinata è evidenziata (th e celle .sorted)', await h.act('sort', 'ga').then(() => h.tick(300)).then(() => p.evaluate(() => { const th = document.querySelector('#app th.sorted'), td = document.querySelector('#app td.sorted'); return !!th && !!td && getComputedStyle(td).backgroundColor !== 'rgba(0, 0, 0, 0)'; })));
  await h.close();
}

/* ---- Avvisi: gli errori si annunciano subito, le conferme no ---- */
console.log('▸ Avvisi');
for (const scheme of ['light', 'dark']) {
  const h = await createHarness({ target: 'app', seed: makeState({ roster, games: [g, gLive], teams: [team], extra: { ru: 1 } }), viewport: { width: 390, height: 844 }, colorScheme: scheme, scale: 1 });
  const p = h.page, st = () => p.evaluate(() => { const t = document.getElementById('toast'); return t ? [t.getAttribute('role'), t.getAttribute('aria-live'), t.classList.contains('err'), !!t.querySelector('.ic')].join('/') : 'manca'; });
  await p.evaluate(() => toast('Errore nel salvataggio', { err: 1 })); await h.tick(400);
  ok(`${scheme}: un errore è un avviso (role=alert, assertive, icona)`, (await st()) === 'alert/assertive/true/true');
  const col = await p.evaluate(() => { const c = (e) => getComputedStyle(e).color; const t = document.getElementById('toast'); return [c(t.querySelector('.tt')), c(t.querySelector('.ic'))]; });
  ok(`${scheme}: l'icona dell'errore ha il colore dell'errore, il testo no`, col[0] !== col[1]);
  await p.evaluate(() => toast('Note salvate ✓')); await h.tick(400);
  ok(`${scheme}: una conferma resta uno stato cortese (role=status, polite)`, (await st()) === 'status/polite/false/false');
  await h.close();
}
console.log('▸ Mappa di calore: frecce degli errori di lancio');
{ const h = await createHarness({ target: 'app', seed: makeState({ roster, games: [g], teams: [team] }), viewport: { width: 390, height: 844 }, colorScheme: 'light', scale: 1 });
  await h.act('opg', gid(1)); await h.act('tab', 'stats'); await h.act('lv', 'a'); await h.act('lvs', 'pa'); await h.tick(400);
  for (const hk of ['to', 'lanci']) {   // colore DISEGNATO, non il nome della classe: con due regole in conflitto le frecce restavano bianche (difetto della versione 140-141)
    await h.act('an_hk', hk); await h.tick(400);
    const r = await h.page.evaluate(() => { const L = [...document.querySelectorAll('svg.fld line.fto')]; const f = id => { const p = document.querySelector(`svg.fld marker#${id} path`); return p && getComputedStyle(p).fill; }; return { n: L.length, colori: [...new Set(L.map(l => getComputedStyle(l).stroke))], punte: [...new Set(L.map(l => l.getAttribute('marker-end')))], fao: f('fao'), fah: f('fah') }; });
    ok(`Mappa di calore «${hk}»: gli errori di lancio sono frecce arancioni (${r.n})`, r.n > 0 && r.colori.length === 1 && r.colori[0] === 'rgb(255, 149, 0)', JSON.stringify(r));
    ok(`Mappa di calore «${hk}»: la punta della freccia dell'errore di lancio è arancione, le altre restano bianche`, r.punte.length === 1 && r.punte[0] === 'url(#fao)' && r.fao === 'rgb(255, 149, 0)' && r.fah === 'rgb(255, 255, 255)', JSON.stringify(r)); }
  await h.close(); }
console.log('▸ Avviso in alto: non copre i tasti, segue la pagina, si chiude con un tocco');
{ const h = await createHarness({ target: 'app', seed: makeState({ roster, games: [g, gLive], teams: [team] }), viewport: { width: 390, height: 844 }, colorScheme: 'light', scale: 1 }), p = h.page;
  const covers = () => p.evaluate(() => { const t = document.getElementById('toast').getBoundingClientRect(); return [...document.querySelectorAll('#app button')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.bottom > t.top && r.top < t.bottom && r.right > t.left && r.left < t.right; }).map(e => e.innerText.trim().slice(0, 20)); });
  await h.act('opg', gLive.id); await h.tick(400);
  await p.evaluate(() => toast('Meta subita · 1–1', { undo() { return null; }, label: 'Correggi' })); await h.tick(500);
  await h.act('mop', '0'); await h.act('ed', undefined, { i: 0 }); await p.evaluate(() => scrollTo(0, 0)); await h.tick(500);
  const c = await covers(); ok('nella modifica di una meta l\'avviso con il tasto non copre nessun comando («Fatto» resta libero)', c.length === 0, c.join(' · '));
  const shown = () => p.evaluate(() => document.getElementById('toast').classList.contains('in'));
  ok('…ed è ancora visibile', await shown());
  await p.locator('#toast .tt').click(); await h.tick(400);
  ok('un tocco sul testo dell\'avviso lo chiude', !(await shown()));
  await h.close(); }
console.log('▸ Aree di tocco: almeno 44 punti in altezza anche per i comandi secondari');
{ const h = await createHarness({ target: 'app', seed: makeState({ roster, games: [g], teams: [team] }), viewport: { width: 390, height: 844 }, colorScheme: 'light', scale: 1 });
  // altezza che risponde davvero al tocco, misurata punto per punto dal centro del comando
  const low = sel => h.page.evaluate(sel => [...document.querySelectorAll(sel)].map(e => { e.scrollIntoView({ block: 'center', inline: 'center' }); const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const own = y => { const q = document.elementFromPoint(x, y); return !!q && (q === e || e.contains(q)); }, run = d => { let k = 0; while (k < 40 && own(y + d * (k + .5))) k += .5; return k; };
    return [e.innerText.trim() || e.getAttribute('aria-label'), run(-1) + run(1)]; }), sel);
  const check = async (name, sel) => { const L = await low(sel), B = L.filter(x => x[1] < 43); ok(`${name} (${L.length})`, L.length > 0 && !B.length, B.slice(0, 4).join(' · ')); };
  await h.act('opg', gid(1)); await h.act('tab', 'stats'); await h.act('lv', 'a'); await h.tick(400); await check('sezioni dell\'analisi', '[data-a=lvs]');
  await h.act('lv', 'g'); await h.tick(400); await check('sezioni dei giocatori', '[data-a=lvg]'); await check('gruppi di colonne', '[data-a=tbc]'); await check('intestazioni che ordinano la tabella', 'table.ptab [data-a=sort]'); await check('nomi nella tabella', 'table.ptab [data-a=pl]'); await h.act('lv', 'm'); await h.tick(400); await check('filtro delle mete', '[data-a=mf]'); await check('righe delle mete', '[data-a=mop]');
  await h.act('back'); await h.act('tab', 'team'); await h.act('edm'); await h.tick(400); await check('foto dei giocatori', '[data-a=pimgt]'); await check('ruolo, linea e genere', '.rost .seg2 button');
  await h.close(); }
await shutdown();
console.log(bad ? `\n✗ ${bad} controllo/i su ${n} falliti` : `\n✓ Accessibilità: ${n} controlli superati`);
process.exit(bad ? 1 : 0);
