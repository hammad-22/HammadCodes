import test from 'node:test';
import assert from 'node:assert/strict';
import { Alley, Sheet, computerThrow } from '../../js/core/bowling.js';

const play = (...rolls) => { const s = new Sheet(); for (const r of rolls) s.roll(r); return s; };
const steady = (seed = 7) => () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
test('the score: strikes, spares, open frames and the tenth', () => {
  assert.equal(play(...Array(12).fill(10)).total, 300); assert.equal(play(...Array(21).fill(5)).total, 150); assert.equal(play(...Array(20).fill(4)).total, 80); assert.equal(play(...Array(10).fill([9, 0]).flat()).total, 90);
  assert.equal(play(10, 7, 3, 9, 0, 10, 0, 8, 8, 2, 0, 6, 10, 10, 10, 8, 1).total, 167);
});
test('a total waits for the rolls it needs, and the sheet says when it is over', () => {
  const s = play(10); assert.deepEqual(s.rows()[0], { marks: ['X'], total: null }); s.roll(3); assert.equal(s.rows()[0].total, null); assert.equal(s.standing, 7); s.roll(7); assert.deepEqual(s.rows().slice(0, 2), [{ marks: ['X'], total: 20 }, { marks: ['3', '/'], total: null }]);
  const t = play(...Array(18).fill(0), 10, 4); assert.equal(t.done, false); assert.equal(t.standing, 6); t.roll(6); assert.equal(t.done, true); assert.deepEqual(t.rows()[9], { marks: ['X', '4', '/'], total: 20 }); t.roll(5); assert.equal(t.total, 20);
  const u = play(...Array(18).fill(0), 3, 4); assert.equal(u.done, true);
});
test('the ball knocks cans down, a gutter ball does not, and every roll ends', () => {
  let sum = 0; for (let i = 1; i <= 60; i++) { const a = new Alley(steady(i)); a.throw({ x: 0.15, speed: 0.5 }); const n = a.finish(); assert.ok(a.still && n >= 1 && n <= 10); assert.equal(a.up.length, 10 - n); sum += n; } assert.ok(sum / 60 > 7 && sum / 60 < 9.8, String(sum / 60));
  const g = new Alley(steady()); g.throw({ aim: 1 }); assert.equal(g.finish(), 0); assert.equal(g.ball.gutter, 1); const c = new Alley(() => 0.5); c.throw({ spin: 1 }); while (c.ball.z < 8.8) c.step(1 / 240); assert.ok(c.ball.x > 0.15);
});
test('the computer plays a whole game with a believable score', () => {
  const r = steady(3), totals = []; for (let g = 0; g < 40; g++) { const s = new Sheet(), a = new Alley(r); while (!s.done) { a.set(s.fresh ? undefined : a.up); a.throw(computerThrow(a.up, r)); s.roll(a.finish()); } totals.push(s.total); }
  const mean = totals.reduce((x, y) => x + y) / 40; assert.ok(mean > 110 && mean < 210, String(mean));
});
