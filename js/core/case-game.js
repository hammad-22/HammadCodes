// Type Case: the rules. Blocks lie in a stack, each two half steps wide and high.
// A block can be taken when nothing lies on it and its left or right side is open.
const block = (z, x, y, w, h) => { const out = []; for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) out.push({ x: Math.round((x + c) * 2), y: Math.round((y + r) * 2), z }); return out; };
const ring = (z, x, y, w, h, t) => block(z, x, y, w, h).filter((p) => { const c = p.x / 2 - x, r = p.y / 2 - y; return c < t || r < t || c >= w - t || r >= h - t; });
const tower = (x, y) => [4, 3, 2].flatMap((n, z) => block(z, x + z / 2, y + z / 2, n, n));
export const LAYOUTS = {
  turtle: ['Turtle', () => [...[[1, 12], [3, 8], [2, 10], [1, 12], [1, 12], [2, 10], [3, 8], [1, 12]].flatMap(([x, w], y) => block(0, x, y, w, 1)), ...block(0, 0, 3.5, 1, 1), ...block(0, 13, 3.5, 2, 1), ...block(1, 4, 1, 6, 6), ...block(2, 5, 2, 4, 4), ...block(3, 6, 3, 2, 2), ...block(4, 6.5, 3.5, 1, 1)]],
  steps: ['Steps', () => [...block(0, 0, 0, 10, 6), ...block(1, 1, 1, 8, 4), ...block(2, 2, 2, 6, 2)]],
  drawers: ['Drawers', () => [0, 3.5, 7].flatMap((x) => [0, 3.5].flatMap((y) => [...block(0, x, y, 3, 3), ...block(1, x, y, 3, 3), ...block(2, x + 1, y + 1, 1, 1)]))],
  bridge: ['Bridge', () => [...tower(0, 0), ...block(0, 4, 1, 5, 2), ...tower(9, 0)]],
  frame: ['Frame', () => [...ring(0, 0, 0, 12, 8, 2), ...ring(1, 0.5, 0.5, 11, 7, 1)]],
  proof: ['Quick Proof', () => [...block(0, 0, 0, 6, 4), ...block(1, 1, 1, 4, 2), ...block(2, 2, 1.5, 2, 1)]],
};
/** The faces, as [how many kinds, whether every one of them goes with every other]. */
export const SETS = { d: [9], r: [9], f: [9], a: [4], o: [3], t: [4, true], i: [4, true] };
export const matches = (a, b) => a === b || (a[0] === b[0] && !!SETS[a[0]][1]);
const mix = (l, rnd) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/** n pairs of faces. A full stack of 72 uses every face four times, the tools and inks once each. */
export function facePairs(n, rnd = Math.random) {
  const fours = Object.entries(SETS).flatMap(([k, [count, any]]) => (any ? [[[`${k}0`, `${k}1`], [`${k}2`, `${k}3`]]] : Array.from({ length: count }, (_, i) => { const f = `${k}${any ? i : i + 1}`; return [[f, f], [f, f]]; })));
  return mix(mix(fours, rnd).flat().slice(0, n), rnd);
}

export class CaseGame {
  tiles = []; history = []; layout = 'turtle';
  constructor(rnd = Math.random) { this.rnd = rnd; }
  get left() { return this.tiles.filter((t) => !t.gone).length; }
  get state() { return !this.left ? 'won' : this.pairs().length ? 'play' : 'stuck'; }
  isFree(t, gone = (o) => o.gone) {
    if (gone(t)) return false; let l = false, r = false;
    for (const o of this.tiles) { if (o === t || gone(o) || Math.abs(o.y - t.y) > 1) continue; const dx = o.x - t.x; if (o.z > t.z && Math.abs(dx) < 2) return false; if (o.z === t.z) { if (dx === -2) l = true; if (dx === 2) r = true; } }
    return !(l && r);
  }
  free() { return this.tiles.filter((t) => this.isFree(t)); }
  /** Every pair that can be taken now. */
  pairs() { const f = this.free(), out = []; for (let i = 0; i < f.length; i++) for (let j = i + 1; j < f.length; j++) if (matches(f[i].face, f[j].face)) out.push([f[i], f[j]]); return out; }
  /** Gives the blocks that are left these pairs of faces, so that they can all be taken. False if no way was found. */
  #lay(pairs) {
    for (let go = 0; go < 200; go++) {
      const off = new Set(this.tiles.filter((t) => t.gone)), order = [];
      while (order.length < pairs.length) { const f = this.tiles.filter((t) => this.isFree(t, (o) => off.has(o))); if (f.length < 2) break; const a = f[Math.floor(this.rnd() * f.length)], rest = f.filter((t) => t !== a), b = rest[Math.floor(this.rnd() * rest.length)]; off.add(a); off.add(b); order.push([a, b]); }
      if (order.length < pairs.length) continue;
      order.forEach(([a, b], i) => { [a.face, b.face] = pairs[i]; }); this.answer = order.map((p) => p.map((t) => t.id)); return true;
    }
    return false;
  }
  start(layout = this.layout) {
    this.layout = LAYOUTS[layout] ? layout : 'turtle'; this.history = []; this.shuffles = 0;
    this.tiles = LAYOUTS[this.layout][1]().sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x).map((p, id) => ({ ...p, id, gone: false, face: '' })); this.#lay(facePairs(this.tiles.length / 2, this.rnd)); this.first = this.tiles.map((t) => t.face);
  }
  again() { this.history = []; this.shuffles = 0; this.tiles.forEach((t, i) => { t.gone = false; t.face = this.first[i]; }); }
  take(a, b) { if (a === b || !this.isFree(a) || !this.isFree(b) || !matches(a.face, b.face)) return false; a.gone = b.gone = true; this.history.push([a, b]); return true; }
  undo() { const last = this.history.pop(); if (!last) return null; if (Array.isArray(last)) { for (const t of last) t.gone = false; return last; } this.tiles.forEach((t, i) => { t.face = last.faces[i]; }); return this.tiles.filter((t) => !t.gone); }
  /** Lays the faces that are left out anew. */
  shuffle() {
    const faces = this.tiles.map((t) => t.face), by = {}; for (const t of this.tiles) if (!t.gone) (by[SETS[t.face[0]][1] ? t.face[0] : t.face] ||= []).push(t.face);
    const pairs = Object.values(by).flatMap((l) => Array.from({ length: l.length / 2 }, (_, i) => [l[i * 2], l[i * 2 + 1]])); if (!pairs.length || !this.#lay(mix(pairs, this.rnd))) return false; this.history.push({ faces }); this.shuffles++; return true;
  }
}
