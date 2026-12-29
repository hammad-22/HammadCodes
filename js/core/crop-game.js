// Crop Marks: lines fence in bouncing grains of dust, and what holds none is
// uncovered. The board, the grains and the points; js/apps/crop.js draws them.
export const COLS = 36, ROWS = 24, CELL = 12, WIDE = COLS * CELL, HIGH = ROWS * CELL, R = 4.5, GOAL = 75;
const SPEED = 88, GROW = 1 / 32; // units each second, and seconds for each cell of a line

export class Crop {
  constructor(random = Math.random) { this.random = random; this.fresh(); }
  /** A new game, at the first level. */
  fresh() { this.score = 0; this.set(1); this.state = 'ready'; }
  /** Level n has n + 1 grains and as many lives. */
  set(n) {
    Object.assign(this, { level: n, lives: n + 1, left: 90 + n * 15, cells: new Uint8Array(COLS * ROWS), lines: [], done: 0, state: 'play', bonus: null });
    this.balls = Array.from({ length: n + 1 }, () => ({ x: WIDE * (0.1 + this.random() * 0.8), y: HIGH * (0.1 + this.random() * 0.8), vx: this.random() < 0.5 ? SPEED : -SPEED, vy: this.random() < 0.5 ? SPEED : -SPEED, turn: this.random() * 6 }));
  }
  solid(c, r) { return c < 0 || r < 0 || c >= COLS || r >= ROWS || this.cells[r * COLS + c] === 1; }
  /** Starts a line from a cell, in both directions. False when there is one on its way or no room. */
  cut(c, r, across) {
    if (this.state !== 'play' || this.lines.length || this.solid(c, r)) return false; const [dx, dy] = across ? [1, 0] : [0, 1];
    this.lines = [-1, 1].map((d) => ({ d, dx: dx * d, dy: dy * d, next: d < 0 ? [c, r] : [c + dx, r + dy], cells: [], t: 0 })); return true;
  }
  /** Moves everything on by dt, in short steps. Returns what happened: { type: 'bounce' | 'line' | 'fill' | 'hit' | 'won' | 'over' }. */
  step(dt) {
    const out = []; if (this.state !== 'play') return out; this.left = Math.max(0, this.left - dt);
    for (const b of this.balls) { b.turn += dt * 5 * Math.sign(b.vx); let hit = false; for (const [p, v] of [['x', 'vx'], ['y', 'vy']]) { const was = b[p]; b[p] += b[v] * dt; if (this.#touches(b, (c, r) => this.solid(c, r))) { b[p] = was; b[v] = -b[v]; hit = true; } } if (hit) out.push({ type: 'bounce' }); }
    for (const l of this.lines) {
      for (l.t += dt; l.t >= GROW && !l.end; l.t -= GROW) { const [c, r] = l.next; if (this.solid(c, r)) l.end = true; else { l.cells.push(r * COLS + c); l.next = [c + l.dx, r + l.dy]; } }
      const own = new Set(l.cells); if (this.balls.some((b) => this.#touches(b, (c, r) => own.has(r * COLS + c)))) { l.gone = true; this.lives--; out.push({ type: 'hit' }); }
    }
    const ready = this.lines.filter((l) => l.end && !l.gone); this.lines = this.lines.filter((l) => !l.end && !l.gone);
    if (ready.length) { for (const l of ready) for (const i of l.cells) this.cells[i] = 1; if (ready.some((l) => l.cells.length)) out.push({ type: 'line' }); if (this.#fill()) out.push({ type: 'fill' }); }
    const was = this.done; this.done = Math.floor(this.cells.reduce((n, v) => n + v, 0) / this.cells.length * 100); this.score += (this.done - was) * 10;
    if (this.done >= GOAL) { this.lines = []; this.state = 'won'; this.bonus = { area: (this.done - GOAL) * 40, lives: Math.max(0, this.lives) * 100, time: Math.floor(this.left) * 5 }; this.score += this.bonus.area + this.bonus.lives + this.bonus.time; out.push({ type: 'won' }); } else if (this.lives <= 0 || !this.left) { this.lines = []; this.state = 'over'; out.push({ type: 'over', late: this.lives > 0 }); }
    return out;
  }
  #touches(b, test) { for (let r = Math.floor((b.y - R) / CELL); r <= Math.floor((b.y + R) / CELL); r++) for (let c = Math.floor((b.x - R) / CELL); c <= Math.floor((b.x + R) / CELL); c++) if (test(c, r)) return true; return false; }
  /** Uncovers every part that no grain can reach. A line on its way does not count as an edge yet. */
  #fill() {
    const seen = new Uint8Array(COLS * ROWS), todo = this.balls.map((b) => [Math.floor(b.x / CELL), Math.floor(b.y / CELL)]); let more = false;
    while (todo.length) { const [c, r] = todo.pop(), i = r * COLS + c; if (this.solid(c, r) || seen[i]) continue; seen[i] = 1; todo.push([c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]); }
    for (let i = 0; i < seen.length; i++) if (!seen[i] && !this.cells[i]) { this.cells[i] = 1; more = true; }
    if (more) for (const l of this.lines) if (l.cells.some((i) => this.cells[i])) l.end = true; // its place is uncovered already
    return more;
  }
}
