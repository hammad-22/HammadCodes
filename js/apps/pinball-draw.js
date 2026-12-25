// Draws the Darkroom Pinball table. The still parts are painted once per size.
import { h } from '../core/util.js';
import { W, H, TABLE, MISSIONS } from '../core/pinball-game.js';
import { BALL_R } from '../core/pinball-physics.js';

const TAU = Math.PI * 2;
const FONT = '"Trebuchet MS", "DejaVu Sans", sans-serif';
const CMY = ['#37d5f5', '#ff5bb4', '#ffe23f'];

function layer(k, draw) {
  const c = h('canvas', { width: Math.max(1, Math.round(W * k)), height: Math.max(1, Math.round(H * k)) }), g = c.getContext('2d');
  g.scale(k, k);
  g.lineCap = g.lineJoin = 'round';
  draw(g);
  return c;
}
const line = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };
const dot = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
function text(g, t, x, y, size, color, { weight = 700, angle = 0, alpha = 1, space = 0 } = {}) {
  g.save(); g.translate(x, y); g.rotate(angle); g.globalAlpha = alpha; g.fillStyle = color; g.font = `${weight} ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; if ('letterSpacing' in g) g.letterSpacing = `${space}px`; g.fillText(t, 0, 0); g.restore();
}
const arrow = (g, x, y, a, s) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.72, s * 0.55); g.lineTo(0, s * 0.2); g.lineTo(-s * 0.72, s * 0.55); g.closePath(); g.restore(); };

function paintField(g) {
  // Cabinet
  let q = g.createLinearGradient(0, 0, W, 0); q.addColorStop(0, '#2a1713'); q.addColorStop(0.5, '#4a2a1e'); q.addColorStop(1, '#2a1713');
  g.fillStyle = q; g.fillRect(0, 0, W, H);
  // Playfield shape
  g.save();
  g.beginPath(); g.moveTo(20, H); g.lineTo(20, 210); g.arc(210, 210, 190, Math.PI, TAU); g.lineTo(400, H); g.closePath(); g.clip();
  q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#141d3f'); q.addColorStop(0.3, '#33184a'); q.addColorStop(0.62, '#6e1730'); q.addColorStop(1, '#22080d');
  g.fillStyle = q; g.fillRect(0, 0, W, H);
  // Safelight and its halation
  for (const [x, y, r, c] of [[196, 560, 270, '255,84,34'], [196, 230, 200, '110,80,255'], [60, 480, 150, '255,150,60'], [330, 470, 150, '255,70,90']]) { q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${c},.42)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(0, 0, W, H); }
  g.lineWidth = 9;
  for (let i = 1; i < 9; i++) { g.strokeStyle = `rgba(255,${120 + i * 14},70,${0.13 - i * 0.011})`; dot(g, 196, 560, i * 25); g.stroke(); }
  // Aperture blades behind the bumpers
  g.save(); g.translate(196, 246); for (let i = 0; i < 7; i++) { g.rotate(TAU / 7); g.beginPath(); g.moveTo(28, 0); g.quadraticCurveTo(76, 14, 90, 70); g.arc(0, 0, 114, Math.atan2(70, 90), Math.atan2(70, 90) - 0.86, true); g.closePath(); g.fillStyle = i % 2 ? 'rgba(130,140,255,.10)' : 'rgba(130,140,255,.17)'; g.fill(); g.strokeStyle = 'rgba(190,200,255,.18)'; g.lineWidth = 1; g.stroke(); } g.restore();
  // A strip of film curling through the lower field
  g.save(); g.lineCap = 'butt';
  const path = () => { g.beginPath(); g.moveTo(6, 470); g.bezierCurveTo(120, 420, 110, 640, 230, 640); g.bezierCurveTo(330, 640, 290, 480, 410, 500); };
  path(); g.lineWidth = 64; g.strokeStyle = 'rgba(12,6,8,.55)'; g.stroke();
  path(); g.lineWidth = 40; g.strokeStyle = 'rgba(190,84,26,.40)'; g.stroke();
  path(); g.setLineDash([36, 5]); g.lineWidth = 37; g.strokeStyle = 'rgba(255,164,70,.22)'; g.stroke();
  g.setLineDash([6, 7]);
  for (const off of [-26, 26]) { g.save(); g.translate(0, off * 0.94); path(); g.lineWidth = 6; g.strokeStyle = 'rgba(255,225,190,.24)'; g.stroke(); g.restore(); }
  g.restore();
  // Name plate
  text(g, 'DARKROOM', 196, 520, 34, '#ffd9a0', { space: 3, alpha: 0.95 });
  text(g, 'PINBALL', 196, 545, 15, '#ff9a57', { space: 9, alpha: 0.95 });
  // Shooter lane
  g.fillStyle = 'rgba(6,6,14,.62)'; g.fillRect(372, 232, 28, H - 232);
  g.fillStyle = 'rgba(255,190,90,.5)'; for (let y = 300; y < 740; y += 46) { arrow(g, 386, y, 0, 6); g.fill(); }
  // Drain
  q = g.createLinearGradient(0, 770, 0, H); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,.85)'); g.fillStyle = q; g.fillRect(20, 770, 352, 90);
  g.restore();
}
function metal(g, w, width, color = ['#4b5468', '#e8edf7', '#8f9ab1']) {
  g.lineWidth = width + 2.500; g.strokeStyle = 'rgba(0,0,0,.55)'; line(g, w); g.stroke();
  g.lineWidth = width; g.strokeStyle = color[0]; g.stroke(); g.lineWidth = width * 0.62; g.strokeStyle = color[2]; g.stroke();
  g.save(); g.translate(-width * 0.12, -width * 0.16); g.lineWidth = width * 0.24; g.strokeStyle = color[1]; line(g, w); g.stroke(); g.restore();
}
function paintWalls(g) {
  g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 7; g.shadowOffsetX = 3; g.shadowOffsetY = 5;
  // Solid blocks
  const block = (pts, a, b) => { line(g, pts); g.closePath(); const q = g.createLinearGradient(pts[0][0], pts[0][1], pts[0][0] + 40, pts[0][1] - 60); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fill(); };
  block([[147, 399], [147, 382], [194, 344], [245, 364], [245, 379]], '#7b2413', '#f2793a');
  for (const m of [(x) => x, (x) => 392 - x]) { block([[m(79), 611], [m(79), 676], [m(117), 696]], '#8c1c10', '#ff7a3d'); }
  g.restore();
  const frame = [[20, H], [20, 210]]; for (let i = 0; i <= 60; i++) { const a = Math.PI + Math.PI * i / 60; frame.push([210 + 190 * Math.cos(a), 210 + 190 * Math.sin(a)]); } frame.push([400, H]);
  metal(g, frame.map(([x, y]) => [x + (x < 210 ? -2.500 : 2.500), y - (y < 210 ? 1.500 : 0)]), 5);
  metal(g, [[372, H], [372, 250]], 4);
  metal(g, [[340, 249], [340, 401]], 4);
  for (const m of [(x) => x, (x) => 392 - x]) metal(g, [[44, 600], [44, 688], [126, 729]].map(([x, y]) => [m(x), y]), 4);
  metal(g, [[80, 446], [73, 345], [62, 250]], 4); metal(g, [[66, 288], [120, 345], [124, 446]], 4);
  metal(g, [[312, 446], [316, 345], [294, 325], [272, 345], [268, 446]], 4);
  metal(g, [[147, 399], [147, 382], [194, 344], [245, 364], [245, 379]], 3, ['#5a1708', '#ffd2ad', '#c4491d']);
  for (const x of [145, 179, 213, 247]) metal(g, [[x, 114], [x, 146]], 5, ['#7a4b06', '#fff2c4', '#e8a52a']);
  // Rubber on the slings
  for (const m of [(x) => x, (x) => 392 - x]) { line(g, [[m(80), 611], [m(79), 675], [m(117), 694]].map((p) => p)); g.closePath(); g.lineWidth = 6; g.strokeStyle = '#1b1416'; g.stroke(); g.lineWidth = 3.500; g.strokeStyle = '#f5ead9'; g.stroke(); }
  for (const p of TABLE.posts) if (p.bumper === undefined) { dot(g, p.x, p.y, p.r + 1.500); g.fillStyle = '#20151a'; g.fill(); dot(g, p.x - 0.6, p.y - 0.8, p.r); g.fillStyle = '#ff8d4e'; g.fill(); dot(g, p.x - p.r * 0.35, p.y - p.r * 0.4, p.r * 0.35); g.fillStyle = '#fff3e0'; g.fill(); }
  // Enlarger: the scoop
  let q = g.createRadialGradient(328, 372, 2, 328, 372, 13); q.addColorStop(0, '#000'); q.addColorStop(0.75, '#0a0a14'); q.addColorStop(1, '#5a6480'); g.fillStyle = q; dot(g, 328, 372, 12); g.fill();
}
function paintRails(g) { // ramps sit above the playfield, so they get their own layer
  for (const r of Object.values(TABLE.rails)) {
    g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 6; g.shadowOffsetX = 5; g.shadowOffsetY = 9;
    line(g, r.pts); g.lineWidth = 21; g.strokeStyle = 'rgba(120,190,255,.10)'; g.stroke(); g.restore();
    const side = (o) => r.pts.map(([x, y], i) => { const a = r.pts[Math.max(0, i - 1)], b = r.pts[Math.min(r.pts.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x - (b[1] - a[1]) / d * o, y + (b[0] - a[0]) / d * o]; });
    const floor = g.createLinearGradient(0, 200, 0, 440); floor.addColorStop(0, 'rgba(150,215,255,.34)'); floor.addColorStop(1, 'rgba(90,150,235,.22)');
    line(g, r.pts); g.lineWidth = 18; g.lineCap = 'butt'; g.strokeStyle = floor; g.stroke(); g.lineCap = 'round';
    for (let i = 6; i < r.pts.length - 3; i += 9) { const a = side(9)[i], b = side(-9)[i]; g.lineWidth = 1.500; g.strokeStyle = 'rgba(225,240,255,.5)'; line(g, [a, b]); g.stroke(); }
    for (const o of [9.500, -9.500]) metal(g, side(o), 2.200, ['#39507a', '#fff', '#a9c5ee']);
  }
}

export class PinballView {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d', { alpha: false }); this.k = 0; this.sparks = []; this.shake = 0; this.pull = 0; this.calm = false; }
  resize(cssW, cssH) {
    const dpr = Math.min(3, devicePixelRatio || 1), k = Math.max(0.2, Math.min(cssW / W, cssH / H));
    this.c.style.width = `${Math.floor(W * k)}px`; this.c.style.height = `${Math.floor(H * k)}px`;
    const kk = Math.min(k * dpr, 2.600);
    if (Math.abs(kk - this.k) < 0.001) return;
    this.k = kk;
    this.c.width = Math.round(W * kk); this.c.height = Math.round(H * kk);
    this.field = layer(kk, (g) => { paintField(g); paintWalls(g); });
    this.rails = layer(kk, paintRails);
  }
  /** Lets go of the big pictures when the window closes. */
  free() { this.field = this.rails = null; this.c.width = 1; }
  burst(x, y, color, n = 14) { if (this.calm) return; for (let i = 0; i < n && this.sparks.length < 160; i++) { const a = Math.random() * TAU, v = 40 + Math.random() * 170; this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0.5 + Math.random() * 0.35, color }); } }
  #light(x, y, r, color, on, shape) {
    const g = this.g;
    if (on > 0.02) { g.globalCompositeOperation = 'lighter'; const q = g.createRadialGradient(x, y, 0, x, y, r * 3); q.addColorStop(0, color); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = 0.45 * on; g.fillStyle = q; g.fillRect(x - r * 3, y - r * 3, r * 6, r * 6); g.globalCompositeOperation = 'source-over'; }
    g.globalAlpha = 1; if (shape) shape(); else dot(g, x, y, r);
    g.fillStyle = 'rgba(10,6,12,.72)'; g.fill(); g.globalAlpha = 0.22 + 0.78 * on; g.fillStyle = color; g.fill(); g.globalAlpha = 1; g.lineWidth = 1; g.strokeStyle = 'rgba(255,240,220,.5)'; g.stroke();
  }
  draw(game, alpha, dt) {
    const { g, k } = this;
    if (!this.field) return;
    const T = game.time, on = (id, d = 0.18) => (game.lit[id] !== undefined && T - game.lit[id] < d ? 1 : 0), blink = this.calm ? 1 : (Math.sin(T * 9) + 1) / 2;
    this.shake = Math.max(0, this.shake - dt * 4);
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.field, 0, 0);
    const sx = this.calm ? 0 : Math.sin(T * 70) * this.shake * 2.500; g.setTransform(k, 0, 0, k, sx * k, 0); g.lineCap = g.lineJoin = 'round';
    const aim = game.mission ? MISSIONS[game.mission.i].shot : '', dead = game.tilted ? 0 : 1, L = (v) => (v === true ? 1 : v || 0) * dead;
    // Top lanes
    ['I', 'S', 'O'].forEach((t, i) => { const x = 162 + i * 34; this.#light(x, 164, 9, '#ffcf4a', L(game.lanes[i])); text(g, t, x, 164.500, 11, game.lanes[i] ? '#3a2300' : '#ffe9bd'); });
    // Loops, ramps and enlarger arrows
    const orbit = L(game.extraLit ? blink : aim === 'orbits' ? blink : 0), oc = game.extraLit ? '#7dff72' : '#ffb84a';
    for (const [x, y, a] of [[41, 420, 0.04], [356, 425, 0]]) this.#light(x, y, 9, oc, orbit, () => arrow(g, x, y, a, 11));
    const ramp = L(game.multiball || aim === 'ramps' ? blink : game.combo ? 1 : 0);
    for (const x of [102, 290]) this.#light(x, 470, 10, game.multiball ? '#ff4d6d' : '#59b8ff', ramp, () => arrow(g, x, 470, 0, 12));
    const scoop = L(game.lockLit || game.multiball ? blink : !game.mission ? 0.55 + blink * 0.45 : 0);
    this.#light(327, 428, 9, game.lockLit ? '#ff5bd0' : '#8dff7a', scoop, () => arrow(g, 327, 428, 0.02, 11));
    text(g, 'ENLARGER', 327, 410, 5.500, '#d8ffd0', { space: 0.3 });
    // Letters under the target bank
    ['F', 'I', 'L', 'M'].forEach((t, i) => { const x = 160 + i * 23.500, y = 418 - i * 4.800; this.#light(x, y, 7, '#ff8a3c', L(game.dropsDown[i] ? 1 : aim === 'drops' ? blink * 0.7 : 0)); text(g, t, x, y + 0.5, 9, game.dropsDown[i] ? '#3a1200' : '#ffd9bd'); });
    ['C', 'M', 'Y'].forEach((t, i) => { const y = 465 + i * 34; this.#light(45, y, 7.500, CMY[i], L(game.filters[i] ? 1 : aim === 'filters' ? blink * 0.75 : 0)); text(g, t, 45, y + 0.5, 9, game.filters[i] ? '#14202a' : '#fff'); });
    // Six frames of film: the shots developed on this roll
    MISSIONS.forEach((m, i) => {
      const a = Math.PI * (0.9 - i * 0.16), x = 196 + Math.cos(a) * 88, y = 566 + Math.sin(a) * 66, live = game.mission?.i === i, next = !game.mission && game.nextMission === i && game.state === 'playing';
      this.#light(x, y, 11, live ? '#ffe36b' : '#ff7a3d', L(game.frames[i] ? 1 : live ? 0.35 + blink * 0.65 : next ? blink * 0.4 : 0), () => { g.beginPath(); g.roundRect(x - 13, y - 9, 26, 18, 3); });
      text(g, `${i + 1}A`, x, y + 0.5, 9.500, game.frames[i] ? '#3a1200' : '#ffe6cf');
    });
    this.#light(196, 582, 15, '#ffd057', L(game.mult > 1), null); text(g, `x${game.mult}`, 196, 582.500, 14, game.mult > 1 ? '#3a2300' : '#ffe9bd');
    this.#light(32, 640, 6, '#8dff7a', L(game.kickback)); text(g, 'FIXER', 32, 625, 5, '#d8ffd0');
    const saving = L(game.saveOn && game.state === 'playing' ? (game.saving || game.saveUntil - T > 3 ? 1 : blink) : game.extraBalls ? 1 : 0);
    this.#light(196, 794, 9, '#ff6a3a', saving, () => { g.beginPath(); g.roundRect(158, 785, 76, 18, 9); }); text(g, 'SHOOT AGAIN', 196, 794.500, 8, saving ? '#fff' : '#ffb79a', { space: 0.4 });
    // Filters and drop targets
    game.world.walls.forEach((w) => { if (w.filter !== undefined) { g.lineWidth = 6; g.strokeStyle = on(w.id) ? '#fff' : CMY[w.filter]; line(g, [[w.ax - 2, w.ay], [w.bx - 2, w.by]]); g.stroke(); } });
    TABLE.drops.forEach((w, i) => { const up = game.world.drops[i].on; g.lineWidth = up ? 6 : 2; g.strokeStyle = up ? '#ffe2b8' : 'rgba(0,0,0,.6)'; line(g, [[w.ax + 2, w.ay - 1], [w.bx - 2, w.by - 1]]); g.stroke(); if (up) { g.lineWidth = 2; g.strokeStyle = '#ff6a2c'; g.stroke(); } });
    // Spinner
    const s = Math.abs(Math.cos(game.spinner * Math.PI)); g.fillStyle = '#ffd057'; g.strokeStyle = '#5a3200'; g.lineWidth = 1; g.beginPath(); g.rect(25, 330 - 9 * s, 41, 18 * s + 1); g.fill(); g.stroke(); if (s > 0.5) text(g, 'ADVANCE', 45.500, 330.500, 7, '#4a2600'); g.fillStyle = '#c9d2e4'; g.fillRect(20, 329, 52, 2);
    // One-way gate
    g.lineWidth = 2.500; g.strokeStyle = '#ffcf6a'; line(g, [[374, 247], [398, 211]]); g.stroke();
    // Slings light up when they fire
    for (const id of ['slingL', 'slingR']) if (on(id, 0.12)) { const m = id === 'slingL' ? (x) => x : (x) => 392 - x; g.lineWidth = 6; g.strokeStyle = '#fff3b0'; line(g, [[m(84), 613], [m(120), 691]]); g.stroke(); }
    // Balls on the field, then what covers them
    const balls = game.balls.map((b) => ({ b, x: b.rail || b.held ? b.x : b.px + (b.x - b.px) * alpha, y: b.rail || b.held ? b.y : b.py + (b.y - b.py) * alpha }));
    for (const q of balls) if (!q.b.rail) this.#ball(q, q.b.held ? 0.72 : 1);
    for (const p of TABLE.bumpers) this.#bumper(p, on(p.id, 0.13), L(aim === 'bumpers' ? blink : 0));
    for (const f of game.world.flippers) this.#flipper(f, f.prev + (f.angle - f.prev) * alpha);
    g.setTransform(1, 0, 0, 1, sx * k, 0); g.drawImage(this.rails, 0, 0); g.setTransform(k, 0, 0, k, sx * k, 0);
    for (const q of balls) if (q.b.rail) this.#ball(q, 1.120);
    // Plunger
    const py = 794 + this.pull * 34; g.fillStyle = '#8f9ab1'; g.fillRect(383, py, 6, H - py); g.strokeStyle = '#d8dfec'; g.lineWidth = 1.500; for (let y = py + 8; y < H; y += Math.max(4, 7 - this.pull * 3)) { line(g, [[378, y], [394, y + 2]]); g.stroke(); } g.fillStyle = '#e2572e'; g.beginPath(); g.roundRect(376, py, 20, 7, 3); g.fill();
    // Sparks
    g.globalCompositeOperation = 'lighter';
    this.sparks = this.sparks.filter((p) => { p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; if (p.t <= 0) return false; g.globalAlpha = Math.min(1, p.t * 2.500); g.fillStyle = p.color; dot(g, p.x, p.y, 2.200); g.fill(); return true; });
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (game.tilted) { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, 0, W, H); text(g, 'TILT', 196, 300, 60, '#ff4d2e', { space: 6 }); }
  }
  #ball({ x, y }, z) {
    const g = this.g, r = BALL_R * z;
    g.fillStyle = 'rgba(0,0,0,.42)'; dot(g, x + 3 * z, y + 4.500 * z, r); g.fill();
    const q = g.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.1, x, y, r); q.addColorStop(0, '#fff'); q.addColorStop(0.3, '#dfe6f2'); q.addColorStop(0.72, '#7b879e'); q.addColorStop(0.9, '#3c4358'); q.addColorStop(1, '#a56a52');
    g.fillStyle = q; dot(g, x, y, r); g.fill();
  }
  #bumper({ x, y, bumper }, hot, aim) {
    const g = this.g, name = ['DEV', 'STOP', 'FIX'][bumper], c = [['#ffb04a', '#b8480c'], ['#6fd3ff', '#0f4fa8'], ['#8dff9d', '#14783a']][bumper];
    g.fillStyle = 'rgba(0,0,0,.45)'; dot(g, x + 4, y + 6, 22); g.fill();
    if (hot || aim) { g.globalCompositeOperation = 'lighter'; const q = g.createRadialGradient(x, y, 10, x, y, 52); q.addColorStop(0, c[0]); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = hot ? 0.95 : aim * 0.5; g.fillStyle = q; g.fillRect(x - 52, y - 52, 104, 104); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    dot(g, x, y, 20); g.fillStyle = '#efe7da'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#2a1a1c'; g.stroke();
    const q = g.createRadialGradient(x - 6, y - 8, 2, x, y, 17); q.addColorStop(0, hot ? '#fff' : '#fff4dc'); q.addColorStop(0.3, c[0]); q.addColorStop(1, c[1]); g.fillStyle = q; dot(g, x, y, hot ? 14.500 : 16); g.fill(); text(g, name, x, y + 0.5, name.length > 3 ? 9.500 : 11, '#fff');
  }
  #flipper(f, a) {
    const g = this.g, x2 = f.x + Math.cos(a) * f.dir * f.len, y2 = f.y + Math.sin(a) * f.len;
    const body = (dx, dy, grow) => { const base = Math.atan2(y2 - f.y, x2 - f.x), t = Math.asin((f.r0 - f.r1) / f.len); g.beginPath(); g.arc(f.x + dx, f.y + dy, f.r0 + grow, base + Math.PI / 2 - t, base - Math.PI / 2 + t); g.arc(x2 + dx, y2 + dy, f.r1 + grow, base - Math.PI / 2 + t, base + Math.PI / 2 - t); g.closePath(); };
    g.fillStyle = 'rgba(0,0,0,.45)'; body(3, 6, 0); g.fill();
    g.fillStyle = '#e4401c'; body(0, 0, 0); g.fill();
    const q = g.createLinearGradient(0, f.y - 10, 0, f.y + 12); q.addColorStop(0, '#fffdf6'); q.addColorStop(1, '#e6d3b5'); g.fillStyle = q; body(0, -0.5, -2.600); g.fill();
    dot(g, f.x, f.y, 3.500); g.fillStyle = '#b9c2d4'; g.fill();
  }
}
