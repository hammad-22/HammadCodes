import test from 'node:test';
import assert from 'node:assert/strict';
import { diskMap, volumeFacts } from '../../js/apps/defrag.js';

const files = () => [{ name: 'a', size: 4000, moved: true }, { name: 'b', size: 1000 }, { name: 'c', size: 10, system: true, moved: true }, { name: 'd', size: 0 }];
test('files that changed are in pieces, and the map agrees with the count', () => {
  const f = files(), m = diskMap(f); assert.equal(m.length, 240); assert.ok(f[0].pieces > 1); assert.deepEqual(f.slice(1).map((x) => x.pieces), [1, 1, 1]);
  assert.ok(m.includes('bad') && m.includes('good') && m.includes('fixed') && m.includes('free'));
});
test('the report adds up, and an empty disk is all right', () => {
  const f = files(), facts = Object.fromEntries(volumeFacts(f, diskMap(f), 10020).flatMap(([, r]) => r)); assert.equal(facts['Total files'], 4); assert.equal(facts['Total fragmented files'], 1); assert.equal(facts['Total excess fragments'], f[0].pieces - 1); assert.equal(facts['Percent free space'], '50 %');
  const none = volumeFacts([], diskMap([]), 100); assert.doesNotMatch(JSON.stringify(none), /NaN|Infinity/);
});
