import test from 'node:test';
import assert from 'node:assert/strict';
import { clean, findTracks, joinTracks, level, levels, reduceHiss, removeClicks, splitTrack } from '../../js/core/analog.js';

const RATE = 11025; let seed = 7; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
/** Songs and gaps in seconds, over a bed of hiss. */
const side = (parts, hiss = 0.01) => { const out = []; for (const [secs, amp] of parts) for (let i = 0; i < secs * RATE; i++) out.push(amp * Math.sin(i * 0.25) * (0.7 + 0.3 * Math.sin(i / 3000)) + hiss * rand()); return Float32Array.from(out); };
const near = (a, b, by = 0.25) => assert.ok(Math.abs(a / RATE - b) <= by, `${a / RATE} is not near ${b}`);
const rms = (x) => Math.sqrt(x.reduce((n, v) => n + v * v, 0) / x.length);

test('tracks are found between the gaps, hiss or not', () => {
  for (const hiss of [0, 0.01, 0.05]) { const t = findTracks(side([[1, 0], [6, 0.5], [2, 0], [4, 0.3], [1.5, 0], [8, 0.6]], hiss), RATE); assert.equal(t.length, 3, `hiss ${hiss}`); near(t[0].from, 1); near(t[0].to, 7); near(t[1].from, 9); near(t[2].to, 22.5); }
});
test('a short rest inside a song does not split it, and silence has no tracks', () => {
  assert.equal(findTracks(side([[4, 0.5], [0.5, 0], [4, 0.5]]), RATE).length, 1); assert.equal(findTracks(side([[4, 0.5], [0.5, 0], [4, 0.5]]), RATE, { gap: 0.3 }).length, 2);
  assert.deepEqual(findTracks(new Float32Array(RATE * 5), RATE), []); assert.deepEqual(findTracks(new Float32Array(0), RATE), []); assert.equal(findTracks(side([[5, 0.4]]), RATE).length, 1);
  const soft = side([[5, 0.6], [2, 0.05], [5, 0.6]], 0.002); assert.equal(findTracks(soft, RATE, { sense: 0 }).length, 1); assert.equal(findTracks(soft, RATE, { sense: 1 }).length, 2);
});
test('clicks go and the music stays', () => {
  const x = side([[3, 0.3]], 0.004), dirty = Float32Array.from(x), at = [4000, 9000, 15000, 22222]; for (const i of at) { dirty[i] = 0.95; dirty[i + 1] = -0.9; }
  const { out, count } = removeClicks(dirty, RATE); assert.equal(count, 4); for (const i of at) assert.ok(Math.abs(out[i]) < 0.5 && Math.abs(out[i + 1]) < 0.5); const off = out.reduce((n, v, i) => n + (Math.abs(v - x[i]) > 0.02), 0); assert.ok(off < 4 * 16, `${off} samples changed`);
  assert.equal(removeClicks(x, RATE).count, 0); assert.equal(removeClicks(new Float32Array(10), RATE).count, 0);
});
test('hiss is turned down in the gaps only, and a quiet sound is made louder', () => {
  const x = side([[2, 0], [3, 0.5], [2, 0]], 0.03), y = reduceHiss(x, RATE), part = (a, s, e) => rms(a.slice(s * RATE, e * RATE)); assert.ok(part(y, 0.5, 1.8) < part(x, 0.5, 1.8) * 0.4); assert.ok(part(y, 2.5, 4.5) > part(x, 2.5, 4.5) * 0.9);
  const l = level(side([[1, 0.1]])); assert.ok(Math.max(...l) > 0.85 && Math.max(...l) <= 1); assert.equal(Math.max(...level(new Float32Array(50))), 0);
  const c = clean(x, RATE, { even: true }); assert.equal(c.clicks, 0); assert.equal(c.samples.length, x.length); assert.equal(levels(x, RATE).length, 141);
});
test('tracks can be split and joined by hand', () => {
  const t = [{ from: 0, to: 10 * RATE, name: 'A' }]; const two = splitTrack(t, 4 * RATE, RATE); assert.deepEqual(two.map((x) => [x.from / RATE, x.to / RATE, x.name]), [[0, 4, 'A'], [4, 10, '']]); assert.equal(splitTrack(t, 5000, RATE).length, 1);
  assert.deepEqual(joinTracks(two, 0), t); assert.equal(joinTracks(two, 1), two);
});
