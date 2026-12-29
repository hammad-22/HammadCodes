import test from 'node:test';
import assert from 'node:assert/strict';
import { Vfs, isShared } from '../../js/core/vfs.js';
import { seedTree } from '../../js/core/vfs-seed.js';
import { Neighbors } from '../../js/core/neighbors.js';
import { Uses, badShareName, canShare, readUnc, setShare, shareNamed, shareOf, shares } from '../../js/core/shares.js';

const disk = () => new Vfs(seedTree()), wait = (ms = 30) => new Promise((r) => { setTimeout(r, ms); });

test('Shared Documents is shared from the start, and other folders when somebody shares them', () => {
  const vfs = disk(); assert.deepEqual(shares(vfs).map((s) => s.name), ['SharedDocs']);
  const a = vfs.mkdir('documents', 'Trip'); setShare(vfs, a.id, { name: ' Trip photos ', note: 'Summer', change: false });
  assert.deepEqual(shareOf(vfs, a.id), { name: 'Trip photos', note: 'Summer', change: false }); assert.equal(shareNamed(vfs, 'TRIP PHOTOS').path, vfs.path(a.id));
  setShare(vfs, 'shared', null); assert.deepEqual(shares(vfs).map((s) => s.name), ['Trip photos']); setShare(vfs, 'shared', { name: 'SharedDocs', change: true }); assert.equal(shares(vfs).length, 2);
});
test('a copy is not shared, and deleting a folder stops sharing it', () => {
  const vfs = disk(), a = vfs.mkdir('documents', 'A'), b = vfs.mkdir(a.id, 'B'); setShare(vfs, a.id, { name: 'A' }); setShare(vfs, b.id, { name: 'B' });
  const c = vfs.copy(a.id, 'desktop'); assert.equal(isShared(c), false); assert.equal(vfs.children(c.id).some(isShared), false);
  vfs.trash(a.id); assert.equal(shares(vfs).length, 1); vfs.restore(a.id); assert.equal(isShared(vfs.get(a.id)), false); assert.equal(isShared(vfs.get(b.id)), false);
});
test('share names are checked', () => {
  const vfs = disk(), a = vfs.mkdir('documents', 'A'); for (const bad of ['', '  ', 'a/b', 'a\\b', 'a:b', 'x'.repeat(81), 'shareddocs']) assert.ok(badShareName(vfs, bad), bad); assert.equal(badShareName(vfs, 'Fine name'), null);
  setShare(vfs, a.id, { name: 'A' }); assert.equal(badShareName(vfs, 'a', a.id), null); assert.ok(badShareName(vfs, 'a'));
  assert.equal(canShare(vfs, a.id), true); assert.equal(canShare(vfs, 'root'), false); assert.equal(canShare(vfs, 'trash'), false);
});
test('network paths are taken apart', () => {
  assert.deepEqual(readUnc('\\\\pc\\Docs\\a\\b.txt'), { computer: 'PC', share: 'Docs', rest: 'a\\b.txt' }); assert.deepEqual(readUnc('//pc/Docs/'), { computer: 'PC', share: 'Docs', rest: '' }); assert.deepEqual(readUnc('\\\\PC'), { computer: 'PC', share: '', rest: '' }); assert.equal(readUnc('C:\\'), null); assert.equal(readUnc('\\\\'), null);
});
test('a held file cannot be changed until everybody lets go', () => {
  const vfs = disk(), f = vfs.create('documents', { name: 'x.txt', content: 'one' }), a = vfs.hold(f.id), b = vfs.hold(f.id);
  assert.throws(() => vfs.update(f.id, 'two'), { code: 'READONLY' }); a(); a(); assert.throws(() => vfs.update(f.id, 'two'), { code: 'READONLY' }); b(); assert.equal(vfs.update(f.id, 'two').content, 'two');
});
test('a computer knows what others have open on it, and can close it', async () => {
  const one = new Neighbors({ base: () => 'PC', born: 1 }), two = new Neighbors({ base: () => 'PC', born: 2 }); await wait(); const here = new Uses(one), there = new Uses(two); let shut = 0;
  try {
    assert.equal(await two.ask(one.id), true); const u = there.open(one.id, { share: 'Docs', path: 'C:\\Docs' }, () => { shut++; }), f = there.open(one.id, { share: 'Docs', path: 'C:\\Docs\\a.txt', file: true, write: true }); await wait();
    assert.deepEqual(here.list().map((x) => [x.computer, x.path, x.write]), [['PC-2', 'C:\\Docs', false], ['PC-2', 'C:\\Docs\\a.txt', true]]); assert.equal(here.sessions()[0].open, 2); assert.equal(there.list().length, 0);
    u.move({ path: 'C:\\Docs\\sub' }); f.end(); await wait(); assert.deepEqual(here.list().map((x) => x.path), ['C:\\Docs\\sub']);
    here.close(here.list()[0]); await wait(); assert.equal(shut, 1); assert.equal(here.list().length, 0);
    there.open(one.id, { share: 'Docs', path: 'C:\\Docs' }); here.open('me', { share: 'Docs', path: 'C:\\Docs' }); await wait(); assert.equal(here.sessions().length, 2); two.leave(); await wait(); assert.deepEqual(here.sessions().map((x) => x.from), ['me']);
  } finally { one.channel.close(); two.channel.close(); }
});
