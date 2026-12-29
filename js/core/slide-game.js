// The rules of Slide Stack, a tile matching game: slides lie in layers, and two
// that match can be taken when both are free. No DOM. Every numbered game can
// be cleared, because it is dealt by taking the empty stack apart.
export const MOST = 9999;

/** Places count in half slides, so that a layer may lie across the gaps of the one below. A slide is 2 by 2. */
const block = (z, x, y, cols, rows, skip = () => false) => Array.from({ length: cols * rows }, (_, i) => [i % cols, Math.floor(i / cols)]).filter(([c, r]) => !skip(c, r)).map(([c, r]) => ({ x: x + c * 2, y: y + r * 2, z }));
const inside = (l, t, r, b) => (c, w) => c >= l && c <= r && w >= t && w <= b, corners = (cols, rows) => (c, r) => (c === 0 || c === cols - 1) && (r === 0 || r === rows - 1);
const tower = (x) => [...block(0, x, 0, 6, 6), ...block(1, x + 2, 0, 4, 6), ...block(2, x + 2, 3, 4, 3)];
const hill = (x) => [4, 3, 2].flatMap((n, z) => block(z, x + z, z, n, n));
export const LAYOUTS = {
  contact: { name: 'Contact Sheet', note: '72 slides', places: [...block(0, 0, 0, 8, 5), ...block(1, 2, 1, 6, 4), ...block(2, 4, 3, 4, 2)] },
  table: { name: 'Light Table', note: '144 slides', places: [...block(0, 0, 0, 12, 6), ...block(1, 2, 2, 10, 4), ...block(2, 6, 2, 6, 4), ...block(3, 8, 4, 4, 2)] },
  carousel: { name: 'Carousel', note: '144 slides', places: [...block(0, 0, 0, 12, 8, corners(12, 8)), ...block(1, 4, 4, 8, 4, inside(2, 1, 5, 2)), ...block(2, 4, 4, 8, 4, inside(2, 1, 5, 2)), ...block(3, 4, 4, 8, 4, (c, r) => !corners(8, 4)(c, r))] },
  turtle: { name: 'Turtle', note: '144 slides', places: [...[[2, 12], [6, 8], [4, 10], [2, 12], [2, 12], [4, 10], [6, 8], [2, 12]].flatMap(([x, n], r) => block(0, x, r * 2, n, 1)), ...block(0, 0, 7, 1, 1), ...block(0, 26, 7, 2, 1), ...block(1, 8, 2, 6, 6), ...block(2, 10, 4, 4, 4), ...block(3, 12, 6, 2, 2), ...block(4, 13, 7, 1, 1)] },
  frame: { name: 'Frame', note: '96 slides', places: [...block(0, 0, 0, 12, 8, inside(2, 2, 9, 5)), ...block(1, 1, 1, 11, 7, inside(1, 1, 9, 5))] },
  bridge: { name: 'Bridge', note: '68 slides', places: [...hill(0), ...block(0, 8, 2, 5, 2), ...hill(18)] },
  towers: { name: 'Two Boxes', note: '144 slides', places: [...tower(0), ...tower(13)] },
};

/** 34 pictures that match only their own, then two families of four whose members match each other. */
export const SINGLES = 34, FAMILIES = 2;
/** A picture is { kind, art }: slides match when their kinds do. */
const four = (kind) => Array.from({ length: 4 }, (_, i) => ({ kind, art: kind < SINGLES ? 0 : i }));

export function dice(seed) { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const mix = (list, roll) => { for (let i = list.length - 1; i > 0; i--) { const k = Math.floor(roll() * (i + 1)); [list[i], list[k]] = [list[k], list[i]]; } return list; };
const covers = (a, b) => a.z > b.z && Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2;
/** Free: nothing on top, and the left or the right side open. */
export function isFree(t, list) {
  let left = true, right = true;
  for (const o of list) { if (o === t) continue; if (covers(o, t)) return false; if (o.z === t.z && Math.abs(o.y - t.y) < 2) { if (o.x === t.x - 2) left = false; else if (o.x === t.x + 2) right = false; } }
  return left || right;
}
/** Pairs of places in an order in which they can be taken, or null when the shape does not allow one. */
function takeApart(places, roll) {
  for (let tries = 0; tries < 300; tries++) {
    let left = [...places]; const out = [];
    while (left.length) { const free = left.filter((t) => isFree(t, left)); if (free.length < 2) break; const [a, b] = mix(free, roll); out.push([a, b]); left = left.filter((t) => t !== a && t !== b); }
    if (!left.length) return out;
  }
  return null;
}

export class SlideGame {
  constructor(layout, number) {
    this.layout = Object.hasOwn(LAYOUTS, layout) ? layout : 'table'; this.number = number; this.past = []; this.helps = 0; this.roll = dice(number);
    const places = LAYOUTS[this.layout].places.map((p, id) => ({ ...p, id })), kinds = mix(Array.from({ length: SINGLES + FAMILIES }, (_, i) => i), this.roll).slice(0, places.length / 4);
    const pairs = mix(kinds.flatMap((k) => { const f = mix(four(k), this.roll); return [[f[0], f[1]], [f[2], f[3]]]; }), this.roll);
    takeApart(places, this.roll).forEach((pair, i) => pair.forEach((t, k) => Object.assign(t, pairs[i][k]))); this.tiles = places;
  }
  tile(id) { return this.tiles.find((t) => t.id === id); }
  free(id) { const t = this.tile(id); return !!t && isFree(t, this.tiles); }
  /** Every pair that can be taken now. */
  moves() { const free = this.tiles.filter((t) => isFree(t, this.tiles)); return free.flatMap((a, i) => free.slice(i + 1).filter((b) => b.kind === a.kind).map((b) => [a.id, b.id])); }
  get state() { return !this.tiles.length ? 'won' : this.moves().length ? 'playing' : 'stuck'; }
  /** 'covered' or 'different' when the two cannot go, else '' and they are gone. */
  take(a, b) {
    const x = this.tile(a), y = this.tile(b); if (!x || !y || x === y || !this.free(a) || !this.free(b)) return 'covered'; if (x.kind !== y.kind) return 'different';
    this.past.push(this.tiles); this.tiles = this.tiles.filter((t) => t !== x && t !== y); return '';
  }
  undo() { const was = this.past.pop(); if (was) this.tiles = was; return !!was; }
  /** Deals the slides that are left into new places, so that they can all go. False when their shape does not allow it. */
  shuffle() {
    const order = this.tiles.length > 1 && takeApart(this.tiles, this.roll); if (!order) return false;
    const by = new Map(); for (const { kind, art } of this.tiles) by.set(kind, [...(by.get(kind) || []), { kind, art }]);
    const pairs = mix([...by.values()].flatMap((l) => Array.from({ length: l.length / 2 }, (_, i) => [l[i * 2], l[i * 2 + 1]])), this.roll), next = new Map();
    order.forEach((pair, i) => pair.forEach((t, k) => next.set(t.id, { ...t, ...pairs[i][k] }))); this.past.push(this.tiles); this.tiles = this.tiles.map((t) => next.get(t.id)); this.helps++; return true;
  }
}
