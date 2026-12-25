/* ---- Registrazione avanzata: esportazioni (funzioni pure) — CSV di statistiche, eventi, passaggi, possessi e dati strutturati JSON ----
   Si esporta ciò che si sta guardando (partite incluse, periodo e contesto scelti). Regole: UTF-8 con BOM (Excel legge accenti e apostrofi), righe CRLF, campi tra virgolette quando serve
   (separatore, virgolette, a capo) e NEUTRALIZZATI se iniziano con = + - @ (formule di Excel); posizioni sempre come numeri 0–1000 (riferimento d'attacco) e, per i lanci, anche in metri;
   un dato mancante è una cella VUOTA, mai 0. Il formato con «;» (Excel italiano) usa la virgola come separatore dei decimali; quello con «,» usa il punto. Formule: docs/STATISTICHE-AVANZATE.md. */
import {trkC, trkDur, trkFld, trkFwd, trkHuck, trkHuckM, trkMode, trkPoss, trkThrows, trkZona} from './27a-avanzata-modello.js';
import {trkStatMerge, trkStatG} from './27b-avanzata-statistiche.js';

export const TRK_BOM = '﻿';
export const TRK_EXP = ['sta', 'eve', 'pas', 'pos', 'jso'];
export const TRK_EXPL = {sta: 'Statistiche per giocatore (CSV)', eve: 'Azioni di gioco (CSV)', pas: 'Passaggi con posizioni (CSV)', pos: 'Possessi (CSV)', jso: 'Dati strutturati (JSON)'};
export const TRK_EXPF = {sta: 'statistiche', eve: 'eventi', pas: 'passaggi', pos: 'possessi', jso: 'dati'};

/* una cella: stringa tra virgolette se serve; i numeri col separatore decimale giusto; null/undefined/NaN = cella vuota */
export function trkCell(v, o) {
  if (v == null || (typeof v === 'number' && !isFinite(v))) return '';
  if (typeof v === 'number') { const t = String(Math.round(v * 1000) / 1000); return o.sep === ';' ? t.replace('.', ',') : t; }
  if (typeof v === 'boolean') return v ? '1' : '0';
  let t = String(v).replace(/\r\n|\r|\n/g, ' ');
  if (/^[=+\-@\t]/.test(t)) t = "'" + t;          // un testo non deve diventare una formula
  return /[";,\t]/.test(t) || t !== t.trim() ? '"' + t.replace(/"/g, '""') + '"' : t;
}
export const trkCsv = (rows, o) => TRK_BOM + rows.map(r => r.map(v => trkCell(v, o)).join(o.sep)).join('\r\n') + '\r\n';

const pc = (a, b) => b > 0 ? Math.round(a / b * 1000) / 10 : null;      // percentuale con un decimale, vuota senza casi
const av = (s, n) => n > 0 ? Math.round(s / n * 10) / 10 : null;
const eAll = g => g.points.concat(g.cur ? [g.cur] : []);
const eName = {pull: 'pull', ps: 'passaggio', goal: 'goal', to: 'turnover', def: 'difesa', opp: 'errore avversario', them: 'meta subita', inj: 'infortunio'};

/* ctx: {games: [partite filtrate], name(id) → nome senza numero, num(id) → numero o null, rows: stats() di sempre (per goal, assist, difese, turnover)} */
export function trkRowsSta(ctx) {
  const R = trkStatMerge(ctx.games.map(trkStatG)), by = {}; (ctx.rows || []).forEach(r => { by[r.id] = r; });
  const ids = Object.keys(R.P).concat((ctx.rows || []).filter(r => r.pt && !R.P[r.id]).map(r => r.id));
  const head = ['id_giocatore', 'giocatore', 'numero', 'mete_giocate', 'goal', 'assist', 'difese', 'turnover', 'mete_con_passaggi', 'tocchi', 'riprese', 'ricezioni', 'drop', 'lanci', 'lanci_completati', 'lanci_incompleti', 'lanci_incompleti_per_drop', 'perc_completati', 'perc_presa', 'uso_perc', 'lanci_con_posizione', 'avanzamento_medio_m', 'huck_tentati', 'huck_completati', 'huck_assist', 'assist_secondari', 'avanzamento_lanci_m', 'avanzamento_ricevuto_m', 'avanzamento_totale_m'];
  const out = [head];
  ids.forEach(id => {
    const x = R.P[id] || {}, r = by[id] || {}, n = k => x[k] || 0;
    out.push([id, ctx.name(id), ctx.num(id), r.pt == null ? null : r.pt, r.g == null ? null : r.g, r.a == null ? null : r.a, r.df == null ? null : r.df, r.to == null ? null : r.to,
      n('mp'), n('tc'), n('pk'), n('rc'), n('rd'), n('lt'), n('lc'), n('li'), n('ld'), pc(n('lc'), n('lt')), pc(n('rc'), n('rc') + n('rd')), pc(n('tc'), n('tcT')),
      n('gn'), av(n('cf'), n('cn')), n('hn'), n('hc'), n('ha'), n('sa'), Math.round(n('cf')), Math.round(n('rf')), Math.round(n('cf') + n('rf'))]);
  });
  return out;
}

export function trkRowsEve(ctx) {
  const out = [['partita', 'id_partita', 'meta', 'tipo_meta', 'n_evento', 'id_evento', 'tempo_s', 'evento', 'giocatore', 'lanciatore', 'ricevitore', 'dettaglio', 'tipo_lancio', 'tracciato', 'x0', 'y0', 'x1', 'y1']];
  ctx.games.forEach(g => eAll(g).forEach((p, pi) => {
    const TH = {}; trkThrows(p, g).forEach(t => { TH[t.ei] = t; });
    p.events.forEach((e, ei) => {
      const t = TH[ei], c = trkC(e), c4 = c && c.length === 4, c2 = c && c.length === 2;
      const who = e.t === 'goal' ? e.s : e.t === 'inj' ? e.i : e.t === 'ps' ? (t ? t.r : e.r) : e.p;
      const f = e.t === 'goal' ? e.a : e.t === 'ps' ? (t ? t.f : e.f) : e.t === 'to' ? (t ? t.f : e.p) : null;
      out.push([g.name, g.id, pi + 1, p.type, ei + 1, e.q == null ? null : e.q, e.d == null ? null : e.d, eName[e.t] || e.t, who && who !== 'unk' && who !== 'team' ? ctx.name(who) : who === 'unk' ? 'non ricordo' : who === 'team' ? 'non attribuibile' : null,
        f && f !== 'unk' ? ctx.name(f) : f === 'unk' ? 'non ricordo' : null, e.t === 'to' && e.k === 'p' && t ? ctx.name(t.r) : e.t === 'ps' && e.r && e.r !== 'unk' ? ctx.name(e.r) : null,
        e.t === 'to' ? ({l: 'errore di lancio', p: 'errore di presa', d: 'grande difesa avversaria', i: 'intercetto avversario', s: 'stall out'}[e.k] || '') : e.t === 'def' ? ({n: 'normale', t: 'in tuffo', s: 'stall out'}[e.k] || '') : e.t === 'goal' ? (e.a ? (e.k === 's' ? 'assist di sparo' : 'assist') : 'Callahan') : e.t === 'pull' ? (e.x ? 'non registrato' : e.out ? 'fuori' : 'dentro') : null,
        e.y || null, t ? t.tr : null, c4 ? c[0] : null, c4 ? c[1] : null, c4 ? c[2] : c2 ? c[0] : null, c4 ? c[3] : c2 ? c[1] : null]);
    });
  }));
  return out;
}

/* un lancio per riga: partenza e arrivo RISOLTI (la partenza è l'arrivo dell'evento prima se non scritta), distanze in metri dalle misure della partita */
export function trkRowsPas(ctx) {
  const out = [['partita', 'id_partita', 'meta', 'possesso', 'tracciato', 'n_evento', 'id_evento', 'tempo_s', 'lancio', 'lanciatore', 'ricevitore', 'completato', 'errore_di', 'tipo_lancio', 'x0', 'y0', 'x1', 'y1', 'avanzamento_m', 'huck', 'zona_arrivo']];
  const ZN = {att: 'end zone che attacchiamo', mid: 'centro', dif: 'end zone che difendiamo'};
  ctx.games.forEach(g => eAll(g).forEach((p, pi) => {
    trkThrows(p, g).forEach(t => {
      if (t.kind === 'stall') return;
      const e = p.events[t.ei], nmx = id => id && id !== 'unk' && id !== 'team' ? ctx.name(id) : id === 'unk' ? 'non ricordo' : null;
      out.push([g.name, g.id, pi + 1, t.q + 1, t.tr, t.ei + 1, e.q == null ? null : e.q, e.d == null ? null : e.d, t.kind === 'ps' ? 'passaggio' : t.kind === 'goal' ? 'assist' : 'turnover', nmx(t.f), nmx(t.r), t.ok, t.ok ? null : t.err === 'r' ? 'ricevitore' : 'lanciatore', t.y || e.y || null,
        t.s ? t.s[0] : null, t.s ? t.s[1] : null, t.e ? t.e[0] : null, t.e ? t.e[1] : null, t.c ? Math.round(trkFwd(g, t.c) * 10) / 10 : null, t.c ? trkHuck(g, t.c) : null, t.e ? ZN[trkZona(g, t.e[0])] : null]);
    });
  }));
  return out;
}

export function trkRowsPos(ctx) {
  const out = [['partita', 'id_partita', 'meta', 'possesso', 'di', 'tracciato', 'origine', 'esito', 'passaggi_completati', 'durata_s']];
  const OR = {start: 'inizio attacco', cont: 'inizio senza pull (continuous play)', pull: 'dopo il pull', to: 'dopo un nostro turnover', def: 'dopo una difesa', opp: 'dopo un errore avversario', callahan: 'Callahan'}, EN = {goal: 'goal', to: 'turnover', def: 'recuperato con una difesa', opp: 'errore avversario', them: 'meta subita', callahan: 'Callahan'};
  ctx.games.forEach(g => eAll(g).forEach((p, pi) => trkPoss(p).forEach((q, qi) => {
    out.push([g.name, g.id, pi + 1, qi + 1, q.di === 'us' ? 'noi' : 'avversari', q.di === 'us' ? q.tr : null, OR[q.from] || q.from, q.end ? EN[q.end] || q.end : 'in corso', q.di === 'us' ? q.n : null, trkDur(q)]);
  })));
  return out;
}

/* dati strutturati: partite → mete → possessi, lanci, eventi (come registrati), con campo, soglia huck e copertura; non sostituisce il backup (che si usa per ripristinare) */
export function trkJson(ctx, now) {
  const R = trkStatMerge(ctx.games.map(trkStatG));
  return {
    formato: 'frisbee-stats-analisi', versione: 1, esportato: new Date(now == null ? Date.now() : now).toISOString(), nota: 'Posizioni 0–1000 nel riferimento d\'attacco (x: 0 = fondo dell\'end zone che difendiamo, 1000 = fondo di quella che attacchiamo; y: da sinistra a destra guardando l\'attacco). Cella assente = dato non rilevato.',
    copertura: R.T.cov,
    partite: ctx.games.map(g => ({
      id: g.id, nome: g.name, data: g.date || null, modalita: trkMode(g) === 'a' ? 'avanzata' : 'semplice', tipo: g.mode || null, campo: (({L, W, Z}) => ({L, W, Z}))(trkFld(g)), soglia_huck_m: trkHuckM(g),
      mete: eAll(g).map((p, i) => ({n: i + 1, tipo: p.type, giocatori: p.players.slice(), ra: p.ra == null ? null : p.ra, rz: p.rz == null ? null : p.rz,
        possessi: trkPoss(p).map(q => ({di: q.di, tracciato: q.di === 'us' ? q.tr : null, origine: q.from, esito: q.end, passaggi: q.di === 'us' ? q.n : null, durata_s: trkDur(q)})),
        lanci: trkThrows(p, g).filter(t => t.kind !== 'stall').map(t => ({evento: t.ei + 1, tracciato: t.tr, tipo: t.kind, lanciatore: t.f, ricevitore: t.r, completato: t.ok, errore_di: t.ok ? null : t.err === 'r' ? 'ricevitore' : 'lanciatore', tipo_lancio: t.y || null, partenza: t.s, arrivo: t.e})),
        eventi: p.events.map(e => Object.assign({}, e))}))
    })),
    statistiche: {giocatori: R.P, squadra: R.T}
  };
}
