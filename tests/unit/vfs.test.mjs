import test from 'node:test';
import assert from 'node:assert/strict';
import { Vfs, VfsError, checkName, splitName, extOf, isValidTree, ROOT, TRASH, MAX_NAME } from '../../js/core/vfs.js';
import { seedTree, refreshSeeds, seedIds } from '../../js/core/vfs-seed.js';

const fresh = (save) => new Vfs(seedTree(), save);
const fails = (fn, code) => assert.throws(fn, (e) => e instanceof VfsError && (!code || e.code === code), `expected ${code || 'a VfsError'}`);

test('the starting disk is valid and holds the portfolio files', () => {
  const v = fresh();
  assert.ok(isValidTree(seedTree()));
  assert.ok(v.childNamed('documents', 'Resume.doc'));
  assert.equal(v.children('projects').filter((n) => n.name.endsWith('.url')).length, 3);
});

test('names: rejects empty, reserved characters and overlong names', () => {
  for (const bad of ['', '   ', '.', '..', 'a/b', 'a\\b', 'a:b', 'a*b', 'a?b', '<b>', 'a|b', 'a"b', 'x'.repeat(MAX_NAME + 1)]) fails(() => checkName(bad));
  for (const good of ['a', 'résumé.txt', '日本語', '🎞️ film.txt', "it's & that", 'x'.repeat(MAX_NAME)]) assert.ok(checkName(good));
});
test('names: extension splitting', () => {
  assert.deepEqual(splitName('a.tar.gz'), ['a.tar', '.gz']);
  assert.equal(extOf('README'), '');
  assert.equal(extOf('Photo.PNG'), 'png');
});
test('duplicate names are refused whatever their case, unless unique is asked for', () => {
  const v = fresh();
  v.write('documents', 'note.txt', 'one');
  fails(() => v.create('documents', { name: 'NOTE.txt', type: 'file', content: '' }));
  const n = v.create('documents', { name: 'note.txt', type: 'file', content: '' }, { unique: true });
  assert.notEqual(n.name, 'note.txt');
  assert.match(n.name, /\.txt$/);
});
test('write replaces an existing file but never a folder', () => {
  const v = fresh();
  const a = v.write('documents', 'x.txt', '1'), b = v.write('documents', 'X.TXT', '2');
  assert.equal(a.id, b.id);
  assert.equal(v.get(a.id).content, '2');
  v.mkdir('documents', 'Folder');
  fails(() => v.write('documents', 'folder', 'x'));
});
test('rename changes case in place and refuses a clash', () => {
  const v = fresh(), a = v.write('documents', 'a.txt', ''); v.write('documents', 'b.txt', '');
  v.rename(a.id, 'A.txt');
  assert.equal(v.get(a.id).name, 'A.txt');
  fails(() => v.rename(a.id, 'B.TXT'));
});
test('a folder cannot be moved or copied into itself', () => {
  const v = fresh(), a = v.mkdir('documents', 'a'), b = v.mkdir(a.id, 'b');
  fails(() => v.move(a.id, a.id));
  fails(() => v.move(a.id, b.id));
  fails(() => v.copy(a.id, b.id));
  assert.equal(v.get(a.id).parent, 'documents');
});
test('copy is deep and independent', () => {
  const v = fresh(), a = v.mkdir('documents', 'a'), f = v.write(a.id, 'f.txt', 'one');
  const c = v.copy(a.id, 'pictures');
  v.update(f.id, 'two');
  const cid = c.id ?? c;
  assert.equal(v.children(cid)[0].content, 'one');
});
test('copying twice into the same folder keeps every name different', () => {
  const v = fresh(), f = v.write('documents', 'f.txt', '');
  for (let i = 0; i < 5; i++) v.copy(f.id, 'documents');
  const names = v.children('documents').map((n) => n.name.toLowerCase());
  assert.equal(new Set(names).size, names.length);
});
test('recycle and restore put a file back, remaking a folder that is gone', () => {
  const v = fresh(), a = v.mkdir('documents', 'Trip'), f = v.write(a.id, 'notes.txt', 'hi');
  v.trash(f.id);
  assert.ok(v.isInside(f.id, TRASH));
  v.trash(a.id); v.emptyTrash();
  const g = v.write('documents', 'solo.txt', '1');
  v.trash(g.id); v.restore(g.id);
  assert.equal(v.get(g.id).parent, 'documents');
  const b = v.mkdir('documents', 'Gone'), k = v.write(b.id, 'k.txt', '1');
  v.trash(k.id); v.trash(b.id); v.remove(b.id); v.restore(k.id);
  assert.match(v.path(k.id), /Gone.k\.txt$/);
});
test('restore keeps both files when the name was taken meanwhile', () => {
  const v = fresh(), f = v.write('documents', 'same.txt', 'old');
  v.trash(f.id); v.write('documents', 'same.txt', 'new'); v.restore(f.id);
  assert.equal(v.children('documents').filter((n) => n.name.startsWith('same')).length, 2);
});
test('two recycled files may share a name', () => {
  const v = fresh();
  for (let i = 0; i < 2; i++) v.trash(v.write('documents', 'dup.txt', String(i)).id);
  assert.equal(v.children(TRASH).filter((n) => n.name === 'dup.txt').length, 2);
});
test('system folders are protected', () => {
  const v = fresh();
  for (const id of [ROOT, TRASH, 'documents', 'desktop']) { fails(() => v.trash(id)); fails(() => v.rename(id, 'x')); fails(() => v.remove(id)); }
});
test('paths resolve both ways and handle .. past the top', () => {
  const v = fresh(), a = v.mkdir('documents', 'My Folder'), f = v.write(a.id, 'f.txt', '');
  assert.equal(v.resolve(v.path(f.id))?.id, f.id);
  assert.equal(v.resolve('..\\..\\..\\..\\..', a.id)?.id, ROOT);
  assert.equal(v.resolve('nope\\nope', a.id), null);
});
test('search finds by name, wildcard and content', () => {
  const v = fresh(), f = v.write('documents', 'Zebra.txt', 'stripes');
  const has = (q, o) => v.search(q, o).some((n) => (n.id ?? n) === f.id);
  assert.ok(has('zeb')); assert.ok(has('*.TXT')); assert.ok(!has('stripes')); assert.ok(has('stripes', { inContent: true }));
  assert.doesNotThrow(() => v.search('[(+')); assert.doesNotThrow(() => v.search('***'));
});
test('damaged saves are recognized', () => {
  const t = seedTree();
  for (const bad of [null, 1, 'x', [], {}, { version: 1 }, { version: 1, nodes: [] }, { version: 1, nodes: { root: 5 } }]) assert.ok(!isValidTree(bad));
  const loop = structuredClone(t); loop.nodes.documents.parent = 'documents'; assert.ok(!isValidTree(loop));
  const orphan = structuredClone(t); orphan.nodes.readme.parent = 'missing'; assert.ok(!isValidTree(orphan));
  const noTrash = structuredClone(t); delete noTrash.nodes[TRASH]; assert.ok(!isValidTree(noTrash));
});
test('get returns a copy, so callers cannot edit the disk by accident', () => { const v = fresh(); v.get('readme').name = 'hacked'; assert.notEqual(v.get('readme').name, 'hacked'); });
test('2,000 random operations never leave an invalid disk', () => {
  let r = 5; const rnd = (n) => (r = (r * 1103515245 + 12345) & 0x7fffffff) % n;
  const v = fresh();
  for (let i = 0; i < 2000; i++) {
    const ids = Object.keys(v.toJSON().nodes), a = ids[rnd(ids.length)], b = ids[rnd(ids.length)];
    try { [() => v.mkdir(a, `f${rnd(9)}`, { unique: rnd(2) === 1 }), () => v.write(a, `t${rnd(9)}.txt`, 'x'), () => v.move(a, b), () => (ids.length < 400 ? v.copy(a, b) : 0), () => v.trash(a), () => v.restore(a), () => v.rename(a, `r${rnd(20)}`), () => rnd(4) || v.emptyTrash()][rnd(8)](); } catch (e) { if (!(e instanceof VfsError)) throw e; }
  }
  assert.ok(isValidTree(v.toJSON()));
  for (const id of Object.keys(v.toJSON().nodes)) { const names = v.children(id).map((n) => n.name.toLowerCase()); if (id !== TRASH) assert.equal(new Set(names).size, names.length, `duplicate names in ${id}`); }
});

test('built-in files a visitor never touched follow the site, and their own edits stay', () => {
  const old = seedTree(1000); old.nodes['resume-doc'].content = 'an old resume'; old.nodes.readme.content = 'my notes'; old.nodes.readme.modified = 2000;
  const t = refreshSeeds(old);
  assert.equal(t.nodes['resume-doc'].content, seedTree().nodes['resume-doc'].content); assert.equal(t.nodes.readme.content, 'my notes');
});
test('a new built-in shortcut reaches a returning visitor once, and a deleted one stays deleted', () => {
  const old = seedTree(1000); delete old.nodes['lnk-orbit']; delete old.nodes['lnk-paint'];
  const t = refreshSeeds(old, seedIds().filter((id) => id !== 'lnk-orbit'));
  assert.ok(t.nodes['lnk-orbit']); assert.ok(!t.nodes['lnk-paint']); assert.ok(isValidTree(t));
});
test('no phone number is published anywhere in the files', () => {
  for (const n of Object.values(seedTree().nodes)) assert.doesNotMatch(n.content || '', /\d{3}[-. )]+\d{3}[-. ]+\d{4}/, n.name);
});
test('an old desktop shortcut follows its program to a new name, unless it was renamed', () => {
  const old = seedTree(), mine = seedTree(); old.nodes['lnk-media'].name = 'Media Player'; assert.equal(refreshSeeds(old).nodes['lnk-media'].name, 'Windows Media Player');
  Object.assign(mine.nodes['lnk-media'], { name: 'Tunes', modified: mine.nodes['lnk-media'].created + 5 }); assert.equal(refreshSeeds(mine).nodes['lnk-media'].name, 'Tunes');
});
