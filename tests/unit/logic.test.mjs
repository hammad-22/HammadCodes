import test from 'node:test';
import assert from 'node:assert/strict';
import { Calculator } from '../../js/core/calc-engine.js';
import { parseLine, tokenize, wildcard, completionTarget } from '../../js/core/console-lang.js';
import { Mines, LEVELS } from '../../js/core/mines-engine.js';
import { Klondike, isRed } from '../../js/core/klondike.js';
import { floodFill, hexToRgb, rgbToHex } from '../../js/core/paint-engine.js';
import { track } from '../../js/core/tracks.js';
import { TRACKS } from '../../js/core/vfs-seed.js';
import { settings } from '../../js/core/settings.js';

const seeded = (n) => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 2 ** 32; };
const calc = (keys) => { const c = new Calculator(); keys.split(' ').forEach((k) => c.press(k)); return c; };

test('calculator: arithmetic', () => {
  for (const [keys, want] of [['1 + 2 =', '3'], ['. 1 + . 2 =', '0.3'], ['7 / 2 =', '3.5'], ['9 sqrt', '3'], ['4 1/x', '0.25'], ['5 +/-', '-5'], ['2 + 3 * 4 =', '20'], ['5 + = =', '15'], ['2 + 3 = = =', '11'], ['2 0 0 + 1 0 % =', '220'], ['5 - +/- =', '10'], ['5 MS C MR', '5'], ['1 2 3 Back', '12'], ['5 Back Back', '0'], ['5 + 9 sqrt + 1 =', '9'], ['8 * - 3 =', '5']]) assert.equal(calc(keys).display, want, keys);
});
test('calculator: errors clear', () => { for (const k of ['1 / 0 =', '1 +/- sqrt', '0 1/x', '0 / 0 =']) { const c = calc(k); assert.ok(c.error, k); c.press('C'); assert.equal(c.display, '0'); assert.equal(c.error, ''); } });
test('calculator: long input stays bounded', () => { const c = calc(Array(80).fill('9').join(' ')); assert.ok(c.display.length < 40); assert.ok(Number.isFinite(c.value)); });

test('console: quotes, redirection and glued commands', () => {
  assert.deepEqual(tokenize('a "b c" ""'), ['a', 'b c', '']);
  assert.deepEqual(parseLine('echo hi > "my file.txt"').redirect, { file: 'my file.txt', append: false });
  assert.equal(parseLine('echo a >> b.txt').redirect.append, true);
  assert.equal(parseLine('cd..').cmd, 'cd'); assert.deepEqual(parseLine('cd\\').args, ['\\']);
  assert.equal(parseLine('echo "a > b"').redirect, null);
  for (const bad of ['echo a >', 'echo a > b c', 'echo a > b > c']) assert.ok(parseLine(bad).error, bad);
  assert.equal(parseLine('   ').cmd, '');
});
test('console: wildcards are literal except * and ?', () => { assert.ok(wildcard('*.txt').test('a.txt')); assert.ok(!wildcard('*.txt').test('atxt')); assert.ok(wildcard('a?c').test('abc')); assert.ok(wildcard('(a)[b]+').test('(a)[b]+')); });
test('console: completion finds the fragment', () => { assert.deepEqual(completionTarget('cd My'), { start: 3, dir: '', stem: 'My' }); assert.deepEqual(completionTarget('type "My Documents\\Re'), { start: 5, dir: 'My Documents\\', stem: 'Re' }); });

test('minesweeper: the first square and its neighbours are always clear', () => {
  for (let s = 0; s < 200; s++) for (const l of Object.values(LEVELS)) { const m = new Mines(l, seeded(s)), i = (s * 37) % (l.w * l.h); m.open(i); assert.equal(m.cells[i].n, 0); assert.notEqual(m.state, 'lost'); assert.equal(m.cells.filter((c) => c.mine).length, l.mines); }
});
test('minesweeper: opening every safe square wins and flags the mines', () => { const m = new Mines(LEVELS.beginner, seeded(1)); m.open(0); m.cells.forEach((c, i) => { if (!c.mine) m.open(i); }); assert.equal(m.state, 'won'); assert.equal(m.flags, 10); assert.deepEqual(m.open(0), []); });
test('minesweeper: a mine ends the game, a flag protects', () => { const m = new Mines(LEVELS.beginner, seeded(2)); m.open(0); const k = m.cells.findIndex((c) => c.mine); m.mark(k); assert.deepEqual(m.open(k), []); m.mark(k); m.mark(k); m.open(k); assert.equal(m.state, 'lost'); assert.equal(m.mark(k), false); });
test('minesweeper: marks cycle, and question marks can be off', () => { const m = new Mines(LEVELS.beginner); m.mark(1); m.mark(1); assert.equal(m.cells[1].mark, '?'); m.mark(1); m.mark(1, false); m.mark(1, false); assert.equal(m.cells[1].mark, ''); });
test('minesweeper: a wrong flag makes chording explode', () => {
  const m = new Mines({ w: 3, h: 3, mines: 1 }, () => 0); m.cells.forEach((c) => { c.mine = false; }); m.cells[0].mine = true; m.cells.forEach((c, i) => { c.n = m.neighbors(i).filter((j) => m.cells[j].mine).length; }); m.state = 'playing';
  m.open(4); assert.deepEqual(m.chord(4), []); m.mark(1); m.chord(4); assert.equal(m.state, 'lost');
});

const deckOK = (g) => { const all = [...g.tab.flat(), ...g.stock, ...g.waste, ...g.found.flat()]; assert.equal(all.length, 52); assert.equal(new Set(all.map((c) => c.id)).size, 52); };
test('solitaire: 300 random games keep all 52 cards and legal piles, and undo rewinds', () => {
  for (let s = 0; s < 300; s++) {
    const rnd = seeded(s), g = new Klondike({ draw: s % 2 ? 3 : 1, rng: rnd }), before = JSON.stringify(g.tab);
    const refs = [['waste'], ...[0, 1, 2, 3].map((i) => ['found', i]), ...[0, 1, 2, 3, 4, 5, 6].map((i) => ['tab', i])];
    for (let k = 0; k < 120; k++) { if (rnd() < 0.3) g.deal(); else { const f = refs[Math.floor(rnd() * refs.length)], p = g.pile(f); if (p.length) g.move(f, Math.floor(rnd() * p.length), refs[Math.floor(rnd() * refs.length)]); } if (rnd() < 0.1) { const m = g.hint(); if (m && m.n >= 0) assert.ok(g.canDrop(m.from, m.n, m.to), 'a hint must be legal'); } }
    deckOK(g);
    for (const p of g.tab) { const up = p.slice(p.findIndex((c) => c.up)); if (p.length) assert.ok(p.at(-1).up); for (let i = 1; i < up.length; i++) assert.ok(up[i].r === up[i - 1].r - 1 && isRed(up[i]) !== isRed(up[i - 1])); }
    g.found.forEach((p) => p.forEach((c, i) => assert.ok(c.r === i + 1 && c.s === p[0].s)));
    assert.ok(g.score >= 0); while (g.undo()); assert.equal(JSON.stringify(g.tab), before);
  }
});
test('solitaire: only a king fills an empty column, and only an ace starts a foundation', () => { const g = new Klondike(); g.tab = [[], [{ s: 0, r: 13, up: true, id: 1 }], [{ s: 1, r: 12, up: true, id: 2 }], [{ s: 0, r: 1, up: true, id: 3 }], [], [], []]; assert.ok(!g.canDrop(['tab', 2], 0, ['tab', 0])); assert.ok(g.canDrop(['tab', 1], 0, ['tab', 0])); assert.ok(g.canDrop(['tab', 2], 0, ['tab', 1])); assert.ok(g.canDrop(['tab', 3], 0, ['found', 2])); assert.ok(!g.canDrop(['tab', 2], 0, ['found', 0])); assert.ok(!g.canDrop(['stock'], 0, ['tab', 0])); });
test('solitaire: finishing plays every remaining card', () => { const g = new Klondike(); g.stock = []; g.waste = []; g.tab = [0, 1, 2, 3].map((s) => Array.from({ length: 13 }, (_, i) => ({ s, r: 13 - i, up: true, id: s * 13 + 12 - i }))).concat([[], [], []]); assert.ok(g.canFinish); let n = 0; while (g.autoStep()) n++; assert.equal(n, 52); assert.ok(g.won); assert.ok(!g.canFinish); });

test('paint: fill stops at walls and covers odd shapes', () => {
  const w = 40, h = 30, img = { width: w, height: h, data: new Uint8ClampedArray(w * h * 4).fill(255) }, set = (x, y) => img.data.set([0, 0, 0, 255], (y * w + x) * 4);
  for (let y = 0; y < h; y++) set(20, y);
  assert.equal(floodFill(img, 3, 3, [255, 0, 0]), 20 * h); assert.equal(floodFill(img, 3, 3, [255, 0, 0]), 0);
  assert.deepEqual([...img.data.slice(30 * 4, 30 * 4 + 3)], [255, 255, 255]); assert.equal(floodFill(img, -1, 3, [0, 0, 0]), 0); assert.equal(floodFill(img, 99, 3, [0, 0, 0]), 0);
  for (let i = 0; i < 9; i++) set(25 + i, 5 + (i % 2)); assert.ok(floodFill(img, 38, 28, [0, 0, 255]) > 500);
});
test('paint: colors convert both ways', () => { for (const c of ['#000000', '#ffffff', '#0a5cff']) assert.equal(rgbToHex(...hexToRgb(c)), c); });

test('music: tracks are ordered, finite and within their length', () => { for (const { id } of TRACKS) { const t = track(id); assert.ok(t.duration > 60 && t.duration < 200); let last = 0; for (const e of t.events) { assert.ok(e.t >= last && e.t < t.duration && e.f > 20 && e.f < 12000 && e.d > 0 && e.v > 0 && e.v < 0.5); last = e.t; } } assert.equal(track('nope'), null); assert.equal(track('toString'), null); });

test('settings: bad values are refused and defaults hold without storage', () => { const v = settings.get('volume'); for (const bad of [-1, 2, NaN, 'x', null]) { settings.set('volume', bad); assert.equal(settings.get('volume'), v); } settings.set('volume', 0.3); assert.equal(settings.get('volume'), 0.3); settings.set('volume', v); });
