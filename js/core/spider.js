// Spider Solitaire rules. No DOM. Two decks, ten columns, one, two or four suits.
const KINDS = { 1: [0, 0, 0, 0], 2: [0, 1, 0, 1], 4: [0, 1, 2, 3] };
export class Spider {
  #undo = [];
  constructor({ suits = 1, rng = Math.random } = {}) {
    this.suits = suits;
    const cards = Array.from({ length: 104 }, (_, i) => ({ s: KINDS[suits][Math.floor(i / 13) % 4], r: (i % 13) + 1, up: false, id: i }));
    for (let i = 103; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
    this.tab = Array.from({ length: 10 }, (_, i) => cards.splice(0, i < 4 ? 6 : 5));
    this.tab.forEach((p) => { p.at(-1).up = true; });
    this.stock = cards; this.found = Array.from({ length: 8 }, () => []); this.score = 500; this.moves = 0;
  }
  pile([k, i]) { return k === 'stock' ? this.stock : this[k]?.[i]; }
  get won() { return this.found.every((f) => f.length === 13); }
  get canUndo() { return this.#undo.length > 0; }
  get canFinish() { return false; }
  get canDeal() { return this.stock.length > 0 && this.tab.every((p) => p.length); }
  #snap() { this.#undo.push(JSON.stringify([this.tab, this.stock, this.found, this.score])); if (this.#undo.length > 500) this.#undo.shift(); }
  undo() { const s = this.#undo.pop(); if (!s) return false; [this.tab, this.stock, this.found, this.score] = JSON.parse(s); this.score = Math.max(0, this.score - 1); this.moves++; return true; }
  /** One card onto every column. Needs a card in each first. */
  deal() {
    if (!this.canDeal) return false;
    this.#snap();
    for (const p of this.tab) { const c = this.stock.pop(); c.up = true; p.push(c); }
    this.moves++; this.tab.forEach((_, i) => this.#collect(i));
    return true;
  }
  canLift(from, n) {
    const p = this.pile(from);
    if (from[0] !== 'tab' || !p || n < 0 || n >= p.length || !p[n].up) return false;
    for (let i = n + 1; i < p.length; i++) if (p[i].s !== p[n].s || p[i].r !== p[i - 1].r - 1) return false;
    return true;
  }
  canDrop(from, n, to) { if (to[0] !== 'tab' || from[1] === to[1] || !this.canLift(from, n)) return false; const top = this.pile(to)?.at(-1); return !!this.pile(to) && (!top || top.r === this.pile(from)[n].r + 1); }
  move(from, n, to) {
    if (!this.canDrop(from, n, to)) return false;
    this.#snap();
    const src = this.pile(from); this.pile(to).push(...src.splice(n)); this.#turn(src);
    this.score = Math.max(0, this.score - 1); this.moves++; this.#collect(to[1]);
    return true;
  }
  #turn(p) { if (p.length) p.at(-1).up = true; }
  /** King to ace in one suit leaves the table. */
  #collect(i) {
    const p = this.tab[i], n = p.length - 13;
    if (n < 0 || p[n].r !== 13 || !this.canLift(['tab', i], n)) return;
    this.found.find((f) => !f.length).push(...p.splice(n)); this.#turn(p); this.score += 100;
  }
  foundationFor() { return null; }
  autoStep() { return null; }
  hint() {
    let best = null;
    for (let f = 0; f < 10; f++) {
      const p = this.tab[f]; let n = p.length - 1;
      while (n > 0 && this.canLift(['tab', f], n - 1)) n--;
      if (n < 0) continue;
      for (let t = 0; t < 10; t++) {
        if (!this.canDrop(['tab', f], n, ['tab', t])) continue;
        const top = this.tab[t].at(-1), before = p[n - 1];
        if (!top && n === 0) continue; // moving a whole column to an empty one gains nothing
        if (top && before?.up && before.r === p[n].r + 1 && before.s === p[n].s) continue;
        const worth = (top ? (top.s === p[n].s ? 30 : 10) : 2) + (before && !before.up ? 8 : 0) + (n === 0 ? 6 : 0) - (top && before?.up && before.r === p[n].r + 1 && top.s !== p[n].s ? 20 : 0);
        if (worth > 0 && (!best || worth > best.worth)) best = { from: ['tab', f], n, to: ['tab', t], worth };
      }
    }
    return best || (this.canDeal ? { from: ['stock'], n: -1, to: ['tab', 0] } : null);
  }
}
