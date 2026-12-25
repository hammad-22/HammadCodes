// Klondike solitaire rules. No DOM.
// Card: { s: 0-3 (spade, heart, club, diamond), r: 1-13, up }
export const isRed = (c) => c.s === 1 || c.s === 3;

export class Klondike {
  constructor({ draw = 1, rng = Math.random, deck } = {}) {
    this.draw = draw;
    const cards = deck ? deck.map((c) => ({ ...c })) : Array.from({ length: 52 }, (_, i) => ({ s: Math.floor(i / 13), r: (i % 13) + 1 }));
    if (!deck) for (let i = 51; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
    cards.forEach((c) => { c.up = false; c.id = c.s * 13 + c.r - 1; });
    this.tab = Array.from({ length: 7 }, (_, i) => cards.splice(0, i + 1));
    this.tab.forEach((p) => { p.at(-1).up = true; });
    this.stock = cards;
    this.waste = [];
    this.found = [[], [], [], []];
    this.score = 0;
    this.moves = 0;
    this.passes = 0;
    this.#undo = [];
  }
  #undo;
  pile(ref) { const [k, i] = ref; return k === 'tab' || k === 'found' ? this[k][i] : this[k]; }
  get won() { return this.found.every((f) => f.length === 13); }
  get canUndo() { return this.#undo.length > 0; }
  /** Everything face up and nothing left to draw: the rest can play itself. */
  get canFinish() { return !this.won && !this.stock.length && !this.waste.length && this.tab.every((p) => p.every((c) => c.up)); }
  #snap() { this.#undo.push(JSON.stringify([this.tab, this.stock, this.waste, this.found, this.score, this.passes])); if (this.#undo.length > 300) this.#undo.shift(); }
  undo() { const s = this.#undo.pop(); if (!s) return false; [this.tab, this.stock, this.waste, this.found, this.score, this.passes] = JSON.parse(s); this.moves++; return true; }
  #add(n) { this.score = Math.max(0, this.score + n); }

  deal() {
    if (!this.stock.length && !this.waste.length) return false;
    this.#snap();
    if (this.stock.length) { for (let i = 0; i < this.draw && this.stock.length; i++) { const c = this.stock.pop(); c.up = true; this.waste.push(c); } }
    else { while (this.waste.length) { const c = this.waste.pop(); c.up = false; this.stock.push(c); } this.passes++; if (this.draw === 1) this.#add(-100); }
    this.moves++;
    return true;
  }
  /** Can the cards from `from` (index `n` upward) be picked up together? */
  canLift(from, n) {
    const p = this.pile(from);
    if (!p || n < 0 || n >= p.length || from[0] === 'stock') return false;
    if (from[0] !== 'tab') return n === p.length - 1;
    for (let i = n; i < p.length; i++) { if (!p[i].up) return false; if (i > n && !(p[i].r === p[i - 1].r - 1 && isRed(p[i]) !== isRed(p[i - 1]))) return false; }
    return true;
  }
  canDrop(from, n, to) {
    if (!this.canLift(from, n) || (from[0] === to[0] && from[1] === to[1])) return false;
    const src = this.pile(from), c = src[n], dst = this.pile(to), top = dst?.at(-1);
    if (to[0] === 'found') return n === src.length - 1 && (top ? top.s === c.s && c.r === top.r + 1 : c.r === 1);
    if (to[0] === 'tab') return top ? top.up && isRed(top) !== isRed(c) && c.r === top.r - 1 : c.r === 13;
    return false;
  }
  move(from, n, to) {
    if (!this.canDrop(from, n, to)) return false;
    this.#snap();
    const src = this.pile(from);
    this.pile(to).push(...src.splice(n));
    if (to[0] === 'found') this.#add(from[0] === 'found' ? 0 : 10);
    else if (from[0] === 'waste') this.#add(5);
    else if (from[0] === 'found') this.#add(-15);
    if (from[0] === 'tab' && src.length && !src.at(-1).up) { src.at(-1).up = true; this.#add(5); }
    this.moves++;
    return true;
  }
  foundationFor(from) { const p = this.pile(from); for (let i = 0; i < 4; i++) if (p?.length && this.canDrop(from, p.length - 1, ['found', i])) return ['found', i]; return null; }
  /** One automatic step toward the foundations, or null. */
  autoStep() { for (const from of [['waste'], ...this.tab.map((_, i) => ['tab', i])]) { const to = this.foundationFor(from); if (to) { this.move(from, this.pile(from).length - 1, to); return { from, to }; } } return null; }
  hint() {
    const from = [['waste'], ...this.tab.map((_, i) => ['tab', i])];
    for (const f of from) { const to = this.foundationFor(f); if (to) return { from: f, n: this.pile(f).length - 1, to }; }
    for (const f of from) {
      const p = this.pile(f);
      const n = f[0] === 'waste' ? p.length - 1 : p.findIndex((c) => c.up);
      if (n < 0) continue;
      for (let i = 0; i < 7; i++) if (this.canDrop(f, n, ['tab', i]) && !(p[n].r === 13 && n === 0 && f[0] === 'tab')) return { from: f, n, to: ['tab', i] };
    }
    return this.stock.length || this.waste.length ? { from: ['stock'], n: -1, to: ['waste'] } : null;
  }
}
