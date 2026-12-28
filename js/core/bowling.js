// Ten-pin bowling: the score sheet, and what the ball and the cans do. No page in here.
export const FRAMES = 10;

/** One player's score. `roll(n)` takes how many fell; everything else is worked out from the rolls. */
export class Sheet {
  constructor() { this.frames = [[]]; }
  get frame() { return this.frames.length - 1; }
  get done() { const f = this.frames[FRAMES - 1]; return !!f && (f.length === 3 || (f.length === 2 && f[0] + f[1] < 10)); }
  /** How many are standing before the next roll. */
  get standing() { const f = this.frames.at(-1); let left = 10; for (const n of f) { left -= n; if (left <= 0) left = 10; } return left; }
  /** True when the next roll begins with all ten set up again. */
  get fresh() { return this.standing === 10; }
  roll(n) {
    if (this.done) return;
    const f = this.frames.at(-1); f.push(Math.max(0, Math.min(this.standing, n)));
    if (this.frame < FRAMES - 1 && (f.length === 2 || f[0] === 10)) this.frames.push([]);
  }
  /** For each frame begun: the marks to write in its boxes, and the total so far, or null while a strike or spare still waits. */
  rows() {
    const all = this.frames.flat(); let at = 0, sum = 0, open = true;
    return this.frames.map((f, i) => {
      const next = (k) => all[at + k], last = i === FRAMES - 1; let worth = null;
      if (last) { if (this.done) worth = f.reduce((a, b) => a + b, 0); } else if (f[0] === 10) { if (next(2) !== undefined) worth = 10 + next(1) + next(2); } else if (f.length === 2) { if (f[0] + f[1] < 10) worth = f[0] + f[1]; else if (next(2) !== undefined) worth = 10 + next(2); }
      at += f.length; if (worth === null) open = false; else if (open) sum += worth;
      let left = 10; const marks = f.map((n) => { const full = left === 10; left -= n; const m = left === 0 ? (full ? 'X' : '/') : n === 0 ? '-' : String(n); if (left === 0) left = 10; return m; });
      return { marks, total: open && f.length ? sum : null };
    });
  }
  get total() { return this.rows().reduce((t, r) => r.total ?? t, 0); }
}

// Meters, with a lane shorter than a real one so that the cans can be seen from the line.
export const LANE = { half: 0.525, end: 9, gutter: 0.75, back: 10.5 }, BALL = 0.108, CAN = 0.06;
export const SPOTS = [[0, 0], [-1, 1], [1, 1], [-2, 2], [0, 2], [2, 2], [-3, 3], [-1, 3], [1, 3], [3, 3]].map(([x, z]) => [x * 0.1524, LANE.end + z * 0.264]);

export class Alley {
  constructor(random = Math.random) { this.random = random; this.set(); }
  /** Puts the cans up: all ten, or only the ones named. */
  set(which = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) { const j = () => (this.random() - 0.5) * 0.006; this.cans = which.map((n) => ({ n, x: SPOTS[n][0] + j(), z: SPOTS[n][1] + j(), vx: 0, vz: 0, down: false, tilt: 0, dx: 0, dz: 1, since: 0 })); this.ball = null; this.time = 0; }
  get up() { return this.cans.filter((c) => !c.down).map((c) => c.n); }
  /** x is where it starts, -1 to 1; aim turns it, -1 to 1; speed 0 to 1; spin curves it late, -1 to 1. */
  throw({ x = 0, aim = 0, speed = 0.6, spin = 0 }) {
    const wild = () => (this.random() - 0.5) * 2, v = 5 + speed * 5, a = aim * 0.07 + wild() * (0.004 + speed * 0.005);
    this.ball = { x: x * (LANE.half - BALL), z: 0, vx: Math.sin(a) * v, vz: Math.cos(a) * v, spin: spin + wild() * 0.04, gutter: 0, gone: false, turn: 0 }; this.time = 0;
  }
  /** Moves everything on by a little, and tells what was heard. */
  step(dt) {
    const heard = [], b = this.ball; this.time += dt;
    if (b && !b.gone) {
      if (!b.gutter && b.z > LANE.end * 0.45 && b.z < LANE.end) b.vx += b.spin * 1.5 * dt; // the oil ends here, and the spin takes hold
      b.x += b.vx * dt; b.z += b.vz * dt; b.turn += (Math.hypot(b.vx, b.vz) * dt) / BALL;
      if (!b.gutter && Math.abs(b.x) > LANE.half && b.z < LANE.end + 0.9) { b.gutter = Math.sign(b.x); heard.push({ type: 'gutter' }); }
      if (b.gutter) { b.x = b.gutter * (LANE.half + 0.11); b.vx = 0; }
      if (b.z > LANE.back || b.vz < 0.05) { b.gone = true; heard.push({ type: 'pit' }); }
    }
    for (const c of this.cans) {
      if (c.gone) continue;
      if (b && !b.gone && !b.gutter) this.#hit(b, c, BALL + CAN, 6.8, 1.5, heard);
      if (!c.vx && !c.vz && (!c.down || c.tilt === 1)) continue;
      c.x += c.vx * dt; c.z += c.vz * dt; const v = Math.hypot(c.vx, c.vz), slow = Math.max(0, v - (c.down ? 2.6 : 4) * dt); c.vx *= slow / (v || 1); c.vz *= slow / (v || 1);
      if (c.down) { c.since += dt; c.tilt = Math.min(1, c.tilt + dt * (2.4 + Math.min(3, v))); }
      if (Math.abs(c.x) > LANE.gutter) { c.x = Math.sign(c.x) * LANE.gutter; c.vx *= -0.55; }
      if (c.z > LANE.back) { c.gone = true; c.vx = c.vz = 0; }
    }
    // A can on its side reaches further than one that stands.
    for (let i = 0; i < this.cans.length; i++) for (let j = i + 1; j < this.cans.length; j++) { const p = this.cans[i], q = this.cans[j]; if (p.gone || q.gone || (p.down && q.down)) continue; const long = (c) => (c.down ? CAN + 0.035 * Math.min(1, c.since / 0.16) : CAN); this.#hit(p, q, long(p) + long(q), 1.5, 1.5, heard); }
    return heard;
  }
  #hit(a, c, reach, ma, mc, heard) {
    const nx = c.x - a.x, nz = c.z - a.z, d = Math.hypot(nx, nz); if (d >= reach || !d) return;
    const ux = nx / d, uz = nz / d, rel = (a.vx - c.vx) * ux + (a.vz - c.vz) * uz; if (rel <= 0) return;
    const j = (1.62 * rel) / (1 / ma + 1 / mc); a.vx -= (j / ma) * ux; a.vz -= (j / ma) * uz; c.vx += (j / mc) * ux; c.vz += (j / mc) * uz;
    for (const p of [a, c]) if (p.n !== undefined && !p.down && Math.hypot(p.vx, p.vz) > 0.35) { p.down = true; const v = Math.hypot(p.vx, p.vz); p.dx = p.vx / v; p.dz = p.vz / v; }
    heard.push({ type: 'can', force: Math.min(1, rel / 8) });
  }
  get still() { return !!this.ball?.gone && this.cans.every((c) => c.gone || (Math.hypot(c.vx, c.vz) < 0.02 && (!c.down || c.tilt === 1))); }
  /** Runs a whole roll at once. Returns how many fell. */
  finish() { const before = this.cans.filter((c) => !c.down).length; for (let i = 0; i < 5000 && !this.still; i++) this.step(1 / 240); return before - this.up.length; }
}

/** What the computer tries: the pocket with all ten up, and otherwise the middle of what is left. */
export function computerThrow(up, random = Math.random) {
  const err = () => (random() + random() - 1), full = up.length === 10, first = full ? null : up.reduce((a, n) => (SPOTS[n][1] < SPOTS[a][1] ? n : a), up[0]);
  const want = full ? 0.062 : SPOTS[first][0] + (up.length > 1 ? Math.sign(up.reduce((t, n) => t + SPOTS[n][0] - SPOTS[first][0], 0)) * 0.05 : 0), x = 0.35 * (want < 0 ? 1 : -1) * (full ? -1 : 1), start = x * (LANE.half - BALL);
  return { x, aim: Math.max(-1, Math.min(1, Math.atan2(want - start, LANE.end) / 0.07 + err() * 0.3)), speed: 0.55 + err() * 0.15, spin: 0 };
}
