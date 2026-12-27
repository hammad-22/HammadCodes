import test from 'node:test';
import assert from 'node:assert/strict';
import { SwatchGame, SIZE, KINDS, WILD, near, need } from '../../js/core/swatch-game.js';

const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
/** A page with nothing lined up, in stripes of colors, with some cells set by hand. */
const page = (set = {}, mode) => { const g = new SwatchGame(mode, rng(5)); g.cells.forEach((c, i) => { c.kind = ((i % SIZE) + 2 * Math.floor(i / SIZE)) % KINDS; c.power = ''; }); for (const [i, k] of Object.entries(set)) Object.assign(g.cells[i], k === 'x' ? { power: 'cross' } : { kind: k }); return g; };
const play = (g) => { const seen = []; for (let c; (c = g.clear());) { seen.push(c); g.fall(); } return seen; };

test('a new page is still and has a move', () => {
  for (let s = 1; s < 40; s++) { const g = new SwatchGame('classic', rng(s)); assert.equal(g.runs().length, 0); assert.equal(g.cells.length, 64); const [a, b] = g.hint(); assert.ok(near(a, b)); }
  assert.equal(near(7, 8), false); assert.equal(near(0, 8), true); assert.equal(near(0, 9), false);
});

test('a swap must line something up, and three in a line are cleared', () => {
  const g = page({ 0: 6, 1: 6, 2: 0, 10: 6 }); g.cells[3].kind = 1; const before = g.cells.map((c) => c.id);
  assert.equal(g.swap(20, 22), false); assert.equal(g.swap(63, 62), false); assert.deepEqual(g.cells.map((c) => c.id), before); assert.equal(g.moves, 0);
  assert.equal(g.swap(10, 2), true); const c = g.clear(); assert.equal(c.gone.length, 3); assert.equal(c.points, 30); assert.equal(c.made.length, 0); assert.equal(g.cells[1], null); const fresh = g.fall(); assert.equal(Object.keys(fresh).length, 3); assert.ok(g.cells.every(Boolean)); assert.ok(Object.values(fresh).every((n) => n === -1));
});

test('four leave a crossed swatch, five a wild one, and a corner a crossed one', () => {
  let g = page({ 0: 6, 1: 6, 2: 0, 3: 6, 10: 6 }); g.cells[4].kind = 1; g.swap(10, 2); let c = g.clear(); assert.equal(c.made.length, 1); assert.deepEqual([g.cells[2].kind, g.cells[2].power], [6, 'cross']);
  g = page({ 0: 6, 1: 6, 2: 0, 3: 6, 4: 6, 10: 6 }); g.cells[5].kind = 1; g.swap(10, 2); c = g.clear(); assert.equal(g.cells[2].kind, WILD); assert.equal(c.gone.length, 5);
  g = page({ 0: 6, 1: 6, 2: 0, 3: 6, 10: 6, 18: 6 }); g.cells[26].kind = 1; g.swap(3, 2); c = g.clear(); assert.equal(c.gone.length, 5); assert.deepEqual([g.cells[2].kind, g.cells[2].power], [6, 'cross']);
});

test('a crossed swatch takes its row and column, a wild one takes a color', () => {
  let g = page({ 0: 6, 1: 6, 2: 0, 10: 6, 3: 1 }); g.cells[1].power = 'cross'; g.swap(10, 2); let c = g.clear(); assert.equal(c.gone.length, 8 + 7);
  g = page({ 27: WILD }); const kind = g.cells[28].kind, n = g.cells.filter((x) => x.kind === kind).length; assert.equal(g.swap(27, 28), true); c = g.clear(); assert.equal(c.gone.length, n + 1);
  g = page({ 27: WILD, 28: WILD }); g.swap(27, 28); c = g.clear(); assert.equal(c.gone.length, 64); g.fall(); assert.ok(g.cells.every(Boolean));
});

test('levels, the light of a timed game, and the end of both kinds', () => {
  const g = page({ 0: 6, 1: 6, 2: 0, 10: 6, 3: 1 }); g.got = need(1) - 2; g.swap(10, 2); const c = g.clear(); assert.equal(c.level, true); assert.deepEqual([g.level, g.got], [2, 1]);
  const t = new SwatchGame('timed', rng(3)); t.tick(5); assert.ok(t.light < 0.6 && t.light > 0.4); t.tick(1000); assert.equal(t.state, 'over'); assert.equal(t.swap(...t.hint()), false); const k = new SwatchGame('classic', rng(3)); k.tick(1000); assert.equal(k.state, 'playing');
  const stuck = page(); assert.equal(stuck.hint(), null); assert.equal(stuck.settle(), 'over'); const again = page({}, 'timed'); assert.equal(again.settle(), 'dealt'); assert.ok(again.hint());
});

test('a robot plays whole games: the page is always full, ids never repeat, and games end', () => {
  let turns = 0, crossed = 0, wild = 0;
  for (let s = 1; s <= 25; s++) {
    const g = new SwatchGame('classic', rng(s * 77)); let last = 0;
    while (g.state === 'playing' && g.moves < 400) {
      const m = g.hint(); assert.equal(g.swap(...m), true); const seen = play(g); assert.ok(seen.length); assert.ok(g.score > last); last = g.score; assert.equal(g.runs().length, 0); assert.equal(new Set(g.cells.map((c) => c.id)).size, 64);
      crossed += g.cells.some((c) => c.power === 'cross'); wild += g.cells.some((c) => c.kind === WILD); g.settle();
    }
    turns += g.moves;
  }
  assert.ok(turns / 25 > 15, `games last ${turns / 25} moves`); assert.ok(crossed && wild);
});
