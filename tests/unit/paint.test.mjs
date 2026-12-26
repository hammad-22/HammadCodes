import test from 'node:test';
import assert from 'node:assert/strict';
import { skewed, toUnit, fromUnit, blackAndWhite, dropColor, encodeBmp } from '../../js/core/paint-engine.js';

test('stretch and skew give the size of the new picture', () => {
  assert.deepEqual(skewed(100, 50), { w: 100, h: 50, sw: 100, sh: 50 }); assert.deepEqual(skewed(100, 50, { across: 200, down: 50 }), { w: 200, h: 25, sw: 200, sh: 25 });
  assert.equal(skewed(100, 50, { right: 45 }).w, 150); assert.equal(skewed(100, 50, { fall: -45 }).h, 150); assert.equal(skewed(3, 3, { across: 1, down: 1 }).w, 1);
});
test('units go to pixels and back', () => { assert.equal(fromUnit(2, 'inches'), 192); assert.equal(toUnit(96, 'cm'), 2.54); assert.equal(fromUnit(toUnit(560, 'cm'), 'cm'), 560); assert.equal(toUnit(7, 'pixels'), 7); });
test('black and white, and a see-through color', () => { const d = { data: [250, 240, 240, 255, 20, 90, 30, 255] }; blackAndWhite(d); assert.deepEqual(d.data, [255, 255, 255, 255, 0, 0, 0, 255]); dropColor(d, [255, 255, 255]); assert.deepEqual([d.data[3], d.data[7]], [0, 255]); });
test('a bitmap file has padded rows from the bottom up, in blue, green, red', () => {
  const b = encodeBmp({ width: 1, height: 2, data: [1, 2, 3, 255, 4, 5, 6, 255] }); assert.equal(String.fromCharCode(b[0], b[1]), 'BM'); assert.equal(b.length, 54 + 8); assert.deepEqual([...b.slice(54)], [6, 5, 4, 0, 3, 2, 1, 0]);
});
