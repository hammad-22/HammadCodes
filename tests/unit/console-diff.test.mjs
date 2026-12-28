import test from 'node:test';
import assert from 'node:assert/strict';
import { differences } from '../../js/core/console-lang.js';

test('FC finds changed, added and missing lines, and picks up again after them', () => {
  assert.deepEqual(differences(['a', 'b'], ['a', 'b']), []); assert.deepEqual(differences([], []), []);
  assert.deepEqual(differences(['a', 'b', 'c', 'd'], ['a', 'x', 'c', 'd']), [[['a', 'b', 'c'], ['a', 'x', 'c']]]);
  assert.deepEqual(differences(['a', 'c', 'd'], ['a', 'b', 'c', 'd']), [[['a', 'c'], ['a', 'b', 'c']]]);
  assert.deepEqual(differences(['a', 'b'], ['a']), [[['a', 'b'], ['a']]]);
  assert.deepEqual(differences(['a', 'b', 'c', 'd', 'e', 'f', 'g'], ['a', 'x', 'c', 'd', 'e', 'y', 'g']).length, 2);
});
