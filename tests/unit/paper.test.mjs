import test from 'node:test';
import assert from 'node:assert/strict';
import { PAGE, isPage, sheetOf, tooWide, codes, pageRule } from '../../js/core/paper.js';

test('paper: sizes, turning and margins that leave no room', () => {
  assert.deepEqual(sheetOf(PAGE), [8.5, 11]); assert.deepEqual(sheetOf({ ...PAGE, landscape: true }), [11, 8.5]);
  assert.equal(isPage(PAGE), true); assert.equal(tooWide({ ...PAGE, left: 4, right: 4 }), true); assert.equal(isPage({ ...PAGE, left: 4, right: 4 }), false); assert.equal(isPage({ ...PAGE, top: NaN }), false); assert.equal(isPage({ ...PAGE, paper: 'constructor' }), false);
});
test('paper: header codes, and text that cannot break out of the rule', () => {
  const now = new Date(2026, 0, 2, 15, 4); assert.deepEqual(codes('&f - Page &p && &x', { file: 'a.txt', now }), ['a.txt', ' - Page ', { page: true }, ' ', '&', ' ', '&', 'x']);
  const r = pageRule({ ...PAGE, header: '&f', footer: '' }, { file: 'x"; } body { color: red } </style>\\' }); assert.match(r, /@top-center \{ content: "x\\"; \} body \{ color: red \}  \/style>\\\\";/); assert.doesNotMatch(r, /bottom-center/); assert.match(r, /size: 8\.5in 11in; margin: 1in 0\.75in 1in 0\.75in/);
});
