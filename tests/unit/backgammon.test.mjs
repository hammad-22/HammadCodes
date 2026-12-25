import test from 'node:test';
import assert from 'node:assert/strict';
import { Backgammon, plays, target, shift, pips } from '../../js/core/backgammon.js';

const seeded = (n) => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 2 ** 32; };
const side = (o) => Array.from({ length: 26 }, (_, p) => o[p] || 0);

test('the opening position: fifteen checkers and 167 pips a side', () => {
  const g = new Backgammon({ rng: seeded(3) }); for (const b of g.board) { assert.equal(b.reduce((a, c) => a + c), 15); assert.equal(pips(b), 167); } assert.notEqual(g.dice[0], g.dice[1]);
});
test('blocked points, hits and the bar', () => {
  const b = [side({ 10: 2, 0: 13 }), side({ 18: 2, 20: 1, 0: 12 })]; // the other side holds my 7 and has a lone checker on my 5
  assert.equal(target(b, 0, 10, 3), null); assert.equal(target(b, 0, 10, 5), 5); assert.equal(shift(b, 0, 10, 5), true); assert.equal(b[1][25], 1); assert.equal(b[1][20], 0);
  const c = [side({ 25: 1, 6: 14 }), side({ 1: 2, 2: 2, 0: 11 })]; assert.equal(target(c, 0, 6, 3), null); assert.equal(target(c, 0, 25, 1), null); assert.equal(target(c, 0, 25, 3), 22); assert.deepEqual(plays(c, 0, [1, 2]), []);
});
test('bearing off: only from home, and with a larger die only from the highest point', () => {
  const b = [side({ 5: 2, 2: 1, 0: 12 }), side({ 1: 2, 0: 13 })]; assert.equal(target(b, 0, 5, 6), 0); assert.equal(target(b, 0, 2, 6), null); assert.equal(target(b, 0, 2, 2), 0);
  assert.equal(target([side({ 7: 1, 2: 1, 0: 13 }), side({ 1: 15 })], 0, 2, 2), null);
});
test('both dice must be used if they can be, and the larger if only one can', () => {
  // 13 can go 6 then stop, or 5 then stop; both together land on a held point.
  const both = [side({ 13: 1, 0: 14 }), side({ 23: 2, 0: 13 })]; for (const p of plays(both, 0, [6, 5])) assert.equal(p.steps[0].die, 6);
  const g = new Backgammon({ rng: seeded(1) }); g.turn = 0; g.board = both; g.dice = [6, 5]; g.left = [6, 5]; g.options = plays(both, 0, [6, 5]); assert.deepEqual(g.legal(), [{ from: 13, to: 7, die: 6 }]); assert.ok(g.step(g.legal()[0])); assert.deepEqual(g.legal(), []);
});
test('taking a step back restores everything', () => {
  const g = new Backgammon({ rng: seeded(9) }), before = JSON.stringify([g.board, g.left]); for (let i = 0; g.legal().length; i++) g.step(g.legal()[0]); while (g.back()); assert.equal(JSON.stringify([g.board, g.left]), before);
  const from = g.legal()[0].from; g.reach(from); assert.equal(JSON.stringify([g.board, g.left]), before);
});
const finish = (g, levels) => {
  for (let n = 0; !g.over && n < 3000; n++) {
    if (levels[g.turn] === 'random') { for (let l; (l = g.legal()).length && !g.over;) g.step(l[Math.floor(g.rng() * l.length)]); } else for (const m of g.choose(levels[g.turn])) assert.ok(g.step(m), JSON.stringify([m, g.left, g.board]));
    for (const b of g.board) assert.equal(b.reduce((a, c) => a + c), 15);
    if (!g.over) assert.ok(g.pass(), 'the whole roll was played');
  }
  return g;
};
test('whole games end, and the levels are in order', () => {
  let a = 0, b = 0, c = 0; const n = 60;
  for (let i = 1; i <= n; i++) { a += finish(new Backgammon({ rng: seeded(i * 31) }), ['expert', 'random']).winner === 0; b += finish(new Backgammon({ rng: seeded(i * 77) }), ['expert', 'beginner']).winner === 0; c += finish(new Backgammon({ rng: seeded(i * 53) }), ['beginner', 'random']).winner === 0; }
  assert.ok(a >= n * 0.92, `expert won ${a} of ${n} against random`); assert.ok(b >= n * 0.62, `expert won ${b} of ${n} against beginner`); assert.ok(c >= n * 0.7, `beginner won ${c} of ${n} against random`);
});
