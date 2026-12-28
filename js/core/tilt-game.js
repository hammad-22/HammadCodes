// Tilt Tray: a steel ball in a tray with walls and drain holes. No DOM.
// Every number makes one board, always the same, and every board can be finished.
export const COLS = 10, ROWS = 7, CELL = 48, WALL = 6, BALL = 8, HOLE = 11, BALLS = 5, MOST = 9999;
export const WIDE = COLS * CELL, HIGH = ROWS * CELL;
const PULL = 430, DRAG = 0.55, BOUNCE = 0.35, FAST = 330, OFF = 10.5;

/** A small random number generator, so that a number always gives the same board. */
function dice(seed) { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]], at = (c, r) => r * COLS + c;

/** { walls: [x, y, w, h], holes: [x, y], path: [x, y] of each cell on the way, start, end }. Higher numbers have more holes. */
export function makeBoard(n) {
  const roll = dice(n), open = Array.from({ length: COLS * ROWS }, () => new Set()), seen = new Set([0]), stack = [[0, 0]];
  const join = (c, r, d) => { const [dx, dy] = SIDES[d]; open[at(c, r)].add(d); open[at(c + dx, r + dy)].add((d + 2) % 4); }, inside = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS;
  while (stack.length) {
    const [c, r] = stack.at(-1), go = [0, 1, 2, 3].filter((d) => { const x = c + SIDES[d][0], y = r + SIDES[d][1]; return inside(x, y) && !seen.has(at(x, y)); }); if (!go.length) { stack.pop(); continue; }
    const d = go[Math.floor(roll() * go.length)], x = c + SIDES[d][0], y = r + SIDES[d][1]; join(c, r, d); seen.add(at(x, y)); stack.push([x, y]);
  }
  // A maze with only one way is slow, so some walls come down again.
  for (let i = 0; i < 12; i++) { const c = Math.floor(roll() * (COLS - 1)), r = Math.floor(roll() * (ROWS - 1)); join(c, r, roll() < 0.5 ? 0 : 1); }
  const from = new Map([[0, null]]), line = [0], last = COLS * ROWS - 1; for (const k of line) for (const d of open[k]) { const q = k + SIDES[d][0] + SIDES[d][1] * COLS; if (!from.has(q)) { from.set(q, k); line.push(q); } }
  const way = []; for (let k = last; k !== null; k = from.get(k)) way.unshift(k);
  const mid = (k) => [(k % COLS + 0.5) * CELL, (Math.floor(k / COLS) + 0.5) * CELL], hard = Math.min(1, (n - 1) / 40), holes = [], on = new Set(way);
  for (let k = 1; k < last; k++) {
    const [x, y] = mid(k), chance = on.has(k) ? 0.22 + hard * 0.4 : 0.3 + hard * 0.25; if (roll() > chance) continue;
    if (!on.has(k) && open[k].size === 1) { holes.push([x, y]); continue; } // the end of a blind alley
    holes.push([x + (roll() < 0.5 ? -OFF : OFF), y + (roll() < 0.5 ? -OFF : OFF)]); // in a corner, with room to pass
  }
  const walls = [[-WALL, -WALL, WIDE + WALL * 2, WALL * 1.5], [-WALL, HIGH - WALL / 2, WIDE + WALL * 2, WALL * 1.5], [-WALL, -WALL, WALL * 1.5, HIGH + WALL * 2], [WIDE - WALL / 2, -WALL, WALL * 1.5, HIGH + WALL * 2]], half = WALL / 2;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (c < COLS - 1 && !open[at(c, r)].has(0)) walls.push([(c + 1) * CELL - half, r * CELL - half, WALL, CELL + WALL]);
    if (r < ROWS - 1 && !open[at(c, r)].has(1)) walls.push([c * CELL - half, (r + 1) * CELL - half, CELL + WALL, WALL]);
  }
  return { n, walls, holes, path: way.map(mid), start: mid(0), end: mid(last) };
}

export class Tray {
  constructor(n = 1) { this.set(n); }
  set(n) { this.board = makeBoard(n); this.balls = BALLS; this.time = 0; this.state = 'ready'; this.#place(); }
  #place() { [this.x, this.y] = this.board.start; this.vx = this.vy = 0; this.sink = 0; }
  /** Puts a new ball down after one is lost. */
  again() { if (this.state === 'lost' && this.balls) { this.#place(); this.state = 'ready'; } }
  /** Moves time on with the tray leaning (-1 to 1 each way). Returns what happened: 'wall' with its force, 'hole' or 'done'. */
  step(dt, ax, ay) {
    if (this.state === 'ready' && (Math.abs(ax) > 0.02 || Math.abs(ay) > 0.02)) this.state = 'play'; if (this.state !== 'play') return null;
    this.time += dt; const keep = Math.exp(-DRAG * dt); this.vx = (this.vx + ax * PULL * dt) * keep; this.vy = (this.vy + ay * PULL * dt) * keep;
    const v = Math.hypot(this.vx, this.vy); if (v > FAST) { this.vx *= FAST / v; this.vy *= FAST / v; }
    this.x += this.vx * dt; this.y += this.vy * dt; let hit = 0;
    for (const [x, y, w, h] of this.board.walls) {
      const px = Math.max(x, Math.min(this.x, x + w)), py = Math.max(y, Math.min(this.y, y + h)), dx = this.x - px, dy = this.y - py, d = Math.hypot(dx, dy); if (d >= BALL || d === 0) continue;
      const nx = dx / d, ny = dy / d, into = this.vx * nx + this.vy * ny; this.x = px + nx * BALL; this.y = py + ny * BALL; if (into < 0) { const k = into < -30 ? 1 + BOUNCE : 1; this.vx -= k * into * nx; this.vy -= k * into * ny; hit = Math.max(hit, -into); }
    }
    for (const [x, y] of this.board.holes) if (Math.hypot(this.x - x, this.y - y) < HOLE - 2) { this.x = x; this.y = y; this.vx = this.vy = 0; this.balls--; this.state = this.balls ? 'lost' : 'over'; return { type: 'hole' }; }
    if (Math.hypot(this.x - this.board.end[0], this.y - this.board.end[1]) < 13) { this.state = 'done'; return { type: 'done' }; }
    return hit > 40 ? { type: 'wall', force: Math.min(1, hit / FAST) } : null;
  }
}
/** Seconds as a watch shows them: 1:05.3 */
export const clock = (t) => { const d = Math.floor(t * 10 + 1e-6); return `${Math.floor(d / 600)}:${String(Math.floor(d / 10) % 60).padStart(2, '0')}.${d % 10}`; };
