// Plain .wav files: one channel, 8 or 16 bits. No DOM.
export function encodeWav(samples, rate, bits = 8) {
  const size = samples.length * (bits / 8), b = new Uint8Array(44 + size + (size % 2)), v = new DataView(b.buffer), put = (at, t) => [...t].forEach((c, i) => { b[at + i] = c.charCodeAt(0); });
  put(0, 'RIFF'); v.setUint32(4, b.length - 8, true); put(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * (bits / 8), true); v.setUint16(32, bits / 8, true); v.setUint16(34, bits, true); put(36, 'data'); v.setUint32(40, size, true);
  for (let i = 0; i < samples.length; i++) { const x = Math.max(-1, Math.min(1, samples[i])); if (bits === 8) b[44 + i] = Math.round(x * 127 + 128); else v.setInt16(44 + i * 2, Math.round(x * 32767), true); }
  return b;
}
export function toBase64(bytes) { let t = ''; for (let i = 0; i < bytes.length; i += 8192) t += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(t); }
export const fromBase64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
/** Simple resampling with averaging, so a microphone's rate can be brought down to a small file. */
export function resample(input, from, to) {
  if (from === to) return Float32Array.from(input);
  const n = Math.floor(input.length * to / from), out = new Float32Array(n), k = from / to;
  for (let i = 0; i < n; i++) { const a = i * k, b = Math.min(input.length, Math.max(a + 1, a + k)); let sum = 0, c = 0; for (let j = Math.floor(a); j < b; j++) { sum += input[j]; c++; } out[i] = c ? sum / c : 0; }
  return out;
}
/** `add` put into `x` at `at`, and `add` laid over `x` from `at` on. */
export function insertAt(x, add, at) { const o = new Float32Array(x.length + add.length); o.set(x.subarray(0, at)); o.set(add, at); o.set(x.subarray(at), at + add.length); return o; }
export function mixAt(x, add, at) { const o = new Float32Array(Math.max(x.length, at + add.length)); o.set(x); for (let i = 0; i < add.length; i++) o[at + i] = Math.max(-1, Math.min(1, o[at + i] + add[i])); return o; }
export const EFFECTS = {
  louder: (x) => x.map((v) => Math.max(-1, Math.min(1, v * 1.25))), softer: (x) => x.map((v) => v * 0.8), reverse: (x) => Float32Array.from(x).reverse(),
  faster: (x) => resample(x, 2, 1), slower: (x) => { const o = new Float32Array(x.length * 2); for (let i = 0; i < x.length; i++) { o[i * 2] = x[i]; o[i * 2 + 1] = (x[i] + (x[i + 1] ?? x[i])) / 2; } return o; },
  echo: (x, rate) => { const d = Math.round(rate * 0.18), o = Float32Array.from(x); for (let i = d; i < o.length; i++) o[i] = Math.max(-1, Math.min(1, o[i] + o[i - d] * 0.45)); return o; },
};
