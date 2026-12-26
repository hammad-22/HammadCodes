import test from 'node:test';
import assert from 'node:assert/strict';
import { BOARDS, H, INK, InkGame, R, W } from '../../js/core/ink-game.js';

const seeded = (n) => () => { n = (n * 1103515245 + 12345) & 0x7fffffff; return n / 0x7fffffff; };
const empty = (more = {}) => { const g = new InkGame(0, { random: seeded(1) }); g.queue = []; g.balls = []; g.wells = []; Object.assign(g, more); return g; };
const ball = (o) => ({ x: 8, y: 8, vx: 0, vy: 0, color: 1, turn: 0, ...o });

/** A player that never misses: it finds the way to the right well and turns the marble with one short stroke. */
function robot(g) {
  const colors = new Set(g.wells.map((w) => w.color));
  for (const b of g.balls) {
    const home = (w) => !w.color || !b.color || w.color === b.color, need = b.color && !colors.has(b.color) && !colors.has(0);
    const open = (x, y, extra) => { const c = g.at(x, y); return c === '.' || c === 'x' || 'abcd'.indexOf(c) + 1 === b.color && b.color || extra(c); };
    const gated = !need && !reach(false), dye = (c) => c >= '1' && c <= '4' && colors.has(+c) && +c !== b.color;
    const path = reach(need || gated); if (!path) continue;
    /** Breadth first from the marble. With `paint` it looks for a block of dye instead of a well. */
    function reach(paint) {
      const bad = (x, y) => g.wells.some((w) => (paint ? b.color || true : !home(w)) && Math.hypot(w.x - x - 0.5, w.y - y - 0.5) < 1.5), start = [Math.floor(b.x), Math.floor(b.y)], from = new Map([[start.join(), null]]), line = [start];
      while (line.length) {
        const [x, y] = line.shift(), done = paint ? dye(g.at(x, y)) : g.wells.some((w) => home(w) && Math.hypot(w.x - x - 0.5, w.y - y - 0.5) < 0.8);
        if (done) { const way = []; for (let k = `${x},${y}`; k; k = from.get(k)) way.unshift(k.split(',').map(Number)); return way; }
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${x + dx},${y + dy}`; if (from.has(k) || !open(x + dx, y + dy, paint ? dye : () => false) || bad(x + dx, y + dy)) continue; from.set(k, `${x},${y}`); line.push([x + dx, y + dy]); }
      }
      return null;
    }
    const clear = ([tx, ty]) => { for (let t = 0; t <= 1; t += 0.05) for (const [ox, oy] of [[-0.42, 0], [0.42, 0], [0, -0.42], [0, 0.42]]) { const x = Math.floor(b.x + (tx + 0.5 - b.x) * t + ox), y = Math.floor(b.y + (ty + 0.5 - b.y) * t + oy); if (!open(x, y, dye)) return false; if (g.wells.some((w) => !home(w) && Math.hypot(w.x - x - 0.5, w.y - y - 0.5) < 1.1)) return false; } return true; };
    const to = path.slice(1).findLast(clear) || path[1] || path[0], dx = to[0] + 0.5 - b.x, dy = to[1] + 0.5 - b.y, l = Math.hypot(dx, dy) || 1, v = Math.hypot(b.vx, b.vy) || 1;
    const nx = dx / l - b.vx / v, ny = dy / l - b.vy / v, n = Math.hypot(nx, ny); if (n < 0.2) continue;
    const ux = nx / n, uy = ny / n, cx = b.x - ux * (R + INK + 0.03), cy = b.y - uy * (R + INK + 0.03), s = g.begin(cx - uy * 0.1, cy + ux * 0.1); g.extend(s, cx + uy * 0.1, cy - ux * 0.1); g.end(s);
  }
}

test('every board is drawn correctly', () => {
  for (const b of BOARDS) {
    assert.equal(b.map.length, H, b.name); for (const r of b.map) assert.equal(r.length, W, `${b.name}: ${r}`);
    assert.match(b.map.join(''), /^[#x1234a-dA-DOS.]+$/, b.name); assert.ok(b.map.join('').includes('S'), b.name);
    for (const [x, y] of b.map.flatMap((_, i) => [[0, i], [15, i], [i, 0], [i, 15]])) assert.match(b.map[y][x], /[#1234]/, `${b.name} has a hole in its edge`);
    b.map.forEach((r, y) => [...r].forEach((c, x) => { if (/[A-DO]/.test(c)) for (const [i, j] of [[1, 0], [0, 1], [1, 1]]) assert.equal(b.map[y + j][x + i], '.', b.name); }));
  }
});
test('every board can be won with time to spare, whichever way the marbles set off', () => {
  for (let i = 0; i < BOARDS.length; i++) for (let seed = 1; seed <= 6; seed++) {
    const g = new InkGame(i, { random: seeded(seed * 97) }); let t = 0;
    while (g.state === 'playing') { g.advance(1 / 60); if (++t % 6 === 0) { g.strokes = []; robot(g); } g.events = []; }
    assert.equal(g.state, 'won', `${BOARDS[i].name}, seed ${seed}: ${g.why}, ${g.left} left`); assert.ok(g.time > g.board.time * 0.2, `${BOARDS[i].name} is too tight: ${g.time.toFixed(0)}`);
  }
});
test('ink turns a marble once, by the angle of the stroke, and is used up', () => {
  const g = empty({ balls: [ball({ x: 5, vx: 3 })] }), s = g.begin(9.7, 7.3); g.extend(s, 8.3, 8.7); g.end(s); // a slope of 45 degrees
  for (let i = 0; i < 90; i++) g.advance(1 / 60);
  assert.equal(g.strokes.length, 0); const [b] = g.balls; assert.ok(b.vy < -2.5 && Math.abs(b.vx) < 0.3, `${b.vx} ${b.vy}`); assert.equal(g.events.filter((e) => e.type === 'ink').length, 1);
});
test('a marble never leaves the page, whatever is drawn on top of it', () => {
  const rnd = seeded(5), g = new InkGame(11, { random: rnd }); g.wells = []; g.board = { ...g.board, every: 1.5 }; g.time = 999;
  for (let i = 0; i < 6000; i++) {
    if (i % 5 === 0 && g.balls.length) { const b = g.balls[Math.floor(rnd() * g.balls.length)], s = g.begin(b.x + rnd() - 0.5, b.y + rnd() - 0.5); g.extend(s, b.x + rnd() - 0.5, b.y + rnd() - 0.5); g.end(s); }
    g.advance(1 / 60); g.events = [];
    for (const b of g.balls) { assert.ok(b.x > 0.9 && b.x < W - 0.9 && b.y > 0.9 && b.y < H - 0.9, `${b.x} ${b.y}`); assert.ok(!'#1234'.includes(g.at(Math.floor(b.x), Math.floor(b.y)))); assert.ok(Math.hypot(b.vx, b.vy) < 8); }
  }
  assert.equal(g.balls.length, 7);
});
test('wells: the right color scores, gray scores little, a wrong color spills, and three spills end it', () => {
  const at = (color, well) => { const g = empty({ wells: [{ x: 8, y: 8, color: well }], balls: [ball({ x: 6, vx: 3, color })] }); for (let i = 0; i < 120 && g.balls.length; i++) g.advance(1 / 60); return g; };
  let g = at(1, 1); assert.equal(g.state, 'won'); assert.equal(g.score - g.bonus, 100); g = at(0, 1); assert.equal(g.score - g.bonus, 25); g = at(1, 0); assert.equal(g.score - g.bonus, 25);
  g = at(2, 1); assert.equal(g.spills, 1); assert.deepEqual(g.queue, [2]); assert.equal(g.state, 'playing'); assert.equal(g.score, 0);
  g = empty({ wells: [{ x: 8, y: 8, color: 1 }], balls: [ball({})] }); g.advance(1 / 60); assert.equal(g.state, 'won', 'a marble at rest exactly in the middle is caught');
  g = empty({ wells: [{ x: 8, y: 8, color: 1 }] }); g.spills = 2; g.queue = []; g.balls = [ball({ x: 6, vx: 3, color: 3 })]; for (let i = 0; i < 120 && g.state === 'playing'; i++) g.advance(1 / 60); assert.equal(g.state, 'lost'); assert.equal(g.why, 'spills');
});
test('dye, cracks, gates, the clock and the eraser', () => {
  let g = empty({ balls: [ball({ x: 13, vx: 3, color: 0 })] }); g.grid[8][15] = '2'; for (let i = 0; i < 60; i++) g.advance(1 / 60); assert.equal(g.balls[0].color, 2); assert.ok(g.balls[0].vx < 0);
  g = empty({ balls: [ball({ x: 8.5, y: 8.5, vx: 3 })] }); g.grid[8][11] = 'x'; for (let i = 0; i < 60; i++) g.advance(1 / 60); assert.equal(g.at(11, 8), '.'); assert.ok(g.balls[0].vx < 0);
  for (const [color, through] of [[1, true], [2, false], [0, false]]) { g = empty({ balls: [ball({ x: 8.5, y: 8.5, vx: 3, color })] }); g.grid[8][11] = 'a'; for (let i = 0; i < 80; i++) g.advance(1 / 60); assert.equal(g.balls[0].x > 11, through, `color ${color}`); }
  g = empty({ balls: [ball({ vx: 3 })], time: 0.5 }); for (let i = 0; i < 60; i++) g.advance(1 / 60); assert.equal(g.state, 'lost'); assert.equal(g.why, 'time');
  g = empty(); let s = g.begin(3, 3); g.extend(s, 6, 3); g.end(s); assert.equal(g.erase(4.5, 5), false); assert.equal(g.erase(4.5, 3.2), true); assert.equal(g.strokes.length, 0); s = g.begin(2, 2); g.end(s); assert.equal(g.strokes.length, 0);
});
