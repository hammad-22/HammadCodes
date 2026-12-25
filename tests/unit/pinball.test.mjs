import test from 'node:test';
import assert from 'node:assert/strict';
import { PinballGame, rankScore, MISSIONS, TABLE } from '../../js/core/pinball-game.js';
import { STEP, BALL_R, MAX_SPEED, Flipper, wall, post, moveBall } from '../../js/core/pinball-physics.js';
import { playGame } from '../sim-pinball.mjs';

const ball = (x, y, vx, vy) => ({ x, y, vx, vy, px: x, py: y });
const world = (o) => ({ walls: [], posts: [], flippers: [], ...o });
const ready = (seed = 3) => { const g = new PinballGame({ seed }); g.start(); for (let i = 0; i < 10; i++) g.step(); return g; };
const run = (g, s) => { for (let i = 0; i < s * 480; i++) g.step(); };
const place = (g, x, y, vx = 0, vy = 0) => { Object.assign(g.balls[0], { x, y, px: x, py: y, vx, vy, rail: null, held: 0, auto: 0, free: 0 }); return g.balls[0]; };

test('a ball at top speed never passes a wall, from any angle or offset', () => {
  for (let a = 0; a < 360; a += 3) for (let off = 0; off < 5; off += 0.7) {
    const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), w = world({ walls: [wall(-400, 0, 400, 0)] }), b = ball(-c * 60, -40 - off, c * MAX_SPEED, Math.abs(s) * MAX_SPEED);
    for (let i = 0; i < 60; i++) { moveBall(b, w, STEP, () => 0); assert.ok(b.y <= -BALL_R + 0.02, `angle ${a} reached ${b.y}`); }
  }
});
test('a wedge between two walls does not let the ball through', () => { const w = world({ walls: [wall(-100, -100, 0, 0), wall(0, 0, 100, -100)] }), b = ball(1, -90, 0, MAX_SPEED); for (let i = 0; i < 2000; i++) moveBall(b, w, STEP, () => 0); assert.ok(b.y < -BALL_R && Math.abs(b.x) < 5); });
test('posts deflect at top speed', () => { for (let x = -20; x <= 20; x++) { const w = world({ posts: [post(0, 0, 6)] }), b = ball(x, -50, 0, MAX_SPEED); for (let i = 0; i < 40; i++) { moveBall(b, w, STEP, () => 0); assert.ok(Math.hypot(b.x, b.y) >= 6 + BALL_R - 0.05); } } });
test('a moving flipper never lets the ball through', () => {
  for (let along = 6; along < 58; along += 2) for (let wait = 0; wait < 30; wait += 3) for (const v of [100, 900, MAX_SPEED]) {
    const f = new Flipper({ x: 0, y: 0, dir: 1 }), w = world({ flippers: [f] }), b = ball(Math.cos(0.5) * along, Math.sin(0.5) * along - 60, 0, v);
    for (let i = 0; i < 80; i++) { f.pressed = i >= wait; f.step(STEP, true); moveBall(b, w, STEP, () => 0); const side = -Math.sin(f.angle) * b.x + Math.cos(f.angle) * b.y; if (b.x > 0 && b.x < 50) assert.ok(side < 0, `fell through at ${along}, wait ${wait}, speed ${v}`); }
  }
});
test('same seed and inputs give the same game', () => { const a = playGame(42), b = playGame(42); assert.equal(a.score, b.score); assert.equal(a.seconds, b.seconds); });
test('speed does not depend on the display rate', () => {
  const at = (hz) => { const g = new PinballGame({ seed: 9 }); g.start(); g.advance(0.05); g.launch(0.8); const frames = Math.round(2.5 * hz); for (let i = 0; i < frames; i++) g.advance(1 / hz); const steps = Math.round(g.time / STEP); return { g, steps }; };
  const [a, b, c] = [60, 120, 144].map(at);
  for (const o of [b, c]) { assert.ok(Math.abs(o.steps - a.steps) <= 1, `${a.steps} and ${o.steps} steps`); while (o.g.time < a.g.time - STEP / 2) o.g.step(); while (a.g.time < o.g.time - STEP / 2) a.g.step(); assert.ok(Math.hypot(a.g.balls[0].x - o.g.balls[0].x, a.g.balls[0].y - o.g.balls[0].y) < 0.001); }
});
test('a long pause does not fast-forward the game', () => { const g = ready(), t = g.time; g.advance(60); assert.ok(g.time - t <= 0.11); g.advance(-5); g.advance(NaN); assert.ok(Number.isFinite(g.time)); });
test('plunger is analog and ignores bad input', () => { const v = [0.2, 0.5, 1].map((p) => { const g = ready(); g.launch(p); return -g.balls[0].vy; }); assert.ok(v[0] < v[1] && v[1] < v[2]); const g = ready(); assert.ok(g.launch(NaN)); assert.ok(Number.isFinite(g.balls[0].vy)); assert.ok(!g.launch(1), 'cannot launch a ball that is already moving'); });
test('a weak launch rolls back to the plunger', () => { const g = ready(); g.launch(0.2); run(g, 4); assert.ok(g.waiting); assert.ok(g.launch(1)); });
test('the gate keeps balls out of the shooter lane', () => { for (let x = 340; x < 380; x += 4) { const g = ready(); place(g, x, 150, 40, 300); g.saving = false; let entered = false; for (let i = 0; i < 480; i++) { g.step(); const b = g.balls[0]; if (b && b.x > 376 && b.y > 270) entered = true; } assert.ok(!entered, `entered from ${x}`); } });
test('ball save returns the first early drain, then a drain costs the ball', () => { const g = ready(); place(g, 196, 300); g.step(); place(g, 196, 800, 0, 500); run(g, 1.5); assert.equal(g.ball, 1); assert.equal(g.balls.length, 1); place(g, 196, 300); run(g, 0.1); g.saveUntil = 0; g.saving = false; place(g, 196, 800, 0, 500); run(g, 3.2); assert.equal(g.ball, 2); });
test('three balls end the game and the score freezes', () => { const g = ready(); for (let i = 0; i < 3; i++) { g.saving = false; g.saveUntil = 0; place(g, 196, 830, 0, 500); run(g, 3); } assert.equal(g.state, 'over'); const s = g.score; g.add(500); assert.equal(g.score, s); g.nudge(1); run(g, 1); assert.equal(g.balls.length, 0); });
test('extra ball replays the same ball number', () => { const g = ready(); g.extraBalls = 1; g.saving = false; place(g, 196, 830, 0, 500); run(g, 3); assert.equal(g.ball, 1); assert.equal(g.extraBalls, 0); });
test('nudging too much tilts: flippers die, scoring stops, bonus is lost', () => { const g = ready(); place(g, 196, 500); g.saving = false; g.bonus = 5000; for (let i = 0; i < 6; i++) g.nudge(1); assert.ok(g.tilted); const s = g.score; g.input.left = true; run(g, 0.3); assert.ok(g.world.flippers[0].angle > 0.4); run(g, 6); assert.equal(g.score, s); assert.equal(g.ball, 2); assert.ok(!g.tilted); });
test('FILM lights the lock, and the second lock starts three-ball multiball', () => {
  const g = ready();
  const knock = () => { for (let i = 0; i < 4; i++) { const d = g.world.drops[i]; if (!d.on) continue; place(g, (d.ax + d.bx) / 2, d.ay + 22, 0, -600); run(g, 0.08); } };
  const scoop = () => { place(g, 328, 390, 0, -60); run(g, 0.1); };
  g.nudge = () => {};
  knock(); assert.ok(g.lockLit); scoop(); assert.equal(g.locks, 1); assert.ok(!g.lockLit); run(g, 1.5); place(g, 196, 640); run(g, 0.2); assert.ok(g.world.drops.every((d) => d.on), 'targets reset');
  knock(); assert.ok(g.lockLit); scoop(); assert.ok(g.multiball); g.saveUntil = g.time + 99; run(g, 5); assert.equal(g.balls.length + g.pending.length, 3);
});
test('every mission can be started and developed, and six make a roll', () => {
  const g = ready(); let guard = 0;
  while (g.rolls === 0 && guard++ < 40) { g.saveUntil = g.time + 99; if (!g.balls[0]) { run(g, 1); continue; } if (!g.mission) { place(g, 328, 390, 0, -60); run(g, 0.1); assert.ok(g.mission); } g.mission.left = 1; const kind = MISSIONS[g.mission.i].on[0]; const at = { ramp: [102, 440, 0, -1200], bumper: [196, 330, 0, -500], orbit: [40, 300, 0, -1000], filter: [45, 465, -400, 0], spin: [40, 360, 0, -1200], drop: [160, 425, 0, -700] }[kind]; g.world.drops.forEach((d) => { d.on = true; }); place(g, ...at); run(g, 1); }
  assert.equal(g.rolls, 1); assert.equal(g.rank, 6); assert.ok(g.extraLit);
});
test('a ball that stops is found, and a lost ball is replaced', () => { const g = ready(); const b = place(g, 200, 500); for (let i = 0; i < 480 * 20 && g.rescues === 0; i++) { if (!b.gone) Object.assign(b, { x: 200, y: 500, vx: 0, vy: 0 }); g.step(); } assert.equal(g.rescues, 1); const h = ready(); place(h, NaN, 3); h.step(); assert.equal(h.rescues, 1); run(h, 1); assert.equal(h.balls.length, 1); });
test('a ball cradled on a raised flipper is left alone', () => { const g = ready(); g.saving = false; g.input.left = true; run(g, 0.3); place(g, 140, 712); run(g, 8); assert.equal(g.rescues, 0); assert.equal(g.balls.length, 1); assert.ok(!g.takeEvents().some((e) => e.type === 'search')); });
test('high scores sort, cap and refuse bad numbers', () => { let l = []; for (const n of [5, 9, 1, 7]) l = rankScore(l, 'a', n, 3).list; assert.deepEqual(l.map((x) => x.score), [9, 7, 5]); assert.equal(rankScore(l, 'b', 1, 3).place, -1); for (const bad of [NaN, -1, 0, 1.5, Infinity]) assert.equal(rankScore(l, 'b', bad).place, -1); assert.equal(rankScore([], '   ', 5).list[0].name, 'Anonymous'); assert.equal(rankScore([], 'x'.repeat(99), 5).list[0].name.length, 20); });
test('table is mirror-symmetric where it should be', () => { const [l, r] = TABLE.flippers; assert.equal(l.x + r.x, 392); assert.equal(l.y, r.y); });
for (const [style, n] of [['skill', 12], ['random', 20], ['idle', 5]]) test(`${n} ${style} games: no escapes, tunneling, stuck balls or bad scores`, () => { for (let s = 1; s <= n; s++) { const g = playGame(s * 101, style); assert.deepEqual(g.problems, [], `seed ${s * 101}`); assert.ok(g.finished, `seed ${s * 101} did not finish`); assert.ok(g.rescues <= 1); } });

test('plays the same at 60, 120 and 144 frames a second', () => {
  const play = (fps) => {
    const g = new PinballGame({ seed: 11 });
    g.start(); for (let i = 0; i < 480; i++) g.step();
    g.launch(0.9);
    const seconds = 6; for (let i = 0; i < fps * seconds; i++) g.advance(1 / fps);
    while (g.carry >= STEP) g.advance(0);
    return { t: g.time, score: g.score, y: g.balls[0]?.y };
  };
  const [a, b, c] = [60, 120, 144].map(play);
  for (const o of [b, c]) { assert.ok(Math.abs(o.t - a.t) <= 2 * STEP); assert.equal(o.score, a.score); }
});
