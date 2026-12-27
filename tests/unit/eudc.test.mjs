import test from 'node:test';
import assert from 'node:assert/strict';
import { blank, boxes, buildFont, isChars, pack, unpack, SIZE } from '../../js/core/eudc.js';
const draw = (fn) => { const g = blank(); for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (fn(x, y)) g[y * SIZE + x] = 1; return g; };
test('a drawn character packs small and comes back the same', () => { const g = draw((x, y) => (x * 7 + y * 3) % 5 === 0), t = pack(g); assert.ok(t.length < 450); assert.deepEqual(unpack(t), g); assert.ok(isChars({ E000: t, E05F: t })); assert.ok(!isChars({ E060: t })); assert.ok(!isChars({ E000: 'abc' })); assert.ok(!isChars([])); });
test('filled cells become few rectangles that cover exactly them', () => {
  assert.deepEqual(boxes(draw((x, y) => x >= 5 && x < 15 && y >= 2 && y < 40)), [[5, 2, 10, 38]]);
  const g = draw((x, y) => (x - 25) ** 2 + (y - 25) ** 2 < 300), back = blank(); for (const [x, y, w, h] of boxes(g)) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { assert.equal(back[j * SIZE + i], 0); back[j * SIZE + i] = 1; } assert.deepEqual(back, g);
});
test('the font has the tables a browser asks for, in order, with a right checksum', () => {
  const f = buildFont({ E000: pack(draw((x, y) => x === y)), E002: pack(draw(() => true)) }), v = new DataView(f.buffer), n = v.getUint16(4), tags = Array.from({ length: n }, (_, i) => String.fromCharCode(...f.subarray(12 + i * 16, 16 + i * 16)));
  assert.deepEqual(tags, ['OS/2', 'cmap', 'glyf', 'head', 'hhea', 'hmtx', 'loca', 'maxp', 'name', 'post']); let s = 0; for (let i = 0; i < f.length; i += 4) s = (s + v.getUint32(i)) >>> 0; assert.equal(s, 0xb1b0afba);
  const len = (t) => v.getUint32(12 + tags.indexOf(t) * 16 + 12); assert.equal(len('OS/2'), 96); assert.equal(len('head'), 54); assert.equal(len('hhea'), 36); assert.equal(len('maxp'), 32); assert.equal(len('post'), 32); assert.equal(len('hmtx'), 12); assert.equal(len('loca'), 16);
});
