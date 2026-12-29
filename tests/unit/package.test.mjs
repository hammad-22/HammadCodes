import test from 'node:test';
import assert from 'node:assert/strict';
import { Vfs } from '../../js/core/vfs.js';
import { seedTree } from '../../js/core/vfs-seed.js';
import { FRESH, buildPackage, readPackage, readSed, writeSed } from '../../js/core/package.js';
import { zipContent } from '../../js/core/zip-files.js';
import { pack, unpack } from '../../js/core/zip.js';

const setup = () => { const vfs = new Vfs(seedTree()), a = vfs.create('documents', { name: 'go.bat', content: 'echo hi' }), b = vfs.create('documents', { name: 'notes.txt', content: 'Grüße' }), l = vfs.create('documents', { name: 'terms.txt', content: 'Be kind.' }); return { vfs, plan: { ...FRESH, title: 'My Setup', prompt: 'Go?', license: vfs.path(l.id), files: [a, b].map((n) => vfs.path(n.id)), launch: 'go.bat', finish: 'Done.' } }; };
test('a package keeps its files and what it asks', async () => {
  const { vfs, plan } = setup(), content = await buildPackage(vfs, plan), { note, entries } = await readPackage({ type: 'file', name: 'x.exe', content }); assert.deepEqual(entries.map((e) => e.path), ['go.bat', 'notes.txt']); assert.equal(new TextDecoder().decode(await unpack(entries[1])), 'Grüße'); assert.equal(note.title, 'My Setup'); assert.equal(note.license, 'Be kind.'); assert.equal(note.launch, 'go.bat'); assert.equal(note.reboot, false); assert.equal(note.files, undefined);
});
test('files that are missing, doubled or not chosen are refused', async () => {
  const { vfs, plan } = setup(), again = vfs.create('desktop', { name: 'GO.bat', content: '' }), no = (more, re) => assert.rejects(buildPackage(vfs, { ...plan, ...more }), re);
  await no({ files: [] }, /no files/); await no({ files: ['C:\\nothing.txt'] }, /cannot be found/); await no({ files: [...plan.files, vfs.path(again.id)] }, /only once/); await no({ license: 'C:\\x.txt' }, /license/); await no({ launch: 'other.exe' }, /which of the files/);
});
test('any other .exe is not a valid Win32 application', async () => { const zip = zipContent([await pack('a.txt', new Uint8Array([65]))]); for (const content of ['', 'MZ hello', 'data:application/octet-stream;base64,TVqQAAM=', zip]) await assert.rejects(readPackage({ type: 'file', name: 'game.exe', content }), /game\.exe is not a valid Win32 application/); });
test('a directive file brings every answer back', () => {
  const plan = { ...FRESH, run: true, title: 'A = B', prompt: 'Really?', license: 'C:\\l.txt', files: ['C:\\a.txt', 'C:\\b.bat'], launch: 'b.bat', post: 'a.txt', show: 'maximized', finish: 'Bye', target: 'C:\\x.exe', quiet: true, reboot: true }; assert.deepEqual(readSed(writeSed(plan)), plan); assert.deepEqual(readSed(writeSed({ ...FRESH, run: false })), { ...FRESH, run: false }); assert.throws(() => readSed('hello'), { code: 'NOTSED' });
});
