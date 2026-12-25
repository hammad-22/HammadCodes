import test from 'node:test';
import assert from 'node:assert/strict';
import { ageGroup, groupOf, attrsOf } from '../../js/core/folder-view.js';

const now = new Date(2026, 5, 17, 15).getTime(); // a Wednesday
const at = (y, m, d, h = 9) => new Date(y, m, d, h).getTime();
test('times fall under the heading a person would expect', () => {
  for (const [t, want] of [[at(2026, 5, 17, 1), 'Today'], [at(2026, 5, 16, 23), 'Yesterday'], [at(2026, 5, 15), 'Earlier this week'], [at(2026, 5, 14), 'Earlier this week'], [at(2026, 5, 13), 'Last week'], [at(2026, 5, 7), 'Last week'], [at(2026, 5, 6), 'Earlier this month'], [at(2026, 1, 3), 'Earlier this year'], [at(2025, 11, 31), 'A long time ago'], [at(2026, 5, 18), 'In the future']]) assert.equal(ageGroup(t, now), want, new Date(t).toDateString());
});
test('names, sizes and types group as Explorer does', () => {
  const o = { size: (n) => n.bytes, kind: () => 'Text Document' }, f = (name, bytes = 0) => ({ name, bytes, type: 'file' });
  assert.deepEqual(['apple', 'Éclair', '7up', '_x', ' b'].map((n) => groupOf(f(n), 'name', o)), ['A', 'E', '0 - 9', 'Other', 'B']);
  assert.deepEqual([0, 1, 10240, 10241, 5e5, 5e6].map((b) => groupOf(f('x', b), 'size', o)), ['Zero', 'Tiny', 'Tiny', 'Small', 'Medium', 'Large']);
  assert.equal(groupOf({ name: 'd', type: 'folder' }, 'size', o), 'Folders'); assert.equal(groupOf(f('x'), 'kind', o), 'Text Document');
  assert.equal(attrsOf({ type: 'file', readOnly: true, hidden: true }), 'RHA');
});
