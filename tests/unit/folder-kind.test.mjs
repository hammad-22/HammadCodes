import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanLook, clearBelow, folderKind, folderPicture, peek } from '../../js/core/folder-kind.js';
import { Vfs, TRASH } from '../../js/core/vfs.js';
import { seedTree } from '../../js/core/vfs-seed.js';

const disk = () => new Vfs(seedTree(1000)), kind = (v, id) => folderKind(v, id).id;
test('a folder is what it chose, or what a folder above chose for its subfolders', () => {
  const v = disk(), a = v.mkdir('documents', 'A').id, b = v.mkdir(a, 'B').id; assert.equal(kind(v, b), 'documents'); assert.equal(kind(v, 'pictures'), 'pictures'); assert.equal(kind(v, v.mkdir('music', 'M').id), 'music'); assert.equal(kind(v, 'nowhere'), 'documents');
  v.setAttrs(a, { look: cleanLook({ kind: 'album' }) }); assert.deepEqual([kind(v, a), kind(v, b)], ['album', 'documents']); v.setAttrs(a, { look: cleanLook({ kind: 'cd', all: true }) }); assert.equal(kind(v, b), 'cd'); assert.equal(kind(v, v.mkdir(b, 'C').id), 'cd');
  v.setAttrs(b, { look: { kind: 'documents', picture: 'p' } }); assert.equal(kind(v, b), 'documents'); assert.equal(clearBelow(v, a).length, 2); assert.equal(kind(v, b), 'cd'); assert.deepEqual(v.get(b).look, { picture: 'p' });
  const p = v.mkdir('pictures', 'Plain').id; v.setAttrs(p, { look: { kind: 'documents' } }); assert.equal(folderKind(v, p).tasks, '');
});
test('only sound choices are kept', () => { assert.equal(cleanLook(null), null); assert.equal(cleanLook({ kind: 'nope', all: true, picture: 4 }), null); assert.deepEqual(cleanLook({ kind: 'music', all: false, x: 1 }), { kind: 'music' }); });
test('the picture on a folder shows until it is deleted, then the ones inside do', () => {
  const v = disk(), a = v.mkdir('documents', 'A').id, img = (p, name) => v.create(p, { name, content: 'data:image/png;base64,AA' }), inside = [1, 2, 3, 4, 5].map((i) => img(a, `${i}.png`).id), own = img('documents', 'me.png').id;
  assert.deepEqual(peek(v, v.get(a)).map((n) => n.id), inside.slice(0, 4)); v.setAttrs(a, { look: { picture: own } }); assert.deepEqual(peek(v, v.get(a)).map((n) => n.id), [own]); assert.equal(v.copy(a, 'desktop').look.picture, own);
  v.trash(own); assert.ok(v.isInside(own, TRASH)); assert.equal(folderPicture(v, v.get(a).look), null); assert.equal(peek(v, v.get(a)).length, 4);
});
