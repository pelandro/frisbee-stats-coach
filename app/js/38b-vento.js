/* ---- Vento (facoltativo) ----
   Una partita può avere `g.wind = {s, d?, src, t?}`: s = velocità in km/h (0–200), d = da dove soffia, in gradi (0 = Nord, 90 = Est: la direzione METEOROLOGICA, «vento da Nord»),
   src = 'm' (inserito a mano) oppure 'o' (preso dal meteo online), t = quando è stato letto. Nessun campo è obbligatorio e le partite vecchie non lo hanno: tutto funziona come prima.
   Di base si scrive a mano (anche senza rete). «Prendi dal meteo online» è un tasto che l'utente deve toccare, dopo aver letto cosa viene inviato (foglio `wind`):
   a open-meteo.com vanno SOLO la posizione approssimata (arrotondata a un decimo di grado, circa 10 km) e nient'altro; la posizione non viene salvata. Il vento di una partita
   si legge all'ora in cui è cominciata (entro gli ultimi 30 giorni); per le altre si inserisce a mano.
   Nelle statistiche generali le partite con il vento si raggruppano per forza (calmo / moderato / forte): hold, break e turnover per meta, sempre con il numero di partite e mete. */
import {S, UI} from './00a-stato.js';
import {esc} from './01-util.js';
import {nPl, save} from './05-helper-partita.js';
import {windNorm, windOk} from './03-stato-dati.js';
import {teamNums} from './07-statistiche.js';
import {inc} from './16-aggregati-linee.js';
import {fv, OPEN} from './26-filtri.js';
import {CHD} from './30-icone-navigazione.js';
import {toast} from './21-avvisi.js';
import {render} from './32-render.js';

export const WIND_BANDS = [['c', 'Calmo', 'meno di 10 km/h', 0, 10], ['m', 'Moderato', '10–24 km/h', 10, 25], ['f', 'Forte', '25 km/h o più', 25, 1e9]];
const WIND_PTS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'], WIND_LOW = 3;   /* sotto 3 partite una fascia è «pochi dati» */
export const WIND_URL = 'https://api.open-meteo.com/v1/forecast';
export const WIND_DAYS = 30;

export const windPoint = d => WIND_PTS[Math.round(((d % 360) + 360) % 360 / 45) % 8];
export const windBand = s => WIND_BANDS.find(b => s >= b[3] && s < b[4]) || WIND_BANDS[2];
export const windText = w => !windOk(w) ? '' : w.s + ' km/h' + (w.d != null ? ' da ' + windPoint(w.d) : '') + ' · ' + windBand(w.s)[1].toLowerCase();

/* ---- lettura dal meteo online ---- */
export const windUrl = (lat, lon) => WIND_URL + '?latitude=' + (Math.round(lat * 10) / 10).toFixed(1) + '&longitude=' + (Math.round(lon * 10) / 10).toFixed(1) +
  '&hourly=wind_speed_10m,wind_direction_10m&wind_speed_unit=kmh&past_days=' + WIND_DAYS + '&forecast_days=1&timezone=UTC';
/* dalla risposta di open-meteo: l'ora più vicina a ts (entro 90 minuti), come vento della partita; null se manca */
export function windPick(j, ts) {
  const h = j && j.hourly;
  if (!h || !Array.isArray(h.time) || !Array.isArray(h.wind_speed_10m)) return null;
  let bi = -1, bd = 90 * 60000;
  h.time.forEach((t, i) => { const d = Math.abs(Date.parse(t + 'Z') - ts); if (d <= bd && h.wind_speed_10m[i] != null) { bd = d; bi = i; } });
  if (bi < 0) return null;
  const d = Array.isArray(h.wind_direction_10m) ? h.wind_direction_10m[bi] : null;
  return windNorm({s: h.wind_speed_10m[bi], d, src: 'o', t: Date.now()});
}
const WERR = {pos: 'Non riesco a leggere la posizione: concedila al sito nelle impostazioni del dispositivo, oppure inserisci il vento a mano.', net: 'Non riesco a collegarmi al meteo (sei offline?). Puoi inserire il vento a mano.', old: 'Il meteo online arriva fino a ' + WIND_DAYS + ' giorni fa: per questa partita inserisci il vento a mano.', none: 'Il meteo non ha un valore per l’ora di questa partita. Inserisci il vento a mano.'};
export async function windFetch(ts) {
  if (ts < Date.now() - WIND_DAYS * 86400000) throw new Error(WERR.old);
  const pos = await new Promise((ok, ko) => { try { navigator.geolocation.getCurrentPosition(p => ok(p.coords), () => ko(new Error(WERR.pos)), {timeout: 12000, maximumAge: 600000}); } catch (e) { ko(new Error(WERR.pos)); } });
  let j;
  try { const r = await fetch(windUrl(pos.latitude, pos.longitude), {cache: 'no-store', referrerPolicy: 'no-referrer'}); if (!r.ok) throw new Error('http'); j = await r.json(); } catch (e) { throw new Error(WERR.net); }
  const w = windPick(j, ts);
  if (!w) throw new Error(WERR.none);
  return w;
}

/* ---- la scheda «Vento» nei dati della partita ---- */
export function windCard(g) {
  const w = windOk(g.wind) ? g.wind : null, busy = !!UI.WINDBUSY;
  const dirs = WIND_PTS.map((p, i) => `<button data-a="wd_d" data-v="${i * 45}" class="${w && w.d != null && windPoint(w.d) === p ? 'on' : ''}" aria-pressed="${!!(w && w.d != null && windPoint(w.d) === p)}">${p}</button>`).join('');
  const src = w ? (w.src === 'o' ? 'preso dal meteo online' + (w.t ? ' alle ' + new Date(w.t).toTimeString().slice(0, 5) : '') : 'inserito a mano') : '';
  return `<div class="card windc"><div class="flh"><b>💨 Vento</b>${w ? '<button class="chip alt sm" data-a="wd_x">Togli</button>' : ''}</div>
   <div class="mu fs13 mt4">Facoltativo. Direzione = da dove soffia il vento. ${w ? esc(windText(w)) + ' · ' + src + '.' : 'Non indicato.'}</div>
   <div class="row" style="align-items:center;margin:8px 0"><span class="fx2">Velocità (km/h)</span><button data-a="wd_s" data-v="-" class="stb" aria-label="Meno vento">−</button><b style="flex:none;min-width:48px;text-align:center">${w ? w.s : '–'}</b><button data-a="wd_s" data-v="+" class="stb" aria-label="Più vento">+</button></div>
   ${w ? `<div class="mu fs12">Da dove soffia</div><div class="chips avy avw" role="group" aria-label="Direzione del vento">${dirs}</div>` : ''}
   <button class="big mt8" data-a="wd_q"${busy ? ' disabled aria-busy="true"' : ''}>${busy ? 'Cerco il vento…' : '🌐 Prendi dal meteo online'}</button></div>`;
}
/* il foglio che spiega cosa va online, prima di ogni lettura (contenuto in cfmSheet, vedi 36a) */
export const windConsent = () => ({title: 'Leggere il vento dal meteo?', msg: 'Per trovare il vento mando a <b>open-meteo.com</b> la tua posizione <b>approssimata</b> (arrotondata a circa 10 km) e nient’altro: né nomi, né dati della partita. La posizione non viene salvata. Dopo il tocco il dispositivo ti chiede il permesso di leggere la posizione.'});

/* azioni wd_* (solo nei dati di una partita) */
export function windAct(a, v, g) {
  if (!g) return;
  const w = windOk(g.wind) ? g.wind : null;
  if (a === 'wd_s') { const s = Math.max(0, Math.min(100, (w ? w.s : 0) + (v === '+' ? 5 : -5))); g.wind = windNorm(Object.assign({}, w || {}, {s, src: 'm', t: null})); }
  else if (a === 'wd_d' && w) { const d = +v; g.wind = windNorm(Object.assign({}, w, {d: w.d === d ? null : d, src: 'm', t: null})); if (g.wind && g.wind.d == null) delete g.wind.d; }
  else if (a === 'wd_x') delete g.wind;
  else if (a === 'wd_q') UI.SHEET = {k: 'wind'};
  else if (a === 'wd_go') { UI.SHEET = null; windRead(g); }
}
async function windRead(g) {
  if (UI.WINDBUSY) return;
  UI.WINDBUSY = 1; render();
  try {
    const ts = g.t0 || Date.now(), w = await windFetch(ts), g1 = S.games.find(x => x.id === g.id);
    if (g1) { g1.wind = w; save(); toast('Vento: ' + windText(w) + ' ✓'); }
  } catch (e) { toast(e && e.message ? e.message : WERR.net,{err:1}); }
  UI.WINDBUSY = 0; render();
}

/* ---- statistiche generali: le partite con il vento, per fascia di forza ---- */
export function windHtmlAll() {
  const L = inc().map(g => fv(g)), W = L.filter(g => windOk(g.wind) && g.points.length);
  if (!W.length) return '';
  const rows = WIND_BANDS.map(b => {
    const gs = W.filter(g => windBand(g.wind.s)[0] === b[0]);
    if (!gs.length) return `<tr><td>${b[1]}<div class="mu fs12">${b[2]}</div></td><td colspan="4" class="mu">nessuna partita</td></tr>`;
    const n = teamNums({points: [].concat(...gs.map(g => g.points)), cur: null, tos: []}), mete = n.no + n.nd, pc = (a, d) => d ? Math.round(a / d * 100) + '%' : '–', low = gs.length < WIND_LOW;
    return `<tr><td>${b[1]}<div class="mu fs12">${b[2]}</div></td><td>${gs.length}<div class="mu fs12">${nPl(mete,'meta','mete')}</div></td><td>${pc(n.hold, n.no)}<div class="mu fs12">${n.hold} su ${n.no}</div></td><td>${pc(n.brk, n.nd)}<div class="mu fs12">${n.brk} su ${n.nd}</div></td><td>${mete ? (n.tot / mete).toFixed(2).replace('.', ',') : '–'}<div class="mu fs12">${n.tot} in ${mete}</div>${low ? '<div class="fs12 wlow">pochi dati</div>' : ''}</td></tr>`;
  }).join('');
  const body = OPEN.wnd ? `<div class="wrap mt6"><table class="cmp"><tr><th></th><th>Partite</th><th>Hold</th><th>Break</th><th>TO/meta</th></tr>${rows}</table></div>
   <div class="mu fs12 mt6">${W.length} partite su ${L.length} hanno il vento indicato. Hold = mete segnate partendo in attacco; Break = mete segnate partendo in difesa; TO/meta = turnover per meta giocata. Con meno di ${WIND_LOW} partite per fascia sono «pochi dati»: non sono conclusioni. La direzione è registrata ma non entra nei confronti (non si conosce come è orientato il campo).</div>` : '';
  return `<h2 id="wndh">💨 Vento</h2><div class="card"><button class="hdb" data-a="open" data-v="wnd" aria-expanded="${!!OPEN.wnd}"><span>Come cambiano le partite con il vento <small class="mu">${nPl(W.length,'partita','partite')}</small></span>${CHD}</button>${body}</div>`;
}
