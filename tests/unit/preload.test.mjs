import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { plan, tags } from '../../tools/preload.mjs';

test('index.html asks for every module up front, and only those', async () => {
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const list = await plan();
  assert.ok(list.first.length < 70 && list.later.length > 60, 'the sign-in screen must not wait for the programs');
  assert.ok(html.includes(tags(list)), 'run: npm run preload');
  assert.equal(html.match(/rel="modulepreload"/g).length, list.first.length + list.later.length);
});
