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
  const b = new TextEncoder().encode(String(s));
  if (b.length > ZMAXIN) return null;
  const out = []; let acc = 0, nb = 0, n = 0;
  const put = (code, w) => {
    acc = acc * 2 ** w + code; nb += w;
    while (nb >= ZBITS) { nb -= ZBITS; const p = 2 ** nb, v = Math.floor(acc / p); acc -= v * p; out.push(String.fromCharCode(ZOFF + v)); }
  };
  const emit = c => { put(c, zW(256 + n)); n++; };
  const d = new Map(); let next = 257;
  if (b.length) {
    let w = b[0];
    for (let k = 1; k < b.length; k++) {
      const c = b[k], key = w * 256 + c, v = d.get(key);
      if (v !== undefined) w = v; else { emit(w); d.set(key, next++); w = c; }
    }
    emit(w);
  }
  emit(256);
  if (nb > 0) out.push(String.fromCharCode(ZOFF + Math.floor(acc * 2 ** (ZBITS - nb))));
  return out.join('');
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
