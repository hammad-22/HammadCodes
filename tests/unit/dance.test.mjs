import test from 'node:test';
import assert from 'node:assert/strict';
import { BODY, bend, danceAt, DANCES, pose, STYLES } from '../../js/core/dance.js';

const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
test('dancers keep their arms and legs the same length and never go through the floor', () => {
  for (const [id, d] of Object.entries(DANCES)) for (let beat = 0; beat < d.poses.length; beat += 0.05) {
    const p = pose(id, beat);
    for (const [list, part] of [[p.arms, BODY.arm], [p.legs, BODY.leg]]) for (const [a, b, c] of list) { assert.ok(Math.abs(far(a, b) - part) < 0.01 && Math.abs(far(b, c) - part) < 0.01, `${id} ${beat}`); assert.ok(b.y < 0.01 && c.y < 0.01, `${id} ${beat} is under the floor`); }
    assert.ok(p.legs.some((l) => l[2].y > -3), `${id} ${beat} is in the air`); assert.ok(Math.abs(p.head.x) < 40);
  }
});
test('a dance moves without jumps and starts again where it began', () => {
  for (const id of STYLES) { const n = DANCES[id].poses.length; assert.ok(far(pose(id, n - 1e-6).hip, pose(id, 0).hip) < 0.01); for (let b = 0; b < n; b += 0.01) assert.ok(far(pose(id, b).arms[0][2], pose(id, b + 0.01).arms[0][2]) < 4.5, `${id} ${b}`); }
  assert.deepEqual([0, 15.9, 16, 40, 64].map((b) => danceAt('mix', b)), ['disco', 'disco', 'robot', 'swing', 'disco']); assert.equal(danceAt('robot', 3), 'robot');
  const far2 = bend({ x: 0, y: 0 }, { x: 100, y: 0 }, 10, 1); assert.ok(far2.end.x < 20.001 && far2.end.x > 19.9);
});
