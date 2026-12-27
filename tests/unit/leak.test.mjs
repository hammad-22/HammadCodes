import test from 'node:test';
import assert from 'node:assert/strict';
import { GOAL, H, LeakGame, LIGHTS, PULL, R, ROOMS, W } from '../../js/core/leak-game.js';

const seeded = (n) => () => { n = (n * 1103515245 + 12345) & 0x7fffffff; return n / 0x7fffffff; };
const still = (kind, x, y, vx = 0, vy = 0) => ({ kind, x, y, vx, vy, turn: 99 });
const room = (lights, n = 0) => { const g = new LeakGame(n, { random: seeded(1) }); g.lights = lights; return g; };
const copy = (g) => { const c = Object.create(LeakGame.prototype); return Object.assign(c, g, { cells: g.cells.slice(), lights: g.lights.map((l) => ({ ...l })), arms: g.arms.map((a) => ({ ...a })), events: [] }); };

test('Light Leak: a finished curtain darkens the side with no light in it', () => {
  const g = room([still('w', 4.5, 4.5)]); assert.equal(g.pull(8, 10, false), true); assert.equal(g.pull(20, 3, true), false);
  g.advance((H - 10) / PULL + 0.1); assert.equal(g.arms.length, 0);
  assert.equal(g.dark, (W - 8) * H); assert.equal(g.percent, 75); assert.equal(g.state, 'won'); assert.ok(g.score > 100);
});

test('Light Leak: a light tears the arm it touches, and the other arm still holds', () => {
  const g = room([still('w', 16.5, 17.5)]), lives = g.lives; g.pull(16, 6, false); g.advance(2);
  assert.equal(g.lives, lives - 1); assert.equal(g.dark, 6); assert.equal(g.at(16, 0), 1); assert.equal(g.at(16, 6), 0); assert.equal(g.state, 'playing');
});

test('Light Leak: red slips through a curtain while it is pulled, and never ends up inside one', () => {
  const g = room([still('r', 16.5, 17.5)]), lives = g.lives; g.pull(16, 6, false); g.advance(3); assert.equal(g.lives, lives); assert.equal(g.arms.length, 1);
  g.lights[0].vx = 4; g.advance(0.5); assert.equal(g.arms.length, 0); assert.equal(g.solid(g.lights[0].x, g.lights[0].y), false); assert.equal(g.dark, 17 * H);
});

test('Light Leak: lives and time run out, and furniture cannot be covered', () => {
  const g = room([still('w', 16.5, 10.5)]); for (let i = 0; i < 3; i++) { g.pull(16, 10, false); g.advance(1); } assert.equal(g.state, 'lost'); assert.equal(g.why, 'lives');
  const t = room([still('w', 4.5, 4.5)]); t.time = 0.1; t.advance(0.3); assert.deepEqual([t.state, t.why], ['lost', 'time']);
  const f = room([still('w', 2.5, 2.5)], 3); assert.equal(f.pull(15, 9, true), false); f.pull(10, 9, true); f.advance(2); assert.equal(f.at(13, 9), 1); assert.equal(f.at(14, 9), 2); assert.equal(f.at(20, 9), 0);
});

test('Light Leak: lights stay in the lit part, at their own speed, for a long time', () => {
  ROOMS.forEach((r, n) => {
    const g = new LeakGame(n, { random: seeded(n + 5) }); g.time = 1e6; g.advance(60);
    for (const l of g.lights) { assert.equal(g.solid(l.x, l.y), false, r.name); assert.ok(l.x > R && l.x < W - R && l.y > R && l.y < H - R); assert.ok(Math.abs(Math.hypot(l.vx, l.vy) - LIGHTS[l.kind].speed) < 1e-9); }
  });
});

test('Light Leak: every room can be won in its time, by a player who looks before pulling', () => {
  ROOMS.forEach((r, n) => {
    const random = seeded(n * 31 + 7), g = new LeakGame(n, { random: seeded(n + 11) });
    for (let turn = 0; turn < 400 && g.state === 'playing'; turn++) {
      let pick = null;
      for (let k = 0; k < 24; k++) {
        const x = Math.floor(random() * W), y = Math.floor(random() * H), across = random() < 0.5, c = copy(g); c.random = seeded(3); if (!c.pull(x, y, across)) continue;
        c.advance(2.5); const gain = c.lives < g.lives ? -1 : c.dark - g.dark; if (gain > 0 && (!pick || gain > pick.gain)) pick = { x, y, across, gain };
      }
      if (pick) g.pull(pick.x, pick.y, pick.across); g.advance(pick ? 2 : 0.4);
    }
    assert.equal(g.state, 'won', `${r.name}: ${g.percent}%, ${g.why}`); assert.ok(g.percent >= GOAL);
  });
});
