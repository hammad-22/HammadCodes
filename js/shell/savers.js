// Six more screen savers. Each one returns a function that draws a frame.
// frame(context, width, height, seconds since the last frame, seconds running)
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

export const EXTRA = { blank: () => black, marquee, mystify, pictures: slides, pipes, starfield };
