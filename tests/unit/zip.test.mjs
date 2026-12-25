import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crc32, listZip, pack, ratio, readZip, safePath, unpack, writeZip } from '../../js/core/zip.js';

const b = (t) => new TextEncoder().encode(t), t = (x) => new TextDecoder().decode(x), when = new Date(2003, 4, 6, 7, 8, 10).getTime();
const sample = async () => [await pack('Notes', null, when), await pack('Notes/résumé.txt', b('hello '.repeat(200)), when), await pack('a.bin', Uint8Array.from([1, 2, 3]), when), await pack('empty.txt', new Uint8Array(), when)];

test('zip: the checksum is the standard one', () => assert.equal(crc32(b('123456789')), 0xcbf43926));
test('zip: files come back the same, with their dates', async () => {
  const back = readZip(writeZip(await sample()));
  assert.deepEqual(back.map((e) => e.path), ['Notes/', 'Notes/résumé.txt', 'a.bin', 'empty.txt']);
  assert.equal(t(await unpack(back[1])), 'hello '.repeat(200)); assert.deepEqual([...(await unpack(back[2]))], [1, 2, 3]); assert.equal((await unpack(back[3])).length, 0);
  assert.equal(back[1].modified, when); assert.ok(ratio(back[1]) > 90); assert.deepEqual(readZip(writeZip([])), []);
});
test('zip: other programs agree with ours', async (c) => {
  const dir = mkdtempSync(join(tmpdir(), 'zip-')), ours = join(dir, 'ours.zip'), theirs = join(dir, 'theirs.zip'); writeFileSync(ours, writeZip(await sample()));
  let out; try { out = execFileSync('python3', ['-I', '-c', 'import sys,zipfile\nz=zipfile.ZipFile(sys.argv[1])\nassert z.testzip() is None\nprint("|".join(z.namelist()).encode("utf-8").hex())\nw=zipfile.ZipFile(sys.argv[2],"w",zipfile.ZIP_DEFLATED)\nw.writestr("x/y.txt","deep "*99)\nw.close()', ours, theirs]).toString().trim(); } catch (e) { if (e.code === 'ENOENT') { c.skip('no python3'); return; } throw e; }
  assert.equal(Buffer.from(out, 'hex').toString(), 'Notes/|Notes/résumé.txt|a.bin|empty.txt');
  const [e] = readZip(new Uint8Array(readFileSync(theirs))); assert.equal(e.path, 'x/y.txt'); assert.equal(t(await unpack(e)), 'deep '.repeat(99));
});
test('zip: folders are listed first, implied ones too', async () => {
  const list = [await pack('z.txt', b('z')), await pack('deep/er/a.txt', b('a'))];
  assert.deepEqual(listZip(list).map((x) => [x.name, x.dir]), [['deep', true], ['z.txt', false]]);
  assert.deepEqual(listZip(list, 'deep/').map((x) => x.name), ['er']); assert.deepEqual(listZip(list, 'deep/er/').map((x) => x.name), ['a.txt']);
});
test('zip: paths cannot climb out', () => {
  assert.equal(safePath('../../x'), null); assert.equal(safePath('a/../../x'), null); assert.equal(safePath('C:\\x'), null); assert.equal(safePath('/a\\b//c'), 'a/b/c');
});
test('zip: damaged files and false sizes are refused, and never hang', async () => {
  const good = writeZip(await sample());
  for (const bad of [new Uint8Array(), b('not a zip at all, only some text'), good.slice(0, 60)]) assert.throws(() => readZip(bad), { name: 'ZipError' });
  const e = readZip(good)[1]; await assert.rejects(unpack({ ...e, size: 10 }), { name: 'ZipError' }); await assert.rejects(unpack({ ...e, crc: 1 }), { name: 'ZipError' }); await assert.rejects(unpack({ ...e, locked: true }), /password/); await assert.rejects(unpack({ ...e, size: 9e9 }), /too large/);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 300; i++) { const x = good.slice(); for (let k = 0; k < 4; k++) x[Math.floor(rnd() * x.length)] = Math.floor(rnd() * 256); try { for (const y of readZip(x)) await unpack(y); } catch (err) { assert.equal(err.name, 'ZipError'); } }
});
