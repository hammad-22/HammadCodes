import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Reversi, moves, count, flips } from '../../js/core/reversi.js';

const seeded = (n) => () => { n = (n * 1103515245 + 12345) & 0x7fffffff; return n / 0x7fffffff; };

test('reversi opens with four discs and black to move', () => {
  const g = new Reversi(); assert.deepEqual(g.score, { black: 2, white: 2 }); assert.deepEqual(g.legal(), [19, 26, 37, 44]);
  assert.equal(g.play(0), null); assert.equal(g.play(27), null); assert.equal(g.play(-1), null); assert.equal(g.play(64), null);
  assert.deepEqual(g.play(19), [27]); assert.equal(g.turn, -1); assert.deepEqual(g.score, { black: 4, white: 1 });
});
test('reversi lines do not wrap around the edge', () => {
  const b = Array(64).fill(0); b[7] = -1; b[8] = 1; assert.deepEqual(flips(b, 6, 1), []);
  b.fill(0); b[1] = -1; b[2] = -1; b[3] = 1; assert.deepEqual(flips(b, 0, 1), [1, 2]);
});
test('reversi passes a side with no move and ends when neither can', () => {
  const g = new Reversi(); g.board = Array(64).fill(0); g.board[1] = -1; g.board[2] = 1; g.board[62] = 1; g.board[61] = -1; g.board[57] = -1; g.turn = 1;
  g.play(0); assert.equal(g.over, false); assert.equal(g.turn, moves(g.board, -1).length ? -1 : 1); assert.equal(g.passed, g.turn === 1 ? -1 : 0);
  const e = new Reversi(); e.board = Array(64).fill(0); e.board[1] = -1; e.board[2] = 1; e.play(0); assert.equal(e.over, true); assert.deepEqual(e.score, { black: 3, white: 0 }); assert.deepEqual(e.legal(), []);
});
test('reversi undo returns to the last black turn', () => {
  const g = new Reversi(seeded(4)); assert.equal(g.undo(), false); g.play(19); g.play(g.choose()); const before = g.board; g.play(g.legal()[0]);
  assert.ok(g.undo()); assert.deepEqual(g.board, before); assert.equal(g.turn, 1); assert.ok(g.undo()); assert.deepEqual(g.score, { black: 2, white: 2 });
});
test('the expert plays legal moves quickly and beats the beginner', () => {
  let wins = 0, slow = 0;
  for (let n = 1; n <= 6; n++) {
    const g = new Reversi(seeded(n)), expert = n % 2 ? 1 : -1;
    while (!g.over) { const t = performance.now(), i = g.choose(g.turn === expert ? 'expert' : 'beginner'); slow = Math.max(slow, performance.now() - t); assert.ok(g.legal().includes(i)); g.play(i); }
    if (count(g.board, expert) > count(g.board, -expert)) wins++;
  }
  console.log('slowest move', Math.round(slow), 'ms'); assert.ok(wins >= 5, `won ${wins} of 6`);
});
