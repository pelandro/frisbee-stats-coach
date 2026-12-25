// Dentro la pagina: cerca i difetti di impaginazione della schermata visibile. Torna un elenco di frasi (vuoto = tutto a posto).
// Un testo accorciato con «…» o dentro una zona che scorre va bene; coperto, tagliato di netto o fuori dal suo riquadro no.
(() => {
  const css = e => getComputedStyle(e), box = e => e.getBoundingClientRect(), W = window;
  const nome = e => e.tagName.toLowerCase() + (e.dataset.a ? '[' + e.dataset.a + ']' : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
  const dove = e => (e.parentElement ? nome(e.parentElement) + ' > ' : '') + nome(e) + ' «' + e.textContent.trim().replace(/\s+/g, ' ').slice(0, 40) + '»';
  const su = (e, f) => { for (let p = e; p && p !== document.body; p = p.parentElement) if (f(p)) return true; return false; };
  const fisso = e => su(e, p => /fixed|sticky/.test(css(p).position)), scorre = e => su(e, p => /auto|scroll/.test(css(p).overflowX) && p.scrollWidth > p.clientWidth + 1);
  const lecito = e => su(e, p => { const c = css(p); return c.textOverflow === 'ellipsis' || c.webkitLineClamp !== 'none' || /auto|scroll/.test(c.overflowX + c.overflowY); });
  const visto = (e, q) => { let { left: x, top: y, right: r, bottom: b } = q; for (let p = e; p && p !== document.body; p = p.parentElement) { const c = css(p), z = box(p); if (c.overflowX !== 'visible') { x = Math.max(x, z.left); r = Math.min(r, z.right); } if (c.overflowY !== 'visible') { y = Math.max(y, z.top); b = Math.min(b, z.bottom); } if (c.position === 'fixed') break; } return { x, y, r, b }; };
  const pieno = e => { const c = css(e), m = /rgba?\(([^)]+)\)/.exec(c.backgroundColor), v = m ? m[1].split(',').map(Number) : [0, 0, 0, 0]; return (v.length < 4 ? 1 : v[3]) > .6 || c.backgroundImage !== 'none' || c.backdropFilter !== 'none'; };
  /* due pezzi nello stesso punto si vedono insieme solo se tra i due non c'è uno sfondo pieno */
  const insieme = (a, b, x, y) => { if (y < 0 || y > innerHeight || x < 0 || x > innerWidth) return true; for (const q of document.elementsFromPoint(x, y)) { const ia = q.contains(a), ib = q.contains(b); if (ia && ib) return true; if (q !== a && q !== b && pieno(q)) return false; } return true; };
  W.__forma = () => {
    const out = [], L = innerWidth, top = [...document.querySelectorAll('.modal')].filter(e => !e.classList.contains('closing') && e.getClientRects().length).pop(), T = [];
    if (document.documentElement.scrollWidth > L + 1) out.push('la pagina scorre di lato: ' + document.documentElement.scrollWidth + ' px su ' + L);
    const all = [...(top || document.getElementById('app')).querySelectorAll('*'), ...document.querySelectorAll('#tabs *,#nb *')].filter(e => !e.closest('.swpa') && !e.closest('svg') && e.getClientRects().length && css(e).visibility !== 'hidden' && +css(e).opacity > 0);
    for (const e of all) for (const n of e.childNodes) {
      if (n.nodeType !== 3 || !n.textContent.trim()) continue;
      const r = document.createRange(), fx = fisso(e), ok = lecito(e), bx = e.closest('button,.chip,.card,.mini>div,.pill'), sc = scorre(e); r.selectNodeContents(n);
      for (const q of r.getClientRects()) { if (q.width < 3 || q.height < 5) continue; const v = visto(e, q);
        if (!ok && (q.right - v.r > 1.5 || v.x - q.left > 1.5 || q.bottom - v.b > 4)) out.push('testo tagliato: ' + dove(e));
        else if (bx && !sc && (v.r > box(bx).right + 1.5 || v.x < box(bx).left - 1.5)) out.push('testo fuori dal suo riquadro: ' + dove(e));
        else if (!sc && !fx && v.r > L + 1) out.push('testo fuori dallo schermo: ' + dove(e));
        if (v.r - v.x > 2 && v.b - v.y > 4) T.push({ e, ...v, fx }); }
    }
    T.sort((a, b) => a.y - b.y);
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length && T[j].y < T[i].b - 3; j++) { const a = T[i], b = T[j]; if (a.e === b.e || a.fx !== b.fx) continue;
      const x = Math.max(a.x, b.x), r = Math.min(a.r, b.r), y = Math.max(a.y, b.y), z = Math.min(a.b, b.b); if (r - x > 2 && z - y > Math.min(a.b - a.y, b.b - b.y) * .35 && insieme(a.e, b.e, (x + r) / 2, (y + z) / 2)) out.push('testi sovrapposti: ' + dove(a.e) + ' e ' + dove(b.e)); }
    const B = all.filter(e => (e.tagName === 'BUTTON' || e.dataset.a) && !e.closest('.stx') && !fisso(e) && !scorre(e)).map(e => ({ e, r: box(e) })).sort((a, b) => a.r.top - b.r.top);   // .stx = tasto steso apposta su tutta la riga
    for (let i = 0; i < B.length; i++) { const a = B[i]; if (Math.min(a.r.width, a.r.height) < 32 && ['::before', '::after'].every(q => getComputedStyle(a.e, q).position !== 'absolute')) out.push('tasto troppo piccolo: ' + dove(a.e) + ' ' + Math.round(a.r.width) + '×' + Math.round(a.r.height));
      for (let j = i + 1; j < B.length && B[j].r.top < a.r.bottom - 2; j++) { const b = B[j]; if (!a.e.contains(b.e) && !b.e.contains(a.e) && Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 2 && Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 2) out.push('tasti sovrapposti: ' + dove(a.e) + ' e ' + dove(b.e)); } }
    if (!top) { scrollTo(0, 1e6); const t = document.getElementById('tabs'), tb = t && t.getClientRects().length ? box(t) : null, giu = Math.max(0, ...[...document.querySelectorAll('#app button,#app .card')].filter(e => e.getClientRects().length && !fisso(e)).map(e => box(e).bottom)); if (tb && tb.top > innerHeight / 2 && giu > tb.top + 2) out.push('in fondo alla pagina l\'ultimo pezzo resta sotto la barra'); scrollTo(0, 0); }
    return [...new Set(out)];
  };
  const LUNGHI = ['Massimiliano Dell’Acqua', 'Mariavittoria Sant’Ambrogio', 'Bartolomeo Wojciechowski'];
  /* lo stesso stato con nomi molto lunghi e/o le scelte di «Modalità campo» (tz = testo grande, hic = alto contrasto) */
  W.__veste = (i, { lungo, ...o }) => { const s = __st[i], q = Object.assign(JSON.parse(s.S), o), n = {};
    if (lungo) { q.roster.forEach((p, k) => { n[p.id] = p.name = LUNGHI[k % 3] + ' ' + (k + 1); }); q.games.forEach(g => { g.name = 'vs Associazione Sportiva Ultimate Bergamo Old Boys'; g.roster.forEach(p => { if (n[p.id]) p.name = n[p.id]; }); }); q.events.forEach(e => { e.name = 'Campionato Italiano Assoluto Outdoor Fase Finale'; }); q.teams.forEach(t => { t.name = 'Associazione Sportiva Ultimate Milano Femminile'; }); }
    __st[__st.length] = { ...s, S: JSON.stringify(q) }; __rest(__st.length - 1); __st.pop(); return __forma(); };
})();
