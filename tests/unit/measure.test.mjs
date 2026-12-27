import test from 'node:test';
import assert from 'node:assert/strict';
import { fromInches, readLength, rulerMarks, showLength, UNITS } from '../../js/core/measure.js';
import { insertAt, mixAt } from '../../js/core/wav.js';

test('lengths are shown and read in the chosen unit, or in the one that was typed', () => {
  assert.equal(showLength(1, 'in'), '1"'); assert.equal(showLength(1, 'cm'), '2.54 cm'); assert.equal(showLength(0.5, 'pt'), '36 pt'); assert.equal(showLength(0.5, 'pi'), '3 pi');
  for (const u of Object.keys(UNITS)) assert.ok(Math.abs(readLength(showLength(1.25, u), 'in') - 1.25) < 0.01, u);
  assert.equal(readLength('36', 'pt'), 0.5); assert.equal(readLength('2"', 'cm'), 2); assert.equal(readLength('2 inches', 'cm'), 2); assert.equal(readLength(' 1.5 IN ', 'cm'), 1.5);
  for (const bad of ['', 'x', '-1', '1 mm', '1..2']) assert.equal(readLength(bad, 'in'), undefined, bad); assert.equal(fromInches(1.25, 'pt'), 90);
});
test('every ruler counts in its own unit', () => {
  const nums = (u) => rulerMarks(u, 2).filter((m) => m[1] === 2); assert.deepEqual(nums('in').map((m) => m[2]), [1, 2]); assert.deepEqual(nums('cm').map((m) => m[2]), [1, 2, 3, 4, 5]); assert.deepEqual(nums('pt').map((m) => m[2]), [36, 72, 108, 144]); assert.deepEqual(nums('pi').map((m) => m[2]), [6, 12]); assert.equal(nums('pi')[0][0], 1); assert.equal(nums('pt')[0][0], 0.5);
});
test('one sound goes into another, or over it', () => {
  const f = (...x) => Float32Array.from(x); assert.deepEqual(insertAt(f(1, 2, 3), f(9, 8), 1), f(1, 9, 8, 2, 3)); assert.deepEqual(insertAt(f(), f(1), 0), f(1));
  assert.deepEqual(mixAt(f(0.5, 0.5), f(0.25, 0.75, -1), 1), f(0.5, 0.75, 0.75, -1)); assert.deepEqual(mixAt(f(0.5), f(0.75), 0), f(1));
});
