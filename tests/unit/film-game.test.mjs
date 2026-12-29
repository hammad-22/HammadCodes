import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLS, DIRS, DOOR, Film, ROOMS, ROWS } from '../../js/core/film-game.js';
const seeded = (n = 7) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
const go = (g, n = 1) => { const out = []; for (let i = 0; i < n; i++) out.push(...g.step(g.pace + 1e-9)); return out; };

test('every room can be crossed from the start to the door, and has no closed corner', () => {
  for (let l = 1; l <= ROOMS.length; l++) { const g = new Film({ random: seeded() }); g.set(l); const seen = new Set(['5,18']), q = [[5, 18]]; while (q.length) { const [c, r] = q.pop(); for (const [a, b] of Object.values(DIRS)) { const k = `${c + a},${r + b}`; if (!seen.has(k) && !g.isWall(c + a, r + b)) { seen.add(k); q.push([c + a, r + b]); } } } let free = 0; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (!g.isWall(c, r)) free++; assert.equal(seen.size, free, g.room); assert.ok(seen.has(`${DOOR[0]},1`)); assert.ok(g.body.every(([c, r]) => !g.isWall(c, r))); for (let c = 6; c < 10; c++) assert.ok(!g.isWall(c, 18), g.room); }
});
test('it crawls, turns twice in a row, and cannot turn back on itself', () => {
  const g = new Film({ random: seeded() }); g.picture = null; go(g); assert.deepEqual(g.body[0], [6, 18]); assert.equal(g.turn('left'), false); assert.equal(g.turn('up'), true); assert.equal(g.turn('down'), false); assert.equal(g.turn('left'), true); assert.equal(g.turn('up'), false); go(g, 2); assert.deepEqual(g.body.slice(0, 3), [[5, 17], [6, 17], [6, 18]]); assert.equal(g.body.length, 4);
});
test('a picture makes it longer and is worth less the longer it waits; the last one opens the door', () => {
  const g = new Film({ random: seeded() }); g.picture = { c: 6, r: 18, worth: 64 }; assert.deepEqual(go(g).map((e) => [e.type, e.worth]), [['take', 60]]); assert.equal(g.score, 60); g.taken = g.need - 1; g.picture = { c: 7, r: 18, worth: 10 }; assert.deepEqual(go(g).map((e) => e.type), ['take', 'door']); go(g, 6); assert.equal(g.body.length, 10);
  g.body = [[DOOR[0], 1], [DOOR[0], 2]]; g.dir = 'up'; g.grow = 0; g.turns = []; assert.deepEqual(go(g).map((e) => e.type), ['won']); assert.equal(g.score, 170); g.next(); assert.equal(g.level, 2); assert.equal(g.taken, 0); assert.equal(g.blades.length, 1); assert.equal(g.isWall(...DOOR), true);
});
test('walls, itself and scissors cost a roll, and the third ends the game', () => {
  const g = new Film({ random: seeded() }); g.taken = 3; g.body[0] = [COLS - 2, 18]; assert.deepEqual(go(g).map((e) => [e.type, e.by]), [['crash', 'wall']]); g.again(); assert.equal(g.taken, 3); assert.equal(g.rolls, 2); g.picture = null;
  g.body = [[5, 5], [5, 6], [6, 6], [6, 5], [6, 4], [5, 4]]; g.dir = 'right'; assert.equal(go(g)[0].by, 'film'); g.again(); g.picture = null; g.blades = [{ x: g.body[0][0] + 1.500, y: 18.5, a: -1, b: 1, spin: 0 }]; const e = go(g, 2); assert.equal(e.at(-1).by, 'blade'); assert.equal(e.at(-1).type, 'over'); assert.deepEqual(g.step(1), []);
});
test('it may follow its own end, and scissors stay in the room', () => {
  const g = new Film({ random: seeded(5) }); g.picture = null; g.body = [[5, 5], [5, 6], [6, 6], [6, 5]]; g.dir = 'right'; assert.deepEqual(go(g), []); g.set(7); g.body = [[1, 18], [2, 18]]; for (let i = 0; i < 6000 && g.state === 'play'; i++) { g.t = 0; g.step(0.02); for (const s of g.blades) assert.ok(!g.isWall(Math.floor(s.x), Math.floor(s.y)), `${s.x} ${s.y}`); }
});
