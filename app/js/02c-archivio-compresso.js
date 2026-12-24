/* ---- compressione dei testi dell'archivio (funzioni pure, nessuna libreria, nessun accesso a S, UI o DOM) ----
   Serve a tenere nel localStorage (limite di circa 5 MB per sito) molte partite concluse: l'archivio principale resta sincrono e il resto dell'app non se ne accorge.
   Metodo: LZW sui byte UTF-8 del testo (dizionario di 256 byte + frasi che crescono), codici di larghezza variabile (da 9 bit in su) impacchettati
   a 15 bit per carattere (codici di carattere 32…32799: sempre caratteri validi, mai coppie surrogate, quasi mai da «proteggere» dentro un JSON).
   Codici: 0…255 = un byte · 256 = fine · 257… = frasi create via via. Il codice numero n (da 0) ha larghezza = lunghezza in bit di (256 + n), minimo 9:
   chi legge sa sempre quanti bit leggere senza che sia scritto da nessuna parte.
   zEnc restituisce null se non può comprimere (testo troppo lungo); zDec restituisce null per qualunque testo che non sia un risultato di zEnc
   (mai un'eccezione, mai un ciclo infinito: la lunghezza dell'uscita ha un tetto). Chi usa zEnc deve comunque riverificare con zDec (lo fa 02a-archivio-base). */

export const ZMAXIN = 4e6;            // byte massimi del testo da comprimere o da ottenere
const ZOFF = 32, ZBITS = 15, ZBASE = 32768;
const zW = m => m < 512 ? 9 : 32 - Math.clz32(m);   // larghezza in bit del codice con valore massimo m

export function zEnc(s) {
  const b = new TextEncoder().encode(String(s)), N = b.length;
  if (N > ZMAXIN) return null;
  const out = []; let acc = 0, nb = 0, n = 0, w = 9, lim = 512;   // acc = i nb bit (meno di 15) non ancora scritti · w = larghezza del prossimo codice, cresce quando 256 + n arriva a lim
  const emit = c => {
    while (256 + n >= lim) { w++; lim *= 2; }
    n++; let k = w;
    while (nb + k >= ZBITS) { const t = ZBITS - nb; k -= t; out.push(ZOFF + ((acc << t) | (c >>> k))); c &= (1 << k) - 1; acc = 0; nb = 0; }
    acc = (acc << k) | c; nb += k;
  };
  // dizionario: tabella a indirizzamento aperto (K = frase + byte + 1, 0 = libera; V = codice), sempre piena al massimo a metà: 3-4 volte più veloce di una Map, stesso risultato
  let bits = 10; while ((1 << bits) < N * 2) bits++;
  const M = (1 << bits) - 1, K = new Int32Array(M + 1), V = new Int32Array(M + 1); let next = 257;
  if (N) {
    let p = b[0];
    for (let k = 1; k < N; k++) {
      const c = b[k], key = p * 256 + c + 1;
      let h = (key ^ (key >>> 7) ^ (p << 4)) & M;
      while (K[h] !== 0 && K[h] !== key) h = (h + 1) & M;
      if (K[h] === key) p = V[h]; else { emit(p); K[h] = key; V[h] = next++; p = c; }
    }
    emit(p);
  }
  emit(256);
  if (nb > 0) out.push(ZOFF + (acc << (ZBITS - nb)));
  let r = ''; for (let i = 0; i < out.length; i += 8192) r += String.fromCharCode.apply(null, out.slice(i, i + 8192));
  return r;
}

export function zDec(z) {
  try {
    if (typeof z !== 'string') return null;
    const N = z.length; let pos = 0, acc = 0, nb = 0, n = 0;
    const get = w => {
      while (nb < w) { if (pos >= N) return -1; const c = z.charCodeAt(pos++) - ZOFF; if (c < 0 || c >= ZBASE) return -2; acc = acc * ZBASE + c; nb += ZBITS; }
      nb -= w; const p = 2 ** nb, v = Math.floor(acc / p); acc -= v * p; return v;
    };
    let out = new Uint8Array(1 << 12), len = 0;
    const ensure = m => { if (m > ZMAXIN) throw new Error('troppo lungo'); if (m > out.length) { let c = out.length; while (c < m) c *= 2; const o = new Uint8Array(c); o.set(out.subarray(0, len)); out = o; } };
    const starts = [], lens = []; let prevS = -1, prevL = 0;
    for (;;) {
      const code = get(zW(256 + n)); n++;
      if (code < 0) return null;
      if (code === 256) break;
      let s, l;
      if (code < 256) { ensure(len + 1); out[len] = code; s = len; l = 1; len++; }
      else {
        const idx = code - 257;
        if (idx < starts.length) { const s0 = starts[idx]; l = lens[idx]; ensure(len + l); out.copyWithin(len, s0, s0 + l); s = len; len += l; }
        else if (idx === starts.length && prevS >= 0) { l = prevL + 1; ensure(len + l); out.copyWithin(len, prevS, prevS + prevL); out[len + prevL] = out[prevS]; s = len; len += l; }   // frase appena creata (un caso classico dell'LZW)
        else return null;
      }
      if (prevS >= 0) { starts.push(prevS); lens.push(prevL + 1); }   // nuova frase = la precedente + il primo byte di questa: sta di fila nell'uscita
      prevS = s; prevL = l;
    }
    return new TextDecoder().decode(out.subarray(0, len));
  } catch (e) { return null; }
}
