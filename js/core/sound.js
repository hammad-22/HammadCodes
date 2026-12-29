// The one sound manager. Every sound in Windows is synthesized here or played
// through a channel created here, so tray volume and mute always apply.
import { settings } from './settings.js';
import { services } from './services.js';
import { Emitter } from './util.js';
import { userSounds } from './user-sounds.js';

let ctx = null;
let master = null, side = null, tones = null;
let unlocked = false;
let pending = null; // a system sound asked for before the first interaction
const lastPlayed = new Map();
const channels = new Set();

const level = () => (settings.get('muted') || !services.running('audio') ? 0 : settings.get('volume') ** 1.7);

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
    side = ctx.createStereoPanner?.() || null; if (side) side.pan.value = settings.get('balance');
    // Bass and Treble. At 0 dB the two filters change nothing.
    tones = [['lowshelf', 200, 'bass'], ['highshelf', 4000, 'treble']].map(([type, hz, key]) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.gain.value = settings.get('tone')[key] * 12; return [f, key]; });
    tones.reduce((n, [f]) => n.connect(f), side ? master.connect(side) : master).connect(limiter).connect(ctx.destination);
    speaker();
  } catch { ctx = null; }
  return ctx;
}

/** Sends everything to the speakers chosen in Sounds and Audio Devices, or to the computer's own when those are gone. */
function speaker() { const id = settings.get('speakerId'); if (ctx?.setSinkId && id !== (ctx.sinkId || '')) ctx.setSinkId(id).catch(() => id && ctx.setSinkId('').catch(() => {})); }
settings.on('speakerId', speaker);

function applyLevel() { if (ctx) master.gain.setTargetAtTime(level(), ctx.currentTime, 0.015); }

// Volume Control's lines. Everything reaches the master through one of these.
export const LINES = [['events', 'Windows Sounds'], ['music', 'Music'], ['games', 'Games']];
const buses = new Map();
const line = (id) => ({ v: 1, b: 0, m: false, ...settings.get('mixer')[id] });
function bus(id) {
  if (!buses.has(id)) { const g = ctx.createGain(), p = ctx.createStereoPanner?.(); if (p) g.connect(p).connect(master); else g.connect(master); buses.set(id, { g, p }); applyLines(0); }
  return buses.get(id).g;
}
function applyLines(ease = 0.015) { for (const [id, { g, p }] of buses) { const l = line(id), v = l.m ? 0 : l.v ** 1.7; if (ease) { g.gain.setTargetAtTime(v, ctx.currentTime, ease); p?.pan.setTargetAtTime(l.b, ctx.currentTime, ease); } else { g.gain.value = v; if (p) p.pan.value = l.b; } } }
settings.on('mixer', () => applyLines());
settings.on('balance', () => side?.pan.setTargetAtTime(settings.get('balance'), ctx.currentTime, 0.015));
settings.on('tone', () => tones?.forEach(([f, key]) => f.gain.setTargetAtTime(settings.get('tone')[key] * 12, ctx.currentTime, 0.015)));
settings.on('volume', applyLevel);
settings.on('muted', applyLevel);
services.on('audio', applyLevel);

function unlock(e) {
  if (e?.isTrusted === false && !navigator.userActivation?.hasBeenActive) return; // a key pressed by a game controller does not let a page make sound
  const c = ensure();
  if (!c) return;
  if (c.state !== 'running') c.resume?.().catch(() => {});
  if (unlocked) return;
  unlocked = true;
  const p = pending;
  pending = null;
  if (p && performance.now() - p.at < 6000) play(p.name);
}
for (const type of ['pointerdown', 'pointerup', 'keydown', 'touchend']) globalThis.addEventListener?.(type, unlock, { capture: true, passive: true });

// ---- Building blocks ----
function tone(out, { f, to = f, t = 0, d = 0.3, a = 0.006, v = 0.2, type = 'sine', cut = 0, pan = 0 }) {
  const ctx = out.context, at = ctx.currentTime + 0.01 + t;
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
  const ctx = out.context;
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
/** Electric piano: a round body with a soft metallic attack that dies first. */
const keys = (o, f, t, d, v, pan = 0) => {
  tone(o, { f, t, d, v, a: 0.004, pan });
  tone(o, { f: f * 1.003, t, d: d * 0.8, v: v * 0.4, a: 0.006, type: 'triangle', cut: 1800, pan: -pan });
  tone(o, { f: f * 4, t, d: d * 0.16, v: v * 0.16, a: 0.002, pan });
  tone(o, { f: f * 7, t, d: 0.07, v: v * 0.06, a: 0.001, pan });
};
/** Slow strings: two detuned voices a note, spread across the room. */
const strings = (o, freqs, t, d, v, cut = 1100) => freqs.forEach((f, i) => { for (const [n, side] of [[0.997, -1], [1.003, 1]]) tone(o, { f: f * n, t, d, a: d * 0.4, v, type: 'sawtooth', cut, pan: side * (0.25 + (i % 3) * 0.2) }); });
/** Breathy shimmer over the top of a chord. */
const air = (o, f, t, d, v) => { noise(o, { t, d, a: d * 0.45, v, f, to: f * 1.4, q: 5 }); };

/** A room to play in: one second and a half of fading noise, made once per context. */
const rooms = new WeakMap();
function room(out, wet) {
  const c = out.context;
  if (!rooms.has(c)) {
    const n = Math.floor(c.sampleRate * 1.7), buf = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); let low = 0; for (let i = 0; i < n; i++) { const k = i / n; low += (Math.random() * 2 - 1 - low) * (0.6 - 0.45 * k); d[i] = low * (1 - k) ** 3.2; } }
    rooms.set(c, buf);
  }
  const bus = c.createGain(), verb = c.createConvolver(), send = c.createGain();
  verb.buffer = rooms.get(c); send.gain.value = wet;
  bus.connect(out); bus.connect(send).connect(verb).connect(out);
  // Unhook the room once the sound has rung out, so nothing keeps processing silence.
  if (!c.startRendering) setTimeout(() => { bus.disconnect(); verb.disconnect(); }, 9000);
  return bus;
}

// ---- System sounds. Original tunes in D, voiced like the system sounds of 2001:
// piano and warm strings in a large, soft room. ----
const D = { A2: 110, D3: 146.83, Fs3: 185, G3: 196, A3: 220, B3: 246.94, Cs4: 277.18, D4: 293.66, E4: 329.63, Fs4: 369.99, G4: 392, A4: 440, B4: 493.88, Cs5: 554.37, D5: 587.33, E5: 659.26, Fs5: 739.99, A5: 880, B5: 987.77, D6: 1174.66, E6: 1318.51, Fs6: 1479.98 };
const SOUNDS = {
  startup: (out) => {
    const o = room(out, 0.55);
    strings(o, [D.D3, D.A3, D.E4], 0, 2.6, 0.03); strings(o, [D.G3, D.D4, D.Fs4, D.B4], 1.35, 3.6, 0.028, 1500);
    [[D.A4, 0.15], [D.D5, 0.42], [D.Fs5, 0.69], [D.E5, 1.1], [D.B5, 1.5], [D.A5, 2.05], [D.D6, 2.45]].forEach(([f, t], i) => keys(o, f, t, 2.1, 0.12, ((i % 3) - 1) * 0.35));
    air(o, 5200, 1.2, 2.6, 0.012); keys(o, D.D3, 1.4, 2.8, 0.1);
  },
  shutdown: (out) => {
    const o = room(out, 0.55);
    strings(o, [D.G3, D.B3, D.Fs4], 0, 1.7, 0.032, 1300); strings(o, [D.D3, D.A3, D.D4], 0.95, 2.4, 0.032, 800);
    [[D.B5, 0], [D.Fs5, 0.26], [D.E5, 0.52], [D.A4, 0.95]].forEach(([f, t], i) => keys(o, f, t, 1.9, 0.12, (1 - i) * 0.25));
  },
  logon: (out) => { const o = room(out, 0.45); strings(o, [D.D4, D.A4], 0, 1.3, 0.024, 1500); [[D.D5, 0], [D.A5, 0.13], [D.E6, 0.3]].forEach(([f, t], i) => keys(o, f, t, 1.3, 0.12, (i - 1) * 0.3)); },
  logoff: (out) => { const o = room(out, 0.45); strings(o, [D.G3, D.D4], 0, 1.2, 0.024, 1100); [[D.D6, 0], [D.A5, 0.15], [D.G4, 0.34]].forEach(([f, t], i) => keys(o, f, t, 1.2, 0.12, (1 - i) * 0.3)); },
  error: (out) => { const o = room(out, 0.3); [D.D3, D.G3 * 1.0595, D.D4].forEach((f) => keys(o, f, 0, 0.75, 0.13)); tone(o, { f: 73.4, d: 0.5, v: 0.2 }); noise(o, { d: 0.05, v: 0.06, f: 420 }); },
  warning: (out) => { const o = room(out, 0.3); [D.B3, D.Fs4].forEach((f) => keys(o, f, 0, 0.55, 0.13)); [D.G3, D.D4].forEach((f) => keys(o, f, 0.11, 0.8, 0.12)); },
  question: (out) => { const o = room(out, 0.3); keys(o, D.A4, 0, 0.5, 0.12); keys(o, D.D5, 0.1, 0.8, 0.12); },
  ding: (out) => { const o = room(out, 0.25); keys(o, D.Cs5, 0, 0.7, 0.15); keys(o, D.Fs5, 0.004, 0.55, 0.07); },
  keyHigh: (out) => tone(out, { f: 1320, d: 0.12, v: 0.16 }),
  keyLow: (out) => tone(out, { f: 560, d: 0.12, v: 0.2 }),
  notify: (out) => { const o = room(out, 0.25); tone(o, { f: 520, to: 1180, d: 0.07, v: 0.16 }); keys(o, D.D6, 0.045, 0.35, 0.11); },
  message: (out) => { const o = room(out, 0.22); keys(o, D.G4, 0, 0.3, 0.12, -0.2); keys(o, D.D5, 0.09, 0.3, 0.12); keys(o, D.B5, 0.18, 0.6, 0.1, 0.2); },
  nudge: (o) => [0, 0.09, 0.18, 0.27, 0.36].forEach((t, i) => { tone(o, { f: 150 - i * 6, t, d: 0.07, v: 0.2, type: 'triangle' }); noise(o, { t, d: 0.05, v: 0.16, f: 500, q: 1.4 }); }),
  connect: (out) => { const o = room(out, 0.2); keys(o, D.D4, 0, 0.28, 0.14); keys(o, D.A4, 0.13, 0.5, 0.14); },
  disconnect: (out) => { const o = room(out, 0.2); keys(o, D.A4, 0, 0.28, 0.14); keys(o, D.D4, 0.13, 0.5, 0.14); },
  click: (o) => { noise(o, { d: 0.018, v: 0.2, f: 2100, q: 1.2 }); tone(o, { f: 620, to: 300, d: 0.022, v: 0.07 }); },
  minimize: (o) => { noise(o, { d: 0.2, a: 0.05, v: 0.42, f: 2600, to: 420, q: 1.6 }); tone(o, { f: 560, to: 210, d: 0.16, v: 0.035 }); },
  restore: (o) => { noise(o, { d: 0.2, a: 0.09, v: 0.5, f: 420, to: 2800, q: 1.6 }); tone(o, { f: 210, to: 580, d: 0.16, v: 0.035 }); },
  recycle: (o) => { [0, 0.045, 0.11, 0.15, 0.23, 0.29, 0.37].forEach((t, i) => noise(o, { t, d: 0.06 + (i % 3) * 0.025, v: 0.26 - i * 0.025, f: 1300 + (i * 977) % 2600, q: 0.7 })); noise(o, { t: 0.42, d: 0.12, v: 0.12, f: 380, to: 160, type: 'lowpass' }); },
  batteryLow: (out) => { const o = room(out, 0.25); [0, 0.42].forEach((t) => { keys(o, D.A4, t, 0.35, 0.13); keys(o, D.Fs4, t + 0.14, 0.45, 0.13); }); },
  batteryCritical: (out) => { const o = room(out, 0.25); [0, 0.3, 0.6].forEach((t) => { keys(o, D.D5, t, 0.3, 0.14); keys(o, D.G4, t + 0.1, 0.4, 0.13); }); },
  camera: (o) => { noise(o, { d: 0.03, v: 0.3, f: 3200, q: 0.8 }); noise(o, { t: 0.07, d: 0.045, v: 0.22, f: 1900, q: 0.8 }); },
  crash: (o) => { noise(o, { d: 0.7, v: 0.3, f: 900, to: 70, type: 'lowpass' }); tone(o, { f: 130, to: 38, d: 0.9, v: 0.3, type: 'sawtooth', cut: 500 }); },
  dice: (o) => [0, 0.05, 0.09, 0.16, 0.2, 0.29, 0.36].forEach((t, i) => { noise(o, { t, d: 0.025, v: 0.2 - i * 0.02, f: 1500 + (i % 3) * 420, q: 2.2 }); tone(o, { f: 330 + (i % 4) * 60, t, d: 0.03, v: 0.03 }); }),
  knock: (o) => [0, 0.09].forEach((t, i) => { noise(o, { t, d: 0.05, v: 0.3 - i * 0.12, f: 760, q: 1.6 }); tone(o, { f: 190, to: 120, t, d: 0.08, v: 0.12 }); }),
  card: (o) => noise(o, { d: 0.045, v: 0.14, f: 2700, to: 1500, q: 0.7 }),
  boom: (o) => { noise(o, { d: 0.5, v: 0.34, f: 700, to: 60, type: 'lowpass' }); tone(o, { f: 110, to: 34, d: 0.45, v: 0.34 }); },
  win: (o) => [587.3, 740, 880, 1174.7, 1480].forEach((f, i) => bell(o, f, i * 0.1, 0.7, 0.13)),
};
export const SOUND_NAMES = Object.keys(SOUNDS);

/** The events in Sounds and Audio Devices. `file` spots the matching file among the ones a visitor picks. */
SOUNDS.asterisk = SOUNDS.print = SOUNDS.notify;
export const SOUND_EVENTS = [
  ['asterisk', 'Asterisk', /xp error|asterisk/i],
  ['batteryCritical', 'Critical Battery Alarm', /battery critical/i], ['error', 'Critical Stop', /critical/i], ['ding', 'Default Beep', /\bding|default/i], ['disconnect', 'Device Disconnect', /hardware remove|disconnect/i], ['connect', 'Device Connect', /hardware insert|connect/i], ['recycle', 'Empty Recycle Bin', /recycle/i], ['warning', 'Exclamation', /exclamation/i], ['shutdown', 'Exit Windows', /shut ?down/i],
  ['batteryLow', 'Low Battery Alarm', /battery low/i], ['minimize', 'Minimize', /minimize/i], ['message', 'Messenger: Message Arrives', /type\.|message/i], ['nudge', 'Messenger: Nudge', /nudge/i], ['print', 'Print Complete', /print/i], ['question', 'Question', /question/i], ['restore', 'Restore', /restore/i], ['click', 'Start Navigation', /navigation|\bstart\.|\bclick/i], ['startup', 'Start Windows', /start ?up/i], ['notify', 'System Notification', /balloon|notif/i], ['logoff', 'Windows Logoff', /log ?off/i], ['logon', 'Windows Logon', /log ?on/i],
].map(([id, name, file]) => ({ id, name, file }));

// A visitor's own file for an event, decoded on first use.
const decoded = new Map();
userSounds.on('change', (id) => { if (id) decoded.delete(id); else decoded.clear(); });
/** Rejects when the browser cannot read the file as sound. */
export function decode(bytes) { const C = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext; return new C(1, 1, 44100).decodeAudioData(bytes.slice(0)); }
/** Hammad's own XP sound for an event, in local copies only (see tools/bundle.mjs). */
const supplied = (id) => globalThis.XP_ASSETS?.[`local/sounds/${id}.wav`];
function playFile(key, id, read) {
  if (!decoded.has(key)) decoded.set(key, read().then(decode).catch(() => null));
  decoded.get(key).then((buffer) => {
    if (!buffer) { SOUNDS[id](bus('events')); return; }
    const src = ctx.createBufferSource(); src.buffer = buffer; src.connect(bus('events')); src.start(0, 0, 30);
  });
}

/** One sound rendered to samples, for tests and for looking at a waveform. */
export async function renderSound(name, seconds = 5, rate = 22050) { const c = new OfflineAudioContext(2, seconds * rate, rate); SOUNDS[name](c.destination); return (await c.startRendering()).getChannelData(0); }

/** Tells the rest of Windows that a sound was asked for, even with the volume off. */
export const heard = new Emitter();
/** `as` plays the built-in sound of another event in place of what is set, which is how Sounds tries one out. */
export function play(name, { always = false, as = null } = {}) {
  if (!SOUNDS[name]) throw new Error(`Unknown sound: ${name}`);
  if (!always && settings.get('silentSounds').includes(name)) return false;
  heard.emit('play', name);
  if (!unlocked) { pending = { name, at: performance.now() }; return false; }
  if (!ensure() || level() === 0) return false;
  const now = performance.now();
  if (now - (lastPlayed.get(name) ?? -1e9) < 45) return false; // overlapping repeats add noise, not information
  if (!always && name === 'logon' && now - (lastPlayed.get('startup') ?? -1e9) < 1200) return false; // the first click woke the startup sound
  lastPlayed.set(name, now);
  if (ctx.state !== 'running') ctx.resume?.().catch(() => {});
  try { const own = !as && userSounds.files.get(name), other = as || settings.get('soundMap')[name], id = SOUNDS[other] ? other : name; if (own) playFile(name, name, async () => own.bytes); else if (supplied(id)) playFile(`local ${id}`, id, async () => (await fetch(supplied(id))).arrayBuffer()); else SOUNDS[id](bus('events')); } catch { return false; }
  return true;
}

/**
 * A private mixer channel for an app. It dies with the app's scope, so nothing
 * keeps sounding after its window closes.
 */
export function channel(scope, gain = 1, id = 'games') {
  const c = ensure();
  if (!c) return null;
  const node = c.createGain();
  node.gain.value = gain;
  node.connect(bus(id));
  const ch = {
    ctx: c, node,
    tone: (o) => tone(node, o),
    noise: (o) => noise(node, o),
    bell: (f, t, d, v, pan) => bell(node, f, t, d, v, pan),
    /** Sends everything through extra audio nodes before the speakers. */
    insert(nodes) { node.disconnect(); nodes.reduce((a, b) => { a.connect(b); return b; }, node).connect(bus(id)); scope.add(() => nodes.forEach((n) => n.disconnect())); },
    fade(to, secs = 0.03) { node.gain.cancelScheduledValues(c.currentTime); node.gain.setTargetAtTime(to, c.currentTime, secs); },
  };
  channels.add(ch);
  scope.add(() => { channels.delete(ch); node.disconnect(); });
  return ch;
}

export const soundState = () => ({ available: !!(globalThis.AudioContext || globalThis.webkitAudioContext), unlocked, state: ctx?.state ?? 'none', channels: channels.size, level: level(), balance: side?.pan.value ?? 0, tone: tones?.map(([f]) => f.gain.value) });
