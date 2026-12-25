// Minesweeper rules. No DOM.
export const LEVELS = { beginner: { w: 9, h: 9, mines: 10 }, intermediate: { w: 16, h: 16, mines: 40 }, expert: { w: 30, h: 16, mines: 99 } };

export class Mines {
  constructor({ w, h, mines }, rng = Math.random) {
    this.w = w; this.h = h; this.rng = rng;
    this.mines = Math.min(mines, w * h - 1);
    this.cells = Array.from({ length: w * h }, () => ({ mine: false, open: false, mark: '', n: 0 }));
    this.state = 'ready'; // ready | playing | won | lost
    this.opened = 0;
    this.hit = -1;
  }
  get flags() { return this.cells.reduce((t, c) => t + (c.mark === 'flag'), 0); }
  neighbors(i) {
    const x = i % this.w, y = (i - x) / this.w, out = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const a = x + dx, b = y + dy; if ((dx || dy) && a >= 0 && b >= 0 && a < this.w && b < this.h) out.push(b * this.w + a); }
    return out;
  }
  #lay(safe) {
    // Keep the first square and, when there is room, its neighbours clear.
    const near = new Set([safe, ...this.neighbors(safe)]);
    let spots = this.cells.map((_, i) => i).filter((i) => !near.has(i));
    if (spots.length < this.mines) spots = this.cells.map((_, i) => i).filter((i) => i !== safe);
    for (let k = 0; k < this.mines; k++) { const j = k + Math.floor(this.rng() * (spots.length - k)); [spots[k], spots[j]] = [spots[j], spots[k]]; this.cells[spots[k]].mine = true; }
    this.cells.forEach((c, i) => { c.n = this.neighbors(i).filter((j) => this.cells[j].mine).length; });
  }
  /** Opens a square. Returns the indexes that changed. */
  open(i) {
    const c = this.cells[i];
    if (!c || c.open || c.mark === 'flag' || this.state === 'won' || this.state === 'lost') return [];
    if (this.state === 'ready') { this.#lay(i); this.state = 'playing'; }
    if (c.mine) return this.#lose(i);
    const changed = [], stack = [i];
    while (stack.length) {
      const j = stack.pop(), d = this.cells[j];
      if (d.open || d.mark === 'flag') continue;
      d.open = true; d.mark = ''; this.opened++; changed.push(j);
      if (d.n === 0) stack.push(...this.neighbors(j).filter((k) => !this.cells[k].open));
    }
    if (this.opened === this.cells.length - this.mines) { this.state = 'won'; this.cells.forEach((d, j) => { if (d.mine && d.mark !== 'flag') { d.mark = 'flag'; changed.push(j); } }); }
    return changed;
  }
  #lose(i) { this.state = 'lost'; this.hit = i; return this.cells.map((_, j) => j).filter((j) => this.cells[j].mine || this.cells[j].mark === 'flag'); }
  /** Opens around a satisfied number. */
  chord(i) {
    const c = this.cells[i];
    if (!c?.open || !c.n || this.state !== 'playing') return [];
    const around = this.neighbors(i);
    if (around.filter((j) => this.cells[j].mark === 'flag').length !== c.n) return [];
    const out = [];
    for (const j of around) { out.push(...this.open(j)); if (this.state === 'lost') break; }
    return out;
  }
  mark(i, question = true) {
    const c = this.cells[i];
    if (!c || c.open || this.state === 'won' || this.state === 'lost') return false;
    c.mark = c.mark === '' ? 'flag' : c.mark === 'flag' && question ? '?' : '';
    return true;
  }
}
