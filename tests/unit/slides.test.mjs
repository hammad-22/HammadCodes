import test from 'node:test';
import assert from 'node:assert/strict';
import { LAYOUTS, SINGLES, SlideGame, isFree } from '../../js/core/slide-game.js';

const overlap = (a, b) => Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2;
test('every layout has full sets of four, no two slides in one place, and nothing floats', () => {
  for (const [k, { places, note }] of Object.entries(LAYOUTS)) {
    assert.equal(places.length, parseInt(note, 10), k); assert.equal(places.length % 4, 0);
    places.forEach((a, i) => { assert.ok(!places.slice(i + 1).some((b) => a.z === b.z && overlap(a, b)), `${k}: ${JSON.stringify(a)}`); if (a.z) assert.ok(places.some((b) => b.z === a.z - 1 && overlap(a, b)), `${k} floats`); });
  }
});
test('a number is always the same game, with four of each picture', () => {
  const a = new SlideGame('table', 7), b = new SlideGame('table', 7), c = new SlideGame('table', 8), look = (g) => g.tiles.map((t) => t.kind).join(); assert.equal(look(a), look(b)); assert.notEqual(look(a), look(c));
  for (const l of Object.keys(LAYOUTS)) { const n = new Map(); for (const t of new SlideGame(l, 3).tiles) n.set(t.kind, (n.get(t.kind) || 0) + 1); assert.ok([...n.values()].every((x) => x === 4), l); }
});
test('covered slides and slides between two others stay, and different pictures do not match', () => {
  const t = (id, x, y, z, kind) => ({ id, x, y, z, kind, art: 0 }), g = new SlideGame('contact', 1); g.tiles = [t(0, 0, 0, 0, 1), t(1, 2, 0, 0, 1), t(2, 4, 0, 0, 1), t(3, 4, 1, 1, 1), t(4, 9, 0, 0, 2)];
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => g.free(i)), [true, false, false, true, true]); assert.equal(g.take(0, 1), 'covered'); assert.equal(g.take(0, 4), 'different'); assert.equal(g.take(0, 0), 'covered'); assert.equal(g.take(0, 3), ''); assert.equal(g.tiles.length, 3); assert.ok(g.free(1)); assert.ok(g.undo()); assert.equal(g.tiles.length, 5); assert.ok(!new SlideGame('contact', 1).undo());
});
/** Looks for a way through, a few steps at random and back again. */
function clear(g, tries = 400) { let seed = 1; const roll = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; for (let i = 0; i < tries; i++) { while (g.past.length) g.undo(); for (let m; (m = g.moves()).length;) g.take(...m[Math.floor(roll() * m.length)]); if (g.state === 'won') return true; } return false; }
test('a player who only guesses clears small games, and a stuck stack can be dealt again', () => {
  let won = 0; for (let n = 1; n <= 12; n++) if (clear(new SlideGame('contact', n))) won++; assert.ok(won >= 10, `${won} of 12`);
  const g = new SlideGame('towers', 5); for (let m; (m = g.moves()).length;) g.take(...m[0]); let guard = 0; while (g.state === 'stuck' && guard++ < 40) { const left = g.tiles.length; if (!g.shuffle()) break; assert.equal(g.tiles.length, left); assert.equal(g.state, 'playing'); for (let m; (m = g.moves()).length;) g.take(...m[0]); } assert.ok(guard > 0); if (g.state === 'won') while (g.undo()); assert.ok(g.tiles.length);
});
test('two slides on top of each other cannot be dealt again', () => { const g = new SlideGame('contact', 1); g.tiles = [{ id: 0, x: 0, y: 0, z: 0, kind: 1 }, { id: 1, x: 0, y: 0, z: 1, kind: 1 }]; assert.equal(g.state, 'stuck'); assert.equal(g.shuffle(), false); assert.ok(isFree(g.tiles[1], g.tiles)); });
test('the last two families match across their four pictures', () => { let seen = false; for (let n = 1; n < 6 && !seen; n++) { const f = new SlideGame('table', n).tiles.filter((t) => t.kind === SINGLES); assert.deepEqual(f.map((t) => t.art).sort(), [0, 1, 2, 3]); seen = true; } assert.ok(seen); });
