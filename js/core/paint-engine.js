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
