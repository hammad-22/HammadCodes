import test from 'node:test';
import assert from 'node:assert/strict';
import { Vfs, ROOT } from '../../js/core/vfs.js';
import { seedTree } from '../../js/core/vfs-seed.js';
import { Picks, STATE, backupTree, diskTree, make, pack, restore, unpack } from '../../js/core/backup.js';

const disk = () => { const v = new Vfs(seedTree(1000)); const a = v.mkdir('documents', 'Work'), n = v.write(a.id, 'note.txt', 'one'); v.write('documents', 'loose.txt', 'two'); return { v, a, n }; };

test('ticking a folder covers what is in it, and unticking one item keeps the rest', () => {
  const { v, a, n } = disk(), p = new Picks(diskTree(v)); p.toggle('documents'); assert.equal(p.state(n.id), 'on'); assert.equal(p.state('home'), 'some'); assert.equal(p.state('music'), 'off');
  p.toggle(n.id); assert.equal(p.state(n.id), 'off'); assert.equal(p.state('documents'), 'some'); assert.equal(p.state(v.childNamed('documents', 'loose.txt').id), 'on'); assert.equal(p.state(a.id), 'off');
  p.toggle(ROOT); assert.equal(p.state(n.id), 'on'); assert.deepEqual([...p.on], [ROOT]); p.toggle(STATE); assert.equal(p.state(STATE), 'on');
});
test('a backup comes back after the files are gone, shortcuts, marks and dates included', () => {
  const { v, a, n } = disk(); v.setAttrs(n.id, { readOnly: true, hidden: true }); v.create(a.id, { name: 'Paint', app: { id: 'paint' }, link: true });
  const { backup } = make(v, ['documents'], { label: 'x', settings: { volume: 1 } }), b = unpack(pack(backup)), when = v.get(n.id).modified; v.setAttrs(n.id, { readOnly: false }); v.trash(a.id); v.emptyTrash();
  const all = new Picks(backupTree(b), ['C:\\']), r = restore(v, b, all); const back = v.resolve('C:\\Hammad\\My Documents\\Work\\note.txt'); assert.equal(back.content, 'one'); assert.equal(back.readOnly, true); assert.equal(back.hidden, true); assert.equal(back.modified, when);
  assert.deepEqual(v.resolve('C:\\Hammad\\My Documents\\Work\\Paint').app, { id: 'paint' }); assert.equal(r.files, 2); assert.equal(r.folders, 1); assert.ok(r.skipped.some(([p]) => p.endsWith('loose.txt'))); assert.deepEqual(b.settings, { volume: 1 });
});
test('files that are there are kept, replaced when older, or always replaced; and can go elsewhere', () => {
  const { v, n } = disk(), b = make(v, ['documents']).backup, all = new Picks(backupTree(b), ['C:\\']); v.update(n.id, 'changed', Date.now() + 5000);
  restore(v, b, all, { replace: 'older' }); assert.equal(v.get(n.id).content, 'changed'); restore(v, b, all, { replace: 'always' }); assert.equal(v.get(n.id).content, 'one');
  const to = v.mkdir('desktop', 'Out'); restore(v, b, all, { where: 'alternate', folder: to.id }); assert.ok(v.resolve('C:\\Hammad\\Desktop\\Out\\Hammad\\My Documents\\Work\\note.txt'));
  const flat = v.mkdir('desktop', 'Flat'), one = new Picks(backupTree(b), ['C:\\Hammad\\My Documents\\Work']); restore(v, b, one, { where: 'single', folder: flat.id }); assert.deepEqual(v.children(flat.id).map((x) => x.name), ['note.txt']);
});
test('incremental and daily backups pass over what has not changed, and backups are never backed up', () => {
  const { v, n } = disk(), now = Date.now() + 1000; v.write('documents', 'old.bkf', '{}'); const first = make(v, ['documents'], { now }); assert.ok(!first.backup.items.some((i) => i.name === 'old.bkf'));
  v.update(n.id, 'new', now + 10); const next = make(v, ['documents'], { type: 'incremental', marks: now, now: now + 20 }); assert.deepEqual(next.backup.items.filter((i) => i.type === 'file').map((i) => i.name), ['note.txt']); assert.ok(next.passed >= 1);
});
test('files that are not backups are refused', () => {
  const { v } = disk(), good = make(v, ['documents']).backup; for (const t of ['', '{}', 'null', pack({ ...good, version: 2 }), pack({ ...good, settings: [] }), pack({ ...good, items: [{ path: 'C:\\a\\..\\b', name: 'b', type: 'file', content: '' }] }), pack({ ...good, items: [good.items[0], good.items[0]] })]) assert.throws(() => unpack(t));
});
test('a backup keeps the summary of a file, and the kind and picture of a folder', () => {
  const { v, a, n } = disk(), pic = v.create('documents', { name: 'me.png', content: 'data:image/png;base64,AA' }); v.setAttrs(n.id, { info: { title: 'Plans' } }); v.setAttrs(a.id, { look: { kind: 'album', picture: pic.id } });
  const b = unpack(pack(make(v, ['documents'], {}).backup)); v.trash(a.id); v.trash(pic.id); v.emptyTrash(); restore(v, b, new Picks(backupTree(b), ['C:\\']));
  const work = v.resolve('C:\\Hammad\\My Documents\\Work'); assert.deepEqual(v.childNamed(work.id, 'note.txt').info, { title: 'Plans' }); assert.deepEqual(work.look, { kind: 'album', picture: v.childNamed('documents', 'me.png').id });
});
