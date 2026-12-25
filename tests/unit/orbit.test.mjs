import test from 'node:test';
import assert from 'node:assert/strict';
import { OrbitGame, MISSIONS, HOLES, GATE, FUEL, LAMPS, RANKS } from '../../js/core/orbit-game.js';
import { STEP } from '../../js/core/pinball-physics.js';
import { project } from '../../js/apps/orbit-draw.js';
import { playGame } from '../sim-pinball.mjs';

const run = (g, s) => { for (let i = 0; i < s * 480; i++) g.step(); };
const ready = (seed = 3) => { const g = new OrbitGame({ seed }); g.start(); run(g, 0.05); return g; };
const place = (g, x, y, vx = 0, vy = 0) => { Object.assign(g.balls[0], { x, y, px: x, py: y, vx, vy, rail: null, held: 0, auto: 0, free: 0 }); return g.balls[0]; };
const said = (g) => g.takeEvents().filter((e) => e.type === 'say').map((e) => e.text).join(' | ');
const mission = (name) => ({ ...MISSIONS.find((m) => m.name === name), left: MISSIONS.find((m) => m.name === name).need });

test('a signal target picks the mission and the launch ramp accepts it', () => {
  const g = ready(); place(g, 350, 497, 300, 0); run(g, 0.1); assert.equal(g.pick, 1); assert.equal(g.mission, null); assert.match(said(g), /Meteor Drill/);
  place(g, 196, 440, 0, -1100); run(g, 1.5); assert.equal(g.mission.name, 'Meteor Drill'); assert.equal(g.fuel, FUEL);
});
test('a slow ball rolls back down the ramp and accepts nothing', () => { const g = ready(); place(g, 196, 440, 0, -260); run(g, 1); assert.equal(g.mission, null); assert.ok(!g.balls[0].rail); });
test('fuel burns only with a ball in play, warns, then aborts the mission', () => {
  const g = ready(); g.mission = mission('Radar Sweep'); g.burnAt = g.time + 1; run(g, 3); assert.equal(g.fuel, FUEL, 'ball still on the plunger');
  g.watch = () => {}; const b = g.balls[0]; const hold = (s) => { for (let i = 0; i < s * 480; i++) { Object.assign(b, { x: 196, y: 560, vx: 0, vy: 0 }); g.step(); } };
  hold(60); assert.equal(g.fuel, 1); assert.match(said(g), /Fuel low/); hold(10); assert.equal(g.mission, null); assert.match(said(g), /aborted/); assert.equal(g.fuel, FUEL);
});
test('the fuel chute refuels', () => { const g = ready(); g.mission = mission('Meteor Drill'); g.burnAt = g.time + 99; g.fuel = 1; place(g, 38, 495, 0, -900); run(g, 0.5); assert.equal(g.fuel, FUEL); assert.ok(g.radarSpeed > 0); });
test('each wormhole leads to the next, and all three start a supernova', () => {
  const g = ready();
  HOLES.forEach((p, i) => { place(g, p.x, p.y); run(g, 0.02); assert.ok(g.balls[0].held, `hole ${i}`); assert.equal(g.balls[0].out, (i + 1) % 3); });
  assert.ok(g.multiball); g.saveUntil = g.time + 99; run(g, 5); assert.equal(g.balls.length + g.pending.length, 3);
});
test('a ball leaves the wormhole it was sent to', () => { const g = ready(); place(g, HOLES[0].x, HOLES[0].y); run(g, 0.95); const b = g.balls[0]; assert.ok(!b.held); assert.ok(Math.hypot(b.x - HOLES[1].x, b.y - HOLES[1].y) < 60); });
test('the warp gate climbs to an extra ball and pays at warp 4', () => { const g = ready(); for (let i = 1; i <= 4; i++) { place(g, GATE.x, GATE.y); run(g, 0.02); assert.equal(g.warp, i); if (i === 3) assert.equal(g.extraBalls, 1); } });
test('warp cools down when the gate is left alone', () => { const g = ready(); g.warp = 2; g.warpUntil = g.time + 0.1; run(g, 0.3); assert.equal(g.warp, 0); });
test('a shield throws the ball back once', () => { const g = ready(); g.saving = false; place(g, 32, 650, 0, 300); run(g, 0.1); assert.ok(g.balls[0].vy < 0); assert.equal(g.shields[0], false); place(g, 32, 650, 0, 300); run(g, 0.1); assert.ok(g.balls[0].vy > 0); });
test('docking lanes strengthen the reactors and flippers move the lights', () => { const g = ready(); g.lanes = [true, false, false]; g.flipped(1); assert.deepEqual(g.lanes, [false, true, false]); g.lanes = [true, true, false]; g.roll('lane2', false, g.balls[0]); assert.equal(g.level, 2); assert.equal(g.mult, 2); });
test('the skill shot pays only for the first lane after a launch', () => { const g = ready(), lane = g.skill; assert.ok([0, 1, 2].includes(lane)); let s = g.score; g.roll(`lane${lane}`, false, g.balls[0]); assert.ok(g.score - s >= 25000); s = g.score; g.roll(`lane${lane}`, false, g.balls[0]); assert.ok(g.score - s < 5000); });
test('every mission can be finished, and a full career reaches the top rank', () => {
  const g = ready(), seen = new Set(); let guard = 0;
  while (guard++ < 300 && (g.rank < RANKS.length - 1 || seen.size < MISSIONS.length)) { g.pick = guard % 3; g.crested(); seen.add(g.mission.name); const { on, left } = g.mission; for (let i = 0; i < left; i++) g.progress(on); assert.equal(g.mission, null); assert.ok(g.lamps < LAMPS); }
  assert.equal(g.rankName, RANKS.at(-1)); assert.equal(seen.size, MISSIONS.length);
});
test('a tilt ends the mission', () => { const g = ready(); place(g, 196, 500); g.mission = mission('Meteor Drill'); for (let i = 0; i < 6; i++) g.nudge(1); assert.ok(g.tilted); assert.equal(g.mission, null); });
test('the camera makes far things smaller, higher and keeps lines straight', () => {
  const near = project(210, 860), far = project(210, 30); assert.ok(far[1] < near[1] && far[2] < near[2]); assert.ok(project(210, 400, 20)[1] < project(210, 400)[1]);
  const [a, m, b] = [100, 400, 700].map((y) => project(20, y)); assert.ok(Math.abs((m[0] - a[0]) * (b[1] - a[1]) - (b[0] - a[0]) * (m[1] - a[1])) < 1e-6);
});
test('plays the same at 60, 120 and 144 frames a second', () => {
  const play = (fps) => { const g = ready(11); g.launch(0.9); for (let i = 0; i < fps * 6; i++) g.advance(1 / fps); return { t: g.time, score: g.score }; };
  const [a, b, c] = [60, 120, 144].map(play); for (const o of [b, c]) { assert.ok(Math.abs(o.t - a.t) <= 2 * STEP); assert.equal(o.score, a.score); }
});
test('same seed and inputs give the same game', () => { const a = playGame(42, 'skill', 900, OrbitGame), b = playGame(42, 'skill', 900, OrbitGame); assert.equal(a.score, b.score); });
for (const [style, n] of [['skill', 10], ['random', 15], ['idle', 5]]) test(`${n} ${style} games: no escapes, stuck balls or bad scores`, () => { for (let s = 1; s <= n; s++) { const g = playGame(s * 101, style, 1800, OrbitGame); assert.deepEqual(g.problems, [], `seed ${s * 101}`); assert.ok(g.finished, `seed ${s * 101} did not finish`); assert.ok(g.rescues <= 1); } });
