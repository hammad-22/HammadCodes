import test from 'node:test';
import assert from 'node:assert/strict';
import { BALL, BALLS, HIGH, HOLE, Tray, WIDE, clock, makeBoard } from '../../js/core/tilt-game.js';

/** Where the middle of the ball may be, on a grid of 3, with `spare` to every edge. Resolves to the way from start to end. */
function way(board, spare) {
  const S = 3, W = WIDE / S, H = HIGH / S, free = (i, j) => { const x = i * S, y = j * S; return board.walls.every(([a, b, w, h]) => Math.hypot(x - Math.max(a, Math.min(x, a + w)), y - Math.max(b, Math.min(y, b + h))) >= BALL + spare) && board.holes.every(([a, b]) => Math.hypot(x - a, y - b) >= HOLE - 2 + spare); };
  const key = (i, j) => j * W + i, [s, e] = [board.start, board.end].map(([x, y]) => [Math.round(x / S), Math.round(y / S)]), from = new Map([[key(...s), null]]), line = [s];
  for (const [i, j] of line) { if (i === e[0] && j === e[1]) { const out = []; for (let k = key(i, j); k !== null; k = from.get(k)) out.unshift([(k % W) * S, Math.floor(k / W) * S]); return out; } for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const k = key(i + a, j + b); if (i + a >= 0 && j + b >= 0 && i + a < W && j + b < H && !from.has(k) && free(i + a, j + b)) { from.set(k, key(i, j)); line.push([i + a, j + b]); } } }
  return null;
}

test('a number always makes the same board, and other numbers make others', () => {
  assert.deepEqual(makeBoard(7), makeBoard(7)); assert.notDeepEqual(makeBoard(7).walls, makeBoard(8).walls);
  const count = (a) => { let n = 0; for (let i = 0; i < 20; i++) n += makeBoard(a + i).holes.length; return n; }; assert.ok(count(60) > count(1) * 1.3);
});
test('every board has a way through with room to spare', () => { for (const n of [...Array.from({ length: 150 }, (_, i) => i + 1), 999, 5000, 9999]) assert.ok(way(makeBoard(n), 2), `board ${n}`); });
test('a careful hand finishes boards by tilting alone', () => {
  for (const n of [1, 2, 3, 10, 40, 100]) {
    const t = new Tray(n), path = way(t.board, 3) || way(t.board, 2); let i = 0;
    for (let k = 0; k < 240 * 120 && t.state !== 'done'; k++) {
      while (i < path.length - 1 && Math.hypot(path[i][0] - t.x, path[i][1] - t.y) < 6) i++; const [x, y] = path[i], lean = (d, v) => Math.max(-1, Math.min(1, d * 0.06 - v * 0.022));
      t.step(1 / 240, lean(x - t.x, t.vx) || 0.03, lean(y - t.y, t.vy)); assert.notEqual(t.state, 'lost', `board ${n} fell in a hole`);
    }
    assert.equal(t.state, 'done', `board ${n}`); assert.ok(t.time > 3 && t.time < 100);
  }
});
test('the ball never leaves the tray, and holes take one ball each', () => {
  const t = new Tray(12); t.board.holes = []; let s = 5; const roll = () => { s = (s * 16807) % 2147483647; return s / 1073741823.5 - 1; };
  for (let k = 0; k < 60; k++) { const a = Math.sign(roll()), b = Math.sign(roll()); for (let i = 0; i < 120; i++) { t.step(1 / 240, a, b); if (t.state === 'done') t.set(12), t.board.holes = []; assert.ok(t.x > BALL && t.y > BALL && t.x < WIDE - BALL && t.y < HIGH - BALL); } }
  const u = new Tray(1); u.board.holes = [[u.x + 12, u.y]]; for (let i = 0; i < 500 && u.state !== 'lost'; i++) u.step(1 / 240, 1, 0); assert.equal(u.state, 'lost'); assert.equal(u.balls, BALLS - 1); u.again(); assert.equal(u.state, 'ready'); u.balls = 1; for (let i = 0; i < 500 && u.state !== 'over'; i++) u.step(1 / 240, 1, 0); assert.equal(u.state, 'over'); u.again(); assert.equal(u.state, 'over');
});
test('the watch', () => { assert.equal(clock(0), '0:00.0'); assert.equal(clock(65.34), '1:05.3'); assert.equal(clock(0.3), '0:00.3'); });
