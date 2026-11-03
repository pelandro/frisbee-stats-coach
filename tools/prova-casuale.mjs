// Prova a caso («monkey test»): tocca le schermate come farebbe un utente distratto e controlla che nulla si rompa.
// Uso: node tools/prova-casuale.mjs [semi=1-4] [passi=250] [schermi=390x844] [tema=light|dark] [--tocco] [--avanzata]
//   semi      un numero o un intervallo (es. 10-17): ogni seme è una sequenza ripetibile (stessi tocchi, stessi testi)
//   schermi   uno o più (390x844,820x1180,320x568): la prova si ripete per ognuno
//   --tocco   tocchi veri sul punto centrale del comando (touchscreen) invece del click simulato
//   --avanzata parte da un archivio con partite in registrazione avanzata (una in corso, due finite)
// Controlla a ogni passo: errori di pagina e della console, testi «NaN / undefined / Infinity / [object …]», pagina più larga dello schermo,
// forma dello stato (rosa, partite, punti), partita aperta che non esiste, archivio salvato diverso da quello in memoria.
// Non fa parte di `npm test` (non è deterministica nei tempi): serve a cercare difetti dopo modifiche grandi. Ogni segnalazione dice il percorso fatto.
import { createHarness, shutdown } from '../tests/golden/lib/harness.mjs';
import sc from '../tests/golden/scenarios/s3-eventi-squadre-generali.mjs';
import { makeRoster, makeState, genGame, gid, BASE_TS } from '../tests/fixtures/builders.mjs';
import { toAvanzata } from '../tests/fixtures/avanzata.mjs';

const pos = process.argv.slice(2).filter(a => !a.startsWith('--')), flags = new Set(process.argv.slice(2).filter(a => a.startsWith('--')));
const [SEEDS = '1-4', STEPS = '250', VPS = '390x844', SCHEME = 'light'] = pos;
const [s0, s1 = s0] = SEEDS.split('-').map(Number);
const TAP = flags.has('--tocco');

const roster = makeRoster(10), ids8 = roster.slice(0, 8).map(p => p.id);
const day = k => new Date(BASE_TS - k * 86400000).toLocaleDateString('it-IT', { timeZone: 'Europe/Rome' });
const G = (k, o) => genGame(Object.assign({ id: gid(k), roster, date: day(k), startTs: BASE_TS - k * 86400000 }, o));
const advSeed = makeState({ roster, games: [
  G(0, { name: 'vs Live Avanzata', ids: ids8, seed: 19, nPoints: 4, live: true }),
  toAvanzata(G(1, { name: 'vs Avanzata 1', ids: ids8, seed: 11, nPoints: 10 }), { seed: 3, full: true }),
  toAvanzata(G(2, { name: 'vs Avanzata 2', ids: ids8, seed: 12, nPoints: 8, first: 'D' }), { seed: 4, full: true }),
  G(3, { name: 'vs Semplice', ids: ids8, seed: 13, nPoints: 12 })] });
const SEED = flags.has('--avanzata') ? advSeed : sc.seed;

const mk = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const TXT = ['', ' ', 'Anna', 'x'.repeat(90), '<img src=x onerror=alert(1)>', '😀🥏', '0', '-1', '99999', '12/10/2026', 'O\'Neil "Q" & Co', 'a\nb', '٣٤', '1e9'];
const BAD = /(^|[^\w])(NaN|undefined|Infinity)([^\w]|$)|\[object |null%/;
const found = [], COV = {};

for (const vp of VPS.split(',')) {
  const [w, hh] = vp.split('x').map(Number);
  for (let seed = s0; seed <= s1; seed++) {
    const rnd = mk(seed * 7919 + w), trail = [];
    const h = await createHarness({ target: 'app', seed: SEED, viewport: { width: w, height: hh }, colorScheme: SCHEME, scale: 1 });
    let nErr = 0, mine = 0;
    const report = (kind, detail) => { found.push({ vp, seed, kind, detail, trail: trail.slice(-12) }); mine++; };
    for (let step = 0; step < +STEPS && mine < 3; step++) {
      try {
        const els = await h.page.evaluate(() => {
          const vis = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
          const top = document.querySelector('#app .modal') || (document.getElementById('rep') && document.getElementById('rep').children.length ? document.getElementById('rep') : null);   // con un foglio aperto si tocca solo lì
          return [...document.querySelectorAll('[data-a],input,textarea,select')].filter(e => !e.disabled && e.type !== 'file' && vis(e) && (!top || top.contains(e) || e.closest('#tabs,#nb')))
            .map(e => ({ a: e.dataset.a || '', v: e.dataset.v || '', t: e.tagName, ty: e.type || '', id: e.id || '', n: (e.textContent || '').trim().slice(0, 18) }));
        });
        const r = rnd(), hasField = await h.page.evaluate(() => !!document.querySelector('svg.fld'));
        if (!els.length || r < .04) { await h.key('Escape'); trail.push('Escape'); }
        else if (r < .09) { const ms = [800, 5000, 61000, 400000][Math.floor(rnd() * 4)]; await h.tick(ms); trail.push('tempo +' + ms + ' ms'); }
        else if (r < .12) { await h.page.evaluate(y => window.scrollTo(0, y), Math.floor(rnd() * 3000)); trail.push('scorri'); }
        else if (hasField && r > .55 && r < .75) { const fx = rnd(), fy = rnd(); await h.field(fx, fy); trail.push(`campo ${fx.toFixed(2)},${fy.toFixed(2)}`); }
        else {
          const fields = els.filter(e => ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.t) && !e.a), cmds = els.filter(e => e.a);
          if (fields.length && (rnd() < .22 || !cmds.length)) {
            const f = fields[Math.floor(rnd() * fields.length)], val = TXT[Math.floor(rnd() * TXT.length)];
            await h.page.evaluate(([id, val, idx]) => {
              const all = [...document.querySelectorAll('input,textarea,select')].filter(e => !e.disabled && e.type !== 'file' && !e.dataset.a);
              const e = (id && document.getElementById(id)) || all[idx % all.length]; if (!e) return;
              if (e.tagName === 'SELECT') { e.selectedIndex = val.length % Math.max(1, e.options.length); e.dispatchEvent(new Event('change', { bubbles: true })); return; }
              if (e.type === 'checkbox' || e.type === 'radio') { e.click(); return; }
              if (e.type === 'number' || e.type === 'range') val = /^-?\d/.test(val) ? val : '3';
              if (e.type === 'date') val = '2026-10-21'; if (e.type === 'time') val = '10:30';
              e.value = val; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true }));
            }, [f.id, val, Math.floor(rnd() * 50)]);
            trail.push(`scrivi ${f.t}#${f.id || '?'}=${JSON.stringify(val).slice(0, 20)}`);
          } else {
            const c = cmds[Math.floor(rnd() * cmds.length)];
            trail.push(`tocca ${c.a}${c.v ? '=' + c.v.slice(0, 14) : ''} «${c.n}»`);
            const find = ([a, v, n]) => [...document.querySelectorAll('[data-a]')].filter(e => !e.disabled && e.dataset.a === a && (e.dataset.v || '') === v && (e.textContent || '').trim().slice(0, 18) === n)[0];
            if (!TAP) await h.page.evaluate(([a, v, n]) => { const e = [...document.querySelectorAll('[data-a]')].filter(e => !e.disabled && e.dataset.a === a && (e.dataset.v || '') === v && (e.textContent || '').trim().slice(0, 18) === n)[0]; if (e) e.click(); }, [c.a, c.v, c.n]);
            else {
              const pt = await h.page.evaluate(([a, v, n]) => { const e = [...document.querySelectorAll('[data-a]')].filter(e => !e.disabled && e.dataset.a === a && (e.dataset.v || '') === v && (e.textContent || '').trim().slice(0, 18) === n)[0]; if (!e) return null;
                const r0 = e.getBoundingClientRect(); if (r0.top < 70 || r0.bottom > innerHeight - 100) e.scrollIntoView({ block: 'center' });
                const r = e.getBoundingClientRect(), x = Math.round(r.left + r.width / 2), y = Math.round(r.top + r.height / 2); if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return null;
                const t = document.elementFromPoint(x, y); return t && (e === t || e.contains(t) || t.contains(e)) ? { x, y } : null; }, [c.a, c.v, c.n]);
              if (pt) await h.page.touchscreen.tap(pt.x, pt.y);
            }
            await h.quiet(); await h.tick(50);
          }
        }
        if (h.errors.length > nErr) { report('errore', h.errors.slice(nErr).join(' | ').slice(0, 400)); nErr = h.errors.length; }
        const chk = await h.page.evaluate(([bad]) => {
          const out = {}, re = new RegExp(bad);
          const t = ['app', 'rep', 'nb', 'toast', 'tabs'].map(id => { const e = document.getElementById(id); return e ? e.innerText : ''; }).join('\n');
          const m = t.split('\n').find(l => re.test(l)); if (m) out.testo = m.slice(0, 140);
          const de = document.documentElement; if (de.scrollWidth > innerWidth + 1) out.larga = de.scrollWidth + ' > ' + innerWidth;
          try {
            if (!Array.isArray(S.roster) || !Array.isArray(S.games) || S.games.some(g => !g || !Array.isArray(g.points))) out.stato = 'forma di S non valida';
            if (S.gid && !S.games.some(g => g.id === S.gid)) out.stato = 'S.gid punta a una partita che non esiste';
            const raw = localStorage.getItem('ult-stats2');
            if (raw && raw[0] === '{' && !SYS.SAVELOCK) { const o = JSON.parse(raw), a = (o.games || []).map(g => g.id + ':' + (g.points || []).length + ':' + (g.cur ? 1 : 0)).join(','), b = S.games.map(g => g.id + ':' + g.points.length + ':' + (g.cur ? 1 : 0)).join(',');
              if (a !== b || (o.roster || []).length !== S.roster.length) out.salvataggio = 'archivio salvato diverso da quello in memoria'; }
          } catch (e) { out.stato = 'controllo: ' + e.message; }
          return out;
        }, [BAD.source]);
        for (const [k, v] of Object.entries(chk)) report(k, v);
      } catch (e) { trail.push('ERRORE dello script: ' + e.message.slice(0, 80)); if (/closed/.test(e.message)) break; }
    }
    const a = await h.acts(); Object.entries(a).forEach(([k, v]) => COV[k] = (COV[k] || 0) + v);
    await h.close();
  }
}
await shutdown();
const seen = new Map();
for (const f of found) { const k = f.kind + '|' + f.detail.replace(/\d+/g, '#').slice(0, 90); if (!seen.has(k)) seen.set(k, { ...f, n: 0 }); seen.get(k).n++; }
for (const f of seen.values()) { console.log(`\n[${f.kind}] ×${f.n} (${f.vp}, seme ${f.seed}) ${f.detail}`); console.log('   percorso: ' + f.trail.join(' → ')); }
console.log(`\nazioni diverse toccate: ${Object.keys(COV).length}`);
console.log(found.length ? `FINE: ${found.length} segnalazioni, ${seen.size} diverse` : 'FINE: nessuna segnalazione');
process.exit(found.length ? 1 : 0);
