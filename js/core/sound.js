// The one sound manager. Every sound in HammadOS is synthesized here or played
// through a channel created here, so tray volume and mute always apply.
import { settings } from './settings.js';

let ctx = null;
let master = null;
let unlocked = false;
let pending = null; // a system sound asked for before the first interaction
const lastPlayed = new Map();
const channels = new Set();

const level = () => (settings.get('muted') ? 0 : settings.get('volume') ** 1.7);

function ensure() {
  if (ctx) return ctx;
  const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Ctx) return null;
  try {
    ctx = new Ctx();
    master = ctx.createGain();
    master.gain.value = level();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -8;
    limiter.ratio.value = 8;
    master.connect(limiter).connect(ctx.destination);
  } catch { ctx = null; }
  return ctx;
}

function applyLevel() { if (ctx) master.gain.setTargetAtTime(level(), ctx.currentTime, 0.015); }
settings.on('volume', applyLevel);
settings.on('muted', applyLevel);

function unlock() {
  const c = ensure();
  if (!c) return;
  if (c.state !== 'running') c.resume?.().catch(() => {});
  if (unlocked) return;
  unlocked = true;
  if (pending && performance.now() - pending.at < 6000) play(pending.name);
  pending = null;
}
for (const type of ['pointerdown', 'pointerup', 'keydown', 'touchend']) globalThis.addEventListener?.(type, unlock, { capture: true, passive: true });

// ---- Building blocks ----
function tone(out, { f, to = f, t = 0, d = 0.3, a = 0.006, v = 0.2, type = 'sine', cut = 0, pan = 0 }) {
  const at = ctx.currentTime + 0.01 + t;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f, at);
  if (to !== f) osc.frequency.exponentialRampToValueAtTime(to, at + d);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(v, at + a);
  g.gain.exponentialRampToValueAtTime(0.0001, at + d);
  let node = osc.connect(g);
  if (cut) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cut; node = node.connect(lp); }
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; node = node.connect(p); }
  node.connect(out);
  osc.start(at);
  osc.stop(at + d + 0.03);
}
let noiseBuffer = null;
function noise(out, { t = 0, d = 0.1, v = 0.2, f = 1200, to = f, q = 1, type = 'bandpass', a = 0.004 }) {
  if (!noiseBuffer) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const at = ctx.currentTime + 0.01 + t;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = type;
  bp.Q.value = q;
  bp.frequency.setValueAtTime(f, at);
  if (to !== f) bp.frequency.exponentialRampToValueAtTime(to, at + d);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(v, at + a);
  g.gain.exponentialRampToValueAtTime(0.0001, at + d);
  src.connect(bp).connect(g).connect(out);
  src.start(at, Math.random() * 0.5);
  src.stop(at + d + 0.03);
}
/** Warm bell: a sine with two quiet partials. */
const bell = (o, f, t, d, v, pan = 0) => {
  tone(o, { f, t, d, v, pan });
  tone(o, { f: f * 2, t, d: d * 0.6, v: v * 0.3, pan });
  tone(o, { f: f * 3.01, t, d: d * 0.25, v: v * 0.12, pan });
};
const pad = (o, freqs, t, d, v) => freqs.forEach((f, i) => tone(o, { f, t, d, a: d * 0.35, v, type: 'triangle', cut: 1400, pan: (i % 2 ? 0.4 : -0.4) }));

// ---- System sounds. D major with an added sixth is the HammadOS colour. ----
const SOUNDS = {
  startup: (o) => { pad(o, [146.8, 220, 277.2, 370], 0, 3.2, 0.07); [587.3, 740, 987.8, 880, 1174.7].forEach((f, i) => bell(o, f, 0.25 + i * 0.24, 1.7, 0.13, (i - 2) * 0.25)); },
  shutdown: (o) => { pad(o, [146.8, 185, 246.9], 0, 2.2, 0.07); [880, 740, 587.3, 440].forEach((f, i) => bell(o, f, i * 0.22, 1.2, 0.12, (1.5 - i) * 0.25)); },
  logon: (o) => { [440, 587.3, 740, 1108.7].forEach((f, i) => bell(o, f, i * 0.1, 0.95, 0.13)); pad(o, [220, 293.7], 0, 1.2, 0.05); },
  logoff: (o) => { [1108.7, 740, 587.3].forEach((f, i) => bell(o, f, i * 0.12, 0.8, 0.12)); },
  error: (o) => { tone(o, { f: 196, d: 0.42, v: 0.24, type: 'triangle' }); tone(o, { f: 207.7, d: 0.42, v: 0.18, type: 'triangle' }); tone(o, { f: 98, t: 0.02, d: 0.5, v: 0.2 }); },
  warning: (o) => { bell(o, 622.3, 0, 0.35, 0.17); bell(o, 466.2, 0.15, 0.5, 0.17); },
  question: (o) => { bell(o, 587.3, 0, 0.3, 0.14); bell(o, 880, 0.11, 0.45, 0.14); },
  notify: (o) => { bell(o, 987.8, 0, 0.35, 0.12); bell(o, 1318.5, 0.09, 0.55, 0.12); },
  click: (o) => { noise(o, { d: 0.025, v: 0.16, f: 2600, q: 1.5 }); tone(o, { f: 900, to: 420, d: 0.03, v: 0.05 }); },
  minimize: (o) => { tone(o, { f: 720, to: 240, d: 0.17, v: 0.1 }); noise(o, { d: 0.17, v: 0.05, f: 2200, to: 500 }); },
  restore: (o) => { tone(o, { f: 260, to: 760, d: 0.17, v: 0.1 }); noise(o, { d: 0.17, v: 0.05, f: 500, to: 2400 }); },
  recycle: (o) => { [0, 0.06, 0.13, 0.19, 0.28].forEach((t, i) => noise(o, { t, d: 0.09, v: 0.24 - i * 0.03, f: 1500 + (i % 2) * 1900, q: 0.8 })); tone(o, { f: 180, to: 90, t: 0.3, d: 0.16, v: 0.13 }); },
  camera: (o) => { noise(o, { d: 0.03, v: 0.3, f: 3200, q: 0.8 }); noise(o, { t: 0.07, d: 0.045, v: 0.22, f: 1900, q: 0.8 }); },
  crash: (o) => { noise(o, { d: 0.7, v: 0.3, f: 900, to: 70, type: 'lowpass' }); tone(o, { f: 130, to: 38, d: 0.9, v: 0.3, type: 'sawtooth', cut: 500 }); },
  card: (o) => noise(o, { d: 0.045, v: 0.14, f: 2700, to: 1500, q: 0.7 }),
  boom: (o) => { noise(o, { d: 0.5, v: 0.34, f: 700, to: 60, type: 'lowpass' }); tone(o, { f: 110, to: 34, d: 0.45, v: 0.34 }); },
  win: (o) => [587.3, 740, 880, 1174.7, 1480].forEach((f, i) => bell(o, f, i * 0.1, 0.7, 0.13)),
};
export const SOUND_NAMES = Object.keys(SOUNDS);

export function play(name) {
  if (!SOUNDS[name]) throw new Error(`Unknown sound: ${name}`);
  if (!unlocked) { pending = { name, at: performance.now() }; return false; }
  if (!ensure() || level() === 0) return false;
  const now = performance.now();
  if (now - (lastPlayed.get(name) ?? -1e9) < 45) return false; // overlapping repeats add noise, not information
  lastPlayed.set(name, now);
  if (ctx.state !== 'running') ctx.resume?.().catch(() => {});
  try { SOUNDS[name](master); } catch { return false; }
  return true;
}

/**
 * A private mixer channel for an app. It dies with the app's scope, so nothing
 * keeps sounding after its window closes.
 */
export function channel(scope, gain = 1) {
  const c = ensure();
  if (!c) return null;
  const node = c.createGain();
  node.gain.value = gain;
  node.connect(master);
  const ch = {
    ctx: c, node,
    tone: (o) => tone(node, o),
    noise: (o) => noise(node, o),
    bell: (f, t, d, v, pan) => bell(node, f, t, d, v, pan),
    fade(to, secs = 0.03) { node.gain.cancelScheduledValues(c.currentTime); node.gain.setTargetAtTime(to, c.currentTime, secs); },
  };
  channels.add(ch);
  scope.add(() => { channels.delete(ch); node.disconnect(); });
  return ch;
}

export const soundState = () => ({ available: !!(globalThis.AudioContext || globalThis.webkitAudioContext), unlocked, state: ctx?.state ?? 'none', channels: channels.size, level: level() });
