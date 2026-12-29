// Cheese Vault: a mouse among crates, and cats that have to be walled in. The
// rules; js/apps/vault.js draws them. Kittens walk straight, cats slantwise too.
export const COLS = 19, ROWS = 19, FLOOR = 0, CRATE = 1, WALL = 2, CHEESE = 3, HOLE = 4, TRAP = 5, STUCK = 3.5, WAVE = 60, NAP = 3;
export const WAYS = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]];
/** How the crates stand, one after another. Each says whether a crate goes at c, r. */
const PLANS = [(c, r) => Math.max(Math.abs(c - 9), Math.abs(r - 9)) <= 6, (c, r) => Math.hypot(c - 9, r - 9) < 7.6, (c, r) => c % 3 !== 0 && r > 1 && r < 17, (c, r) => Math.abs(c - 9) + Math.abs(r - 9) < 10, (c, r) => Math.max(Math.abs(c - 9), Math.abs(r - 9)) % 3 !== 0, (c, r) => Math.max(Math.abs(c - 9), Math.abs(r - 9)) <= 7 && (c + r) % 2 === 0, (c, r, f) => f() < 0.52];

const STRAIGHT = WAYS.slice(0, 4), turnsOf = (q) => (q.big ? WAYS : STRAIGHT);

export class Vault {
  constructor(random = Math.random) { this.random = random; this.fresh(); }
  fresh() { this.score = 0; this.lives = 3; this.extra = 5000; this.set(1); this.state = 'ready'; }
  /** Level n: more cats, in more waves and quicker, then holes and traps. */
  set(n) {
    const plan = PLANS[(n - 1) % PLANS.length]; this.level = n; this.cells = Array.from({ length: COLS * ROWS }, (_, i) => { const c = i % COLS, r = (i - c) / COLS; return plan(c, r, this.random) ? CRATE : FLOOR; });
    this.mouse = { c: 9, r: 9 }; for (let r = 8; r <= 10; r++) for (let c = 8; c <= 10; c++) if (n > 1 || (c === 9 && r === 9)) this.put(c, r, FLOOR); this.cats = []; this.waves = Math.min(4, 1 + Math.floor(n / 3)); this.pace = Math.max(0.36, 0.95 * 0.93 ** (n - 1)); this.wit = Math.min(0.95, 0.5 + n * 0.06); this.next = 0; this.clock = 0; this.held = 0; this.pause = 0; this.state = 'play';
    const drop = (what, k) => { for (; k > 0; k--) { const at = this.#open(4); if (at) this.put(...at, what); } }; for (let k = 0; k < Math.min(14, (n - 1) * 2); k++) { const c = this.#int(1, COLS - 2), r = this.#int(1, ROWS - 2); if (Math.max(Math.abs(c - 9), Math.abs(r - 9)) > 1) this.put(c, r, WALL); } drop(HOLE, n > 4 ? Math.min(6, n - 3) : 0); drop(TRAP, n > 6 ? Math.min(6, n - 5) : 0); this.#wave();
  }
  #int(a, b) { return a + Math.min(b - a, Math.floor(this.random() * (b - a + 1))); }
  at(c, r) { return c < 0 || r < 0 || c >= COLS || r >= ROWS ? WALL : this.cells[r * COLS + c]; }
  put(c, r, v) { this.cells[r * COLS + c] = v; }
  catAt(c, r) { return this.cats.find((q) => q.c === c && q.r === r); }
  /** A bare square at least `far` steps from the mouse, or the farthest there is. */
  #open(far) { const l = []; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (this.at(c, r) === FLOOR && !this.catAt(c, r)) { const d = Math.max(Math.abs(c - this.mouse.c), Math.abs(r - this.mouse.r)); if (d) l.push([d, c, r]); } if (!l.length) return null; const ok = l.filter(([d]) => d >= far), from = ok.length ? ok : [l.sort((a, b) => b[0] - a[0])[0]]; return from[this.#int(0, from.length - 1)].slice(1); }
  #wave() { this.waves--; this.clock = WAVE; const n = Math.min(4, this.level === 1 ? 1 : 2 + Math.floor(this.level / 8)); for (let k = 0; k < n; k++) { let at = this.#open(7); if (!at) { const i = this.cells.findIndex((v, j) => v === CRATE && Math.abs(j % COLS - this.mouse.c) > 6); if (i < 0) break; this.cells[i] = FLOOR; at = [i % COLS, Math.floor(i / COLS)]; } this.cats.push({ c: at[0], r: at[1], idle: false, face: 1, big: k < this.level - 6 }); } this.next = Math.max(this.next, 1.2); }
  free(c, r) { return this.at(c, r) === FLOOR && !this.catAt(c, r); }
  shut(q) { return !turnsOf(q).some(([x, y]) => this.free(q.c + x, q.r + y)); }
  /** Moves the mouse a step, pushing the crates before it. Returns what happened, or null when nothing could. */
  move(dx, dy) {
    if (this.state !== 'play' || this.held > 0 || this.pause > 0) return null; const c = this.mouse.c + dx, r = this.mouse.r + dy, what = this.at(c, r); let did = 'step'; if (what === WALL) return null; if (this.catAt(c, r)) return this.#caught();
    if (what === CRATE) { if (dx && dy) return null; let a = c, b = r; while (this.at(a, b) === CRATE && !this.catAt(a, b)) { a += dx; b += dy; } const end = this.at(a, b); if (end === WALL || this.catAt(a, b)) return null; this.put(a, b, end === HOLE || end === TRAP ? FLOOR : CRATE); this.put(c, r, FLOOR); did = end === HOLE || end === TRAP ? 'fill' : 'push'; }
    this.mouse = { c, r, face: dx || this.mouse.face }; if (what === CHEESE) { this.put(c, r, FLOOR); did = this.#earn(100) ? 'life' : 'cheese'; } else if (what === HOLE) { this.put(c, r, FLOOR); this.held = STUCK; did = 'hole'; } else if (what === TRAP) { this.put(c, r, FLOOR); return this.#caught('trap'); }
    for (const q of this.cats) q.idle = this.shut(q); return did;
  }
  #earn(n) { this.score += n; if (this.score < this.extra) return false; this.extra += 5000; this.lives++; return true; }
  #caught(how = 'caught') { this.lives--; if (this.lives <= 0) this.state = 'over'; else { this.pause = 1.4; this.moved = false; } return how; }
  /** How many steps every square is from the mouse, for a cat. */
  #steps(turns) { const d = Array(COLS * ROWS).fill(Infinity), q = [[this.mouse.c, this.mouse.r]]; d[this.mouse.r * COLS + this.mouse.c] = 0; for (let i = 0; i < q.length; i++) { const [c, r] = q[i]; for (const [x, y] of turns) { const a = c + x, b = r + y; if (this.at(a, b) === FLOOR && d[b * COLS + a] === Infinity) { d[b * COLS + a] = d[r * COLS + c] + 1; q.push([a, b]); } } } return d; }
  #prowl() { const maps = {}; for (const q of this.cats) { const turns = turnsOf(q), d = maps[turns.length] ||= this.#steps(turns), go = turns.map(([x, y]) => [q.c + x, q.r + y]).filter(([a, b]) => this.free(a, b)); q.idle = !go.length; if (!go.length) continue; const near = go.filter(([a, b]) => d[b * COLS + a] < d[q.r * COLS + q.c]).sort((p, s) => d[p[1] * COLS + p[0]] - d[s[1] * COLS + s[0]]), to = near.length && this.random() < this.wit ? near[0] : go[this.#int(0, go.length - 1)]; if (to[0] !== q.c) q.face = Math.sign(to[0] - q.c); [q.c, q.r] = to; if (q.c === this.mouse.c && q.r === this.mouse.r) return true; } for (const q of this.cats) q.idle = this.shut(q); return false; }
  /** Lets time pass. Returns what happened: 'wave' | 'cheesed' | 'caught' | 'free' | 'back' | 'won'. */
  step(dt) {
    const out = []; if (this.state !== 'play') return out;
    if (this.pause > 0) { this.pause -= dt; if (this.pause > 0) return out; const at = this.#open(8); if (at) this.mouse = { c: at[0], r: at[1] }; this.held = 0; this.next = 1.2; return ['back']; }
    if (this.held > 0) { this.held -= dt; if (this.held <= 0) out.push('free'); } this.clock -= dt; this.next -= dt; if (this.next <= 0 && this.cats.length) { this.next += this.pace; if (this.#prowl()) return [...out, this.#caught()]; }
    for (const q of this.cats) q.still = this.shut(q) ? (q.still || 0) + dt : 0; const all = this.cats.every((q) => q.still), done = this.cats.filter((q) => all || q.still >= NAP);
    if (done.length) { for (const q of done) this.put(q.c, q.r, CHEESE); this.#earn(done.length * 50); this.cats = this.cats.filter((q) => !done.includes(q)); out.push('cheesed'); if (!this.cats.length) this.clock = this.waves ? Math.min(this.clock, 4) : 9; }
    const left = this.cells.includes(CHEESE); if (!this.cats.length && !this.waves) { if (this.clock <= 0 || !left) { this.state = 'won'; out.push('won'); } } else if (this.clock <= 0) { if (this.waves) { this.#wave(); out.push('wave'); } else this.clock = 0; } return out;
  }
}
