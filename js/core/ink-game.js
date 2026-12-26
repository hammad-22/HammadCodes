// Inkwell: marbles roll across a page and strokes of ink turn them into the
// wells of their own color. No drawing here, so the tests can play it.

export const W = 16, H = 16, R = 0.36, INK = 0.11, SPILLS = 3;
export const COLORS = ['gray', 'red', 'blue', 'green', 'gold'];
const PULL = 1.05, CATCH = 0.42, STEP = 1 / 120;

/**
 * The boards. `#` wall, `x` a cracked block that breaks when hit, `1`-`4` a block
 * that dyes marbles, `a`-`d` a gate for one color, `A`-`D` the upper left corner of
 * a well, `O` a plain well, `S` where marbles appear. `balls` lists their colors.
 */
export const BOARDS = [
  { name: 'First drop', time: 90, every: 9, speed: 2.8, balls: '11', map: ['################', '#..............#', '#..............#', '#..A.........S.#', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '################'] },
  { name: 'Two wells', time: 110, every: 9, speed: 2.9, balls: '1212', map: ['################', '#..............#', '#..............#', '#..............#', '#..A........B..#', '#..............#', '#..............#', '#.......##.....#', '#.......##.....#', '#..............#', '#..............#', '#..............#', '#..............#', '#......S.......#', '#..............#', '################'] },
  { name: 'The fence', time: 120, every: 9, speed: 3, balls: '1212', map: ['################', '#..............#', '#..............#', '#.S............#', '#..............#', '#..............#', '#######..#######', '#..............#', '#..............#', '#..............#', '#..............#', '#..A........B..#', '#..............#', '#..............#', '#..............#', '################'] },
  { name: 'Wet paint', time: 130, every: 10, speed: 3, balls: '0020', map: ['################', '#..............#', '#..............#', '#..B...........#', '#..............#', '#..............#', '#..............2', '#..............2', '#..............2', '#..............2', '#..............#', '#..............#', '#...........S..#', '#..............#', '#..............#', '################'] },
  { name: 'Cracks', time: 130, every: 10, speed: 3.1, balls: '131', map: ['################', '#......x.......#', '#......x.......#', '#..A...x....S..#', '#......x.......#', '#......x.......#', '#......x.......#', '#xxxxxx#xxxxxxx#', '#......x.......#', '#......x.......#', '#......x.......#', '#..C...x.......#', '#......x.......#', '#......x.......#', '#......x.......#', '################'] },
  { name: 'Color gates', time: 140, every: 10, speed: 3.1, balls: '1212', map: ['################', '#......##......#', '#......##......#', '#..A...##...B..#', '#......##......#', '#......##......#', '#......##......#', '###aa######bb###', '#..............#', '#..............#', '#..............#', '#..............#', '#......S.......#', '#..............#', '#..............#', '################'] },
  { name: 'Four corners', time: 170, every: 9, speed: 3.2, balls: '12341', map: ['################', '#..............#', '#.A..........B.#', '#..............#', '#..............#', '#..............#', '#......##......#', '#.....#..#.....#', '#..............#', '#......S.......#', '#..............#', '#..............#', '#.C..........D.#', '#..............#', '#..............#', '################'] },
  { name: 'The dye works', time: 180, every: 11, speed: 3.2, balls: '0341', map: ['######1111######', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '3..............4', '3......S.......4', '3..............4', '#..............#', '#..............#', '#..............#', '#..A...C....D..#', '#..............#', '#..............#', '################'] },
  { name: 'Switchback', time: 170, every: 11, speed: 3.2, balls: '123', map: ['################', '#..............#', '#.S............#', '#..............#', '############...#', '#..............#', '#..............#', '#..............#', '#...############', '#..............#', '#..............#', '#..............#', '#....A..B..C...#', '#..............#', '#..............#', '################'] },
  { name: 'Walled garden', time: 180, every: 10, speed: 3.3, balls: '3131', map: ['################', '#..............#', '#.S............#', '#..............#', '#...########...#', '#...#......#...#', '#...#......#...#', '#...x..C...x...#', '#...x......x...#', '#...#......#...#', '#...########...#', '#..............#', '#...........A..#', '#..............#', '#..............#', '################'] },
  { name: 'Customs', time: 200, every: 12, speed: 3.3, balls: '0102', map: ['################', '#..............#', '#..............#', '#..S...........#', '#..............#', '#..............#', '#..............#', '1..............2', '1..............2', '#..............#', '###aaa####bbb###', '#......##......#', '#..A...##...B..#', '#......##......#', '#......##......#', '################'] },
  { name: 'The full page', time: 240, every: 10, speed: 3.4, balls: '1234012', map: ['######2222######', '#..............#', '#.A..........B.#', '#..............#', '#....##..##....#', '#....#....#....#', '#..............#', '1......S.......1', '1..............1', '#..............#', '#....#....#....#', '#....##xx##....#', '#.C..........D.#', '#..............#', '#..............#', '################'] },
];

const SOLID = new Set(['#', 'x', '1', '2', '3', '4', 'a', 'b', 'c', 'd']);
const closest = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0; return { x: a.x + dx * t, y: a.y + dy * t }; };

export class InkGame {
  constructor(level = 0, { score = 0, random = Math.random } = {}) {
    this.level = level; this.random = random; this.score = score; this.board = BOARDS[level % BOARDS.length];
    this.grid = this.board.map.map((r) => [...r].map((c) => (SOLID.has(c) ? c : '.')));
    this.wells = []; this.spawns = [];
    this.board.map.forEach((r, y) => [...r].forEach((c, x) => { if ('OABCD'.includes(c)) this.wells.push({ x: x + 1, y: y + 1, color: 'OABCD'.indexOf(c) }); else if (c === 'S') this.spawns.push({ x: x + 0.5, y: y + 0.5 }); }));
    this.queue = [...this.board.balls].map(Number); this.balls = []; this.strokes = [];
    this.time = this.board.time; this.next = 1; this.spills = 0; this.state = 'playing'; this.events = []; this.rest = 0;
  }
  get left() { return this.queue.length + this.balls.length; }
  at(x, y) { return this.grid[y]?.[x] ?? '#'; }

  // ---- Ink ----
  begin(x, y) { const s = { points: [{ x, y }], live: true }; this.strokes.push(s); return s; }
  extend(s, x, y) { const p = s.points.at(-1); if (!this.strokes.includes(s) || Math.hypot(x - p.x, y - p.y) < 0.12) return; s.points.push({ x, y }); }
  end(s) { s.live = false; if (s.points.length < 2) this.strokes = this.strokes.filter((k) => k !== s); }
  /** Rubs out the stroke nearest a point. */
  erase(x, y, reach = 0.5) {
    let best = null, d = reach;
    for (const s of this.strokes) for (let i = 0; i < s.points.length; i++) { const c = closest({ x, y }, s.points[i], s.points[i + 1] || s.points[i]), k = Math.hypot(c.x - x, c.y - y); if (k < d) { d = k; best = s; } }
    if (best) this.strokes = this.strokes.filter((s) => s !== best);
    return !!best;
  }

  // ---- Time ----
  /** Moves the game on. What happened meanwhile is in `events`, which the caller empties. */
  advance(dt) { this.rest += Math.min(dt, 0.25); while (this.rest >= STEP && this.state === 'playing') { this.rest -= STEP; this.#step(); } if (this.state !== 'playing') this.rest = 0; }
  #say(type, more = {}) { this.events.push({ type, ...more }); }
  #step() {
    this.time -= STEP; this.next -= STEP;
    if (this.time <= 0) { this.time = 0; this.state = 'lost'; this.why = 'time'; this.#say('lost'); return; }
    if (!this.balls.length) this.next = Math.min(this.next, 1.5); // nothing to wait for
    if (this.queue.length && this.next <= 0) {
      const at = this.spawns[Math.floor(this.random() * this.spawns.length)];
      if (!this.balls.some((b) => Math.hypot(b.x - at.x, b.y - at.y) < R * 2.2)) {
        const a = (this.random() * 4 + 0.3) * Math.PI / 2; this.balls.push({ x: at.x, y: at.y, vx: Math.cos(a) * this.board.speed, vy: Math.sin(a) * this.board.speed, color: this.queue.shift(), turn: 0 });
        this.next = this.board.every; this.#say('ball');
      }
    }
    for (const b of [...this.balls]) this.#move(b);
    this.#collide();
  }
  #bounce(b, nx, ny, depth) {
    b.x += nx * depth; b.y += ny * depth; const k = b.vx * nx + b.vy * ny;
    if (k < 0) { b.vx -= 2 * k * nx; b.vy -= 2 * k * ny; }
  }
  #move(b) {
    const before = Math.hypot(b.vx, b.vy) || 1, well = this.wells.find((w) => Math.hypot(w.x - b.x, w.y - b.y) < PULL);
    if (well) { // rolls down toward the middle
      const dx = well.x - b.x, dy = well.y - b.y, d = Math.hypot(dx, dy);
      if (d < CATCH) { this.#sink(b, well); return; }
      b.vx += (dx / d) * 26 * STEP; b.vy += (dy / d) * 26 * STEP; const drag = 1 - 1.6 * STEP; b.vx *= drag; b.vy *= drag;
    } else { const k = 1 + (this.board.speed / before - 1) * 0.05; b.vx *= k; b.vy *= k; }
    b.x += b.vx * STEP; b.y += b.vy * STEP; b.turn += before * STEP;
    // Walls: push out of the nearest cell first, so that a flat wall has no corners in it.
    const near = [];
    for (let y = Math.floor(b.y - R); y <= Math.floor(b.y + R); y++) for (let x = Math.floor(b.x - R); x <= Math.floor(b.x + R); x++) {
      const c = this.at(x, y); if (c === '.' || 'abcd'.indexOf(c) + 1 === b.color && b.color) continue;
      const px = Math.max(x, Math.min(x + 1, b.x)), py = Math.max(y, Math.min(y + 1, b.y)); near.push({ c, x, y, d: Math.hypot(b.x - px, b.y - py) });
    }
    for (const n of near.sort((p, q) => p.d - q.d)) {
      const px = Math.max(n.x, Math.min(n.x + 1, b.x)), py = Math.max(n.y, Math.min(n.y + 1, b.y)), dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy);
      if (d >= R) continue;
      if (d < 1e-6) { b.vx = -b.vx; b.vy = -b.vy; b.x += b.vx * STEP * 3; b.y += b.vy * STEP * 3; } else this.#bounce(b, dx / d, dy / d, R - d);
      if (n.c === 'x') { this.grid[n.y][n.x] = '.'; this.#say('crack', { x: n.x, y: n.y }); } else if (n.c >= '1' && n.c <= '4' && b.color !== Number(n.c)) { b.color = Number(n.c); this.#say('dye', { color: b.color }); } else this.#say('wall');
    }
    for (const s of this.strokes) for (let i = 0; i < s.points.length; i++) {
      const p = closest(b, s.points[i], s.points[i + 1] || s.points[i]), dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy);
      if (d >= R + INK) continue;
      if (d < 1e-6) { b.vx = -b.vx; b.vy = -b.vy; } else this.#bounce(b, dx / d, dy / d, 0);
      this.strokes = this.strokes.filter((k) => k !== s); s.gone = true; this.#say('ink', { stroke: s }); return;
    }
  }
  #sink(b, w) {
    this.balls = this.balls.filter((k) => k !== b);
    if (b.color && w.color && b.color !== w.color) {
      this.spills++; this.queue.push(b.color); this.next = Math.max(this.next, 2); this.#say('spill', { color: b.color, well: w });
      if (this.spills >= SPILLS) { this.state = 'lost'; this.why = 'spills'; this.#say('lost'); }
      return;
    }
    const points = b.color && w.color ? 100 * (Math.floor(this.level / 3) + 1) : 25; this.score += points; this.#say('well', { color: b.color, well: w, points });
    if (!this.left) { this.bonus = Math.ceil(this.time) * 2; this.score += this.bonus; this.state = 'won'; this.#say('won'); }
  }
  #collide() {
    for (let i = 0; i < this.balls.length; i++) for (let j = i + 1; j < this.balls.length; j++) {
      const a = this.balls[i], b = this.balls[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= R * 2 || d < 1e-6) continue;
      const nx = dx / d, ny = dy / d, k = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny, half = (R * 2 - d) / 2;
      a.x -= nx * half; a.y -= ny * half; b.x += nx * half; b.y += ny * half;
      if (k > 0) { a.vx -= k * nx; a.vy -= k * ny; b.vx += k * nx; b.vy += k * ny; this.#say('knock'); }
    }
  }
}
