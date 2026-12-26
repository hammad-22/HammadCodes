// FreeCell rules. No DOM. Cards are { s, r, up, id } as in klondike.js.
import { isRed } from './klondike.js';

export const LAST_GAME = 1000000;
/** Cards for a numbered game, using the well-known deal numbering so old favorites come out the same. */
export function numberedDeal(n) {
  const order = [2, 3, 1, 0]; // clubs, diamonds, hearts, spades
  const deck = Array.from({ length: 52 }, (_, i) => ({ s: order[i % 4], r: Math.floor(i / 4) + 1 }));
  let seed = n;
  const rand = () => { seed = (Math.imul(seed, 214013) + 2531011) & 0x7fffffff; return seed >> 16; };
  const out = [];
  for (let left = 52; left > 0; left--) { const j = rand() % left; out.push(deck[j]); deck[j] = deck[left - 1]; }
  return out;
}
export class FreeCell {
  #undo = [];
  constructor({ number = 1 + Math.floor(Math.random() * 32000) } = {}) {
    this.number = number;
    this.tab = Array.from({ length: 8 }, () => []); this.cell = [[], [], [], []]; this.found = [[], [], [], []]; this.moves = 0;
    numberedDeal(number).forEach((c, i) => this.tab[i % 8].push({ ...c, up: true, id: c.s * 13 + c.r - 1 }));
  }
  pile([k, i]) { return this[k]?.[i]; }
  get won() { return this.found.every((f) => f.length === 13); }
  get canUndo() { return this.#undo.length > 0; }
  /** Every column already runs downward, so the rest can play itself. */
  get canFinish() { return !this.won && this.tab.every((p) => p.every((c, i) => !i || c.r <= p[i - 1].r)); }
  #snap() { this.#undo.push(JSON.stringify([this.tab, this.cell, this.found])); if (this.#undo.length > 500) this.#undo.shift(); }
  undo() { const s = this.#undo.pop(); if (!s) return false; [this.tab, this.cell, this.found] = JSON.parse(s); this.moves++; return true; }
  /** How many cards can travel together, using the free cells and empty columns as stepping stones. */
  reach(to) { const free = this.cell.filter((c) => !c.length).length; let empty = this.tab.filter((p) => !p.length).length; if (to?.[0] === 'tab' && !this.pile(to).length) empty--; return (free + 1) * 2 ** Math.max(0, empty); }
  canLift(from, n) {
    const p = this.pile(from);
    if (!p || n < 0 || n >= p.length) return false;
    if (from[0] !== 'tab') return n === p.length - 1 && from[0] !== 'found';
    for (let i = n + 1; i < p.length; i++) if (!(p[i].r === p[i - 1].r - 1 && isRed(p[i]) !== isRed(p[i - 1]))) return false;
    return p.length - n <= this.reach();
  }
  canDrop(from, n, to) {
    if (!this.canLift(from, n) || (from[0] === to[0] && from[1] === to[1])) return false;
    const src = this.pile(from), c = src[n], count = src.length - n, dst = this.pile(to), top = dst?.at(-1);
    if (!dst) return false;
    if (to[0] === 'cell') return count === 1 && !top;
    if (to[0] === 'found') return count === 1 && (top ? top.s === c.s && c.r === top.r + 1 : c.r === 1);
    return count <= this.reach(to) && (!top || (isRed(top) !== isRed(c) && c.r === top.r - 1));
  }
  /** Why a move is refused, in the words the game shows. */
  whyNot(from, n, to) {
    const p = this.pile(from), count = p ? p.length - n : 0;
    if (count > 1 && from[0] === 'tab' && p.slice(n + 1).every((c, i) => c.r === p[n + i].r - 1 && isRed(c) !== isRed(p[n + i]))) {
      const most = this.reach(to), top = to && this.pile(to)?.at(-1);
      if (count > most && (!to || (to[0] === 'tab' && (!top || (isRed(top) !== isRed(p[n]) && p[n].r === top.r - 1))))) return `That move requires moving ${count} cards. You only have enough free space to move ${most} card${most === 1 ? '' : 's'}.`;
    }
    return 'That move is not allowed.';
  }
  #put(from, n, to) { this.pile(to).push(...this.pile(from).splice(n)); }
  move(from, n, to) {
    if (!this.canDrop(from, n, to)) return false;
    this.#snap(); this.#put(from, n, to); this.moves++;
    for (let m; (m = this.#safe());) this.#put(m.from, this.pile(m.from).length - 1, m.to);
    return true;
  }
  /** A card no column will ever need again goes up on its own. */
  #safe() {
    const height = [0, 0, 0, 0]; for (const f of this.found) if (f.length) height[f[0].s] = f.length;
    for (const from of this.sources()) { const c = this.pile(from).at(-1); if (!c) continue; const to = this.foundationFor(from); if (to && (c.r <= 2 || [0, 1, 2, 3].every((s) => (s % 2 === c.s % 2) || height[s] >= c.r - 1))) return { from, to }; }
    return null;
  }
  sources() { return [...this.cell.map((_, i) => ['cell', i]), ...this.tab.map((_, i) => ['tab', i])]; }
  foundationFor(from) { const p = this.pile(from); for (let i = 0; i < 4; i++) if (p?.length && this.canDrop(from, p.length - 1, ['found', i])) return ['found', i]; return null; }
  freeCell(from) { const i = from[0] === 'tab' && this.pile(from).length ? this.cell.findIndex((c) => !c.length) : -1; return i < 0 ? null : ['cell', i]; }
  autoStep() { for (const from of this.sources()) { const to = this.foundationFor(from); if (to) { this.move(from, this.pile(from).length - 1, to); return { from, to }; } } return null; }
  hint() {
    const from = this.sources(), runs = this.tab.map((p) => { let n = p.length - 1; while (n > 0 && p[n].r === p[n - 1].r - 1 && isRed(p[n]) !== isRed(p[n - 1])) n--; return n; });
    for (const f of from) { const to = this.foundationFor(f); if (to) return { from: f, n: this.pile(f).length - 1, to }; }
    const tabs = this.tab.map((_, i) => ['tab', i]);
    for (const f of from) { const p = this.pile(f), first = f[0] === 'tab' ? runs[f[1]] : p.length - 1; for (const to of tabs) if (this.pile(to).length && first >= 0 && this.canDrop(f, first, to)) return { from: f, n: first, to }; }
    for (const f of from) { const p = this.pile(f); for (let n = f[0] === 'tab' ? runs[f[1]] + 1 : p.length; n < p.length; n++) for (const to of tabs) if (this.pile(to).length && this.canDrop(f, n, to)) return { from: f, n, to }; }
    for (const f of tabs) { const p = this.pile(f), n = p.length - 1; if (n < 0) continue; for (const to of [...this.cell.map((_, i) => ['cell', i]), ...tabs]) if (this.canDrop(f, n, to) && !(p.length === 1 && to[0] === 'tab')) return { from: f, n, to }; }
    return null;
  }
}
