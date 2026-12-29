import { test } from 'node:test';
import assert from 'node:assert/strict';
const box = () => { const o = {}; Object.defineProperties(o, { getItem: { value: (k) => o[k] ?? null }, setItem: { value: (k, v) => { o[k] = String(v); } }, removeItem: { value: (k) => { delete o[k]; } } }); return o; };
globalThis.localStorage = box(); globalThis.sessionStorage = box(); globalThis.document ??= { documentElement: { classList: { contains: () => false } } };
const { accounts, storage } = await import('../../js/core/storage.js');
const A = await import('../../js/core/accounts.js'), { others } = await import('../../js/core/account.js');
const { Vfs } = await import('../../js/core/vfs.js'), { seedTree } = await import('../../js/core/vfs-seed.js');
const fresh = () => { for (const k of Object.keys(localStorage)) delete localStorage[k]; };

test('an account is created, changed and deleted, and what it saved goes with it', () => {
  fresh(); storage.write('mine', 1); const a = A.create('  Sam ', 'limited', 'cat'); assert.deepEqual(accounts().map((x) => [x.name, x.type]), [['Sam', 'limited']]);
  A.change(a.id, { name: 'Sam Lee', type: 'admin' }); assert.equal(accounts()[0].name, 'Sam Lee'); localStorage.setItem(`xpu.${a.id}.disk`, '{}');
  const [o] = others({ get: () => false }); assert.deepEqual([o.name, o.picture], ['Sam Lee', 'cat']); A.setPicture(a.id, 'robot'); assert.equal(others({ get: () => false })[0].picture, 'robot');
  storage.clear(); assert.equal(storage.has('mine'), false); assert.equal(localStorage.getItem(`xpu.${a.id}.disk`), '{}'); // starting over leaves the others alone
  A.remove(a.id); assert.deepEqual(accounts(), []); assert.deepEqual(Object.keys(localStorage).filter((k) => k.startsWith(`xpu.${a.id}`)), []);
});
test('names: no doubles, nothing a path cannot hold, not the built-in ones', () => {
  fresh(); const a = A.create('Sam', 'admin'); for (const n of ['', ' ', 'a/b', 'x'.repeat(21), 'sam', 'HAMMAD', 'Guest', 'Administrator', 'Al.']) assert.ok(A.badName(n), n); assert.equal(A.badName('Sam', a.id), null); assert.equal(A.badName('Zoë 2'), null); assert.throws(() => A.create('sam', 'admin'), /already exists/);
  for (let i = 1; i < A.MOST; i++) A.create(`P${i}`, 'limited'); assert.throws(() => A.create('One more', 'limited'), /room for/);
});
test('a password opens only with the same letters, and is not kept as text', async () => {
  const s = await A.seal('Blue Kite', ' toy '); assert.equal(s.hint, 'toy'); assert.ok(!JSON.stringify(s).includes('Kite')); assert.equal(await A.opens(s, 'Blue Kite'), true); assert.equal(await A.opens(s, 'blue kite'), false); assert.equal(await A.opens(undefined, ''), true); assert.notEqual((await A.seal('Blue Kite')).hash, s.hash);
});
test('files that are kept: only what that person made, in a folder with their name', () => {
  fresh(); const a = A.create('Sam', 'admin'), theirs = new Vfs(seedTree()), mine = new Vfs(seedTree()); theirs.write('documents', 'note.txt', 'hi'); const f = theirs.mkdir('desktop', 'Trip'); theirs.write(f.id, 'plan.txt', 'go'); theirs.mkdir('desktop', 'Empty');
  localStorage.setItem(`xpu.${a.id}.disk`, JSON.stringify(theirs));
  assert.equal(A.keepFiles(mine, a.id), 2); const to = mine.childNamed('desktop', 'Sam'); assert.deepEqual(mine.children(to.id).map((n) => n.name).sort(), ['Trip', 'note.txt']); assert.equal(mine.childNamed(mine.childNamed(to.id, 'Trip').id, 'plan.txt').content, 'go'); assert.equal(A.keepFiles(mine, 'nobody'), 0);
});
test('a broken list of accounts is passed over', () => { fresh(); localStorage.setItem('xpu.accounts', '[{"id":"../x","name":"a","type":"admin"},{"id":"abcd1","name":"","type":"admin"},{"id":"abcd2","name":"Ok","type":"limited"},null]'); assert.deepEqual(accounts().map((a) => a.name), ['Ok']); localStorage.setItem('xpu.accounts', '{'); assert.deepEqual(accounts(), []); });
