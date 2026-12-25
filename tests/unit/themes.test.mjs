import test from 'node:test';
import assert from 'node:assert/strict';
import { THEMES, isTheme, matching } from '../../js/core/themes.js';

test('built-in themes are valid, distinct and found by their values', () => {
  for (const t of THEMES) { assert.ok(isTheme(t), t.name); assert.equal(matching({ ...t.values }, THEMES), t); }
  assert.equal(matching({ ...THEMES[0].values, wallpaper: 'none' }, THEMES), null);
  for (const bad of [null, {}, { name: 'x' }, { name: '', values: THEMES[0].values }, { name: 'x', values: { theme: 1 } }]) assert.equal(isTheme(bad), false);
});
