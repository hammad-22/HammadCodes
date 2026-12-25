import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { modules, tags } from '../../tools/preload.mjs';

test('index.html asks for every module up front, and only those', async () => {
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const list = await modules();
  assert.ok(list.length > 80);
  assert.ok(html.includes(tags(list)), 'run: npm run preload');
  assert.equal(html.match(/rel="modulepreload"/g).length, list.length);
});
