import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { plan, tags } from '../../tools/preload.mjs';
import { catalog, fingerprint, LIST } from '../../tools/version.mjs';
import { VERSION } from '../../js/core/version.js';

test('index.html asks for every module up front, and only those', async () => {
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const list = await plan();
  assert.ok(list.first.length < 45 && list.later.length > 60, 'the sign-in screen must not wait for the programs');
  assert.ok(html.includes(tags(list)), 'run: npm run preload');
  assert.equal(html.match(/rel="modulepreload"/g).length, list.first.length + list.later.length);
});
test('what a slow connection must fetch stays small', async () => {
  const { first, later, opened } = await plan(), weigh = async (list) => (await Promise.all(list.map(async (f) => gzipSync(await readFile(new URL(`../../${f}`, import.meta.url))).length))).reduce((a, b) => a + b, 0);
  const before = await weigh(first), rest = await weigh(later), last = await weigh(opened);
  assert.ok(before < 121_000, `${before} bytes before the sign-in screen`); assert.ok(before + rest < 600_000, `${before + rest} bytes before the desktop`); assert.ok(before + rest + last < 1_200_000, `${before + rest + last} bytes in all`); console.log(`${before} bytes, then ${rest}, then ${last}`);
});
test('the list of fingerprints belongs to these files', async () => { assert.equal(await readFile(new URL(`../../${LIST}`, import.meta.url), 'utf8'), await catalog(), 'run: npm run preload'); });
test('the version stamp belongs to these files', async () => { assert.equal(VERSION, await fingerprint(), 'run: npm run preload'); });
