// The rules of Loose Film, in the spirit of Rattler Race: a strip of film crawls
// round the darkroom, grows with every picture it takes, and leaves by the door
// once it has them all.
export const COLS = 28, ROWS = 20, DOOR = [COLS >> 1, 0], DIRS = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] }, SPEEDS = { slow: 1.35, normal: 1, fast: 0.72 }, FULL = 100;
const box = (c, r, w, h) => Array.from({ length: w * h }, (_, i) => [c + i % w, r + Math.floor(i / w)]);
/** The walls inside each room. After the last room they start again, faster. */
export const ROOMS = [
  ['The Darkroom', []],
  ['Two Shelves', [...box(6, 6, 16, 1), ...box(6, 13, 16, 1)]],
  ['The Enlargers', [...box(6, 4, 2, 5), ...box(20, 4, 2, 5), ...box(6, 11, 2, 5), ...box(20, 11, 2, 5)]],
  ['Drying Lines', [...box(1, 5, 18, 1), ...box(9, 10, 18, 1), ...box(1, 14, 18, 1)]],
  ['The Cross', [...box(13, 4, 2, 5), ...box(13, 11, 2, 5), ...box(5, 9, 6, 2), ...box(17, 9, 6, 2)]],
  ['Contact Sheet', [4, 9, 17, 22].flatMap((c) => [4, 9, 14].flatMap((r) => box(c, r, 2, 2)))],
  ['The Light Trap', [...box(5, 4, 18, 1), ...box(5, 5, 1, 9), ...box(22, 5, 1, 9), ...box(5, 14, 7, 1), ...box(16, 14, 7, 1), ...box(12, 8, 4, 2)]],
  ['Four Rooms', [...box(13, 2, 1, 6), ...box(13, 12, 1, 6), ...box(2, 9, 8, 1), ...box(18, 9, 8, 1)]],
];
const key = (c, r) => r * COLS + c;

export class Film {
  constructor({ random = Math.random, speed = 'normal' } = {}) { this.random = random; this.speed = speed; this.fresh(); }
  fresh() { this.score = 0; this.rolls = 3; this.set(1); }
  /** Puts the film at the bottom of a room. again keeps the pictures that were taken. */
  set(level, again = false) {
    this.level = level; const [name, walls] = ROOMS[(level - 1) % ROOMS.length]; this.room = name; this.walls = new Set(walls.map((w) => key(...w))); this.need = 6 + Math.min(6, level); if (!again) this.taken = 0;
    for (let c = 0; c < COLS; c++) { this.walls.add(key(c, 0)); this.walls.add(key(c, ROWS - 1)); } for (let r = 0; r < ROWS; r++) { this.walls.add(key(0, r)); this.walls.add(key(COLS - 1, r)); }
    this.body = Array.from({ length: 4 }, (_, i) => [5 - i, ROWS - 2]); this.dir = 'right'; this.turns = []; this.grow = 0; this.t = 0; this.state = 'play'; this.open = false;
    this.blades = Array.from({ length: Math.min(3, Math.floor(level / 2)) }, () => { const [c, r] = this.#spot(10); return { x: c + 0.5, y: r + 0.5, a: this.random() < 0.5 ? 1 : -1, b: this.random() < 0.5 ? 1 : -1, spin: 0 }; });
    this.picture = null; if (this.taken < this.need) this.#place(); else { this.open = true; this.walls.delete(key(...DOOR)); }
  }
  isWall(c, r) { return this.walls.has(key(c, r)); }
  /** Seconds for one square. */
  get pace() { return Math.max(0.065, 0.15 - 0.007 * (this.level - 1)) * SPEEDS[this.speed]; }
  /** A free square with a way in and a way out, and away from the head. */
  #spot(away = 0) {
    const on = new Set(this.body.map((b) => key(...b))), [hc, hr] = this.body[0], list = [];
    for (let r = 1; r < ROWS - 1; r++) for (let c = 1; c < COLS - 1; c++) if (!this.isWall(c, r) && !on.has(key(c, r)) && Math.abs(c - hc) + Math.abs(r - hr) >= away && Object.values(DIRS).filter(([a, b]) => !this.isWall(c + a, r + b)).length > 1) list.push([c, r]);
    return list[Math.floor(this.random() * list.length)] || (away ? this.#spot() : null);
  }
  #place() { const s = this.#spot(4); this.picture = s && { c: s[0], r: s[1], worth: FULL }; }
  /** Asks for a turn. Two can wait, so quick corners work. Turning back on itself does nothing. */
  turn(dir) { if (this.state !== 'play' || this.turns.length > 1) return false; const from = DIRS[this.turns.at(-1) || this.dir], to = DIRS[dir]; if (!to || from[0] === to[0] || from[0] === -to[0]) return false; this.turns.push(dir); return true; }
  /** Moves on by dt seconds. Returns what happened: { type: 'take'|'door'|'crash'|'cut'|'won'|'over' }. */
  step(dt) {
    const out = []; if (this.state !== 'play') return out; if (this.picture) this.picture.worth = Math.max(10, this.picture.worth - dt * 5);
    this.t += dt; while (this.t >= this.pace && this.state === 'play') { this.t -= this.pace; this.#crawl(out); }
    if (this.state === 'play') this.#cut(dt, out); return out;
  }
  #crawl(out) {
    this.dir = this.turns.shift() || this.dir; const [c, r] = this.body[0], [a, b] = DIRS[this.dir], to = [c + a, r + b]; if (!this.grow) this.body.pop(); else this.grow--;
    if (this.open && to[0] === DOOR[0] && to[1] === DOOR[1]) { this.body.unshift(to); this.state = 'won'; this.bonus = 100 * this.level; this.score += this.bonus; out.push({ type: 'won' }); return; }
    if (this.isWall(...to) || this.body.some((q) => q[0] === to[0] && q[1] === to[1])) { this.#lose(this.isWall(...to) ? 'wall' : 'film', out); return; }
    this.body.unshift(to); const p = this.picture; if (!p || p.c !== to[0] || p.r !== to[1]) return;
    const worth = Math.round(p.worth / 10) * 10; this.score += worth; this.taken++; this.grow += 3; out.push({ type: 'take', worth }); if (this.taken < this.need) this.#place(); else { this.picture = null; this.open = true; this.walls.delete(key(...DOOR)); out.push({ type: 'door' }); }
  }
  /** The scissors fly straight and turn at walls and at the film. Only the head can be hurt. */
  #cut(dt, out) {
    const on = new Set(this.body.map((q) => key(...q))), stops = (x, y) => this.isWall(Math.floor(x), Math.floor(y)) || (Math.floor(x) === DOOR[0] && y < 1) || on.has(key(Math.floor(x), Math.floor(y))), v = Math.min(7, 3.500 + this.level * 0.3) * dt / SPEEDS[this.speed], [hc, hr] = this.body[0];
    for (const s of this.blades) {
      s.spin += dt * 6; if (Math.abs(s.x - hc - 0.5) < 0.8 && Math.abs(s.y - hr - 0.5) < 0.8) { this.#lose('blade', out); return; }
      const x = s.x + s.a * v, y = s.y + s.b * v; let hit = false; if (stops(x + s.a * 0.35, s.y)) { s.a = -s.a; hit = true; } else s.x = x; if (stops(s.x, y + s.b * 0.35)) { s.b = -s.b; hit = true; } else s.y = y; if (hit && this.random() < 0.08) s.a = -s.a;
    }
  }
  #lose(by, out) { this.rolls--; this.by = by; this.state = this.rolls ? 'crash' : 'over'; out.push({ type: this.state, by }); }
  /** After a crash: the same room, with the pictures taken so far. */
  again() { if (this.state === 'crash') this.set(this.level, true); }
  next() { if (this.state === 'won') this.set(this.level + 1); }
}
