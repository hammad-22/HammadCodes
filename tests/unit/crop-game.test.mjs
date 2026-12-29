import test from 'node:test';
import assert from 'node:assert/strict';
import { CELL, COLS, Crop, GOAL, ROWS } from '../../js/core/crop-game.js';

const seeded = (n) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; }, run = (g, t) => { const all = []; for (let i = 0; i < t * 200; i++) all.push(...g.step(1 / 200)); return all; };
const still = (...spots) => { const g = new Crop(seeded(5)); g.set(1); g.balls = spots.map(([c, r]) => ({ x: (c + 0.5) * CELL, y: (r + 0.5) * CELL, vx: 0, vy: 0, turn: 0 })); return g; };
test('grains stay on the board and off what is uncovered', () => {
  const g = new Crop(seeded(9)); g.set(5); g.left = 1e9; for (let i = 0; i < 200 * 60; i++) { g.step(1 / 200); for (const b of g.balls) assert.ok(!g.solid(Math.floor(b.x / CELL), Math.floor(b.y / CELL))); } assert.equal(g.balls.length, 6);
});
test('a line fences off the side without dust, one at a time', () => {
  const g = still([4, 4]); assert.equal(g.cut(9, 10, false), true); assert.equal(g.cut(20, 10, false), false); const said = run(g, 1).map((e) => e.type); assert.deepEqual(said.filter((t) => t !== 'won').slice(0, 1), ['line']); assert.ok(said.includes('won')); assert.equal(g.done, Math.floor((COLS - 9) / COLS * 100)); assert.equal(g.score, g.done * 10 + (g.bonus.area + g.bonus.lives + g.bonus.time));
});
test('dust on both sides leaves only the line, and a solid cell takes no line', () => {
  const g = still([4, 4], [30, 4]); g.cut(18, 10, false); run(g, 1); assert.equal(g.cells.reduce((a, b) => a + b), ROWS); assert.equal(g.cut(18, 3, true), false); g.cut(17, 20, true); run(g, 1); assert.equal(g.lines.length, 0); assert.ok(g.solid(0, 20)); assert.ok(g.solid(3, 22)); assert.ok(!g.solid(25, 20));
});
test('dust breaks the half it touches; the other half stays; without lives it is over', () => {
  const g = still([18, 2], [2, 2]); g.lives = 2; g.cut(18, 12, false); let said = run(g, 1); assert.equal(said.filter((e) => e.type === 'hit').length, 1); assert.equal(g.lives, 1); assert.ok(g.solid(18, 20)); assert.ok(!g.solid(18, 8));
  g.cut(17, 2, true); said = run(g, 1); assert.equal(g.state, 'over'); assert.equal(said.at(-1).late, false); assert.equal(g.cut(1, 1, true), false);
});
test('time runs out, and a careful player gets through three levels', () => {
  const g = still([4, 4], [30, 4]); g.left = 0.1; assert.equal(run(g, 0.2).at(-1).late, true); const p = new Crop(seeded(77)); let level = 1; p.set(1);
  for (let i = 0; i < 200 * 600 && level < 4; i++) { p.step(1 / 200); if (p.state === 'won') p.set(++level); else if (p.state === 'over') p.set(level);
    if (!p.lines.length && i % 20 === 0) { const c = Math.floor(p.random() * COLS), r = Math.floor(p.random() * ROWS), across = p.random() < 0.5; if (!p.solid(c, r) && p.balls.every((b) => Math.abs(across ? b.y - r * CELL : b.x - c * CELL) > 40)) p.cut(c, r, across); } } assert.equal(level, 4); assert.ok(p.score > GOAL * 30);
});
