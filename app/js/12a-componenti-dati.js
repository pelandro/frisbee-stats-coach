/* ---- I pezzi con cui si mostrano i dati ----
   Un formato solo per ogni tipo di numero (regole in docs/PRESENTAZIONE-DATI.md):
   tessera (un valore), barra divisa (un totale nelle sue parti), barre ordinate (confronto fra voci), riga «Goal + assist… = +/−».
   Ogni disegno ha accanto i suoi numeri: il colore non è mai l'unica informazione. */
import {dec, esc} from './01-util.js';
import {nPl, pct} from './05-helper-partita.js';

export const LOW = 5;   /* sotto questo numero di casi una percentuale può cambiare molto: si dichiara e non si colora */
export const mete = n => nPl(n, 'meta', 'mete');
/* frequenza di un giocatore: ogni 10 mete giocate, con un decimale («1,2») */
export const per10 = (x, m) => m ? dec(x / m * 10, 1) : '–';

/* tessere: valore grande e, sotto, «x su N» (o «x in N mete») */
export const tile = (l, v, s) => `<div class="kt"><div class="kl">${l}</div><div class="kv"><b>${v}</b></div>${s ? `<div class="ks">${s}</div>` : ''}</div>`;
export const kpi = (l, a, b, x) => tile(l, pct(a, b), b ? a + ' su ' + b + (x ? ' ' + x : '') : 'nessun dato');
export const per = (l, a, b, x) => tile(l, b ? dec(a / b, 2) : '–', b ? a + ' in ' + mete(b) + (x ? ' ' + x : '') : 'nessun dato');
export const tiles = h => `<div class="kts">${h}</div>`;

/* barra divisa: un totale nelle sue parti, ognuna con il suo numero nella riga sotto (stesso ordine della barra).
   o = {t: titolo, v: valore in grande, s: spiegazione, P: [{l, n, k}], m: quota di riferimento 0–1, mt: come si chiama il riferimento}
   k = g segnata senza problemi · h segnata dopo un turnover · l break subito · w occasione non sfruttata · n neutro */
export function splitBar(o) {
  const T = o.P.reduce((s, p) => s + p.n, 0), m = o.m == null ? null : Math.max(0, Math.min(100, o.m * 100));
  return `<div class="spl"><div class="sph"><b class="spt">${o.t}</b><span class="spv"><b>${o.v}</b> <small>${o.s}</small></span></div>
  <div class="spb" role="img" aria-label="${o.t}: ${o.P.map(p => p.l + ' ' + p.n).join(', ')}, su ${mete(T)}">${o.P.filter(p => p.n).map(p => `<i class="sg-${p.k}" style="flex:${p.n}"></i>`).join('')}${m == null ? '' : `<u style="left:${m.toFixed(1)}%"></u>`}</div>
  <div class="spk">${o.P.map(p => `<div class="spr"><i class="sg-${p.k}"></i><span>${p.l}</span><b>${p.n}</b></div>`).join('')}</div>${o.mt ? `<div class="spm mu fs12">${o.mt}</div>` : ''}</div>`;
}

/* barre ordinate: una riga per voce, nome e numero sopra, barra sotto. Tutte partono dallo stesso punto, quindi si confrontano a occhio.
   R = [{l, v, s, f: 0–1, m: riferimento 0–1, k: colore (g, l, w, d, n), pl: id del giocatore da aprire}] */
export const bars = R => `<div class="bars">${R.map(r => {
  const w = Math.max(0, Math.min(100, (r.f || 0) * 100)), m = r.m == null ? '' : `<u style="left:${Math.max(0, Math.min(100, r.m * 100)).toFixed(1)}%"></u>`;
  return `<div class="brr"><div class="brh"><span class="brn">${r.pl ? `<button class="lnk brp" data-a="pl" data-v="${esc(r.pl)}">${r.l}</button>` : r.l}</span><span class="brv"><b>${r.v}</b>${r.s ? ` <small>${r.s}</small>` : ''}</span></div><div class="brt" aria-hidden="true"><i class="sg-${r.k || 'd'}" style="width:${w.toFixed(1)}%"></i>${m}</div></div>`;
}).join('')}</div>`;

/* il conto del plus/minus in una riga: Goal + Assist + Difese − Turnover = +/− */
export const equation = (L, tot) => `<div class="eqn">${L.map(([v, l, sg], i) => `${i ? `<i>${sg}</i>` : ''}<span><b>${v}</b><small>${l}</small></span>`).join('')}<i>=</i><span class="eqt"><b>${tot[0]}</b><small>${tot[1]}</small></span></div>`;

/* la riga delle sezioni di un livello (una alla volta) */
export const secNav = (a, L, cur, name) => `<nav class="secx lvc" role="tablist" aria-label="${name}">${L.map(([k, l]) => `<button class="chip${cur === k ? ' on' : ' alt'} sm" role="tab" aria-selected="${cur === k}" data-a="${a}" data-v="${k}">${l}</button>`).join('')}</nav>`;
export const lowNote = (n, where) => n > 0 && n < LOW ? `<div class="mu fs12 hint mt8"><b>Pochi casi: ${mete(n)}${where ? ' ' + where : ''}</b> (meno di ${LOW}). Con una meta in più i numeri possono cambiare molto.</div>` : '';
