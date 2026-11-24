// Prova della barra delle schede con gesti veri: tocco, «premi e trascina» (js/31a-barra-schede.js), interruzione, movimento ridotto.
// Il mouse e il tocco passano dagli eventi del puntatore, come su iPhone. Uso: node tests/barra/run.mjs   (FSC_ENGINE=webkit per il motore di Safari)
// Tocco: con Chromium tocchi veri via CDP; con WebKit (niente CDP) eventi del puntatore di tipo «touch» sul punto toccato, più il click che il browser
// manda dopo un tocco semplice: la barra ascolta proprio quegli eventi, quindi si prova la stessa logica (ma non il riconoscimento dei gesti di iOS).
import { devices } from 'playwright';
import { engine, ENGINE, isWebKit } from '../helpers/motore.mjs';
import { startServer } from '../../tools/serve.mjs';

const srv = await startServer(0), browser = await engine.launch();
console.log(`Motore: ${ENGINE}`);
let bad = 0, n = 0;
const ok = (name, cond, detail = '') => { n++; if (cond) console.log(`  ✓ ${name}`); else { bad++; console.log(`  ✗ ${name}${detail ? ' — ' + detail : ''}`); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function suite(label, opts) {
  console.log(`▸ ${label}`);
  const ctx = await browser.newContext({ ...devices['iPhone 14'], serviceWorkers: 'block', ...opts.ctx });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto(srv.url + '/app/index.html'); await sleep(600);
  const st = () => page.evaluate(() => { const p = document.getElementById('tpill'), r = p.getBoundingClientRect(), t = document.getElementById('tabs'); return { act: document.querySelector('#tabs .act')?.dataset.v, cx: Math.round(r.left + r.width / 2), drag: t.classList.contains('tbdrag'), hv: [...document.querySelectorAll('#tabs button.hv')].map(x => x.dataset.v).join(), inline: p.style.transform, sy: window.scrollY }; });
  const center = i => page.evaluate(i => { const r = document.querySelectorAll('#tabs .tb>button')[i].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, i);
  const [c0, c1, c2, c3] = [await center(0), await center(1), await center(2), await center(3)];
  const near = (a, b) => Math.abs(a - b) < 4;
  // gesti: con il mouse o con il tocco (CDP), stessa interfaccia
  const cdp = opts.touch && !isWebKit ? await ctx.newCDPSession(page) : null;
  const TW = (type, x, y) => page.evaluate(([type, x, y]) => {   // WebKit: tocco come eventi del puntatore (vedi in cima)
    const P = window.__tp || (window.__tp = {}), name = { touchStart: 'pointerdown', touchMove: 'pointermove', touchEnd: 'pointerup', touchCancel: 'pointercancel' }[type];
    if (type === 'touchStart') { P.el = document.elementFromPoint(x, y); P.x0 = x; P.y0 = y; P.moved = false; }
    if (x != null) { P.x = x; P.y = y; if (Math.hypot(x - P.x0, y - P.y0) > 2) P.moved = true; }
    if (!P.el) return;
    P.el.dispatchEvent(new PointerEvent(name, { bubbles: true, cancelable: true, composed: true, pointerId: 1, isPrimary: true, pointerType: 'touch', clientX: P.x, clientY: P.y, button: 0, buttons: type === 'touchEnd' || type === 'touchCancel' ? 0 : 1 }));
    if (type === 'touchEnd') { const t = document.elementFromPoint(P.x, P.y); if (t) t.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: P.x, clientY: P.y })); }
  }, [type, x, y]);
  const T = (type, x, y) => isWebKit ? TW(type, x, y) : cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' || type === 'touchCancel' ? [] : [{ x, y, id: 1 }] });
  const down = (p) => opts.touch ? T('touchStart', p.x, p.y) : (page.mouse.move(p.x, p.y).then(() => page.mouse.down()));
  const moveTo = async (p, steps = 8) => { for (let k = 1; k <= steps; k++) { if (opts.touch) await T('touchMove', p.from.x + (p.x - p.from.x) * k / steps, p.y); else await page.mouse.move(p.from.x + (p.x - p.from.x) * k / steps, p.y); await sleep(14); } };
  const up = () => opts.touch ? T('touchEnd') : page.mouse.up();
  // mouse: dopo l'interruzione il tasto va rilasciato (un mouse vero non può premere di nuovo senza rilasciare; WebKit, come dice la specifica, non manderebbe un secondo pointerdown)
  const cancel = async () => { if (opts.touch) return T('touchCancel'); await page.dispatchEvent('#tabs', 'pointercancel', { pointerId: 1, isPrimary: true }); await sleep(100); await page.mouse.up(); };
  const drag = async (from, to, steps) => { await down(from); await moveTo({ ...to, from }, steps); };

  await drag(c0, c2, 10); await sleep(500);
  let s = await st();
  ok('durante il trascinamento il vetro è sollevato e sta sotto il dito (Squadra), che è evidenziata', s.drag && near(s.cx, c2.x) && s.hv === 'team' && s.act === 'home' && s.sy === 0, JSON.stringify(s));
  if (opts.rm) ok('con «movimento ridotto» non c\'è allungamento (nessuna trasformazione in linea)', s.inline === '', s.inline);
  await up(); await sleep(900); s = await st();
  ok('al rilascio va in Squadra e il vetro si ferma lì, senza classi rimaste', s.act === 'team' && !s.drag && s.hv === '' && near(s.cx, c2.x), JSON.stringify(s));

  await drag(c2, c1, 6); await moveTo({ ...c2, from: c1 }, 6); await up(); await sleep(800); s = await st();
  ok('trascino via e torno sulla scheda di partenza: resta lì, il vetro torna a posto e non resta ingrandito', s.act === 'team' && !s.drag && near(s.cx, c2.x) && s.inline === '', JSON.stringify(s));

  await drag(c2, c3, 8); await cancel(); await sleep(900); s = await st();
  ok('gesto interrotto dal sistema: nessun cambio di scheda, vetro a posto', s.act === 'team' && !s.drag && s.hv === '' && near(s.cx, c2.x), JSON.stringify(s));

  await down(c3); await up(); await sleep(900); s = await st();
  ok('tocco semplice su Impostazioni: come sempre (va lì, il vetro si ferma sotto)', s.act === 'set' && near(s.cx, c3.x), JSON.stringify(s));

  await down(c1); if (opts.touch) await T('touchMove', c1.x + 3, c1.y); else await page.mouse.move(c1.x + 3, c1.y); await sleep(200);
  s = await st(); ok('un tremolio sotto la soglia (3 px) non solleva il vetro', !s.drag && s.hv === '', JSON.stringify(s));
  await up(); await sleep(900); s = await st();
  ok('...ed è ancora un tocco (va su Generali)', s.act === 'all' && !s.drag, JSON.stringify(s));

  await drag(c1, { x: 388, y: c1.y + 30 }, 8); await up(); await sleep(900); s = await st();
  ok('rilascio oltre il bordo della barra: sceglie la scheda più vicina (l\'ultima)', s.act === 'set', JSON.stringify(s));

  ok('nessun errore nella pagina', errs.length === 0, errs.join(' | '));
  await ctx.close();
}

await suite('mouse · chiaro', { ctx: { hasTouch: false, isMobile: false, colorScheme: 'light', reducedMotion: 'no-preference' } });
await suite('mouse · scuro', { ctx: { hasTouch: false, isMobile: false, colorScheme: 'dark', reducedMotion: 'no-preference' } });
await suite('tocco (come iPhone)', { touch: true, ctx: { reducedMotion: 'no-preference' } });
await suite('tocco con «Riduci movimento»', { touch: true, rm: true, ctx: { reducedMotion: 'reduce' } });

await browser.close(); await new Promise(r => srv.server.close(r));
console.log(bad ? `\n✗ ${bad} controlli falliti su ${n} (${ENGINE})` : `\n✓ Barra delle schede: ${n} controlli superati (${ENGINE})`);
process.exit(bad ? 1 : 0);
