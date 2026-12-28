// Powder Run: the hill, the skier and the rules. Distances are in the pixels of
// the picture, ten to a meter. No DOM.
export const CELL = 110, METER = 10, FALLS = 3, STYLE_TIME = 60, GATES = 26, MISS = 3, FIRST_BALL = 2000, HILL = 7;
export const MODES = { free: 'Free Run', slalom: 'Slalom', style: 'Freestyle' };
const GRAVITY = 520, FAST = 340, TUCK = 470, BALL_SPEED = 385, BALL_TIME = 16, RAD = Math.PI / 180;
/** What stands on the hill: half width, depth and height of the part that stops a skier. */
export const THINGS = { pine: [9, 7, 62], fir: [7, 6, 40], rock: [15, 8, 15], stump: [10, 6, 11], mogul: [26, 9, 0], ramp: [24, 9, 0], snowman: [11, 6, 26] };

function hash(a, b, c) { let n = (a * 374761393 + b * 668265263 + c * 1274126177) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); n = Math.imul(n ^ (n >>> 16), 2246822519); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; }

/** The slalom course: gates { x, y, w }, to be passed between the poles. */
export function course(seed = HILL) {
  const out = []; let x = 0;
  for (let i = 0; i < GATES; i++) { const side = i % 2 ? 1 : -1; x = side * (45 + hash(seed, i, 91) * 85); out.push({ x, y: 420 + i * 235, w: 82 }); }
  return out;
}

export class Run {
  constructor(mode = 'free', seed = 1) { this.mode = mode; this.seed = seed; this.gates = mode === 'slalom' ? course() : []; this.end = mode === 'slalom' ? this.gates.at(-1).y + 260 : Infinity; this.reset(); }
  reset() { Object.assign(this, { state: 'ready', x: 0, y: 0, z: 0, vz: 0, a: 0, v: 0, spin: 0, air: 0, time: 0, down: 0, falls: 0, points: 0, missed: 0, gate: 0, passed: [], ball: null, nextBall: FIRST_BALL * METER, why: '' }); this.gone = new Set(); }
  get meters() { return Math.max(0, Math.floor(this.y / METER)); }
  get score() { return this.mode === 'free' ? this.meters + this.points : this.points; }
  /** The time that counts in the slalom, with what the missed gates cost. */
  get total() { return this.time + this.missed * MISS; }
  get left() { return Math.max(0, STYLE_TIME - this.time); }

  /** The first push, however short. */
  begin() { if (this.state === 'ready') this.state = 'run'; }

  /** The line through the gates at this height, which stays clear of trees. */
  #line(y) { const g = this.gates; if (!g.length || y > this.end) return null; const i = g.findIndex((q) => q.y > y); if (i === 0) return g[0].x * Math.max(0, y / g[0].y); if (i < 0) return g.at(-1).x; const a = g[i - 1], b = g[i]; return a.x + (b.x - a.x) * ((y - a.y) / (b.y - a.y)); }
  /** What stands in one square of the hill, or null. The same hill comes back every time. */
  thing(cx, cy) {
    const { seed } = this, h = hash(seed, cx, cy); if (cy < 2 && Math.abs(cx) < 2) return null;
    if (h > Math.min(0.62, 0.42 + cy * 0.0007)) return null;
    const x = (cx + 0.12 + hash(seed + 1, cx, cy) * 0.76) * CELL, y = (cy + 0.12 + hash(seed + 2, cx, cy) * 0.76) * CELL, r = hash(seed + 3, cx, cy), line = this.#line(y);
    if (line !== null && Math.abs(x - line) < 95) return null; if (this.mode === 'slalom' && y > this.end - 60) return null;
    const fun = this.mode === 'style' ? 0.34 : this.mode === 'free' ? 0.09 : 0, kind = r < fun ? 'ramp' : r < fun + 0.16 ? 'mogul' : r < fun + 0.19 ? 'snowman' : r < 0.6 ? 'pine' : r < 0.78 ? 'fir' : r < 0.91 ? 'rock' : 'stump';
    return { kind, x, y, id: `${cx},${cy}` };
  }
  /** Everything between two heights and two sides, the farthest first. */
  things(x0, y0, x1, y1) { const out = []; for (let cy = Math.floor(y0 / CELL); cy <= y1 / CELL; cy++) for (let cx = Math.floor(x0 / CELL); cx <= x1 / CELL; cx++) { const t = this.thing(cx, cy); if (t) out.push(t); } return out.sort((a, b) => a.y - b.y); }

  /**
   * One moment. `aim` is the angle to turn to, -90 for left, 0 for straight down and
   * 90 for right; `turn` is -1, 0 or 1 from the keys. Returns what happened.
   */
  step(dt, { aim = null, turn = 0, tuck = false, hop = false } = {}) {
    const out = []; if (['over', 'done'].includes(this.state)) return out;
    if (this.state === 'ready') { if (aim === null && !turn && !tuck && !hop) return out; this.state = 'run'; }
    this.time += dt; if (this.mode === 'style' && this.time >= STYLE_TIME && !this.z) { this.#stop('done', 'time', out); return out; }
    if (this.state === 'fallen') { this.down -= dt; if (this.down <= 0) { this.state = 'run'; this.a = 0; } this.#roll(dt, out); return out; }
    const flying = this.z > 0 || this.vz > 0;
    if (flying) {
      const way = turn || (aim === null ? 0 : Math.abs(aim - this.a) > 25 ? Math.sign(aim - this.a) : 0);
      this.spin += way * 430 * dt; this.air += dt; this.vz -= GRAVITY * dt; this.z += this.vz * dt;
      if (this.z <= 0) this.#land(out);
    } else {
      const most = (tuck ? 95 : 210) * dt; if (turn) this.a += turn * most; else if (aim !== null) this.a += Math.max(-most, Math.min(most, aim - this.a)); this.a = Math.max(-90, Math.min(90, this.a));
      const slope = Math.max(0, Math.cos(this.a * RAD)), want = (tuck ? TUCK : FAST) * slope ** 0.75; this.v += (want - this.v) * Math.min(1, dt * (want > this.v ? 0.95 : 2.2));
      if (hop && this.v > 40) { this.vz = 118; this.z = 0.01; this.spin = this.air = 0; out.push({ type: 'hop' }); }
    }
    this.x += Math.sin(this.a * RAD) * this.v * dt; this.y += Math.cos(this.a * RAD) * this.v * dt;
    if (this.state === 'run') this.#meet(out); this.#pass(out); this.#roll(dt, out); return out;
  }
  #land(out) {
    this.z = this.vz = 0; const turns = Math.round(Math.abs(this.spin) / 360), off = Math.abs(Math.abs(this.spin) - turns * 360), air = this.air; this.spin = this.air = 0;
    if (off > 75) { this.#fall('landing', out); return; }
    const won = air > 0.6 || turns ? Math.round(air * 40) + turns * turns * 100 : 0; this.points += won; out.push({ type: 'land', points: won, turns });
  }
  #fall(by, out) {
    this.falls++; this.v = this.z = this.vz = this.spin = this.air = 0; this.state = 'fallen'; this.down = 1.2; out.push({ type: 'fall', by });
    if (this.mode === 'free' && this.falls >= FALLS) this.#stop('over', 'falls', out);
  }
  #stop(state, why, out) { this.state = state; this.why = why; out.push({ type: 'end', why }); }
  #meet(out) {
    for (const t of this.things(this.x - 60, this.y - 40, this.x + 60, this.y + 40)) {
      const [w, d, tall] = THINGS[t.kind]; if (this.gone.has(t.id) || Math.abs(t.x - this.x) > w + 4 || Math.abs(t.y - this.y) > d) continue;
      if (tall ? this.z > tall : this.z > 4) continue; this.gone.add(t.id);
      if (t.kind === 'ramp' || t.kind === 'mogul') { const up = t.kind === 'ramp' ? 150 + this.v * 0.42 : this.v > 170 ? 40 + this.v * 0.24 : 0; if (up) { this.vz = up; this.z = 0.01; this.spin = this.air = 0; out.push({ type: t.kind }); } } else if (t.kind === 'snowman') { this.points += 25; this.v *= 0.8; out.push({ type: 'snowman', points: 25, x: t.x, y: t.y }); } else { this.#fall(t.kind, out); return; }
    }
  }
  #pass(out) {
    const g = this.gates[this.gate]; if (g && this.y >= g.y) { const ok = Math.abs(this.x - g.x) <= g.w / 2 + 3; this.passed.push(ok); this.gate++; if (!ok) this.missed++; out.push({ type: ok ? 'gate' : 'miss' }); }
    if (this.y >= this.end) this.#stop('done', 'finish', out);
  }
  /** The giant snowball that comes after a long free run. Tucking is the way to outrun it. */
  #roll(dt, out) {
    if (this.mode !== 'free' || this.state === 'over') return;
    if (!this.ball) { if (this.y >= this.nextBall) { this.ball = { x: this.x + 30, y: this.y - 420, r: 34, t: 0, turn: 0 }; out.push({ type: 'ball' }); } return; }
    const b = this.ball; b.t += dt; b.y += BALL_SPEED * dt; b.turn += (BALL_SPEED / b.r) * dt; b.x += Math.max(-170, Math.min(170, (this.x - b.x) * 2)) * dt; b.r = Math.min(46, b.r + dt);
    if (Math.hypot(b.x - this.x, (b.y - this.y) * 1.3) < b.r && this.z < b.r * 1.4) { this.v = 0; this.#stop('over', 'ball', out); return; }
    if (b.t > BALL_TIME) { this.points += 500; this.ball = null; this.nextBall = this.y + FIRST_BALL * METER * 0.75; out.push({ type: 'escaped', points: 500, x: b.x, y: b.y }); }
  }
}
/** 83.25 as "1:23.2". */
export const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}.${Math.floor((t * 10 + 1e-6) % 10)}`;
