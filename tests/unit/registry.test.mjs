import test from 'node:test';
import assert from 'node:assert/strict';
import { settings } from '../../js/core/settings.js';
import { filed, typeOf, show, edit, parse, regFile } from '../../js/core/regkeys.js';
import { pack, unpack, countFiles } from '../../js/core/transfer.js';
import { seedTree } from '../../js/core/vfs-seed.js';

test('every setting has exactly one place in the registry', () => {
  const all = [...filed(settings.keys()).values()].flat();
  assert.deepEqual([...all].sort(), settings.keys().sort());
});
test('every setting survives being shown for editing and read back', () => {
  for (const k of settings.keys()) { const v = settings.get(k); assert.deepEqual(parse(edit(v), v), v, k); assert.ok(settings.accepts(k, v), k); }
});
test('values read like the real thing', () => {
  assert.equal(show(true), '0x00000001 (1)'); assert.equal(show(10), '0x0000000a (10)'); assert.equal(typeOf('x'), 'REG_SZ'); assert.equal(typeOf(['a', 'b']), 'REG_MULTI_SZ'); assert.equal(typeOf(0.5), 'REG_SZ');
  assert.throws(() => parse('2', true), /1 for on/); assert.throws(() => parse('', 4), /number/); assert.throws(() => parse('{', {}), /brackets/);
  assert.equal(regFile([['HKEY_X\\Y', [['on', true], ['path', 'C:\\a "b"']]]]), 'Windows Registry Editor Version 5.00\r\n\r\n[HKEY_X\\Y]\r\n"on"=dword:00000001\r\n"path"="C:\\\\a \\"b\\""\r\n');
});
test('a transfer file comes back as it was, and other files are refused', () => {
  const disk = seedTree(), got = unpack(pack(disk, { volume: 0.4 }, 5));
  assert.deepEqual(got.disk, JSON.parse(JSON.stringify(disk))); assert.equal(got.settings.volume, 0.4); assert.equal(got.at, 5); assert.ok(countFiles(got.disk) > 3);
  for (const bad of ['', '{}', '[]', 'null', 'hello', pack(null, null), pack({ nodes: 3 }, null), pack(null, []), JSON.stringify({ kind: 'windows-xp-transfer', at: 1, version: 2 })]) assert.throws(() => unpack(bad), /transfer file/);
});
