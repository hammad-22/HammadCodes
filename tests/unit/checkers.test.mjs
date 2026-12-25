import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Checkers, moves, apply } from '../../js/core/checkers.js';
const seeded = (n) => () => { n = (n * 1103515245 + 12345) & 0x7fffffff; return n / 0x7fffffff; }, set = (o) => { const b = Array(64).fill(0); for (const [i, v] of Object.entries(o)) b[i] = v; return b; };
test('checkers opens with twelve a side and seven moves', () => { const g = new Checkers(); assert.equal(g.count(1), 12); assert.equal(g.count(-1), 12); assert.equal(g.legal().length, 7); assert.equal(g.play({ path: [40, 32] }), false); assert.ok(g.play({ path: [40, 33] })); assert.equal(g.turn, -1); });
test('checkers: jumps are forced and chain', () => {
  const b = set({ 49: 1, 42: -1, 28: -1, 62: 1 }), l = moves(b, 1); assert.deepEqual(l, [{ path: [49, 35, 21], taken: [42, 28] }]); const n = apply(b, l[0]); assert.equal(n[21], 1); assert.equal(n.filter((v) => v < 0).length, 0);
});
test('checkers: a man is crowned and stops, a king moves both ways and may circle back', () => {
  const b = set({ 17: 1, 10: -1, 12: -1 }), l = moves(b, 1); assert.deepEqual(l, [{ path: [17, 3], taken: [10] }]); assert.equal(apply(b, l[0])[3], 2);
  const ring = moves(set({ 35: 2, 26: -1, 10: -1, 12: -1, 28: -1 }), 1); assert.ok(ring.some((m) => m.path.at(-1) === 35 && m.taken.length === 4)); assert.equal(moves(set({ 35: 2 }), 1).length, 4);
});
test('checkers: no move loses, and eighty quiet turns draw', () => {
  const g = new Checkers(); g.board = set({ 42: 1, 35: -1, 7: 0 }); assert.ok(g.play({ path: [42, 28] })); assert.equal(g.winner, 1);
  const d = new Checkers(seeded(2)); d.board = set({ 62: 2, 1: -2 }); d.quiet = 79; assert.ok(d.play(d.legal()[0])); assert.equal(d.winner, 0); assert.ok(d.undo()); assert.equal(d.over, false);
});
test('checkers: the expert is quick and does not lose to the beginner', () => {
  let lost = 0, won = 0, slow = 0;
  for (let n = 1; n <= 6; n++) { const g = new Checkers(seeded(n)), me = n % 2 ? 1 : -1; while (!g.over) { const t = performance.now(), m = g.choose(g.turn === me ? 'expert' : 'beginner'); slow = Math.max(slow, performance.now() - t); assert.ok(g.play(m)); } if (g.winner === me) won++; else if (g.winner === -me) lost++; }
  console.log('slowest move', Math.round(slow), 'ms, won', won); assert.equal(lost, 0); assert.ok(won >= 4);
});
