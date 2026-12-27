import test from 'node:test';
import assert from 'node:assert/strict';
import { blankNote, bounds, caught, isStroke, moved, readNote, rub, scaled, thin, touches, wrapLines, writeNote } from '../../js/core/ink.js';

const line = (x0, y0, x1, y1, w = 2) => ({ c: '#000000', w, p: [x0, y0, 0.5, x1, y1, 0.5] });
test('a note survives being saved, and a damaged one is refused', () => {
  const n = blankNote('graph', 5); n.title = 'List'; n.pages[0].strokes.push(line(1, 2, 3, 4)); n.pages[0].texts.push({ x: 1, y: 2, w: 100, t: 'Hi', c: '#000000' }); assert.deepEqual(readNote(writeNote(n)), n);
  for (const bad of ['', '{}', 'null', writeNote({ ...n, paper: 'toString' }), writeNote({ ...n, pages: [] }), writeNote({ ...n, pages: [{ strokes: [{ c: 'red', w: 2, p: [1, 2, 0.5] }], texts: [] }] }), writeNote({ ...n, pages: [{ strokes: [], texts: [{ x: 1, y: 1, w: 9999, t: '', c: '#000000' }] }] })]) assert.equal(readNote(bad), null, bad);
  assert.ok(!isStroke({ c: '#000000', w: 2, p: [1, 2] })); assert.ok(!isStroke({ c: '#000000', w: 2, p: [1, null, 0.5] }));
});
test('thinning drops points a straight line does not need and keeps corners', () => {
  const p = []; for (let i = 0; i <= 50; i++) p.push(i, 0, 0.5); for (let i = 1; i <= 50; i++) p.push(50, i, 0.5); assert.deepEqual(thin(p), [0, 0, 0.5, 50, 0, 0.5, 50, 50, 0.5]); assert.deepEqual(thin([1.234, 2, 0.5]), [1.2, 2, 0.5]);
  const loop = []; for (let i = 0; i <= 40; i++) loop.push(Math.cos(i / 40 * 2 * Math.PI) * 30, Math.sin(i / 40 * 2 * Math.PI) * 30, 0.5); assert.ok(thin(loop).length > 30, 'a closed loop keeps its shape');
});
test('the eraser cuts a line in two, or takes all of it', () => {
  const all = [line(0, 0, 100, 0), line(0, 50, 100, 50)], cut = rub(all, 50, 0, 10, false); assert.equal(cut.length, 3); assert.equal(cut[2], all[1]); assert.ok(cut[0].p.at(-3) <= 40 && cut[0].p.at(-3) > 34); assert.ok(cut[1].p[0] >= 60 && cut[1].p[0] < 66);
  assert.deepEqual(rub(all, 50, 0, 10, true), [all[1]]); assert.equal(rub(all, 50, 25, 10, true), all); assert.ok(touches(all[0], 50, 5, 5)); assert.ok(!touches(all[0], 50, 9, 5));
});
test('a loop catches what is mostly inside it, and ink moves and grows', () => {
  const a = line(10, 10, 20, 20), b = line(10, 10, 200, 10); assert.deepEqual(caught([a, b], [[0, 0], [50, 0], [50, 50], [0, 50]]), [a]); assert.deepEqual(caught([a], [[0, 0], [1, 1]]), []);
  assert.deepEqual(moved(a, 5, -5).p, [15, 5, 0.5, 25, 15, 0.5]); assert.deepEqual(scaled(a, 10, 10, 2), { ...a, w: 4, p: [10, 10, 0.5, 30, 30, 0.5] }); assert.deepEqual(bounds([a]), { x: 9, y: 9, w: 12, h: 12 }); assert.equal(bounds([]), null);
});
test('text wraps at words, and inside a word that is too long', () => { const x = { measureText: (t) => ({ width: t.length }) }; assert.deepEqual(wrapLines(x, 'one two three\n\nabcdefghijkl', 8).map((l) => l.trimEnd()), ['one two', 'three', '', 'abcdefgh', 'ijkl']); });
