import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_SONGS, fromM3u, toM3u } from '../../js/core/playlist.js';

test('playlists come back as they were saved', () => {
  const songs = [{ path: 'C:\\Hammad\\My Music\\Golden Hour.track', title: 'Golden Hour', length: 107 }, { path: 'C:\\A, b.mp3', title: 'A, b', length: 0 }]; assert.deepEqual(fromM3u(toM3u(songs)), songs);
  assert.equal(fromM3u(toM3u([{ path: 'x', title: 'two\nlines', length: 1 }])).length, 1);
});
test('playlists from other programs, and files that are no playlist', () => {
  assert.deepEqual(fromM3u('\ufeff#EXTM3U\r\n# note\r\nMusic/one.mp3\r\n\r\n#EXTINF:-1 logo="x",Two\r\ntwo.ogg'), [{ path: 'Music/one.mp3', title: 'one', length: 0 }, { path: 'two.ogg', title: 'Two', length: 0 }]);
  assert.deepEqual(fromM3u(''), []); assert.equal(fromM3u('a\n'.repeat(999)).length, MAX_SONGS);
});
