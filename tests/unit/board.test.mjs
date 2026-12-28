import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_PAGES, Meeting, W, apply, boxOf, hits, inWords, isItem, itemAt, kept, newBoard, readBoard, shifted, writeBoard } from '../../js/core/board.js';

const item = (id, k = 'rect', p = [10, 10, 110, 60], more = {}) => ({ id, k, c: '#cc0000', w: 2, p, ...more });
const run = (b, ...ops) => { const undo = []; for (const o of ops) { const r = apply(b, o); assert.ok(r, JSON.stringify(o)); b = r.board; undo.unshift(...r.back); } return [b, undo]; };

test('every change can be undone exactly', () => {
  const start = newBoard(), page = start.pages[0].id, [full] = run(start, { op: 'put', page, items: [item('a'), item('b'), item('c')] }), before = JSON.stringify(full);
  for (const ops of [[{ op: 'del', page, ids: ['a', 'c'] }], [{ op: 'put', page, items: [item('b', 'fill'), item('d')] }], [{ op: 'page', page: 'p2', at: 0 }, { op: 'put', page: 'p2', items: [item('z')] }, { op: 'unpage', page }]]) {
    const [now, undo] = run(full, ...ops); assert.notEqual(JSON.stringify(now), before); assert.equal(JSON.stringify(run(now, ...undo)[0]), before);
  }
  assert.equal(JSON.stringify(full), before);
});
test('changes that make no sense are passed over', () => {
  const b = newBoard(), page = b.pages[0].id;
  for (const o of [null, {}, { op: 'put', page: 'nowhere', items: [item('a')] }, { op: 'put', page, items: [] }, { op: 'put', page, items: [{ ...item('a'), c: 'red' }] }, { op: 'put', page, items: [{ ...item('a'), p: [1, 2, NaN, 4] }] }, { op: 'del', page, ids: ['x'] }, { op: 'unpage', page }, { op: 'page', page }, { op: 'toString', page }]) assert.equal(apply(b, o), null);
  let many = b; for (let i = 1; i < MAX_PAGES; i++) many = apply(many, { op: 'page', page: `p${i}` }).board; assert.equal(apply(many, { op: 'page', page: 'more' }), null);
});
test('a saved board reads back, and a damaged one does not', () => {
  const [b] = run(newBoard(), { op: 'page', page: 'two', items: [item('t', 'text', [5, 5, 200], { t: 'Hi' }), item('i', 'pen', [1, 1, 0.5, 9, 9, 0.5])] });
  assert.deepEqual(readBoard(writeBoard(b)), b); for (const bad of ['', '{}', '[]', writeBoard(b).replace('#cc0000', 'x'), writeBoard({ pages: [] }), writeBoard({ pages: [b.pages[0], b.pages[0]] })]) assert.equal(readBoard(bad), null);
  assert.equal(isItem(item('t', 'text', [5, 5, 200], { t: '' })), false);
});
test('shapes are hit where they are drawn', () => {
  const at = (k, x, y) => hits(item('a', k, [100, 100, 200, 200]), x, y, 4);
  assert.deepEqual(['line', 'rect', 'fill', 'oval', 'disc'].map((k) => at(k, 150, 150)), [true, false, true, false, true]); assert.deepEqual(['line', 'rect', 'fill', 'oval', 'disc'].map((k) => at(k, 100, 150)), [false, true, true, true, true]);
  assert.equal(at('disc', 102, 102), false); assert.equal(at('fill', 102, 102), true); assert.equal(at('line', 150, 170), false);
  assert.equal(itemAt([item('low', 'fill'), item('top', 'fill')], 50, 30, 2).id, 'top'); assert.equal(itemAt([item('low', 'fill')], 400, 300, 2), null);
});
test('things move, but never quite off the board', () => {
  assert.deepEqual(shifted(item('t', 'text', [5, 5, 200], { t: 'Hi' }), 10, 20).p, [15, 25, 200]); assert.deepEqual(shifted(item('i', 'pen', [1, 1, 0.5]), 2, 3).p, [3, 4, 0.5]);
  const box = boxOf(item('a', 'fill', [10, 10, 110, 60])); assert.deepEqual(kept(box, 5, 5), [5, 5]); assert.deepEqual(kept(box, 9999, -9999), [W - 30, -40]);
});
test('a page is told in words', () => { assert.equal(inWords([]), 'Empty'); assert.equal(inWords([item('a'), item('t', 'text', [5, 5, 200], { t: 'Buy\nfilm' })]), '1 drawing. Text: Buy film'); });

/** Several lines in one room, each hearing the others. */
function room() { const all = new Set(); return class { constructor() { all.add(this); } postMessage(m) { for (const o of all) if (o !== this) o.onmessage?.({ data: structuredClone(m) }); } close() { all.delete(this); } }; }
test('a second board takes over the first one, and then each change goes both ways', () => {
  const Channel = room(), log = [], make = (name, board) => { const at = { board }; at.m = new Meeting({ op: (o) => { at.board = apply(at.board, o)?.board || at.board; }, board: (b, lock) => { at.board = b; log.push([name, 'board', lock]); }, people: (n) => log.push([name, n]), pointer: (id, p) => log.push([name, p && p.x]), lock: (by) => log.push([name, 'lock', by !== null]) }, { board: () => ({ pages: at.board.pages, lock: false }), Channel }); return at; };
  const [full] = run(newBoard(), { op: 'page', page: 'two', items: [item('a')] }), a = make('a', full); a.m.joined = true; const b = make('b', newBoard()); assert.deepEqual(b.board, full); assert.ok(b.m.joined);
  const o = { op: 'put', page: 'two', items: [item('b', 'oval')] }; b.board = apply(b.board, o).board; b.m.send(o); assert.deepEqual(a.board, b.board);
  a.m.send({ op: 'point', page: 'two', x: 7, y: 8 }); a.m.send({ op: 'lock', lock: true }); b.m.end(); a.m.end();
  assert.deepEqual(log, [['a', 1], ['b', 1], ['b', 'board', null], ['b', 7], ['b', 'lock', true], ['a', 0], ['a', null]]);
});
