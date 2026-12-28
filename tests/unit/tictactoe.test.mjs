import test from 'node:test';
import assert from 'node:assert/strict';
import { blank, move, result } from '../../js/core/tictactoe.js';

const board = (s) => [...s].map((c) => (c === '.' ? '' : c));
test('three in a row wins, a full board is a draw', () => {
  assert.equal(result(blank()), null); assert.deepEqual(result(board('XXXOO....')), { who: 'X', line: [0, 1, 2] }); assert.deepEqual(result(board('O.XXOX..O')), { who: 'O', line: [0, 4, 8] }); assert.equal(result(board('XOXXOOOXX')).who, 'draw');
});
test('the helper takes a win first, then stops yours', () => {
  assert.equal(move(board('OO.XX....'), 'O'), 2); assert.equal(move(board('XX.O.....'), 'O'), 2); assert.equal(move(board('XOXXOOOXX'), 'O'), -1);
});
test('it only plays free cells, every game ends, and a fork beats it', () => {
  let won = 0;
  for (let g = 0; g < 400; g++) { const b = blank(); let who = g % 2 ? 'X' : 'O'; while (!result(b)) { const at = who === 'O' ? move(b, 'O') : move(b, 'X', Math.random); assert.equal(b[at], ''); b[at] = who; who = who === 'X' ? 'O' : 'X'; } if (result(b).who === 'X') won++; }
  assert.ok(won > 0);
});
