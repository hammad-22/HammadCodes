import test from 'node:test';
import assert from 'node:assert/strict';
import { CaseGame, LAYOUTS, facePairs, matches } from '../../js/core/case-game.js';

const seeded = (n) => () => { n = (n * 1103515245 + 12345) % 2147483648; return n / 2147483648; }, solve = (g) => { for (const [a, b] of g.answer) assert.ok(g.take(g.tiles[a], g.tiles[b])); };
test('every layout holds an even number of blocks that do not overlap or float', () => {
  for (const [k, [name, make]] of Object.entries(LAYOUTS)) { const l = make(); assert.ok(l.length % 2 === 0 && l.length <= 144, `${name} ${l.length}`); for (const a of l) { assert.ok(!l.some((b) => b !== a && b.z === a.z && Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2), k); assert.ok(!a.z || l.some((b) => b.z === a.z - 1 && Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2), k); } }
  assert.equal(LAYOUTS.turtle[1]().length, 144);
});
test('a full stack has each face four times', () => {
  const all = facePairs(72, seeded(5)).flat(), n = {}; for (const f of all) n[f] = (n[f] || 0) + 1; assert.equal(all.length, 144); for (const [f, c] of Object.entries(n)) assert.equal(c, /^[ti]/.test(f) ? 1 : 4, f); assert.equal(Object.keys(n).length, 42);
  assert.ok(matches('t0', 't3')); assert.ok(!matches('d1', 'd2')); assert.ok(!matches('t1', 'i1'));
});
test('every deal can be finished, and undo brings all of it back', () => { for (const k of Object.keys(LAYOUTS)) for (let i = 1; i < 6; i++) { const g = new CaseGame(seeded(i)); g.start(k); assert.equal(g.state, 'play'); solve(g); assert.equal(g.state, 'won'); while (g.undo()); assert.equal(g.left, g.tiles.length); } });
test('a block under another or shut in on both sides cannot be taken', () => {
  const g = new CaseGame(seeded(3)); g.start('proof'); const at = (x, y, z) => g.tiles.find((t) => t.x === x && t.y === y && t.z === z); assert.equal(g.isFree(at(0, 0, 0)), true); assert.equal(g.isFree(at(4, 0, 0)), false); assert.equal(g.isFree(at(4, 2, 1)), false); assert.equal(g.isFree(at(4, 3, 2)), true); assert.equal(g.take(at(4, 0, 0), at(0, 0, 0)), false); assert.equal(g.take(at(0, 0, 0), at(0, 0, 0)), false);
});
test('shuffling keeps the faces, can be finished and undone; the same deal can be played again', () => {
  const g = new CaseGame(seeded(9)); g.start('steps'); const first = g.tiles.map((t) => t.face); for (const [a, b] of g.answer.slice(0, 20)) g.take(g.tiles[a], g.tiles[b]); const before = g.tiles.map((t) => t.face), left = () => g.tiles.filter((t) => !t.gone).map((t) => t.face).sort(), was = left();
  assert.equal(g.shuffle(), true); assert.deepEqual(left(), was); g.undo(); assert.deepEqual(g.tiles.map((t) => t.face), before); assert.equal(g.shuffle(), true); solve(g); assert.equal(g.state, 'won'); g.again(); assert.deepEqual(g.tiles.map((t) => t.face), first); assert.equal(g.left, 104);
});
