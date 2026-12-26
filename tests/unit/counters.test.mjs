import test from 'node:test';
import assert from 'node:assert/strict';
import { Track, SPAN, fitScale } from '../../js/core/counters.js';

test('a track keeps the last hundred samples, oldest first, and sums them up', () => {
  const t = new Track(); assert.deepEqual(t.stats(), { last: 0, average: 0, min: 0, max: 0 });
  for (const v of [4, 8, 6]) t.push(v); assert.deepEqual(t.list(), [4, 8, 6]); assert.deepEqual(t.stats(), { last: 6, average: 6, min: 4, max: 8 });
  for (let i = 0; i < SPAN + 5; i++) t.push(i); assert.equal(t.list().length, SPAN); assert.equal(t.list()[0], 5); assert.equal(t.stats().last, SPAN + 4); t.clear(); assert.deepEqual(t.list(), []);
});
test('the scale keeps the largest value on the graph', () => { assert.deepEqual([0, 0.5, 5, 60, 100, 144, 4000, 9e9].map(fitScale), [100, 100, 10, 1, 1, 0.1, 0.01, 0.001]); });
