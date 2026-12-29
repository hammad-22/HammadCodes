import test from 'node:test';
import assert from 'node:assert/strict';
import { find, replaceAll, tabTo } from '../../js/core/dos-text.js';
import { settings } from '../../js/core/settings.js';

test('find goes round, and minds words and case only when asked', () => {
  const t = 'Set path. SET pathway a.b axb'; assert.equal(find(t, { text: 'set' }), 0); assert.equal(find(t, { text: 'set' }, 3), 10); assert.equal(find(t, { text: 'set' }, 13), 0); assert.equal(find(t, { text: 'SET', exact: true }), 10);
  assert.equal(find(t, { text: 'path', word: true }, 8), 4); assert.equal(find(t, { text: 'a.b' }), 22); assert.equal(find(t, { text: 'zz' }), -1); assert.equal(find(t, { text: '' }), -1);
});
test('replace counts, and puts the new words in as they are', () => {
  assert.deepEqual(replaceAll('a A ab', { text: 'a', word: true }, '$&$1'), { text: '$&$1 $&$1 ab', count: 2 }); assert.deepEqual(replaceAll('a', { text: '' }, 'b'), { text: 'a', count: 0 });
});
test('tab stops', () => { assert.equal(tabTo('', 8), 8); assert.equal(tabTo('abc', 8), 5); assert.equal(tabTo('12345678', 8), 8); assert.equal(tabTo('a\tb', 8), 7); });
test('the editor keeps only colors that can be read', () => {
  for (const bad of [{ tab: 0, colors: {} }, { tab: 8, colors: { text: [1, 1] } }, { tab: 8, colors: { sky: [1, 2] } }, { tab: 8, colors: { text: [1, 16] } }]) assert.equal(settings.accepts('dosEdit', bad), false); assert.equal(settings.accepts('dosEdit', { tab: 4, colors: { text: [15, 1] } }), true);
});
