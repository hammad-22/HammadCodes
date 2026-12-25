// More screen savers. Each one returns a function that draws a frame.
// frame(context, width, height, seconds since the last frame, seconds running)
import { timeText } from '../core/region.js';
import { settings } from '../core/settings.js';

const rnd = (a, b) => a + Math.random() * (b - a), any = (list) => list[Math.floor(Math.random() * list.length)];
const black = (x, W, H) => { x.fillStyle = '#000'; x.fillRect(0, 0, W, H); };

function starfield() {
  const stars = Array.from({ length: 260 }, () => ({ x: rnd(-1, 1), y: rnd(-1, 1), z: rnd(0.05, 1) }));
  return (x, W, H, dt) => {
    black(x, W, H); const m = Math.max(W, H) / 2; x.lineCap = 'round';
    for (const s of stars) {
      const was = s.z; s.z -= dt * 0.28; if (s.z < 0.03) { Object.assign(s, { x: rnd(-1, 1), y: rnd(-1, 1), z: 1 }); continue; }
      const px = W / 2 + (s.x / s.z) * m * 0.5, py = H / 2 + (s.y / s.z) * m * 0.5; if (px < -20 || py < -20 || px > W + 20 || py > H + 20) { Object.assign(s, { x: rnd(-1, 1), y: rnd(-1, 1), z: 1 }); continue; }
      const tail = Math.min(1, was + 0.012), light = Math.round(255 * Math.min(1, 1.15 - s.z)); x.strokeStyle = `rgb(${light},${light},${light})`; x.lineWidth = Math.max(1, (1 - s.z) * m / 170);
      x.beginPath(); x.moveTo(W / 2 + (s.x / tail) * m * 0.5, H / 2 + (s.y / tail) * m * 0.5); x.lineTo(px, py + 0.01); x.stroke();
    }
  };
}

function mystify() {
  const shapes = [0, 180].map((hue) => ({ hue, trail: [], p: Array.from({ length: 4 }, () => ({ x: Math.random(), y: Math.random(), dx: rnd(0.12, 0.3) * any([-1, 1]), dy: rnd(0.12, 0.3) * any([-1, 1]) })) }));
  let since = 1;
  return (x, W, H, dt) => {
    black(x, W, H); since += dt; const keep = since > 0.045; if (keep) since = 0;
    for (const s of shapes) {
      s.hue = (s.hue + dt * 14) % 360;
      for (const p of s.p) for (const [k, d] of [['x', 'dx'], ['y', 'dy']]) { p[k] += p[d] * dt; if (p[k] < 0 || p[k] > 1) { p[k] = Math.max(0, Math.min(1, p[k])); p[d] = -Math.sign(p[d]) * rnd(0.12, 0.3); } }
      if (keep) { s.trail.push({ hue: s.hue, at: s.p.map((p) => [p.x, p.y]) }); if (s.trail.length > 9) s.trail.shift(); }
      x.lineWidth = Math.max(1, Math.min(W, H) / 500);
      s.trail.forEach((t, i) => { x.strokeStyle = `hsl(${t.hue} 95% ${22 + i * 4.5}%)`; x.beginPath(); t.at.forEach(([a, b], n) => (n ? x.lineTo(a * W, b * H) : x.moveTo(a * W, b * H))); x.closePath(); x.stroke(); });
    }
  };
}

// Pipes grow through a grid of points. Every piece is kept, so far ones can be painted first.
function pipes() {
  const N = 9, COLORS = [[208, 60, 48], [58, 140, 220], [70, 170, 80], [232, 180, 52], [170, 90, 200], [190, 196, 208], [236, 130, 50]];
  const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  let parts, used, live, wait = 0, made, hold = 0, turn;
  const key = (p) => p.join(), open = (p) => p.every((v) => v >= 0 && v < N) && !used.has(key(p));
  const begin = () => { for (let i = 0; i < 60; i++) { const p = [0, 0, 0].map(() => Math.floor(rnd(0, N))); if (open(p)) { used.add(key(p)); parts.push({ a: p, ball: 1.5, c: COLORS[made % COLORS.length] }); live.push({ p, d: any(DIRS), c: COLORS[made++ % COLORS.length], left: Math.floor(rnd(30, 90)) }); return; } } };
  const reset = () => { parts = []; used = new Set(); live = []; made = Math.floor(rnd(0, 7)); hold = 0; turn = rnd(-0.6, 0.6); begin(); begin(); };
  function grow() {
    for (const w of [...live]) {
      const ways = DIRS.filter((d) => open(w.p.map((v, i) => v + d[i])));
      if (!ways.length || !w.left--) { parts.push({ a: w.p, ball: 1.5, c: w.c }); live.splice(live.indexOf(w), 1); if (made < 40) begin(); continue; }
      const d = ways.includes(w.d) && Math.random() < 0.72 ? w.d : any(ways), to = w.p.map((v, i) => v + d[i]);
      if (d !== w.d) parts.push({ a: w.p, ball: Math.random() < 0.3 ? 1.45 : 1.02, c: w.c }); parts.push({ a: w.p, b: to, c: w.c }); used.add(key(to)); w.p = to; w.d = d;
    }
  }
  reset();
  return (x, W, H, dt) => {
    wait += dt; while (wait > 0.07) { wait -= 0.07; if (parts.length < 620 && live.length) grow(); else if ((hold += 0.07) > 3) reset(); }
    black(x, W, H); const m = Math.max(W, H * 1.2), c = Math.cos(turn), s = Math.sin(turn), mid = (N - 1) / 2;
    const at = (p) => { const X = p[0] - mid, Y = p[1] - mid, Z = p[2] - mid, z = X * s + Z * c, k = m / (z + 13.5); return [W / 2 + (X * c - Z * s) * k, H / 2 + Y * k * 0.94, k * 0.19, z]; };
    const seen = parts.map((q) => { const a = at(q.a), b = q.b && at(q.b); return { q, a, b, z: b ? (a[3] + b[3]) / 2 : a[3] - 0.02 }; }).sort((a, b) => b.z - a.z);
    for (const { q, a, b, z } of seen) {
      const dim = Math.max(0.35, 1 - (z + 6) / 20), col = (f) => `rgb(${q.c.map((v) => Math.min(255, Math.round((v * f + Math.max(0, f - 1) * 120) * dim))).join()})`;
      if (!b) { const r = a[2] * q.ball, g = x.createRadialGradient(a[0] - r * 0.35, a[1] - r * 0.4, r * 0.05, a[0], a[1], r); g.addColorStop(0, col(1.7)); g.addColorStop(0.35, col(1.05)); g.addColorStop(1, col(0.38)); x.fillStyle = g; x.beginPath(); x.arc(a[0], a[1], r, 0, 7); x.fill(); continue; }
      const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy); if (len < 0.5) continue; b[0] += dx / len; b[1] += dy / len; let nx = -dy / len, ny = dx / len; if (nx + ny * 1.2 < 0) { nx = -nx; ny = -ny; }
      const w = (a[2] + b[2]) / 2, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, g = x.createLinearGradient(mx - nx * w, my - ny * w, mx + nx * w, my + ny * w); g.addColorStop(0, col(0.75)); g.addColorStop(0.3, col(1.6)); g.addColorStop(0.55, col(0.95)); g.addColorStop(1, col(0.36));
      x.fillStyle = g; x.beginPath(); x.moveTo(a[0] - nx * a[2], a[1] - ny * a[2]); x.lineTo(b[0] - nx * b[2], b[1] - ny * b[2]); x.lineTo(b[0] + nx * b[2], b[1] + ny * b[2]); x.lineTo(a[0] + nx * a[2], a[1] + ny * a[2]); x.fill();
    }
  };
}

function marquee() {
  let at = 0, y = 0.5;
  return (x, W, H, dt) => {
    const text = settings.get('marqueeText'), size = Math.max(14, H * 0.13); black(x, W, H); x.font = `700 ${size}px Tahoma, Verdana, sans-serif`; x.textAlign = 'left'; x.textBaseline = 'middle';
    const w = x.measureText(text).width; at += dt * W * 0.16; if (at > W + w) { at = 0; y = rnd(0.15, 0.85); }
    const g = x.createLinearGradient(0, H * y - size / 2, 0, H * y + size / 2); g.addColorStop(0, '#9cc8ff'); g.addColorStop(0.5, '#3a7bea'); g.addColorStop(1, '#ffb35c'); x.fillStyle = g; x.fillText(text, W - at, H * y); x.textBaseline = 'alphabetic';
  };
}

function slides(list) {
  const pics = list.map((src) => { const i = new Image(); i.src = src; return i; }); let at = 0, t = 0;
  const put = (x, W, H, im, alpha) => { if (!im?.complete || !im.naturalWidth) return; const k = Math.min(W / im.naturalWidth, H / im.naturalHeight) * 0.9, w = im.naturalWidth * k, h = im.naturalHeight * k; x.globalAlpha = alpha; x.drawImage(im, (W - w) / 2, (H - h) / 2, w, h); x.globalAlpha = 1; };
  return (x, W, H, dt) => {
    black(x, W, H); if (!pics.length) { x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `${Math.max(9, H * 0.035)}px Tahoma, sans-serif`; x.fillText('There are no pictures in My Pictures.', W / 2, H / 2); return; }
    t += dt; if (t > 6) { t = 0; at = (at + 1) % pics.length; } const fade = Math.min(1, t / 0.9); if (fade < 1) put(x, W, H, pics[(at + pics.length - 1) % pics.length], 1 - fade); put(x, W, H, pics[at], fade);
  };
}

function beziers() {
  const loops = [200, 20].map((hue) => ({ hue, trail: [], p: Array.from({ length: 4 }, () => ({ x: Math.random(), y: Math.random(), dx: rnd(0.08, 0.24) * any([-1, 1]), dy: rnd(0.08, 0.24) * any([-1, 1]) })) }));
  let since = 1;
  return (x, W, H, dt) => {
    black(x, W, H); since += dt; const keep = since > 0.035; if (keep) since = 0; x.lineWidth = Math.max(1, Math.min(W, H) / 420);
    for (const s of loops) {
      s.hue = (s.hue + dt * 10) % 360;
      for (const p of s.p) for (const [k, d] of [['x', 'dx'], ['y', 'dy']]) { p[k] += p[d] * dt; if (p[k] < 0 || p[k] > 1) { p[k] = Math.max(0, Math.min(1, p[k])); p[d] = -Math.sign(p[d]) * rnd(0.08, 0.24); } }
      if (keep) { s.trail.push({ hue: s.hue, at: s.p.map((p) => [p.x, p.y]) }); if (s.trail.length > 16) s.trail.shift(); }
      // A closed curve through the middle of each side, pulled toward the corners.
      s.trail.forEach((t, i) => { const n = t.at.length, mid = (k) => { const a = t.at[k % n], b = t.at[(k + 1) % n]; return [(a[0] + b[0]) / 2 * W, (a[1] + b[1]) / 2 * H]; }; x.strokeStyle = `hsl(${t.hue} 95% ${14 + i * 3.2}%)`; x.beginPath(); x.moveTo(...mid(0)); for (let k = 1; k <= n; k++) x.quadraticCurveTo(t.at[k % n][0] * W, t.at[k % n][1] * H, ...mid(k)); x.stroke(); });
    }
  };
}

// A box whose sides swell into a ball and past it, into petals, and back.
function flowerbox() {
  const N = 9, COLORS = [[230, 60, 60], [60, 130, 240], [70, 190, 80], [245, 200, 50], [180, 80, 220], [250, 140, 40]], SIDES = [[0, 1, 2, 1], [0, 1, 2, -1], [1, 2, 0, 1], [1, 2, 0, -1], [2, 0, 1, 1], [2, 0, 1, -1]];
  const grid = SIDES.map(([a, b, c, s]) => Array.from({ length: (N + 1) ** 2 }, (_, i) => { const p = [0, 0, 0]; p[a] = (i % (N + 1)) / N * 2 - 1; p[b] = (Math.floor(i / (N + 1)) / N * 2 - 1) * s; p[c] = s; const l = Math.hypot(...p); return { p, l }; }));
  return (x, W, H, dt, t) => {
    black(x, W, H); const swell = 0.5 - 1.15 * Math.cos(t * 0.7), size = Math.min(W, H) * 0.95, [ca, sa, cb, sb] = [Math.cos(t * 0.6), Math.sin(t * 0.6), Math.cos(t * 0.43), Math.sin(t * 0.43)], ox = W / 2 + Math.sin(t * 0.21) * Math.max(0, W - size) * 0.4, oy = H / 2 + Math.sin(t * 0.33) * H * 0.06, faces = [];
    grid.forEach((side, k) => {
      const v = side.map(({ p, l }) => { const f = Math.max(0.16, 1 + swell * (1.3 / l - 1)) , [a, b, c] = p.map((q) => q * f), X = a * ca + c * sa, z = -a * sa + c * ca, Y = b * cb - z * sb, Z = b * sb + z * cb, d = size / (Z + 5.4); return [ox + X * d, oy + Y * d, Z, X, Y]; });
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const q = [v[j * (N + 1) + i], v[j * (N + 1) + i + 1], v[(j + 1) * (N + 1) + i + 1], v[(j + 1) * (N + 1) + i]], e = [q[2][3] - q[0][3], q[2][4] - q[0][4], q[2][2] - q[0][2]], g = [q[3][3] - q[1][3], q[3][4] - q[1][4], q[3][2] - q[1][2]];
        const n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]], len = Math.hypot(...n) || 1, light = Math.abs((n[0] * -0.4 + n[1] * -0.6 + n[2] * -0.7) / len); faces.push({ q, z: (q[0][2] + q[2][2]) / 2, k: (i + j) % 2 ? k : (k + 1) % 6, light });
      }
    });
    faces.sort((a, b) => b.z - a.z); x.lineWidth = 1;
    for (const f of faces) { const c = COLORS[f.k].map((c0) => Math.min(255, Math.round(c0 * (0.25 + 0.75 * f.light) + 150 * f.light ** 12))); x.fillStyle = x.strokeStyle = `rgb(${c})`; x.beginPath(); f.q.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); x.fill(); x.stroke(); }
  };
}

// Solid letters that turn from side to side: the same words drawn many times, each a little farther back.
function text3d() {
  let px = 0.5, py = 0.5, dx = 0.05, dy = 0.037;
  return (x, W, H, dt, t) => {
    const text = settings.get('text3dClock') ? timeText(Date.now()) : settings.get('text3d'), turn = Math.sin(t * 0.8) * 1.15, tip = Math.sin(t * 0.5) * 0.22; black(x, W, H);
    x.save(); x.font = '900 100px Tahoma, Verdana, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const wide = x.measureText(text).width, k = Math.min(W * 0.62 / wide, H * 0.0034), c = Math.cos(turn), s = Math.sin(turn), LAYERS = 26, DEPTH = 30, w = wide * k, h = 100 * k;
    px += dx * dt; py += dy * dt; if (px < 0 || px > 1) { dx = -dx; px = Math.max(0, Math.min(1, px)); } if (py < 0 || py > 1) { dy = -dy; py = Math.max(0, Math.min(1, py)); }
    const cx = W / 2 + (px - 0.5) * Math.max(0, W - w * 1.05), cy = H / 2 + (py - 0.5) * Math.max(0, H - h * 1.5);
    for (let i = LAYERS; i >= 0; i--) {
      const z = (i / LAYERS - 0.5) * DEPTH; x.setTransform(c * k, 0, 0, k * Math.cos(tip), cx - z * s * k, cy + z * tip * k);
      if (i) { const f = 0.45 + 0.35 * Math.abs(s) - i / LAYERS * 0.15; x.fillStyle = `rgb(${[52, 104, 214].map((v) => Math.round(v * f)).join()})`; } else { const g = x.createLinearGradient(-wide / 2, -50, wide / 2, 50), at = 0.5 + 0.45 * Math.sin(t * 0.8); g.addColorStop(0, '#3a7bea'); g.addColorStop(Math.max(0.01, Math.min(0.99, at)), '#e4f0ff'); g.addColorStop(1, '#2f62cf'); x.fillStyle = g; }
      x.fillText(text, 0, 0);
    }
    x.restore();
  };
}

export const EXTRA = { beziers, flowerbox, text3d, blank: () => black, marquee, mystify, pictures: slides, pipes, starfield };
