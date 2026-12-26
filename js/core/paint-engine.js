// Pixel work for Paint, on plain ImageData-like objects so it can be unit tested.
export function hexToRgb(hex) { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
export const rgbToHex = (r, g, b) => `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;

/** Scanline flood fill. Returns the number of pixels changed. */
export function floodFill(img, x, y, [r, g, b], tolerance = 24) {
  const { width: w, height: h, data: d } = img;
  x = Math.floor(x); y = Math.floor(y);
  if (x < 0 || y < 0 || x >= w || y >= h) return 0;
  const s = (y * w + x) * 4, sr = d[s], sg = d[s + 1], sb = d[s + 2], sa = d[s + 3];
  if (sr === r && sg === g && sb === b && sa === 255) return 0;
  const seen = new Uint8Array(w * h);
  const match = (i) => !seen[i] && Math.abs(d[i * 4] - sr) <= tolerance && Math.abs(d[i * 4 + 1] - sg) <= tolerance && Math.abs(d[i * 4 + 2] - sb) <= tolerance && Math.abs(d[i * 4 + 3] - sa) <= tolerance;
  const stack = [x, y];
  let n = 0;
  while (stack.length) {
    const cy = stack.pop(); let cx = stack.pop();
    let i = cy * w + cx;
    while (cx >= 0 && match(i)) { cx--; i--; }
    cx++; i++;
    let up = false, down = false;
    while (cx < w && match(i)) {
      seen[i] = 1; n++;
      const p = i * 4; d[p] = r; d[p + 1] = g; d[p + 2] = b; d[p + 3] = 255;
      if (cy > 0) { const m = match(i - w); if (m && !up) stack.push(cx, cy - 1); up = m; }
      if (cy < h - 1) { const m = match(i + w); if (m && !down) stack.push(cx, cy + 1); down = m; }
      cx++; i++;
    }
  }
  return n;
}

const RAD = Math.PI / 180;
/** The size of a picture after it is stretched (percent) and then skewed (degrees). */
export function skewed(w, h, { across = 100, down = 100, right = 0, fall = 0 } = {}) {
  const sw = Math.max(1, Math.round(w * across / 100)), sh = Math.max(1, Math.round(h * down / 100)), x = Math.tan(right * RAD) * sh, tall = sh + Math.abs(Math.tan(fall * RAD)) * (sw + Math.abs(x));
  return { w: Math.max(1, Math.round(sw + Math.abs(x))), h: Math.max(1, Math.round(tall)), sw, sh };
}
/** Pixels to and from the units in Attributes, at 96 dots an inch. */
export const UNITS = { inches: 96, cm: 96 / 2.54, pixels: 1 };
export const toUnit = (px, unit) => (unit === 'pixels' ? px : Math.round(px / UNITS[unit] * 100) / 100);
export const fromUnit = (n, unit) => Math.round(n * UNITS[unit]);
/** Turns every pixel black or white. */
export function blackAndWhite({ data }) { for (let i = 0; i < data.length; i += 4) { const v = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114 > 127 ? 255 : 0; data[i] = data[i + 1] = data[i + 2] = v; } }
/** Makes one color see-through, for selections that are not opaque. */
export function dropColor({ data }, [r, g, b]) { for (let i = 0; i < data.length; i += 4) if (data[i] === r && data[i + 1] === g && data[i + 2] === b) data[i + 3] = 0; }
/** A 24-bit Bitmap file. */
export function encodeBmp({ width, height, data }) {
  const row = Math.ceil(width * 3 / 4) * 4, size = 54 + row * height, out = new Uint8Array(size), v = new DataView(out.buffer);
  out.set([66, 77]); v.setUint32(2, size, true); v.setUint32(10, 54, true); v.setUint32(14, 40, true); v.setInt32(18, width, true); v.setInt32(22, height, true); v.setUint16(26, 1, true); v.setUint16(28, 24, true); v.setUint32(34, row * height, true); v.setInt32(38, 3780, true); v.setInt32(42, 3780, true);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const i = (y * width + x) * 4, o = 54 + (height - 1 - y) * row + x * 3; out[o] = data[i + 2]; out[o + 1] = data[i + 1]; out[o + 2] = data[i]; }
  return out;
}
