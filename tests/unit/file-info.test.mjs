import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanInfo, facts, infoHas } from '../../js/core/file-info.js';
import { COLUMNS, groupOf } from '../../js/core/folder-view.js';
import { settings } from '../../js/core/settings.js';
import { Vfs, ROOT, TRASH } from '../../js/core/vfs.js';

test('only filled fields are kept, cut to size, and unknown ones are dropped', () => {
  assert.equal(cleanInfo(null), null); assert.equal(cleanInfo({ title: '  ', nope: 'x' }), null); assert.deepEqual(cleanInfo({ title: ' A ', comments: 'c'.repeat(2000), nope: 1 }), { title: 'A', comments: 'c'.repeat(1000) });
});
test('a summary stays with the file when it is copied, moved and changed', () => {
  const f = (id, parent) => ({ id, name: id, type: 'folder', parent, created: 0, modified: 0 }), v = new Vfs({ nodes: { [ROOT]: f(ROOT, null), [TRASH]: f(TRASH, null), a: f('a', ROOT), b: f('b', ROOT) } });
  const n = v.create('a', { name: 'x.txt', content: 'one two\nthree\n' }); v.setAttrs(n.id, { info: { title: 'Plans' } }); const c = v.copy(n.id, 'b'); assert.equal(c.info.title, 'Plans'); v.update(n.id, 'z'); assert.equal(v.get(n.id).info.title, 'Plans'); v.setAttrs(n.id, { info: null }); assert.equal(v.get(n.id).info, undefined); assert.equal(v.get(c.id).info.title, 'Plans');
  assert.deepEqual(facts(c), [['Lines', '2'], ['Words', '3'], ['Characters', '14']]); assert.ok(infoHas(c, 'plan')); assert.ok(!infoHas(c, 'plan', true)); assert.ok(!infoHas({}, 'plan'));
});
test('every column can be chosen and kept as the order of a folder, a briefcase included', () => {
  settings.set('explorerColumns', COLUMNS.map(([id]) => id)); assert.equal(settings.get('explorerColumns').length, COLUMNS.length);
  for (const sort of ['author', 'dims', 'home', 'sync']) { settings.set('folderViews', { x: { sort, dir: 1 } }); assert.equal(settings.get('folderViews').x?.sort, sort); }
  assert.equal(groupOf({ info: { author: 'Me' } }, 'author', { told: (n, k) => n.info[k] }), 'Me'); assert.equal(groupOf({}, 'title', { told: () => '' }), 'Unspecified');
});
