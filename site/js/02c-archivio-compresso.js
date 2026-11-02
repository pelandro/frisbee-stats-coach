
export const ZMAXIN = 4e6;
const ZOFF = 32, ZBITS = 15, ZBASE = 32768;
const zW = m => m < 512 ? 9 : 32 - Math.clz32(m);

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
        else if (idx === starts.length && prevS >= 0) { l = prevL + 1; ensure(len + l); out.copyWithin(len, prevS, prevS + prevL); out[len + prevL] = out[prevS]; s = len; len += l; }
        else return null;
      }
      if (prevS >= 0) { starts.push(prevS); lens.push(prevL + 1); }
      prevS = s; prevL = l;
    }
    return new TextDecoder().decode(out.subarray(0, len));
  } catch (e) { return null; }
}
