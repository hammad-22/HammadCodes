// Pinball physics: fixed steps, swept collisions, no DOM and no randomness.
// Units are table units and seconds. y grows downward.
export const STEP = 1 / 480;
export const BALL_R = 8;
export const MAX_SPEED = 2200; // 4.6 units a step, well under the ball's radius
export const GRAVITY = 900;
const REACH = BALL_R + MAX_SPEED * STEP + 0.5; // a wall farther than this cannot be touched in one step
const REST = 28; // slower impacts than this do not bounce

/** A straight wall. `front` makes it one-way: it only blocks balls on that side. */
export const wall = (ax, ay, bx, by, o = {}) => {
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
  return { ax, ay, bx, by, len, ux: dx / len, uy: dy / len, nx: dy / len, ny: -dx / len, e: 0.42, on: true, x0: Math.min(ax, bx) - REACH, x1: Math.max(ax, bx) + REACH, y0: Math.min(ay, by) - REACH, y1: Math.max(ay, by) + REACH, ...o };
};
export const post = (x, y, r, o = {}) => ({ x, y, r, e: 0.5, on: true, ...o });
export const chain = (points, o) => points.slice(1).map((p, i) => wall(...points[i], ...p, o));
export const arc = (cx, cy, r, a0, a1, n, o) => chain(Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }), o);

/** Time (0-1) at which a point moving by (dx,dy) first touches a circle, or 2. */
function hitCircle(px, py, dx, dy, cx, cy, r) {
  const fx = px - cx, fy = py - cy, b = fx * dx + fy * dy, c = fx * fx + fy * fy - r * r;
  if (b >= 0) return 2; // moving away
  if (c <= 0) return 0; // already touching and moving in
  const a = dx * dx + dy * dy, disc = b * b - a * c;
  if (disc < 0) return 2;
  const t = (-b - Math.sqrt(disc)) / a;
  return t <= 1 ? t : 2;
}
/** First contact of a swept ball with a wall. Fills `out` with the normal. */
function hitWall(b, dx, dy, w, out) {
  const rx = b.x - w.ax, ry = b.y - w.ay;
  const side = rx * w.nx + ry * w.ny;
  if (w.front && side * w.front < 0) return 2;
  const s = side >= 0 ? 1 : -1, dist = side * s, nx = w.nx * s, ny = w.ny * s;
  const vn = dx * nx + dy * ny;
  let best = 2;
  if (vn < 0) {
    const t = dist <= BALL_R ? 0 : (BALL_R - dist) / vn;
    if (t <= 1) { const along = (rx + dx * t) * w.ux + (ry + dy * t) * w.uy; if (along >= 0 && along <= w.len) { best = t; out.nx = nx; out.ny = ny; } }
  }
  if (best < 2) return best;
  if (w.front && vn >= 0) return 2;
  for (let k = 0; k < 2; k++) {
    const ex = k ? w.bx : w.ax, ey = k ? w.by : w.ay;
    const t = hitCircle(b.x, b.y, dx, dy, ex, ey, BALL_R);
    if (t < best) { best = t; const qx = b.x + dx * t - ex, qy = b.y + dy * t - ey, q = Math.hypot(qx, qy) || 1; out.nx = qx / q; out.ny = qy / q; }
  }
  return best;
}

export class Flipper {
  constructor(o) { Object.assign(this, { len: 59, r0: 8.500, r1: 5, rest: 0.5, up: -0.52, speedUp: 23, speedDown: 13, omega: 0, pressed: false }, o); this.angle = this.prev = this.rest; }
  step(dt, alive) {
    const goal = this.pressed && alive ? this.up : this.rest, d = goal - this.angle;
    this.prev = this.angle;
    const max = (d < 0 ? this.speedUp : this.speedDown) * dt;
    const move = Math.abs(d) <= max ? d : Math.sign(d) * max;
    this.angle += move;
    this.omega = move / dt;
  }
  get dx() { return Math.cos(this.angle) * this.dir; }
  get dy() { return Math.sin(this.angle); }
  /**
   * The flipper sweeps at most 2.7 units a step and the ball 4.6. Their centres
   * start at least 13 units apart, so neither can pass through the other in a step.
   */
  collide(b) {
    const dx = this.dx, dy = this.dy;
    const t = Math.max(0, Math.min(1, ((b.x - this.x) * dx + (b.y - this.y) * dy) / this.len));
    const qx = this.x + dx * this.len * t, qy = this.y + dy * this.len * t, r = this.r0 + (this.r1 - this.r0) * t + BALL_R;
    let nx = b.x - qx, ny = b.y - qy; const d = Math.hypot(nx, ny);
    if (d >= r) return 0;
    if (d < 1e-6) { nx = 0; ny = -1; } else { nx /= d; ny /= d; }
    b.x = qx + nx * r; b.y = qy + ny * r;
    const w = this.omega * this.dir, svx = -w * dy * this.len * t, svy = w * dx * this.len * t;
    const rvx = b.vx - svx, rvy = b.vy - svy, vn = rvx * nx + rvy * ny;
    if (vn >= 0) return 0.001;
    const e = -vn < 90 ? 0 : Math.abs(this.omega) > 1 ? 0.2 : 0.38;
    b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
    return -vn;
  }
}

/** A rail the ball rides, such as a ramp. It behaves like a bead on a wire. */
export class Rail {
  constructor(points, { crest, climb = 720, fall = 380, top = 430 }) {
    this.pts = [];
    for (let i = 0; i < points.length - 1; i++) {
      const [p0, p1, p2, p3] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
      for (let k = 0; k < 12; k++) { const t = k / 12, f = (j) => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t ** 3); this.pts.push([f(0), f(1)]); }
    }
    this.pts.push(points.at(-1));
    this.at = [0];
    for (let i = 1; i < this.pts.length; i++) this.at.push(this.at[i - 1] + Math.hypot(this.pts[i][0] - this.pts[i - 1][0], this.pts[i][1] - this.pts[i - 1][1]));
    this.length = this.at.at(-1);
    this.crest = this.length * crest;
    Object.assign(this, { climb, fall, top });
  }
  pos(s) {
    s = Math.max(0, Math.min(this.length, s));
    let i = 1; while (i < this.at.length - 1 && this.at[i] < s) i++;
    const t = (s - this.at[i - 1]) / (this.at[i] - this.at[i - 1] || 1), a = this.pts[i - 1], b = this.pts[i];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }
  /** Moves a ball along. Returns 'end', 'back' or ''. */
  step(b, dt) {
    const r = b.rail;
    r.v += (r.s < this.crest ? -this.climb : this.fall) * dt;
    if (r.s >= this.crest) r.v = Math.max(20, Math.min(r.v, r.v - (r.v > this.top ? 1500 * dt : 0)));
    r.s += r.v * dt;
    [b.x, b.y] = this.pos(r.s);
    if (r.s >= this.length) return 'end';
    return r.s <= 0 && r.v < 0 ? 'back' : '';
  }
}

const hit = { nx: 0, ny: 0 }, best = { nx: 0, ny: 0 };
/** Moves one free ball for one step. `onHit(thing, speed, ball)` may return a kick speed. */
export function moveBall(b, world, dt, onHit) {
  b.vy += GRAVITY * dt;
  const drag = 1 - 0.06 * dt; b.vx *= drag; b.vy *= drag;
  limit(b);
  let left = 1;
  for (let n = 0; n < 6 && left > 1e-4; n++) {
    const dx = b.vx * dt * left, dy = b.vy * dt * left;
    let t = 2, thing = null;
    for (const w of world.walls) {
      if (!w.on || b.x < w.x0 || b.x > w.x1 || b.y < w.y0 || b.y > w.y1) continue;
      const q = hitWall(b, dx, dy, w, hit);
      if (q < t) { t = q; thing = w; best.nx = hit.nx; best.ny = hit.ny; }
    }
    for (const c of world.posts) {
      if (!c.on) continue;
      const q = hitCircle(b.x, b.y, dx, dy, c.x, c.y, c.r + BALL_R);
      if (q < t) { t = q; thing = c; const nx = b.x + dx * q - c.x, ny = b.y + dy * q - c.y, d = Math.hypot(nx, ny) || 1; best.nx = nx / d; best.ny = ny / d; }
    }
    if (!thing) { b.x += dx; b.y += dy; break; }
    b.x += dx * t; b.y += dy * t;
    left *= 1 - t;
    const { nx, ny } = best, vn = b.vx * nx + b.vy * ny;
    if (vn < 0) {
      const e = -vn < REST ? 0 : thing.e;
      b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
      const kick = onHit(thing, -vn, b) || 0;
      if (kick) { const now = b.vx * nx + b.vy * ny; if (now < kick) { b.vx += (kick - now) * nx; b.vy += (kick - now) * ny; } }
      limit(b);
    }
  }
  for (const f of world.flippers) { const v = f.collide(b); if (v) { b.onFlipper = f; if (v > 60) onHit(f, v, b); } }
  limit(b);
  unstick(b, world);
}
export function limit(b) { const v = Math.hypot(b.vx, b.vy); if (v > MAX_SPEED) { b.vx *= MAX_SPEED / v; b.vy *= MAX_SPEED / v; } }

/** Pushes a ball out of anything it overlaps. Flippers and other balls can press it into a wall. */
function unstick(b, world) {
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const w of world.walls) {
      if (!w.on || b.x < w.x0 || b.x > w.x1 || b.y < w.y0 || b.y > w.y1) continue;
      const rx = b.x - w.ax, ry = b.y - w.ay, t = Math.max(0, Math.min(w.len, rx * w.ux + ry * w.uy));
      if (w.front && (rx * w.nx + ry * w.ny) * w.front < 0) continue;
      const qx = rx - w.ux * t, qy = ry - w.uy * t, d = Math.hypot(qx, qy);
      if (d < BALL_R - 0.01 && d > 1e-9) { b.x += qx / d * (BALL_R - d); b.y += qy / d * (BALL_R - d); moved = true; }
    }
    for (const c of world.posts) {
      if (!c.on) continue;
      const qx = b.x - c.x, qy = b.y - c.y, d = Math.hypot(qx, qy), r = c.r + BALL_R;
      if (d < r - 0.01 && d > 1e-9) { b.x += qx / d * (r - d); b.y += qy / d * (r - d); moved = true; }
    }
    if (!moved) return;
  }
}
/** Equal-mass bounce between free balls. */
export function bounceBalls(balls, world, onHit) {
  for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
    const a = balls[i], b = balls[j];
    if (a.rail || b.rail || a.held || b.held) continue;
    let nx = b.x - a.x, ny = b.y - a.y; const d = Math.hypot(nx, ny);
    if (d >= BALL_R * 2) continue;
    if (d < 1e-6) { nx = 1; ny = 0; } else { nx /= d; ny /= d; }
    const push = (BALL_R * 2 - d) / 2;
    a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
    const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (vn < 0) { const k = vn * 0.96; a.vx += k * nx; a.vy += k * ny; b.vx -= k * nx; b.vy -= k * ny; if (-vn > 60) onHit({ id: 'ball' }, -vn, a); }
    unstick(a, world); unstick(b, world);
  }
}
