import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.document ??= { addEventListener() {}, documentElement: {} };
test('every character belongs to exactly one subrange', async (t) => {
  let m; try { m = await import('../../js/apps/charmap.js'); } catch (e) { t.skip(`needs a page: ${e.message}`); return; }
  const all = m.inBlock(''), parts = m.BLOCKS.flatMap((b) => m.inBlock(b[0]));
  assert.equal(parts.length, all.length); assert.deepEqual(new Set(parts), new Set(all));
});
