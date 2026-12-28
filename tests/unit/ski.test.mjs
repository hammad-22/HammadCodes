import test from 'node:test';
import assert from 'node:assert/strict';
import { CELL, FALLS, GATES, MISS, Run, STYLE_TIME, clock, course } from '../../js/core/ski-game.js';

const DT = 1 / 120, types = (list) => list.map((e) => e.type), bare = (mode = 'free') => { const r = new Run(mode, 3); r.thing = () => null; return r; };
const go = (r, input, secs) => { const all = []; for (let t = 0; t < secs; t += DT) all.push(...r.step(DT, typeof input === 'function' ? input(r) : input)); return all; };
/** A thing put in the way, wherever the skier is. */
const put = (r, kind, d) => { const t = { kind, x: r.x, y: r.y + d, id: `${kind}${r.y}` }; r.things = () => [t]; return t; };

test('nothing moves before the first key; down is fastest, sideways stops, tucking is faster', () => {
  const r = bare(); assert.deepEqual(r.step(DT), []); assert.equal(r.time, 0); go(r, { aim: 0 }, 6); const v = r.v; assert.ok(v > 320 && v <= 340); go(r, { tuck: true }, 6); assert.ok(r.v > v + 100); go(r, { turn: 1 }, 5); assert.equal(r.a, 90); assert.ok(r.v < 2); assert.ok(r.x > 50);
});
test('the hill is the same each time, open at the top, and clear along the slalom', () => {
  const a = new Run('free', 9), b = new Run('free', 9), c = new Run('free', 10), all = (r) => JSON.stringify(r.things(-900, 0, 900, 4000)); assert.equal(all(a), all(b)); assert.notEqual(all(a), all(c)); assert.ok(a.things(-900, 0, 900, 4000).length > 60); assert.equal(a.things(-CELL, 0, CELL * 2 - 1, CELL * 2 - 1).length, 0);
  const s = new Run('slalom'); for (const g of course()) assert.equal(s.things(g.x - 60, g.y - 40, g.x + 60, g.y + 40).filter((t) => Math.abs(t.x - g.x) < 60 && Math.abs(t.y - g.y) < 30).length, 0); assert.equal(course().length, GATES);
});
test('a tree means a fall, the skier gets up, and the last fall ends a free run', () => {
  const r = bare(); go(r, { aim: 0 }, 2); put(r, 'pine', 60); assert.ok(types(go(r, { aim: 0 }, 0.5)).includes('fall')); assert.equal(r.state, 'fallen'); assert.equal(r.v, 0); go(r, { aim: 0 }, 1.5); assert.equal(r.state, 'run'); assert.ok(r.v > 0);
  for (let i = 1; i < FALLS; i++) { put(r, 'rock', 60); go(r, { aim: 0 }, 3); } assert.equal(r.state, 'over'); assert.equal(r.why, 'falls');
  const s = bare('style'); for (let i = 0; i < 5; i++) { s.step(DT, { aim: 0 }); put(s, 'stump', 30); go(s, { aim: 0 }, 3); } assert.ok(s.falls >= FALLS); assert.equal(s.state, 'run');
});
test('ramps fly over trees, a full turn scores, and a half turn is a fall', () => {
  const jump = (input) => { const r = bare('style'); go(r, { aim: 0 }, 4); put(r, 'ramp', 20); go(r, { aim: 0 }, 0.12); assert.ok(r.vz > 0); r.things = () => []; return [r, go(r, input, 1.5)]; };
  const [plain, a] = jump({ aim: 0 }); assert.ok(types(a).includes('land')); assert.ok(plain.points > 20 && plain.points < 100);
  const [spun, b] = jump((r) => ({ turn: Math.abs(r.spin) < 355 && r.z ? 1 : 0 })); assert.equal(b.find((e) => e.type === 'land').turns, 1); assert.ok(spun.points > 100);
  const [, c] = jump((r) => ({ turn: Math.abs(r.spin) < 175 && r.z ? 1 : 0 })); assert.equal(c.find((e) => e.type === 'fall').by, 'landing');
  const [over] = [bare()]; go(over, { aim: 0 }, 4); put(over, 'ramp', 20); go(over, { aim: 0 }, 0.45); put(over, 'pine', 20); assert.ok(!types(go(over, { aim: 0 }, 0.12)).includes('fall'));
});
test('the slalom counts missed gates and stops at the finish', () => {
  const r = bare('slalom'), steer = (q) => { const g = q.gates[q.gate]; return { aim: g ? Math.atan2(g.x - q.x, Math.max(30, g.y - q.y)) * 57.3 : 0 }; }; go(r, steer, 60); assert.equal(r.state, 'done'); assert.equal(r.missed, 0); assert.equal(r.passed.length, GATES); assert.equal(r.total, r.time);
  const s = bare('slalom'); go(s, { aim: 0 }, 60); assert.equal(s.state, 'done'); assert.ok(s.missed > 10); assert.ok(Math.abs(s.total - s.time - s.missed * MISS) < 1e-9);
});
test('freestyle lasts a minute; the snowball catches a slow skier and a tuck outruns it', () => {
  const f = bare('style'); go(f, { aim: 0 }, STYLE_TIME + 1); assert.equal(f.state, 'done'); assert.equal(f.why, 'time');
  const slow = bare(); slow.y = 19990; slow.v = 340; assert.ok(types(go(slow, { aim: 0 }, 14)).includes('ball')); assert.equal(slow.why, 'ball');
  const fast = bare(); fast.y = 19990; fast.v = 340; const e = go(fast, { tuck: true }, 18); assert.ok(types(e).includes('escaped')); assert.equal(fast.points, 500); assert.equal(fast.ball, null); assert.ok(fast.nextBall > fast.y);
  assert.equal(clock(83.25), '1:23.2');
});
