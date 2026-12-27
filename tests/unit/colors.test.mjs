import test from 'node:test';
import assert from 'node:assert/strict';
import { BASIC, fromHsl, toHex, toHsl, toRgb } from '../../js/core/colors.js';
test('Edit Colors uses the scale Windows does, and colors survive the trip', () => {
  assert.equal(BASIC.length, 48); assert.deepEqual(toHsl([255, 0, 0]), [0, 240, 120]); assert.deepEqual(toHsl([0, 0, 255]), [160, 240, 120]); assert.deepEqual(toHsl([128, 128, 128]), [160, 0, 120]); assert.deepEqual(fromHsl([80, 240, 120]), [0, 255, 0]);
  for (const c of BASIC) { const back = fromHsl(toHsl(toRgb(c))); toRgb(c).forEach((v, i) => assert.ok(Math.abs(v - back[i]) <= 4, `${c} became ${toHex(back)}`)); assert.equal(toHex(toRgb(c)), c); }
});
