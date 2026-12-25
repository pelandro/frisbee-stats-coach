
export const ZMAXIN = 4e6;
const ZOFF = 32, ZBITS = 15, ZBASE = 32768;
const zW = m => m < 512 ? 9 : 32 - Math.clz32(m);

export function zEnc(s) {
  const b = new TextEncoder().encode(String(s)), N = b.length;
  if (N > ZMAXIN) return null;
  const out = []; let acc = 0, nb = 0, n = 0, w = 9, lim = 512;
  const emit = c => {
    while (256 + n >= lim) { w++; lim *= 2; }
    n++; let k = w;
    while (nb + k >= ZBITS) { const t = ZBITS - nb; k -= t; out.push(ZOFF + ((acc << t) | (c >>> k))); c &= (1 << k) - 1; acc = 0; nb = 0; }
    acc = (acc << k) | c; nb += k;
  };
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
        else if (idx === starts.length && prevS >= 0) { l = prevL + 1; ensure(len + l); out.copyWithin(len, prevS, prevS + prevL); out[len + prevL] = out[prevS]; s = len; len += l; }
        else return null;
      }
      if (prevS >= 0) { starts.push(prevS); lens.push(prevL + 1); }
      prevS = s; prevL = l;
    }
    return new TextDecoder().decode(out.subarray(0, len));
  } catch (e) { return null; }
}
