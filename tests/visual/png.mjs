// Decodificatore PNG minimale (8 bit, RGB/RGBA, non interlacciato) e confronto per pixel. Nessuna dipendenza.
import zlib from 'node:zlib';

export function decodePng(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('non è un PNG');
  let p = 8, w = 0, h = 0, depth = 0, ctype = 0; const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); depth = d[8]; ctype = d[9]; if (d[12]) throw new Error('PNG interlacciato non supportato'); }
    else if (type === 'IDAT') idat.push(d);
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  if (depth !== 8 || (ctype !== 2 && ctype !== 6)) throw new Error('formato PNG non supportato');
  const bpp = ctype === 6 ? 4 : 3, stride = w * bpp, raw = zlib.inflateSync(Buffer.concat(idat)), out = Buffer.alloc(w * h * 4, 255);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const ft = raw[y * (stride + 1)], line = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? line[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      let v = line[i];
      if (ft === 1) v += a; else if (ft === 2) v += b; else if (ft === 3) v += (a + b) >> 1;
      else if (ft === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c); }
      line[i] = v & 255;
    }
    for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; out[o] = line[x * bpp]; out[o + 1] = line[x * bpp + 1]; out[o + 2] = line[x * bpp + 2]; if (bpp === 4) out[o + 3] = line[x * bpp + 3]; }
    prev = line;
  }
  return { width: w, height: h, data: out };
}

// Conta i pixel che differiscono "visibilmente" (scarto massimo di canale > soglia).
// mask = [x0, y0, x1, y1]: zona da NON confrontare (serve alle foto a pagina intera, dove la barra di vetro, fissa in basso nella prima schermata, a ogni esecuzione si disegna con piccole differenze ai bordi)
export function diffPng(bufA, bufB, threshold = 3, mask = null) {
  const A = decodePng(bufA), B = decodePng(bufB);
  if (A.width !== B.width || A.height !== B.height) return { sameSize: false, visible: Infinity, any: Infinity, max: 255, pixels: A.width * A.height };
  let any = 0, visible = 0, max = 0;
  for (let i = 0; i < A.data.length; i += 4) {
    if (mask) { const p = i >> 2, x = p % A.width, y = (p / A.width) | 0; if (x >= mask[0] && x < mask[2] && y >= mask[1] && y < mask[3]) continue; }
    const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]));
    if (d) { any++; if (d > max) max = d; if (d > threshold) visible++; }
  }
  return { sameSize: true, any, visible, max, pixels: A.width * A.height };
}
