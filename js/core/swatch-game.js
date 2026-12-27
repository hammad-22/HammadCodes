// The rules of Swatchbook: an 8 by 8 page of color swatches. Swap two neighbors so
// that three or more of a color line up. Nothing here knows about the screen.
export const SIZE = 8, KINDS = 7, WILD = 7;
const CELLS = SIZE * SIZE, col = (i) => i % SIZE, row = (i) => Math.floor(i / SIZE);
/** Swatches to clear on a level before the next one starts. */
export const need = (level) => 45 + 10 * level;
export const near = (a, b) => (row(a) === row(b) && Math.abs(a - b) === 1) || (col(a) === col(b) && Math.abs(a - b) === SIZE);

export class SwatchGame {
  #next = 1;

  /** `mode` is 'classic', which ends when no move is left, or 'timed', which ends when the light runs out. */
  constructor(mode = 'classic', random = Math.random) {
    Object.assign(this, { mode, random, score: 0, level: 1, got: 0, chain: 0, light: 0.6, moves: 0, longest: 0, state: 'playing', swapped: [], pending: null });
    this.deal();
  }

  #piece(kind, power = '') { return { id: this.#next++, kind, power }; }
  #any() { return Math.floor(this.random() * KINDS); }

  /** A fresh page with nothing lined up yet and at least one move in it. */
  deal() {
    do {
      this.cells = [];
      for (let i = 0; i < CELLS; i++) {
        let k; do k = this.#any(); while ((col(i) > 1 && this.cells[i - 1].kind === k && this.cells[i - 2].kind === k) || (row(i) > 1 && this.cells[i - SIZE].kind === k && this.cells[i - 2 * SIZE].kind === k));
        this.cells.push(this.#piece(k));
      }
    } while (!this.hint());
  }

  /** Every line of three or more, as lists of cells. */
  runs(cells = this.cells) {
    const out = [];
    for (const [step, start] of [[1, (n) => n * SIZE], [SIZE, (n) => n]]) for (let n = 0; n < SIZE; n++) {
      let run = [];
      for (let j = 0; j <= SIZE; j++) {
        const i = start(n) + j * step, k = j < SIZE ? cells[i].kind : -1;
        if (run.length && (k !== cells[run[0]].kind || k === WILD)) { if (run.length > 2) out.push(run); run = []; }
        if (j < SIZE && k !== WILD) run.push(i);
      }
    }
    return out;
  }

  #flip(a, b) { [this.cells[a], this.cells[b]] = [this.cells[b], this.cells[a]]; }
  works(a, b) {
    if (!near(a, b)) return false; if (this.cells[a].kind === WILD || this.cells[b].kind === WILD) return true;
    this.#flip(a, b); const yes = this.runs().some((r) => r.includes(a) || r.includes(b)); this.#flip(a, b); return yes;
  }

  /** Any move that works, as [from, to], or null. The lower ones come first, since they shift more. */
  hint() {
    for (let i = CELLS - 1; i >= 0; i--) for (const j of [col(i) ? i - 1 : -1, i - SIZE]) if (j >= 0 && this.works(i, j)) return [i, j];
    return null;
  }

  /** True when the swap was made. clear() and fall() then take turns until clear() has nothing to do. */
  swap(a, b) {
    if (this.state !== 'playing' || !this.works(a, b)) return false;
    const x = this.cells[a], y = this.cells[b]; this.#flip(a, b); this.swapped = [b, a]; this.chain = 0; this.moves++;
    if (x.kind === WILD || y.kind === WILD) this.pending = { at: x.kind === WILD ? b : a, kind: x.kind === WILD ? y.kind : x.kind };
    return true;
  }

  /** Lines that cross and share a color count as one shape. */
  #shapes() {
    const shapes = [];
    for (const run of this.runs()) {
      const hit = shapes.filter((s) => run.some((i) => s.cells.has(i))), all = { cells: new Set(run), runs: [run] };
      for (const s of hit) { s.cells.forEach((i) => all.cells.add(i)); all.runs.push(...s.runs); shapes.splice(shapes.indexOf(s), 1); }
      shapes.push(all);
    }
    return shapes;
  }

  /** Takes out what is lined up. Returns { gone, made, points, at, level } or null when the page is still. */
  clear() {
    const gone = new Set(), made = [], queue = [], take = (i) => { if (this.cells[i] && !gone.has(i)) { gone.add(i); queue.push(i); } }; let burst = null;
    if (this.pending) { const { at, kind } = this.pending; this.pending = null; burst = at; take(at); this.cells.forEach((c, i) => { if (kind === WILD || c.kind === kind) take(i); }); }
    for (const { cells, runs } of this.#shapes()) {
      cells.forEach(take); const long = Math.max(...runs.map((r) => r.length)); if (long < 4 && runs.length < 2) continue;
      const main = runs.find((r) => r.length === long), at = this.swapped.find((i) => cells.has(i)) ?? main[main.length >> 1]; made.push({ at, piece: long > 4 ? this.#piece(WILD) : this.#piece(this.cells[at].kind, 'cross') });
    }
    if (!gone.size) return null;
    // A crossed swatch takes its row and column along; a wild one that is hit takes a color with it.
    while (queue.length) {
      const i = queue.pop(), c = this.cells[i];
      if (c.power === 'cross') for (let j = 0; j < SIZE; j++) { take(row(i) * SIZE + j); take(j * SIZE + col(i)); } else if (c.kind === WILD && i !== burst) { const k = this.#any(); this.cells.forEach((o, j) => { if (o.kind === k) take(j); }); }
    }
    this.chain++; this.longest = Math.max(this.longest, this.chain); this.swapped = [];
    const list = [...gone], points = 10 * list.length * this.chain * this.level, ids = list.map((i) => this.cells[i].id), at = list.reduce((s, i) => [s[0] + col(i) / list.length, s[1] + row(i) / list.length], [0, 0]);
    for (const i of list) this.cells[i] = null; for (const m of made) this.cells[m.at] = m.piece;
    this.score += points; this.got += list.length; this.light = Math.min(1, this.light + list.length * 0.014);
    let level = false; if (this.got >= need(this.level)) { this.got -= need(this.level); this.level++; this.light = Math.max(this.light, 0.6); level = true; }
    return { gone: ids, made: made.map((m) => m.piece.id), points, at, level };
  }

  /** Swatches drop into the gaps and new ones come in above. Returns { id: rows above the page } for the new ones. */
  fall() {
    const fresh = {};
    for (let x = 0; x < SIZE; x++) {
      let to = SIZE - 1; for (let y = SIZE - 1; y >= 0; y--) { const c = this.cells[y * SIZE + x]; if (!c) continue; if (to !== y) { this.cells[to * SIZE + x] = c; this.cells[y * SIZE + x] = null; } to--; }
      for (let y = to; y >= 0; y--) { const p = this.#piece(this.#any()); this.cells[y * SIZE + x] = p; fresh[p.id] = y - to - 1; }
    }
    return fresh;
  }

  /** Once the page is still: 'ok', 'over', or 'dealt' when a timed game had to start a new page. */
  settle() {
    if (this.state !== 'playing' || this.hint()) return 'ok';
    if (this.mode === 'timed') { this.deal(); return 'dealt'; }
    this.state = 'over'; return 'over';
  }

  /** The light of a timed game fades, faster on each level. */
  tick(seconds) { if (this.mode !== 'timed' || this.state !== 'playing') return; this.light -= seconds * (0.011 + 0.0022 * this.level); if (this.light <= 0) { this.light = 0; this.state = 'over'; } }
}
