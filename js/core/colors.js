// Color arithmetic for the Edit Colors box, on the scale Windows uses: hue 0 to 239, saturation and luminosity 0 to 240.
export const BASIC = ['ff8080 ffff80 80ff80 00ff80 80ffff 0080ff ff80c0 ff80ff', 'ff0000 ffff00 80ff00 00ff40 00ffff 0080c0 8080c0 ff00ff', '804040 ff8040 00ff00 008080 004080 8080ff 800040 ff0080', '800000 ff8000 008000 008040 0000ff 0000a0 800080 8000ff', '400000 804000 004000 004040 000080 000040 400040 400080', '000000 808000 808040 808080 408080 c0c0c0 400040 ffffff'].join(' ').split(' ').map((c) => `#${c}`);
export const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const toHex = (rgb) => `#${rgb.map((v) => Math.min(255, Math.max(0, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
export function toHsl([r, g, b]) {
  const [x, y, z] = [r / 255, g / 255, b / 255], max = Math.max(x, y, z), min = Math.min(x, y, z), d = max - min, l = (max + min) / 2;
  if (!d) return [160, 0, Math.round(l * 240)]; // Windows gives greys this hue
  const s = d / (l > 0.5 ? 2 - max - min : max + min), h = max === x ? (y - z) / d + (y < z ? 6 : 0) : max === y ? (z - x) / d + 2 : (x - y) / d + 4;
  return [Math.round(h * 40) % 240, Math.round(s * 240), Math.round(l * 240)];
}
export function fromHsl([h, s, l]) {
  const S = s / 240, L = l / 240, a = S * Math.min(L, 1 - L), f = (n) => { const k = (n + h / 20) % 12; return Math.round((L - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255); };
  return [f(0), f(8), f(4)];
}
