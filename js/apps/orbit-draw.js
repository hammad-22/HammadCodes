// Draws Deep Orbit as a tilted 3D table. Everything still is rendered once per
// size through one camera, then the ball and moving parts are drawn over it.
import { h } from '../core/util.js';
import { W, H } from '../core/pinball-base.js';
import { TABLE, HOLES, GATE, LAMPS, FUEL } from '../core/orbit-game.js';
import { BALL_R } from '../core/pinball-physics.js';

const TAU = Math.PI * 2, TILT = 57 * Math.PI / 180, S = Math.sin(TILT), C = Math.cos(TILT), DIST = 1450;
export const VW = 456, VH = 596;
const FOOT = 16, FONT = '"Trebuchet MS", "DejaVu Sans", sans-serif';
const HOLE = ['#ff5a4e', '#4dff9a', '#ffd34a'];

/** Table point (z is height above the playfield) to picture point. Returns [x, y, scale]. */
export function project(x, y, z = 0) {
  const v = H - y, k = DIST / (DIST + v * C - z * S);
  return [VW / 2 + (x - 210) * k, VH - FOOT - (v * S + z * C) * k, k];
}
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const rgb = (c, a = 1) => `rgba(${c.join()},${a})`;
const poly = (g, pts, z = 0) => { g.beginPath(); pts.forEach(([x, y], i) => { const [a, b] = project(x, y, z); if (i) g.lineTo(a, b); else g.moveTo(a, b); }); };
const disc = (g, x, y, r, z = 0) => { const [a, b, k] = project(x, y, z); g.beginPath(); g.ellipse(a, b, r * k, r * k * S, 0, 0, TAU); };

/** Paints the sides of a shape, far edges first, then hands over its top outline. */
function extrude(g, pts, z0, z1, dark, light, closed = true) {
  const n = pts.length, edges = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = pts[i], b = pts[(i + 1) % n]; edges.push([a, b, (a[1] + b[1]) / 2]); }
  edges.sort((p, q) => p[2] - q[2]);
  for (const [a, b] of edges) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, lit = 0.5 + 0.5 * Math.abs(b[0] - a[0]) / len * 0.7 + (b[1] - a[1]) / len * 0.18;
    const [ax, ay] = project(...a, z0), [bx, by] = project(...b, z0), [cx, cy] = project(...b, z1), [dx, dy] = project(...a, z1);
    const q = g.createLinearGradient(0, Math.min(cy, dy), 0, Math.max(ay, by) + 0.01), c = mix(dark, light, Math.min(1, lit));
    q.addColorStop(0, rgb(c)); q.addColorStop(1, rgb(mix(c, [4, 6, 18], 0.6)));
    g.fillStyle = q; g.strokeStyle = q; g.lineWidth = 0.6; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.lineTo(cx, cy); g.lineTo(dx, dy); g.closePath(); g.fill(); g.stroke();
  }
}
/** A metal guide rail standing on the playfield. */
function guide(g, pts, z = 13, colors = [[62, 74, 112], [190, 206, 240]]) {
  g.save(); g.translate(3, 4); poly(g, pts); g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,10,.4)'; g.stroke(); g.restore();
  extrude(g, pts, 0, z, ...colors, false);
  const [, , k] = project(...pts[pts.length >> 1]);
  poly(g, pts, z); g.lineWidth = 4.600 * k; g.strokeStyle = '#4d5b86'; g.stroke(); g.lineWidth = 3 * k; g.strokeStyle = '#c9d6f5'; g.stroke();
  g.save(); g.translate(-0.5, -0.7); g.lineWidth = 1 * k; g.strokeStyle = '#fff'; g.stroke(); g.restore();
}
function block(g, pts, z, dark, light, top) {
  g.save(); g.translate(5, 6); poly(g, pts); g.closePath(); g.fillStyle = 'rgba(0,0,10,.45)'; g.fill(); g.restore();
  extrude(g, pts, 0, z, dark, light);
  poly(g, pts, z); g.closePath(); const ys = pts.map((p) => project(...p, z)[1]), q = g.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys));
  q.addColorStop(0, top[0]); q.addColorStop(1, top[1]); g.fillStyle = q; g.fill(); g.lineWidth = 1; g.strokeStyle = 'rgba(255,255,255,.55)'; g.stroke();
}
function peg(g, x, y, r, z, a, b) {
  g.save(); g.translate(2, 3); disc(g, x, y, r + 1); g.fillStyle = 'rgba(0,0,10,.4)'; g.fill(); g.restore();
  const [cx, y0, k] = project(x, y, 0), [, y1] = project(x, y, z), R = r * k, q = g.createLinearGradient(cx - R, 0, cx + R, 0);
  q.addColorStop(0, a); q.addColorStop(0.35, b); q.addColorStop(1, a); g.fillStyle = q;
  g.beginPath(); g.ellipse(cx, y0, R, R * S, 0, 0, Math.PI); g.lineTo(cx - R, y1); g.ellipse(cx, y1, R, R * S, 0, Math.PI, 0, true); g.closePath(); g.fill();
  disc(g, x, y, r, z); g.fillStyle = b; g.fill();
}

// ---- The flat playfield art, before the camera ----
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
function word(g, t, x, y, size, color, space = 0, weight = 700) { g.fillStyle = color; g.font = `${weight} ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; if ('letterSpacing' in g) g.letterSpacing = `${space}px`; g.fillText(t, x + space / 2, y); }
function paintSpace(g) {
  seed = 7;
  let q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#0a0c2e'); q.addColorStop(0.35, '#1a1d63'); q.addColorStop(0.7, '#23104f'); q.addColorStop(1, '#070718'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter';
  for (const [x, y, r, c] of [[300, 210, 190, '70,110,255'], [90, 330, 170, '170,60,220'], [220, 560, 220, '30,150,220'], [330, 640, 150, '210,60,150'], [80, 90, 150, '40,160,230']]) { q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${c},.34)`); q.addColorStop(0.5, `rgba(${c},.12)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(0, 0, W, H); }
  for (let i = 0; i < 420; i++) { const r = rnd() ** 4 * 1.700 + 0.35; g.fillStyle = ['#fff', '#bfd4ff', '#ffe3bd'][Math.floor(rnd() * 3)]; g.globalAlpha = 0.35 + rnd() * 0.6; g.beginPath(); g.arc(rnd() * W, rnd() * H, r, 0, TAU); g.fill(); }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  // A ringed gas giant behind the career lamps
  g.save(); g.translate(196, 566);
  const ring = (front) => { g.save(); g.rotate(-0.32); g.scale(1, 0.3); for (const [r, w, c] of [[112, 13, 'rgba(255,205,140,.55)'], [130, 9, 'rgba(255,235,200,.38)'], [143, 4, 'rgba(255,205,140,.3)']]) { g.beginPath(); g.arc(0, 0, r, front ? 0 : Math.PI, front ? Math.PI : TAU); g.lineWidth = w; g.strokeStyle = c; g.stroke(); } g.restore(); };
  ring(false);
  q = g.createRadialGradient(-26, -30, 8, 0, 0, 76); q.addColorStop(0, '#ffe2ae'); q.addColorStop(0.45, '#e88a4a'); q.addColorStop(0.85, '#7c2c55'); q.addColorStop(1, '#2a1242'); g.beginPath(); g.arc(0, 0, 74, 0, TAU); g.fillStyle = q; g.fill();
  g.save(); g.clip(); g.rotate(-0.32); for (let i = -6; i < 7; i++) { g.fillStyle = i % 2 ? 'rgba(255,240,210,.13)' : 'rgba(90,20,60,.16)'; g.beginPath(); g.ellipse(0, i * 12 + 5, 92, 6 + (i & 3), 0, 0, TAU); g.fill(); } g.restore();
  ring(true); g.restore();
  // Course lines between the wormholes
  g.setLineDash([5, 6]); g.lineWidth = 1.500; g.strokeStyle = 'rgba(150,200,255,.5)'; g.beginPath(); HOLES.concat(HOLES[0]).forEach((p, i, a) => { if (!i) g.moveTo(p.x, p.y); else g.quadraticCurveTo((p.x + a[i - 1].x) / 2 - 30, (p.y + a[i - 1].y) / 2, p.x, p.y); }); g.stroke(); g.setLineDash([]);
  // Reactor plates
  for (const r of TABLE.reactors) { g.beginPath(); g.arc(r.x, r.y, 29, 0, TAU); g.fillStyle = 'rgba(8,14,46,.7)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(110,190,255,.7)'; g.stroke(); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; g.fillStyle = i % 2 ? '#ffc83a' : '#14141c'; g.beginPath(); g.arc(r.x, r.y, 28, a, a + TAU / 12); g.arc(r.x, r.y, 23.500, a + TAU / 12, a, true); g.fill(); } }
  // Chute, gate pocket, launch lane, drain
  g.fillStyle = 'rgba(30,220,255,.13)'; g.fillRect(20, 318, 36, 184); g.fillStyle = 'rgba(190,90,255,.2)'; g.fillRect(330, 340, 42, 64);
  g.fillStyle = 'rgba(3,4,18,.7)'; g.fillRect(372, 232, 28, H - 232);
  g.fillStyle = 'rgba(120,210,255,.7)'; for (let y = 300; y < 760; y += 40) { g.beginPath(); g.moveTo(386, y - 7); g.lineTo(392, y + 4); g.lineTo(386, y + 1); g.lineTo(380, y + 4); g.fill(); }
  q = g.createLinearGradient(0, 760, 0, H); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,.9)'); g.fillStyle = q; g.fillRect(20, 760, 352, 100);
  word(g, 'FUEL', 38, 512, 9, '#7feaff', 1); word(g, 'WARP', 351, 418, 9, '#dcb0ff', 1); word(g, 'LAUNCH', 196, 478, 10, '#ffe08a', 2); word(g, 'CARGO', 134, 344, 8.500, '#ffb37a', 1); word(g, 'SIGNALS', 330, 562, 8, '#9dffc0', 1);
  word(g, 'DEEP ORBIT', 196, 664, 21, '#fff3d6', 3);
}
function render(k, paint) { const c = h('canvas', { width: Math.max(1, Math.round(VW * k)), height: Math.max(1, Math.round(VH * k)) }), g = c.getContext('2d'); g.scale(k, k); g.lineCap = g.lineJoin = 'round'; paint(g, c); return c; }

function paintTable(g, out, k) {
  let q = g.createLinearGradient(0, 0, VW, VH); q.addColorStop(0, '#11142b'); q.addColorStop(0.5, '#05060f'); q.addColorStop(1, '#151936'); g.fillStyle = q; g.fillRect(0, 0, VW, VH);
  // Lay the flat art down through the camera, a row at a time
  const fk = Math.min(2.600, k * 1.150), flat = h('canvas', { width: Math.round(W * fk), height: Math.round(H * fk) }), f = flat.getContext('2d'); f.scale(fk, fk);
  f.beginPath(); f.moveTo(20, H); f.lineTo(20, 210); f.arc(210, 210, 190, Math.PI, TAU); f.lineTo(400, H); f.closePath(); f.clip(); paintSpace(f);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingQuality = 'high';
  const at = (row) => { const up = (VH - FOOT - row / k) / DIST; return up * DIST / (S - up * C); };
  for (let row = 0; row < out.height; row++) { const v = at(row + 0.5), y = H - v; if (y < 0 || y > H) continue; const s = DIST / (DIST + v * C), hh = Math.max(1, Math.abs(at(row) - at(row + 1)) * fk); g.drawImage(flat, 0, Math.max(0, Math.min(flat.height - hh, y * fk - hh / 2)), flat.width, hh, (VW / 2 - 210 * s) * k, row, W * s * k, 1); }
  g.restore(); flat.width = 1;
  // Cabinet rim
  const rim = [[20, H + 6], [20, 210]]; for (let i = 1; i < 48; i++) { const a = Math.PI + Math.PI * i / 48; rim.push([210 + 190 * Math.cos(a), 210 + 190 * Math.sin(a)]); } rim.push([400, 210], [400, H + 6]);
  const grow = (d) => rim.map(([x, y]) => (y >= 210 ? [x < 210 ? x - d : x + d, y] : [210 + (x - 210) * (1 + d / 190), 210 + (y - 210) * (1 + d / 190)]));
  extrude(g, rim, 0, 24, [34, 40, 92], [96, 112, 214], false);
  g.beginPath(); [...grow(1), ...grow(13).reverse()].forEach(([x, y], i) => { const [a, b] = project(x, y, 24); if (i) g.lineTo(a, b); else g.moveTo(a, b); }); g.closePath(); q = g.createLinearGradient(0, 0, VW, 0); q.addColorStop(0, '#7f8cc9'); q.addColorStop(0.25, '#dfe6ff'); q.addColorStop(0.6, '#6c78b8'); q.addColorStop(1, '#aab6ea'); g.fillStyle = q; g.fill(); g.lineWidth = 1; g.strokeStyle = '#2b3266'; g.stroke();
  // Holes
  HOLES.forEach((p, i) => { const [x, y, s] = project(p.x, p.y); disc(g, p.x, p.y, 15); g.fillStyle = '#0a0d24'; g.fill(); g.lineWidth = 3.500 * s; g.strokeStyle = HOLE[i]; g.stroke(); q = g.createRadialGradient(x, y, 1, x, y, 11 * s); q.addColorStop(0, '#000'); q.addColorStop(1, '#1a2050'); disc(g, p.x, p.y, 11); g.fillStyle = q; g.fill(); });
  disc(g, GATE.x, GATE.y, 14); g.fillStyle = '#05030f'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#c07bff'; g.stroke();
  // Standing parts, far to near
  const m = (x) => 392 - x, red = [[110, 22, 30], [255, 120, 90]], steel = [[52, 62, 110], [178, 196, 240]], parts = [];
  const put = (y, fn) => parts.push([y, fn]);
  put(130, () => guide(g, [[54, 101.500], [98, 130]], 9, [[40, 120, 90], [150, 255, 200]]));
  for (const x of [130, 164, 198, 232]) put(134, () => guide(g, [[x, 102], [x, 134]], 13, [[140, 90, 20], [255, 224, 130]]));
  put(330, () => block(g, [[86, 330], [82, 304], [122, 268], [152, 280], [154, 292]], 17, [120, 58, 20], [255, 176, 96], ['#ffd9a0', '#c96a24']));
  put(400, () => { guide(g, [[372, 322], [330, 346], [330, 400]]); });
  put(430, () => { block(g, [[178, 332], [196, 308], [214, 332]], 20, [30, 60, 140], [140, 200, 255], ['#d4e8ff', '#3f78d8']); guide(g, [[178, 330], [174, 430]], 18); guide(g, [[214, 330], [218, 430]], 18); });
  put(500, () => guide(g, [[56, 318], [56, 500]], 13, [[20, 100, 120], [130, 240, 255]]));
  put(545, () => block(g, [[20, 512], [37, 540], [20, 562]], 12, ...steel, ['#e6edff', '#7787bd']));
  TABLE.signals.forEach((w, i) => put(470 + i * 36, () => block(g, [[372, w.ay - 5], [367, w.ay], [367, w.by], [372, w.by + 5]], 18, [20, 100, 60], [140, 255, 180], ['#dfffe9', '#36b36c'])));
  put(690, () => { for (const x of [(v) => v, m]) { block(g, [[x(79), 611], [x(79), 676], [x(117), 696]], 15, ...red, ['#ffc4a8', '#d8402c']); } });
  put(729, () => { for (const x of [(v) => v, m]) guide(g, [[44, 601], [44, 688], [126, 729]].map(([a, b]) => [x(a), b])); });
  put(H, () => guide(g, [[372, 250], [372, H]]));
  for (const p of TABLE.posts) if (p.reactor === undefined) put(p.y + 1, () => peg(g, p.x, p.y, p.r + 1.500, 14, '#8a2f12', '#ffb27a'));
  parts.sort((a, b) => a[0] - b[0]).forEach((p) => p[1]());
}

/** How high the launch ramp stands at each point along it. */
const RAIL = TABLE.rails.launch, lift = (s) => { const t = s / RAIL.length; return t < 0.34 ? 46 * Math.sin(t / 0.34 * Math.PI / 2) : 46 - 34 * ((t - 0.34) / 0.66); };
function paintRamp(g) {
  const pts = RAIL.pts.map(([x, y], i) => [x, y, lift(RAIL.at[i])]);
  const edge = (o) => pts.map(([x, y, z], i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x - (b[1] - a[1]) / d * o, y + (b[0] - a[0]) / d * o, z]; });
  const l = edge(9.500), r = edge(-9.500), path = (e, dz = 0) => e.forEach(([x, y, z], i) => { const [a, b] = project(x, y, z + dz); if (i) g.lineTo(a, b); else g.moveTo(a, b); });
  g.save(); g.globalAlpha = 0.32; g.beginPath(); pts.forEach(([x, y, z], i) => { const [a, b] = project(x + z * 0.25, y + z * 0.2); if (i) g.lineTo(a, b); else g.moveTo(a, b); }); g.lineWidth = 15; g.strokeStyle = '#00000c'; g.stroke(); g.restore();
  for (let i = 14; i < pts.length - 4; i += 17) for (const e of [l, r]) { const [x, y, z] = e[i], [a, b] = project(x, y, 0), [c, d] = project(x, y, z); g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.lineWidth = 2.200; g.strokeStyle = '#46527f'; g.stroke(); g.lineWidth = 0.8; g.strokeStyle = '#cfdcff'; g.stroke(); }
  g.beginPath(); path(l); [...r].reverse().forEach(([x, y, z]) => g.lineTo(...project(x, y, z).slice(0, 2))); g.closePath(); const q = g.createLinearGradient(0, 130, 0, 460); q.addColorStop(0, 'rgba(140,210,255,.42)'); q.addColorStop(1, 'rgba(70,130,255,.25)'); g.fillStyle = q; g.fill();
  for (let i = 5; i < pts.length - 2; i += 6) { g.beginPath(); g.moveTo(...project(...l[i]).slice(0, 2)); g.lineTo(...project(...r[i]).slice(0, 2)); g.lineWidth = 1; g.strokeStyle = 'rgba(230,244,255,.5)'; g.stroke(); }
  for (const e of [l, r]) { g.beginPath(); path(e, 5); g.lineWidth = 3.400; g.strokeStyle = '#33406f'; g.stroke(); g.lineWidth = 2.100; g.strokeStyle = '#a9c2ff'; g.stroke(); g.lineWidth = 0.8; g.strokeStyle = '#fff'; g.stroke(); }
}

export class OrbitView {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d', { alpha: false }); this.k = 0; this.sparks = []; this.shake = 0; this.pull = 0; this.calm = false; }
  resize(cssW, cssH) {
    const dpr = Math.min(3, devicePixelRatio || 1), k = Math.max(0.2, Math.min(cssW / VW, cssH / VH));
    this.c.style.width = `${Math.floor(VW * k)}px`; this.c.style.height = `${Math.floor(VH * k)}px`;
    const kk = Math.min(k * dpr, 3);
    if (Math.abs(kk - this.k) < 0.001) return;
    this.k = kk; this.c.width = Math.round(VW * kk); this.c.height = Math.round(VH * kk);
    this.field = render(kk, (g, c) => paintTable(g, c, kk));
    this.rails = render(kk, paintRamp);
  }
  /** Lets go of the big pictures when the window closes. */
  free() { this.field = this.rails = null; this.c.width = 1; }
  burst(x, y, color, n = 14) { if (this.calm) return; const [a, b] = project(x, y, 10); for (let i = 0; i < n && this.sparks.length < 160; i++) { const t = Math.random() * TAU, v = 40 + Math.random() * 150; this.sparks.push({ x: a, y: b, vx: Math.cos(t) * v, vy: Math.sin(t) * v - 30, t: 0.45 + Math.random() * 0.4, color }); } }
  #lamp(x, y, r, color, on) {
    const { g } = this, [a, b, k] = project(x, y);
    if (on > 0.05) { g.globalCompositeOperation = 'lighter'; const q = g.createRadialGradient(a, b, 0, a, b, r * 2.700 * k); q.addColorStop(0, color); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = 0.55 * on; g.fillStyle = q; g.fillRect(a - r * 3, b - r * 3, r * 6, r * 6); g.globalCompositeOperation = 'source-over'; }
    g.globalAlpha = 1; disc(g, x, y, r); g.fillStyle = '#0a0c20'; g.fill(); g.globalAlpha = 0.24 + 0.76 * on; g.fillStyle = color; g.fill(); g.globalAlpha = on > 0.5 ? 0.8 : 0.25; disc(g, x - r * 0.2, y - r * 0.35, r * 0.4); g.fillStyle = '#fff'; g.fill(); g.globalAlpha = 1;
  }
  #arrow(x, y, s, color, on) {
    const { g } = this; poly(g, [[x, y - s], [x + s * 0.8, y + s * 0.5], [x, y + s * 0.1], [x - s * 0.8, y + s * 0.5]]); g.closePath();
    if (on > 0.05) { g.save(); g.shadowColor = color; g.shadowBlur = 12 * this.k * on; g.fillStyle = color; g.globalAlpha = on; g.fill(); g.restore(); }
    g.globalAlpha = 0.25 + 0.75 * on; g.fillStyle = color; g.fill(); g.globalAlpha = 1; g.lineWidth = 0.8; g.strokeStyle = 'rgba(255,255,255,.6)'; g.stroke();
  }
  #reactor(p, lit, level) {
    const { g } = this, col = [[70, 150, 255], [80, 230, 150], [255, 200, 60], [255, 90, 80]][level - 1], drop = lit ? 3 : 0;
    peg(g, p.x, p.y, 15, 15, rgb(mix(col, [8, 10, 30], 0.7)), rgb(mix(col, [255, 255, 255], 0.25)));
    const [x, y, k] = project(p.x, p.y, 21 - drop), R = 20 * k;
    g.beginPath(); g.ellipse(x, y + 3 * k, R, R * S, 0, 0, TAU); g.fillStyle = rgb(mix(col, [0, 0, 20], 0.6)); g.fill();
    const q = g.createRadialGradient(x - R * 0.35, y - R * 0.45, 1, x, y, R * 1.100); q.addColorStop(0, '#fff'); q.addColorStop(0.3, rgb(mix(col, [255, 255, 255], lit ? 0.75 : 0.3))); q.addColorStop(1, rgb(mix(col, [0, 0, 30], lit ? 0 : 0.42)));
    g.beginPath(); g.ellipse(x, y, R, R * S, 0, 0, TAU); g.fillStyle = q; g.fill(); g.lineWidth = 1.200; g.strokeStyle = rgb(mix(col, [255, 255, 255], 0.6)); g.stroke();
    g.beginPath(); g.ellipse(x, y, R * 0.5, R * 0.5 * S, 0, 0, TAU); g.lineWidth = 2.200 * k; g.strokeStyle = 'rgba(255,255,255,.85)'; g.stroke();
    if (lit) { g.globalCompositeOperation = 'lighter'; const w = g.createRadialGradient(x, y, 4, x, y, R * 2.400); w.addColorStop(0, rgb(col, 0.8)); w.addColorStop(1, rgb(col, 0)); g.fillStyle = w; g.fillRect(x - R * 3, y - R * 3, R * 6, R * 6); g.globalCompositeOperation = 'source-over'; }
  }
  #flipper(f) {
    const { g } = this, { dx, dy } = f, a = Math.atan2(dy, dx), tip = [f.x + dx * f.len, f.y + dy * f.len], pts = [];
    for (let i = 0; i <= 8; i++) { const t = a + Math.PI / 2 + Math.PI * i / 8; pts.push([f.x + Math.cos(t) * f.r0, f.y + Math.sin(t) * f.r0]); }
    for (let i = 0; i <= 8; i++) { const t = a - Math.PI / 2 + Math.PI * i / 8; pts.push([tip[0] + Math.cos(t) * f.r1, tip[1] + Math.sin(t) * f.r1]); }
    g.save(); g.translate(4, 6); poly(g, pts); g.closePath(); g.fillStyle = 'rgba(0,0,10,.45)'; g.fill(); g.restore();
    extrude(g, pts, 1, 13, [120, 24, 20], [255, 110, 70]);
    poly(g, pts, 13); g.closePath(); const [x0] = project(f.x, f.y, 13), [x1] = project(...tip, 13), q = g.createLinearGradient(x0, 0, x1 + 0.01, 0); q.addColorStop(0, '#fff'); q.addColorStop(0.4, '#ffe3cf'); q.addColorStop(1, '#ff8a5c'); g.fillStyle = q; g.fill(); g.lineWidth = 1; g.strokeStyle = '#7c1c12'; g.stroke();
    disc(g, f.x, f.y, 4, 13); g.fillStyle = '#6f7ba6'; g.fill();
  }
  #ball(x, y, z) {
    const { g } = this;
    disc(g, x + 3 + z * 0.25, y + 4 + z * 0.2, BALL_R, 0); g.fillStyle = `rgba(0,0,10,${0.5 - z * 0.005})`; g.fill();
    const [a, b, k] = project(x, y, z + BALL_R), R = BALL_R * k * 1.080, q = g.createRadialGradient(a - R * 0.38, b - R * 0.45, R * 0.08, a, b, R);
    q.addColorStop(0, '#fff'); q.addColorStop(0.28, '#dfe7f7'); q.addColorStop(0.62, '#7f8db3'); q.addColorStop(0.88, '#2b3357'); q.addColorStop(1, '#8a97c4');
    g.beginPath(); g.arc(a, b, R, 0, TAU); g.fillStyle = q; g.fill();
  }
  draw(game, alpha, dt) {
    const { g, k } = this; if (!this.field) return;
    const T = game.time, on = (id, d = 0.16) => (game.lit[id] !== undefined && T - game.lit[id] < d ? 1 : 0), blink = this.calm ? 1 : (Math.sin(T * 9) + 1) / 2, dead = game.tilted ? 0 : 1, m = game.mission, aim = m?.shot;
    this.shake = Math.max(0, this.shake - dt * 4); const sx = this.calm ? 0 : Math.sin(T * 70) * this.shake * 2.500;
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.field, 0, 0); g.setTransform(k, 0, 0, k, sx * k, 0); g.lineCap = g.lineJoin = 'round';
    // Lamps
    game.lanes.forEach((v, i) => this.#lamp(147 + i * 34, 152, 7, '#ffd34a', dead * v));
    for (let i = 0; i < FUEL; i++) this.#lamp(38, 484 - i * 36, 6, i ? '#3fe0ff' : '#ff6a4a', dead * (i < game.fuel ? (m && game.fuel === 1 ? blink : 1) : aim === 'fuel' ? blink * 0.6 : 0));
    game.signals.forEach((v, i) => { this.#lamp(350, 459 + i * 36, 6, '#4dff9a', dead * (aim === 'signals' ? blink : v ? 1 : 0)); if (!m && game.state === 'playing' && i === game.pick) this.#arrow(334, 459 + i * 36, 7, '#ffe08a', dead); });
    game.shields.forEach((v, i) => this.#lamp(i ? 360 : 32, 636, 7, '#7dff72', dead * v));
    this.#arrow(196, 456, 12, '#ffd34a', dead * (game.multiball || aim === 'ramp' ? blink : !m && game.state === 'playing' ? 0.45 + blink * 0.55 : 0.1));
    this.#arrow(351, 436, 9, '#c98bff', dead * (aim === 'warp' ? blink : 0.25)); if (aim === 'cargo') this.#arrow(128, 362, 9, '#ffb060', blink); if (aim === 'reactors') this.#arrow(238, 292, 9, '#7fc0ff', blink);
    for (let i = 0; i < 4; i++) this.#lamp(312, 408 - i * 17, 5, '#c98bff', dead * (i < game.warp ? 1 : 0));
    HOLES.forEach((p, i) => { const [x, y, s] = project(p.x, p.y), lit = dead * Math.max(on(`hole${i}`, 1), game.holes[i] ? 0.9 : aim === 'wormholes' ? blink : 0.15); g.save(); g.translate(x, y); g.scale(1, S); g.rotate(this.calm ? 0 : -T * 2.500); for (let a = 0; a < 3; a++) { g.rotate(TAU / 3); g.beginPath(); g.arc(3 * s, 0, 7 * s, 0.4, 2.600); g.lineWidth = 2; g.strokeStyle = HOLE[i]; g.globalAlpha = 0.35 + 0.65 * lit; g.stroke(); } g.restore(); g.globalAlpha = 1; });
    for (let i = 0; i < LAMPS; i++) { const a = -Math.PI / 2 + i * TAU / LAMPS; this.#lamp(196 + 52 * Math.cos(a), 566 + 52 * Math.sin(a), 7.500, '#ffe27a', dead * (i < game.lamps ? 1 : m && i < game.lamps + m.lamps ? blink * 0.7 : 0)); }
    this.#lamp(196, 786, 7, '#ffae4a', game.saveOn && game.state === 'playing' ? (game.saving ? 1 : blink) : 0);
    // Radar dish in the chute
    { const [x, y, s] = project(38, 380, 16), w = 15 * s * Math.cos(game.radar * TAU); g.fillStyle = '#13244a'; g.strokeStyle = '#8ff0ff'; g.lineWidth = 1.500; g.beginPath(); g.ellipse(x, y, 15 * s, Math.max(1, Math.abs(w) * 0.6), 0, 0, TAU); g.fill(); g.stroke(); }
    // Standing parts and balls, far to near
    const list = TABLE.reactors.map((p, i) => [p.y, () => this.#reactor(p, on(`reactor${i}`, 0.12) * dead, game.level)]);
    TABLE.drops.forEach((w, i) => { if (!game.cargo[i]) list.push([w.by + 4, () => { const f = [[w.ax, w.ay], [w.bx, w.by]], up = f.map(([x, y]) => [x - 2, y - 5]); extrude(g, [...f, up[1], up[0]], 0, 20, [130, 50, 10], [255, 190, 90]); poly(g, [...f, up[1], up[0]], 20); g.closePath(); g.fillStyle = '#ffe6b0'; g.fill(); }]); });
    TABLE.signals.forEach((w, i) => { if (on(`signal${i}`, 0.2)) list.push([w.by, () => { const [x, y] = project(366, (w.ay + w.by) / 2, 10); g.globalCompositeOperation = 'lighter'; const q = g.createRadialGradient(x, y, 0, x, y, 24); q.addColorStop(0, 'rgba(120,255,170,.9)'); q.addColorStop(1, 'rgba(120,255,170,0)'); g.fillStyle = q; g.fillRect(x - 24, y - 24, 48, 48); g.globalCompositeOperation = 'source-over'; }]); });
    for (const f of game.world.flippers) list.push([f.y + 6, () => this.#flipper(f)]);
    const high = [];
    for (const b of game.balls) { if (b.held && !(b.held - T < 0.12)) continue; const x = b.px + (b.x - b.px) * alpha, y = b.py + (b.y - b.py) * alpha; if (b.rail) high.push([x, y, lift(b.rail.s)]); else list.push([y + 3, () => this.#ball(x, y, 0)]); }
    // Plunger
    list.push([H - 1, () => { const y0 = 794 + this.pull * 34; peg(g, 386, y0, 8, 14, '#8b1d18', '#ff8a6a'); g.lineWidth = 2; g.strokeStyle = '#b9c6ee'; for (let i = 0; i < 6; i++) { const y = y0 + 8 + i * (H - y0 - 10) / 6; g.beginPath(); g.moveTo(...project(379, y, 6).slice(0, 2)); g.lineTo(...project(393, y + 4, 6).slice(0, 2)); g.stroke(); } }]);
    list.sort((a, b) => a[0] - b[0]).forEach((d) => d[1]());
    g.setTransform(1, 0, 0, 1, sx * k, 0); g.drawImage(this.rails, 0, 0); g.setTransform(k, 0, 0, k, sx * k, 0);
    for (const b of high) this.#ball(...b);
    // Sparks
    g.globalCompositeOperation = 'lighter'; this.sparks = this.sparks.filter((p) => (p.t -= dt) > 0); for (const p of this.sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; g.globalAlpha = Math.min(1, p.t * 3); g.fillStyle = p.color; g.beginPath(); g.arc(p.x, p.y, 1.800, 0, TAU); g.fill(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (game.tilted) { g.fillStyle = 'rgba(0,0,10,.45)'; g.fillRect(0, 0, VW, VH); g.textAlign = 'center'; g.fillStyle = '#ff6a5a'; g.font = `800 46px ${FONT}`; g.fillText('TILT', VW / 2, VH * 0.55); }
  }
}
