import test from 'node:test';
import assert from 'node:assert/strict';
import { keyName } from '../../js/core/describe.js';
import { fromRtf, toRtf, paragraph, run, indents } from '../../js/core/rtf.js';

test('typed keys are read by name, and shortcuts are not', () => {
  assert.equal(keyName({ key: 'a' }), 'a');
  assert.equal(keyName({ key: 'A' }), 'capital A');
  assert.equal(keyName({ key: ' ' }), 'space');
  assert.equal(keyName({ key: '?' }), 'question mark');
  assert.equal(keyName({ key: 's', ctrlKey: true }), '');
  assert.equal(keyName({ key: 'Shift' }), '');
});
test('paragraph indents survive saving as rich text', () => {
  const doc = [paragraph([run('In')], { left: 0.5, right: 0.25, first: -0.5 }), paragraph([run('Out')])];
  const back = fromRtf(toRtf(doc));
  assert.deepEqual([back[0].left, back[0].right, back[0].first], [0.5, 0.25, -0.5]);
  assert.deepEqual([back[1].left, back[1].right, back[1].first], [0, 0, 0]);
});
test('indents stay on the page', () => {
  assert.deepEqual(indents({ left: 99, right: -1, first: -9 }), { left: 4, right: 0, first: -4 });
  assert.deepEqual(indents({ left: NaN }), { left: 0, right: 0, first: 0 });
});
