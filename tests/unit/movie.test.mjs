import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blank, parseMovie, timing, isMovie } from '../../js/core/movie.js';
const clip = (o) => ({ kind: 'title', text: 'Hi', secs: 5, effect: 'none', next: 'cut', ...o });
test('movies: transitions share a second, and the last clip has none', () => {
  const t = timing({ clips: [clip(), clip({ next: 'fade' }), clip({ secs: 4, next: 'wipe' })] }); assert.deepEqual(t.parts.map((p) => [p.start, p.end, p.joins]), [[0, 5, false], [5, 10, true], [9, 13, false]]); assert.equal(t.duration, 13); assert.equal(timing(blank()).duration, 0);
});
test('movies: damaged projects are refused', () => {
  assert.ok(parseMovie(JSON.stringify({ ...blank(), clips: [clip()] }))); assert.equal(parseMovie('nope'), null); assert.equal(parseMovie('null'), null);
  for (const bad of [clip({ secs: 99 }), clip({ effect: 'x' }), clip({ kind: 'picture' }), clip({ next: 4 }), null]) assert.ok(!isMovie({ ...blank(), clips: [bad] }));
});
