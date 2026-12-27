// What Analog Recorder knows about sound: where one track ends and the next begins,
// and how to take off clicks, hiss and quietness. Plain numbers in and out, no DOM.
const clamp = (v) => Math.max(-1, Math.min(1, v));

/** How loud each twentieth of a second is. */
export function levels(x, rate, step = 0.05) {
  const n = Math.max(1, Math.round(rate * step)), out = new Float32Array(Math.ceil(x.length / n));
  for (let i = 0; i < out.length; i++) { let sum = 0, c = 0; for (let j = i * n; j < Math.min(x.length, (i + 1) * n); j++) { sum += x[j] * x[j]; c++; } out[i] = Math.sqrt(sum / c); }
  return out;
}

/**
 * Tracks as [{ from, to }] in samples, split where it stays quiet for `gap` seconds.
 * Quiet is measured against the hiss that is there anyway. `sense` runs from 0 (few splits) to 1 (many).
 */
export function findTracks(x, rate, { gap = 1, sense = 0.5, shortest = 2 } = {}) {
  const step = 0.05, loud = levels(x, rate, step), order = Float32Array.from(loud).sort(), at = (p) => order[Math.floor((order.length - 1) * p)] || 0, floor = at(0.03), top = at(0.9);
  if (!x.length || top < 0.003) return [];
  const line = Math.max(floor * 1.5, floor + (top - floor) * (0.02 + 0.16 * sense)), n = Math.round(rate * step), out = []; let open = -1, still = 0;
  const shut = (end) => { if (end - open >= shortest / step) out.push({ from: Math.max(0, open - 1) * n, to: Math.min(x.length, (end + 2) * n) }); open = -1; };
  loud.forEach((v, i) => { if (v > line) { if (open < 0) open = i; still = 0; } else if (open >= 0 && ++still >= gap / step) shut(i - still); });
  if (open >= 0) shut(loud.length - 1 - still);
  return out;
}

/** A click is a jump that the sound around it does not make. The gap is bridged with a straight line. */
export function removeClicks(x, rate) {
  const out = Float32Array.from(x), wide = Math.max(2, Math.round(rate * 0.0012)), look = Math.round(rate * 0.006); let count = 0, sum = 0;
  const jump = (i) => Math.abs(x[i] - x[i - 1]); for (let i = 1; i <= Math.min(look, x.length - 1); i++) sum += jump(i);
  for (let i = look + 1; i < x.length; i++) {
    const usual = sum / look, j = jump(i);
    if (j > 0.12 && j > usual * 7) { const a = i - 1, b = Math.min(x.length - 1, i + wide); for (let k = a + 1; k < b; k++) out[k] = out[a] + ((x[b] - out[a]) * (k - a)) / (b - a); count++; for (let k = i; k < b; k++) sum += usual - jump(k - look); i = b - 1; continue; }
    sum += j - jump(i - look);
  }
  return { out, count };
}

/** Turns the sound down wherever only hiss is left, gently, so that music does not pump. */
export function reduceHiss(x, rate) {
  const step = 0.02, loud = levels(x, rate, step), order = Float32Array.from(loud).sort(), floor = order[Math.floor(order.length * 0.05)] || 0, n = Math.round(rate * step), out = new Float32Array(x.length); let gain = 1;
  for (let i = 0; i < loud.length; i++) { const over = floor ? loud[i] / floor : 9, want = Math.max(0.12, Math.min(1, (over - 1.2) / 2.5)), was = gain; gain += (want - gain) * (want > gain ? 0.8 : 0.25); for (let j = 0; j < n && i * n + j < x.length; j++) out[i * n + j] = x[i * n + j] * (was + ((gain - was) * j) / n); }
  return out;
}

/** Makes the loudest moment nearly as loud as a file can be. Silence stays silence. */
export function level(x, peak = 0.92) { let top = 0; for (const v of x) top = Math.max(top, Math.abs(v)); if (top < 0.005) return Float32Array.from(x); const k = Math.min(12, peak / top); return x.map((v) => clamp(v * k)); }

export function clean(x, rate, { clicks, hiss, even }) { let y = x, count = 0; if (clicks) ({ out: y, count } = removeClicks(y, rate)); if (hiss) y = reduceHiss(y, rate); if (even) y = level(y); return { samples: y, clicks: count }; }

export const splitTrack = (list, at, rate) => list.flatMap((t) => (at - t.from > rate && t.to - at > rate ? [{ ...t, to: at }, { from: at, to: t.to, name: '' }] : [t]));
export const joinTracks = (list, i) => (list[i + 1] ? [...list.slice(0, i), { ...list[i], to: list[i + 1].to }, ...list.slice(i + 2)] : list);
