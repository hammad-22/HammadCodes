// Original Windows music, written as data. Each track is a list of timed notes
// that Windows Media Player hands to the sound manager a moment before they sound.
import { TRACKS } from './vfs-seed.js';

const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const seeded = (n) => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 2 ** 32; };

export function build({ bpm, bars, chords, lead, feel, seed }) {
  const beat = 60 / bpm, bar = beat * 4, ev = [], rnd = seeded(seed);
  const add = (t, fn, o) => ev.push({ t: Math.max(0, t), fn, ...o });
  const swing = (b) => (feel === 'lofi' && (b * 2) % 2 === 1 ? beat * 0.09 : 0);
  for (let b = 0; b < bars; b++) {
    const t = b * bar, ch = chords[b % chords.length], intro = b < 4, outro = b >= bars - 4, breakdown = b >= bars / 2 && b < bars / 2 + 4;
    // Pads
    ch.slice(1).forEach((m, i) => add(t, 'tone', { f: hz(m), d: bar * 1.080, a: bar * 0.22, v: 0.034, type: feel === 'drive' ? 'sawtooth' : 'triangle', cut: feel === 'drive' ? 900 : 1500, pan: i % 2 ? 0.45 : -0.45 }));
    // Bass
    if (!intro) for (const s of feel === 'drive' ? [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5] : feel === 'lofi' ? [0, 1.5, 2.5] : [0, 2]) add(t + s * beat, 'tone', { f: hz(ch[0]), d: beat * (feel === 'drive' ? 0.42 : 1.300), v: 0.15, type: feel === 'drive' ? 'sawtooth' : 'sine', cut: 420 });
    // Drums
    if (!intro && !outro && !breakdown) {
      for (const s of feel === 'drive' ? [0, 1, 2, 3] : [0, 2.5]) { add(t + s * beat, 'tone', { f: 125, to: 42, d: 0.26, v: 0.32 }); }
      for (const s of [1, 3]) add(t + s * beat, 'noise', { f: 1900, d: 0.15, v: feel === 'soft' ? 0.05 : 0.13, q: 0.6 });
      for (let s = 0; s < 4; s += 0.5) add(t + s * beat + swing(s), 'noise', { f: 8200, d: 0.045, v: 0.035 + (s % 1 ? 0.02 : 0), q: 0.9 });
    }
    // Arpeggio
    const step = feel === 'drive' ? 0.25 : 0.5;
    if (b >= 2 && !outro) for (let s = 0, k = 0; s < 4; s += step, k++) { if (feel === 'lofi' && rnd() < 0.42) continue; const m = ch[1 + (k * (feel === 'drive' ? 1 : 2)) % (ch.length - 1)] + (k % 4 === 3 ? 12 : 0) + 12; add(t + s * beat + swing(s), 'bell', { f: hz(m), d: feel === 'soft' ? 1.300 : 0.5, v: 0.036, pan: (k % 4 - 1.5) * 0.3 }); }
    // Lead
    if (b >= 8 && !outro) for (const [s, m, d] of lead[b % lead.length]) add(t + s * beat + swing(s), feel === 'drive' ? 'tone' : 'bell', { f: hz(m), d: d * beat * 1.200, v: 0.075, a: 0.02, type: 'square', cut: 1900, pan: 0.05 });
  }
  const last = chords[0], end = bars * bar;
  last.forEach((m, i) => add(end + i * 0.05, 'bell', { f: hz(m + (i ? 12 : 0)), d: 3, v: 0.07, pan: (i - 2) * 0.2 }));
  return { events: ev.sort((a, b) => a.t - b.t), duration: end + 3.500, bpm };
}

const SCORES = {
  'golden-hour': { bpm: 92, bars: 40, feel: 'soft', seed: 11,
    chords: [[38, 62, 66, 69, 73], [43, 62, 66, 71, 74], [47, 62, 66, 69, 74], [45, 61, 64, 69, 71]],
    lead: [[[0, 81, 1.5], [1.5, 78, 0.5], [2, 76, 1], [3, 74, 1]], [[0, 78, 2], [2.5, 76, 0.5], [3, 74, 1]], [[0, 73, 1], [1, 74, 1], [2, 78, 2]], [[0, 76, 3]]] },
  'contact-sheet': { bpm: 76, bars: 32, feel: 'lofi', seed: 29,
    chords: [[41, 60, 64, 67, 69], [40, 59, 62, 67, 71], [38, 60, 65, 69, 72], [43, 59, 65, 69, 74]],
    lead: [[[0.5, 76, 1], [2, 79, 0.5], [2.5, 76, 1]], [[1, 74, 0.5], [1.5, 71, 1.5]], [[0, 72, 0.5], [0.5, 74, 0.5], [1, 77, 2]], [[1.5, 74, 1], [3, 71, 1]]] },
  'night-exposure': { bpm: 112, bars: 48, feel: 'drive', seed: 47,
    chords: [[33, 57, 60, 64, 71], [29, 57, 60, 65, 69], [36, 55, 60, 64, 67], [31, 55, 59, 62, 69]],
    lead: [[[0, 76, 1.5], [1.5, 72, 0.5], [2, 71, 1], [3, 69, 1]], [[0, 72, 3]], [[0, 79, 1.5], [1.5, 76, 0.5], [2, 74, 2]], [[0, 74, 1], [1, 71, 1], [2, 67, 1.5]]] },
};
const cache = new Map();
/** { id, title, events, duration } or null. */
export function track(id) {
  const meta = TRACKS.find((t) => t.id === id);
  if (!meta) return null;
  if (!cache.has(id)) cache.set(id, { ...meta, ...build(SCORES[id]) });
  return cache.get(id);
}
/** Plays a track through a channel until its scope ends, from any point. */
export function playTrack(ch, scope, tr, from = 0, ended = () => {}) {
  const t0 = ch.ctx.currentTime;
  let i = tr.events.findIndex((e) => e.t >= from - 0.02);
  if (i < 0) i = tr.events.length;
  const feed = () => {
    const t = ch.ctx.currentTime - t0 + from;
    for (; i < tr.events.length && tr.events[i].t < t + 1.500; i++) { // far enough ahead for throttled background tabs
      const e = tr.events[i], dt = Math.max(0, e.t - t);
      if (e.fn === 'bell') ch.bell(e.f, dt, e.d, e.v, e.pan); else ch[e.fn]({ ...e, t: dt });
    }
    if (t >= tr.duration) ended();
  };
  scope.interval(feed, 250);
  feed();
}
