import test from 'node:test';
import assert from 'node:assert/strict';
import { Screen } from '../../js/core/ansi.js';
import { Bbs, Lander, fold, isMemory } from '../../js/core/bbs.js';
import { person, links, projects, resumeText } from '../../js/content.js';

const row = (s, y = 0) => s.lines[y].map((c) => c.ch).join('').trimEnd();
test('the screen moves, wraps, scrolls and clears as a terminal does', () => {
  const s = new Screen(10, 3); s.write('0123456789'); assert.equal(s.y, 0); s.write('ab\r\nx\r\ny'); assert.deepEqual([row(s, 0), row(s, 1), row(s, 2)], ['ab', 'x', 'y']); assert.equal(s.text(), '0123456789\nab\nx\ny');
  s.write('\x1b[2;4Hz\x1b[1K'); assert.equal(row(s, 1), ''); s.write('\x1b[H\x1b[0J'); assert.equal(row(s), ''); s.write('abc\b\bX'); assert.equal(row(s), 'aXc'); s.write('\x07'); assert.equal(s.bell, true);
});
test('colors, and codes that arrive in pieces', () => {
  const s = new Screen(20, 2); s.write('\x1b[1;3'); s.write('1mred\x1b['); s.write('0m ok'); assert.deepEqual(Screen.runs(s.lines[0]), [{ text: 'red', fg: 9, bg: 0 }, { text: ' ok', fg: 7, bg: 0 }]); s.plain = true; s.write('\r\x1b[1mq'); assert.match(row(s), /\[1mq/);
});
const board = (cols = 80) => { let m = { calls: 0, name: '', posts: [], best: null }; const box = { get: () => m, set: (v) => { m = v; assert.ok(isMemory(v)); } }, s = new Screen(cols, 24), b = new Bbs({ cols, site: { person, links, projects, resume: resumeText() }, box, now: () => 0, when: () => 'today' }); s.write(b.connect()); return { b, s, box, type: (t) => { s.write(b.input(t)); return s.text(); } }; };
test('the board: every menu item leads somewhere and back, on a wide and a narrow screen', () => {
  for (const cols of [80, 40]) for (const k of 'ARPLMDT') { const { b, s, type } = board(cols); type('Zed\r '); assert.match(row(s, 0), /MAIN MENU/); s.history = []; type(k); assert.doesNotMatch(row(s, 0), /MAIN MENU/, k); if (k === 'D') { type(' '); type('q\r'); } else for (let i = 0; i < 40 && !/MAIN MENU/.test(row(s, 0)); i++) type(k === 'P' ? 'q' : ' '); assert.match(row(s, 0), /MAIN MENU/, k); assert.equal(b.closed, false); }
  const { b, s, box, type } = board(); type('Zed\r W'); type('hello\x1b[A there\b\b\b\b\bx\r'); assert.equal(box.get().posts[0].text, 'hello x'); assert.equal(box.get().posts[0].who, 'Zed'); type(' M'); assert.match(s.text(), /Zed, today\nhello x/); type(' G'); assert.ok(b.closed); assert.match(s.text(), /NO CARRIER/); assert.equal(b.input('x'), '');
});
test('the lander can be brought down softly, and falls when the fuel is gone', () => {
  let found = false; const go = (g, n) => { if (found || n > 14) return; for (const b of [30, 20, 10, 5, 0]) { const c = Object.assign(new Lander(), g); c.burn(b); if (c.over ? c.over === 'good' || c.over === 'perfect' : c.speed > 0 && c.height > 0) { if (c.over) { found = true; return; } go(c, n + 1); } if (found) return; } }; go(new Lander(), 0); assert.ok(found);
  const g = new Lander(); while (!g.over) g.burn(0); assert.equal(g.over, 'crash'); assert.equal(g.score, 0); assert.ok(fold('a bb ccc dddddddddd', 5).every((l) => l.length <= 5));
});
