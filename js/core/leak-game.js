// The rules of Light Leak, with nothing drawn and nothing heard. Lights bounce
// about a darkroom; the player pulls curtains across it, and whatever has no
// light in it goes dark. Lengths are in squares, times in seconds.
export const W = 32, H = 20, R = 0.42, GOAL = 75, PULL = 11;
const STEP = 1 / 120, POCKET = 12;
/** What each light does. `soft` ones slip through a curtain while it is being pulled. */
export const LIGHTS = {
  w: { name: 'white', speed: 6 },
  b: { name: 'blue', speed: 9.5 },
  r: { name: 'red', speed: 6.5, soft: true },
  a: { name: 'amber', speed: 6, turns: true },
};
/** Rooms: the lights in them, the furniture as [x, y, width, height], and the seconds allowed. */
export const ROOMS = [
  { name: 'The closet', lights: 'w', blocks: [], time: 90 },
  { name: 'Two bulbs', lights: 'ww', blocks: [], time: 100 },
  { name: 'Safelight', lights: 'wr', blocks: [], time: 100 },
  { name: 'The enlarger', lights: 'ww', blocks: [[14, 7, 4, 6]], time: 110 },
  { name: 'Quick flash', lights: 'wb', blocks: [], time: 110 },
  { name: 'Three trays', lights: 'www', blocks: [[5, 8, 4, 4], [14, 8, 4, 4], [23, 8, 4, 4]], time: 130 },
  { name: 'Bad wiring', lights: 'wa', blocks: [[0, 0, 5, 3], [27, 17, 5, 3]], time: 130 },
  { name: 'Drying line', lights: 'wwr', blocks: [[8, 0, 1, 7], [16, 13, 1, 7], [24, 0, 1, 7]], time: 140 },
  { name: 'Corner sinks', lights: 'wwb', blocks: [[0, 0, 4, 4], [28, 0, 4, 4], [0, 16, 4, 4], [28, 16, 4, 4]], time: 150 },
  { name: 'The print shop', lights: 'wbar', blocks: [[10, 6, 3, 3], [19, 11, 3, 3]], time: 170 },
];

export class LeakGame {
  constructor(room = 0, { random = Math.random } = {}) {
    this.room = ROOMS[room]; this.random = random;
    this.cells = new Uint8Array(W * H); // 0 lit, 1 dark, 2 furniture
    for (const [x, y, w, h] of this.room.blocks) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.cells[j * W + i] = 2;
    this.area = this.cells.filter((c) => !c).length;
    this.lives = this.room.lights.length + 2; this.time = this.room.time; this.state = 'playing'; this.why = ''; this.score = 0; this.boxed = 0;
    this.arms = []; this.events = []; this.rest = 0;
    this.lights = [...this.room.lights].map((kind) => this.place(kind));
  }
  place(kind) {
    let x, y; do { x = 2 + Math.floor(this.random() * (W - 4)) + 0.5; y = 2 + Math.floor(this.random() * (H - 4)) + 0.5; } while (this.solid(x, y));
    const v = LIGHTS[kind].speed * Math.SQRT1_2;
    return { kind, x, y, vx: this.random() < 0.5 ? v : -v, vy: this.random() < 0.5 ? v : -v, turn: 1 + this.random() * 2 };
  }
  at(x, y) { return x < 0 || y < 0 || x >= W || y >= H ? 2 : this.cells[y * W + x]; }
  /** Whether a light with its middle here would be inside a wall. */
  solid(x, y) {
    for (let j = Math.floor(y - R); j <= Math.floor(y + R); j++) for (let i = Math.floor(x - R); i <= Math.floor(x + R); i++) if (this.at(i, j)) return true;
    return false;
  }
  get percent() { return Math.floor((this.dark / this.area) * 100); }
  get dark() { let n = 0; for (const c of this.cells) if (c === 1) n++; return n; }

  /** Starts a curtain at a square, `across` the room or up and down. One at a time. */
  pull(x, y, across) {
    x = Math.floor(x); y = Math.floor(y);
    if (this.state !== 'playing' || this.arms.length || this.at(x, y)) return false;
    const [dx, dy] = across ? [1, 0] : [0, 1];
    this.arms = [{ x, y, dx, dy, long: 0 }]; if (!this.at(x - dx, y - dy)) this.arms.push({ x: x - dx, y: y - dy, dx: -dx, dy: -dy, long: 0 });
    this.events.push({ type: 'pull' }); return true;
  }
  /** The squares an arm covers so far. */
  covers(arm) { return Array.from({ length: Math.max(1, Math.ceil(arm.long)) }, (_, i) => [arm.x + arm.dx * i, arm.y + arm.dy * i]).filter(([x, y]) => !this.at(x, y)); }
  touches(light, arm) { return this.covers(arm).some(([x, y]) => light.x + R > x && light.x - R < x + 1 && light.y + R > y && light.y - R < y + 1); }

  advance(dt) { this.rest += dt; while (this.rest >= STEP && this.state === 'playing') { this.rest -= STEP; this.step(STEP); } }
  step(dt) {
    this.time -= dt; if (this.time <= 0) { this.time = 0; this.lose('time'); return; }
    for (const l of this.lights) this.move(l, dt);
    let settled = false;
    for (const arm of [...this.arms]) {
      arm.long += PULL * dt;
      const reached = this.at(arm.x + arm.dx * Math.ceil(arm.long), arm.y + arm.dy * Math.ceil(arm.long)) && arm.long >= this.covers(arm).length;
      const hit = this.lights.filter((l) => this.touches(l, arm));
      if (hit.some((l) => !LIGHTS[l.kind].soft)) { this.arms.splice(this.arms.indexOf(arm), 1); this.lives--; this.events.push({ type: 'tear', cells: this.covers(arm), light: hit[0] }); if (!this.lives) { this.lose('lives'); return; } } else if (reached && !hit.length) { for (const [x, y] of this.covers(arm)) this.cells[y * W + x] = 1; this.arms.splice(this.arms.indexOf(arm), 1); settled = true; }
    }
    if (settled) this.settle();
  }
  move(l, dt) {
    if (LIGHTS[l.kind].turns && (l.turn -= dt) <= 0) { l.turn = 0.8 + this.random() * 2.2; if (this.random() < 0.5) l.vx = -l.vx; else l.vy = -l.vy; }
    if (this.solid(l.x + l.vx * dt, l.y)) { l.vx = -l.vx; this.events.push({ type: 'bump' }); } else l.x += l.vx * dt;
    if (this.solid(l.x, l.y + l.vy * dt)) { l.vy = -l.vy; this.events.push({ type: 'bump' }); } else l.y += l.vy * dt;
  }
  /** Everything a light can still reach stays lit; the rest goes dark. */
  settle() {
    const lit = new Uint8Array(W * H), before = this.dark; this.boxed = 0;
    for (const l of this.lights) {
      const start = Math.floor(l.y) * W + Math.floor(l.x); if (lit[start]) continue;
      const line = [start]; lit[start] = 1;
      for (let k = 0; k < line.length; k++) { const x = line[k] % W, y = Math.floor(line[k] / W); for (const [i, j] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) if (!this.at(i, j) && !lit[j * W + i]) { lit[j * W + i] = 1; line.push(j * W + i); } }
      if (line.length <= POCKET) this.boxed++;
    }
    for (let i = 0; i < lit.length; i++) if (!lit[i] && !this.cells[i]) this.cells[i] = 1;
    this.events.push({ type: 'dark', gained: this.dark - before });
    if (this.percent >= GOAL) this.win();
  }
  win() { this.state = 'won'; this.arms = []; this.score = (this.percent - GOAL) * 10 + Math.ceil(this.time) + this.lives * 50 + this.boxed * 50; this.events.push({ type: 'won' }); }
  lose(why) { this.state = 'lost'; this.why = why; this.arms = []; this.events.push({ type: 'lost' }); }
}
