import test from 'node:test';
import assert from 'node:assert/strict';
import { Vfs, ROOT, TRASH } from '../../js/core/vfs.js';
import { plan, statusOf, tie, split, update, briefcaseOf, markOf } from '../../js/core/briefcase.js';

const folder = (id, parent) => ({ id, name: id, type: 'folder', parent, created: 0, modified: 0 });
function setup() {
  const v = new Vfs({ nodes: { [ROOT]: folder(ROOT, null), [TRASH]: folder(TRASH, null), documents: folder('documents', ROOT) } });
  const bag = v.mkdir(ROOT, 'New Briefcase').id; v.mark([[bag, { briefcase: true }]]);
  const pack = (id) => { const c = v.copy(id, bag); tie(v, id, c.id); return c.id; };
  return { v, bag, pack, file: (p, name, content) => v.create(p, { name, content }).id, look: (ids) => plan(v, ids ?? [bag]).map((e) => [e.name, e.copyIs, e.originalIs, e.action]) };
}

test('a file is up to date until one side changes, and the newer side wins', () => {
  const { v, bag, pack, file, look } = setup(), a = file('documents', 'a.txt', 'one'), c = pack(a);
  assert.equal(briefcaseOf(v, c), bag); assert.equal(briefcaseOf(v, a), null); assert.equal(statusOf(v, c), 'Up-to-date'); assert.deepEqual(look(), []);
  v.update(a, 'two'); assert.deepEqual(look(), [['a.txt', 'Unmodified', 'Modified', 'take-original']]); assert.equal(statusOf(v, c), 'Needs updating');
  assert.equal(update(v, plan(v, [bag])).done, 1); assert.equal(v.get(c).content, 'two'); assert.equal(statusOf(v, c), 'Up-to-date');
  v.update(c, 'three'); assert.deepEqual(look([c]), [['a.txt', 'Modified', 'Unmodified', 'take-copy']]); update(v, plan(v, [bag])); assert.equal(v.get(a).content, 'three'); assert.deepEqual(look(), []);
});
test('when both changed nothing is replaced unless a side is chosen', () => {
  const { v, bag, pack, file, look } = setup(), a = file('documents', 'a.txt', 'one'), c = pack(a); v.update(a, 'left'); v.update(c, 'right');
  assert.deepEqual(look(), [['a.txt', 'Modified', 'Modified', 'skip']]); assert.equal(update(v, plan(v, [bag])).done, 0); assert.equal(v.get(a).content, 'left');
  const [e] = plan(v, [bag]); update(v, [{ ...e, action: 'take-copy' }]); assert.equal(v.get(a).content, 'right'); assert.deepEqual(look(), []);
});
test('a deleted original takes an unchanged copy with it, and a changed copy is asked about', () => {
  const { v, bag, pack, file, look } = setup(), a = file('documents', 'a.txt', 'one'), b = file('documents', 'b.txt', 'one'), ca = pack(a), cb = pack(b);
  v.trash(a); v.remove(b); v.update(cb, 'mine'); assert.deepEqual(look(), [['a.txt', 'Unmodified', 'Deleted', 'delete-copy'], ['b.txt', 'Modified', 'Deleted', 'skip']]);
  const list = plan(v, [bag]); list[1].action = 'add-original'; update(v, list); assert.equal(v.get(ca).parent, TRASH); assert.equal(v.childNamed('documents', 'b.txt').content, 'mine'); assert.equal(statusOf(v, cb), 'Up-to-date');
});
test('folders carry new and deleted files both ways', () => {
  const { v, bag, pack, file, look } = setup(), d = v.mkdir('documents', 'Trip').id, a = file(d, 'a.txt', 'a'), b = file(d, 'b.txt', 'b'), c = pack(d), deep = v.mkdir(d, 'Deep').id; file(deep, 'x.txt', 'x');
  assert.equal(statusOf(v, c), 'Needs updating'); file(c, 'new.txt', 'n'); v.trash(v.childNamed(c, 'a.txt').id); v.remove(b);
  assert.deepEqual(look(), [['b.txt', 'Unmodified', 'Deleted', 'delete-copy'], ['new.txt', 'New', 'Does not exist', 'add-original'], ['Deep', 'Does not exist', 'New', 'add-copy'], ['a.txt', 'Deleted', 'Unmodified', 'delete-original']]);
  assert.equal(update(v, plan(v, [bag])).done, 4); assert.deepEqual(look(), []); const names = (id) => v.children(id).map((n) => n.name); assert.deepEqual(names(d), ['Deep', 'new.txt']); assert.deepEqual(names(c), ['Deep', 'new.txt']); assert.equal(v.get(a).parent, TRASH);
  v.update(v.resolve('C:\\documents\\Trip\\Deep\\x.txt').id, 'xx'); assert.deepEqual(look([c]), [['x.txt', 'Unmodified', 'Modified', 'take-original']]);
  v.trash(v.childNamed(c, 'new.txt').id); assert.equal(plan(v, [c]).find((e) => e.name === 'new.txt').action, 'delete-original'); // files that came later are remembered too
});
test('a skipped deletion is asked about again', () => {
  const { v, bag, pack, file } = setup(), d = v.mkdir('documents', 'Trip').id, a = file(d, 'a.txt', 'a'); file(d, 'b.txt', 'b'); const c = pack(d); v.trash(v.childNamed(c, 'a.txt').id); v.update(v.childNamed(d, 'b.txt').id, 'bb');
  const list = plan(v, [bag]); list.find((e) => e.original === a).action = 'skip'; update(v, list); assert.deepEqual(plan(v, [bag]).map((e) => [e.name, e.action]), [['a.txt', 'delete-original']]);
});
test('split, copies elsewhere and shortcuts have no original; a copied or moved briefcase keeps its ties', () => {
  const { v, bag, pack, file } = setup(), a = file('documents', 'a.txt', 'one'), c = pack(a); const out = v.copy(c, 'documents'); assert.equal(out.twin, undefined); assert.equal(v.get(v.copy(c, bag).id).twin, undefined);
  const other = v.copy(bag, 'documents'); assert.equal(other.briefcase, true); assert.equal(v.childNamed(other.id, 'a.txt').twin.id, a); v.move(bag, 'documents'); assert.equal(statusOf(v, c), 'Up-to-date');
  assert.equal(split(v, [c]), 1); assert.equal(statusOf(v, c), 'Orphan'); v.update(a, 'zzz'); assert.deepEqual(plan(v, [bag]), []);
  const link = v.create('documents', { name: 'l', app: { id: 'cmd' }, link: true }), k = v.copy(link.id, bag); tie(v, link.id, k.id); assert.equal(statusOf(v, k.id), 'Orphan');
});
test('a read-only side is reported and nothing is lost', () => {
  const { v, bag, pack, file } = setup(), a = file('documents', 'a.txt', 'one'), c = pack(a); v.update(c, 'two'); v.setAttrs(a, { readOnly: true });
  const r = update(v, plan(v, [bag])); assert.equal(r.done, 0); assert.match(r.failed[0][1], /read-only/); assert.equal(statusOf(v, c), 'Needs updating'); assert.notEqual(markOf('ab'), markOf('ba'));
});
