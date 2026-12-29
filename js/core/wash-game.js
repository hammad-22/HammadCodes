// Print Wash: lay pipe before the water comes. The board, the water and the
// points; js/apps/wash.js draws them. Sides: 0 up, 1 right, 2 down, 3 left.
export const COLS = 10, ROWS = 7, AHEAD = 5, FAST = 9;
/** Each piece joins pairs of sides. A cross carries water both ways, once each. */
export const PIECES = { v: [[0, 2]], h: [[1, 3]], ne: [[0, 1]], es: [[1, 2]], sw: [[2, 3]], wn: [[3, 0]], x: [[0, 2], [1, 3]], tv: [[0, 2]], th: [[1, 3]] };
export const NAMES = { v: 'upright pipe', h: 'level pipe', ne: 'bend from top to right', es: 'bend from right to bottom', sw: 'bend from bottom to left', wn: 'bend from left to top', x: 'cross', tv: 'upright tank', th: 'level tank', tap: 'tap', block: 'drain' };
const STEP = [[0, -1], [1, 0], [0, 1], [-1, 0]], PLAIN = ['v', 'h', 'ne', 'es', 'sw', 'wn', 'x'];

export class Wash {
  constructor(random = Math.random) { this.random = random; this.fresh(); }
  fresh() { this.score = 0; this.set(1); this.state = 'ready'; }
  /** Level n: how far the water has to go, how long until it comes, and how fast it is. */
  set(n) {
    Object.assign(this, { level: n, need: Math.min(34, 10 + n * 2), wait: Math.max(12, 27 - n), pace: Math.max(0.8, 4.2 * 0.88 ** (n - 1)), cells: Array(COLS * ROWS).fill(null), next: Array.from({ length: AHEAD }, () => this.#draw()), count: 0, fast: false, state: 'play', spare: 0 });
    const c = this.#int(2, COLS - 3), r = this.#int(2, ROWS - 3), d = this.#int(0, 3), [dx, dy] = STEP[d]; this.cells[r * COLS + c] = { type: 'tap', fixed: true, side: d, wet: [] }; const clear = new Set([0, 1, 2].map((k) => (r + dy * k) * COLS + c + dx * k));
    const put = (type) => { for (let k = 0; k < 60; k++) { const a = this.#int(1, COLS - 2), b = this.#int(1, ROWS - 2), i = b * COLS + a; if (!this.cells[i] && !clear.has(i)) { this.cells[i] = { type, fixed: true, wet: [] }; return; } } };
    for (let k = 0; k < Math.min(3, Math.floor(n / 2)); k++) put(this.random() < 0.5 ? 'tv' : 'th'); for (let k = 0; k < Math.min(7, n - 2); k++) put('block');
    this.head = { c, r, from: null, to: d, t: 0 };
  }
  #int(a, b) { return a + Math.min(b - a, Math.floor(this.random() * (b - a + 1))); }
  #draw() { return PLAIN[this.#int(0, PLAIN.length - 1)]; }
  at(c, r) { return c < 0 || r < 0 || c >= COLS || r >= ROWS ? undefined : this.cells[r * COLS + c]; }
  /** Lays the next piece. 'laid', 'changed' (which costs 50), or false where nothing may go. */
  lay(c, r) {
    const was = this.at(c, r); if (this.state !== 'play' || was === undefined || (was && (was.fixed || was.wet.length))) return false;
    this.cells[r * COLS + c] = { type: this.next.shift(), wet: [] }; this.next.push(this.#draw()); if (was) this.score = Math.max(0, this.score - 50); return was ? 'changed' : 'laid';
  }
  /** Moves the water on. Returns what happened: { type: 'flow' | 'piece' | 'cross' | 'tank' | 'won' | 'over' }. */
  step(dt) {
    const out = []; if (this.state !== 'play') return out; if (this.fast) dt *= FAST;
    if (this.wait > 0) { this.wait -= dt; if (this.wait > 0) return out; dt = -this.wait; this.wait = 0; out.push({ type: 'flow' }); }
    const h = this.head; h.t += dt / this.#time();
    while (h.t >= 1 && this.state === 'play') {
      const left = (h.t - 1) * this.#time(), now = this.at(h.c, h.r); now.wet.push([h.from, h.to]);
      if (now.type !== 'tap') { this.count++; const twice = now.wet.length === 2, tank = now.type[0] === 't', points = twice ? 500 : tank ? 200 : this.count > this.need ? 100 : 50; this.score += points; out.push({ type: twice ? 'cross' : tank ? 'tank' : 'piece', c: h.c, r: h.r, points }); }
      const c = h.c + STEP[h.to][0], r = h.r + STEP[h.to][1], from = (h.to + 2) % 4, cell = this.at(c, r), pair = cell && PIECES[cell.type]?.find((p) => p.includes(from));
      if (!pair || cell.wet.some((w) => w.includes(from))) { this.#end(out, c, r); break; }
      Object.assign(h, { c, r, from, to: pair[0] === from ? pair[1] : pair[0] }); h.t = left / this.#time();
    }
    return out;
  }
  #time() { return this.pace * (this.at(this.head.c, this.head.r).type[0] === 't' && this.head.from !== null ? 2.5 : 1); }
  /** The water ran out at the side of the last piece. */
  #end(out, c, r) { this.head.t = 1; this.spill = [c, r]; this.spare = this.cells.filter((p) => p && !p.fixed && !p.wet.length).length; this.score = Math.max(0, this.score - this.spare * 50); this.state = this.count >= this.need ? 'won' : 'over'; out.push({ type: this.state }); }
}
