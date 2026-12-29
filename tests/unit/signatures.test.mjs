import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { scan, systemFiles, verify } from '../../js/core/signatures.js';
const root = new URL('../../', import.meta.url), reply = (data) => ({ ok: true, headers: new Headers(), arrayBuffer: async () => data }), disk = async (p) => { const b = await readFile(new URL(p, root)); return reply(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };

test('every file of the site matches its fingerprint, and the lists leave themselves out', async () => {
  const files = systemFiles(), told = []; assert.ok(files.length > 300 && files.every((f) => !/catalog|version\.js|index\.html/.test(f.path)), String(files.length));
  const r = await scan(files, { get: disk, step: (x, n, all) => told.push([n, all]) }); assert.equal(r.length, files.length); assert.deepEqual(r.filter((f) => f.state !== 'signed'), []); assert.deepEqual(told.at(-1), [files.length, files.length]);
});
test('a changed file, a missing one and a lost connection are told apart from a good one', async () => {
  const [f] = systemFiles(); assert.equal((await verify(f, { get: async () => reply(new TextEncoder().encode('other').buffer) })).state, 'unsigned'); assert.equal((await verify(f, { get: async () => ({ ok: false }) })).state, 'unscanned'); assert.equal((await verify(f, { get: async () => { throw new Error('offline'); } })).state, 'unscanned');
});
test('a check can be stopped', async () => { let n = 0; const r = await scan(systemFiles(), { get: disk, stopped: () => n >= 9, step: () => { n++; } }); assert.ok(r.length >= 9 && r.length < 20); });
