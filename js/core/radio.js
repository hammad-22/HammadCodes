// Radio for Windows Media Player: stations whose songs are written while they play, so nothing comes over the network.
import { build } from './tracks.js';

const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10], PENTA = [0, 2, 4, 7, 9];
export const STATIONS = [
  { id: 'golden', name: 'Golden Hour FM', about: 'Slow and warm', feel: 'soft', bpm: [78, 96], scale: MAJOR, roads: [[0, 4, 5, 3], [0, 5, 3, 4], [3, 4, 2, 5], [0, 2, 3, 4]] },
  { id: 'contact', name: 'Contact Sheet Radio', about: 'Quiet beats to work to', feel: 'lofi', bpm: [68, 82], scale: MAJOR, roads: [[1, 4, 0, 5], [3, 2, 1, 4], [5, 1, 4, 0], [3, 4, 2, 5]] },
  { id: 'night', name: 'Night Exposure', about: 'Electronic, after dark', feel: 'drive', bpm: [106, 124], scale: MINOR, roads: [[0, 5, 2, 6], [0, 3, 5, 4], [0, 6, 5, 6], [0, 2, 6, 3]] },
];
const FIRST = ['Slow', 'Blue', 'Silver', 'Double', 'Soft', 'Long', 'Quiet', 'Amber', 'Wide', 'Second', 'Paper', 'Early'], LAST = ['Shutter', 'Filter', 'Halide', 'Focus', 'Exposure', 'Frame', 'Aperture', 'Negative', 'Lens', 'Light', 'Print', 'Reel'];
const rng = (n) => () => { n = (n + 0x6d2b79f5) >>> 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };

/** One song of a station. The same number always gives the same song. */
export function radioSong(id, n) {
  const st = STATIONS.find((s) => s.id === id); if (!st) return null;
  const r = rng(n * 7919 + STATIONS.indexOf(st) * 104729 + 17), pick = (l) => l[Math.floor(r() * l.length)], root = 48 + Math.floor(r() * 12) - 5;
  const tone = (deg) => root + st.scale[((deg % 7) + 7) % 7] + 12 * Math.floor(deg / 7);
  const low = (m) => (m > 45 ? low(m - 12) : m), chords = pick(st.roads).map((d) => [low(tone(d)), tone(d), tone(d + 2), tone(d + 4), tone(d + (r() < 0.6 ? 6 : 8))]);
  // The tune walks up and down five notes, and lands on a note of the chord at the start of each bar.
  let at = 4 + Math.floor(r() * 3); const five = st.scale === MINOR ? [0, 3, 5, 7, 10] : PENTA, note = (k) => root + 12 + five[k % 5] + 12 * Math.floor(k / 5);
  const lead = Array.from({ length: 4 }, (_, b) => { const bar = []; let t = pick([0, 0, 0.5, 1]); while (t < 3.5) { const d = pick([0.5, 0.5, 1, 1, 1.5, 2]); let m = note(at); if (!bar.length) { const near = chords[b].slice(1).flatMap((c) => [c, c + 12]).sort((a, c) => Math.abs(a - m) - Math.abs(c - m)); [m] = near; } bar.push([t, m, Math.min(d, 4 - t)]); t += d + (r() < 0.3 ? 0.5 : 0); at = Math.min(8, Math.max(2, at + pick([-2, -1, -1, 1, 1, 2]))); } return bar; });
  return { id: `${id}-${n}`, title: `${pick(FIRST)} ${pick(LAST)}`, ...build({ bpm: Math.round(st.bpm[0] + r() * (st.bpm[1] - st.bpm[0])), bars: pick([24, 32, 40]), chords, lead, feel: st.feel, seed: n * 31 + 7 }) };
}
