import test from 'node:test';
import assert from 'node:assert/strict';
import { LAYOUTS, frames, paginate, printable, turned } from '../../js/core/photo-layouts.js';
import { PAPERS } from '../../js/core/paper.js';

test('letter paper holds the prints XP listed', () => {
  assert.deepEqual(LAYOUTS.map((l) => frames(l, 'letter').length), [1, 1, 2, 2, 4, 9, 35]);
  const wallet = frames(LAYOUTS[5], 'letter')[0]; assert.deepEqual([wallet.w, wallet.h], [2.5, 3.5]);
});
test('no frame leaves the paper or covers another, on any paper', () => {
  for (const paper of Object.keys(PAPERS)) for (const l of LAYOUTS) {
    const [W, H] = printable(paper), all = frames(l, paper); assert.ok(all.length, `${l.id} on ${paper}`);
    for (const [i, f] of all.entries()) {
      assert.ok(f.x > -1e-6 && f.y > -1e-6 && f.x + f.w < W + 1e-6 && f.y + f.h < H + 1e-6, `${l.id} on ${paper}`);
      for (const g of all.slice(i + 1)) assert.ok(f.x + f.w < g.x + 1e-6 || g.x + g.w < f.x + 1e-6 || f.y + f.h < g.y + 1e-6 || g.y + g.h < f.y + 1e-6, `${l.id} on ${paper} overlaps`);
    }
  }
});
test('pages fill in order, with repeats, and wide pictures turn in tall frames', () => {
  assert.deepEqual(paginate(['a', 'b', 'c'], 2), [['a', 'b'], ['c']]); assert.deepEqual(paginate(['a', 'b'], 3, 2), [['a', 'a', 'b'], ['b']]); assert.deepEqual(paginate([], 4), []);
  assert.equal(turned({ w: 3, h: 2 }, { w: 5, h: 7 }), true); assert.equal(turned({ w: 2, h: 3 }, { w: 5, h: 7 }), false); assert.equal(turned({ w: 2, h: 2 }, { w: 5, h: 7 }), false); assert.equal(turned({ w: 2, h: 3 }, { w: 7, h: 5 }), true);
});
