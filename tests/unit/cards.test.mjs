import test from 'node:test';
import assert from 'node:assert/strict';
import { FreeCell, numberedDeal } from '../../js/core/freecell.js';
import { Spider } from '../../js/core/spider.js';

const rngOf = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const show = (c) => 'A23456789TJQK'[c.r - 1] + 'SHCD'[c.s];
const state = (g) => JSON.stringify([g.tab, g.cell, g.found, g.stock]);
const ids = (g) => [...g.tab, ...(g.cell || []), ...g.found, g.stock || []].flat().map((c) => c.id).sort((a, b) => a - b);
function randomPlay(g, piles, rnd, steps) {
  for (let i = 0; i < steps && !g.won; i++) {
    const legal = []; for (const f of piles) for (let n = 0; n < (g.pile(f)?.length || 0); n++) for (const to of piles) if (g.canDrop(f, n, to)) legal.push([f, n, to]);
    if (g.canDeal && rnd() < 0.05) legal.length = 0;
    const before = state(g);
    if (!legal.length) { if (!g.deal?.()) break; } else assert.ok(g.move(...legal[Math.floor(rnd() * legal.length)]));
    if (rnd() < 0.2) { const after = state(g); assert.notEqual(before, after); g.undo(); assert.equal(state(g), before); }
  }
}
test('FreeCell game 1 deals the published layout', () => { const d = numberedDeal(1).map(show); assert.deepEqual(d.slice(0, 8), ['JD', '2D', '9H', 'JC', '5D', '7H', '7C', '5H']); assert.equal(new Set(d).size, 52); });
test('FreeCell: 100 random games keep every card, and undo rewinds', () => { const piles = [0, 1, 2, 3].flatMap((i) => [['cell', i], ['found', i]]).concat([0, 1, 2, 3, 4, 5, 6, 7].map((i) => ['tab', i])); for (let s = 1; s <= 100; s++) { const g = new FreeCell({ number: s * 37 }); randomPlay(g, piles, rngOf(s), 80); assert.deepEqual(ids(g), Array.from({ length: 52 }, (_, i) => i)); } });
test('FreeCell: long moves need free cells or empty columns', () => {
  const g = new FreeCell({ number: 1 }), run = [[0, 9], [1, 8], [0, 7]].map(([s, r]) => ({ s, r, up: true, id: s * 13 + r - 1 })); const block = (r) => [{ s: 2, r, up: true, id: 100 + r }];
  g.tab = [run, [{ s: 1, r: 10, up: true, id: 22 }], block(1), block(2), block(3), block(4), block(5), block(6)]; g.cell = [block(11), block(12), [], block(13)];
  assert.equal(g.reach(), 2); assert.ok(!g.canDrop(['tab', 0], 0, ['tab', 1])); g.cell[0] = []; assert.ok(g.canDrop(['tab', 0], 0, ['tab', 1])); g.cell[0] = block(11); g.tab[7] = []; assert.equal(g.reach(['tab', 1]), 4); assert.equal(g.reach(['tab', 7]), 2);
});
test('FreeCell: a finished layout plays itself out', () => { const g = new FreeCell({ number: 5 }); g.tab = [0, 1, 2, 3].map((s) => Array.from({ length: 13 }, (_, i) => ({ s, r: 13 - i, up: true, id: s * 13 + 12 - i }))).concat([[], [], [], []]); assert.ok(g.canFinish); let n = 0; while (g.autoStep()) n++; assert.ok(n > 0 && g.won); });
test('Spider: 54 cards on the table, 50 in the stock, the right suits', () => { for (const suits of [1, 2, 4]) { const g = new Spider({ suits }); assert.deepEqual(g.tab.map((p) => p.length), [6, 6, 6, 6, 5, 5, 5, 5, 5, 5]); assert.equal(g.stock.length, 50); assert.equal(new Set([...g.tab.flat(), ...g.stock].map((c) => c.s)).size, suits); } });
test('Spider: 60 random games keep every card, and undo rewinds', () => { const piles = Array.from({ length: 10 }, (_, i) => ['tab', i]); for (let s = 1; s <= 60; s++) { const g = new Spider({ suits: [1, 2, 4][s % 3], rng: rngOf(s) }); const score = JSON.stringify(ids(g)); randomPlay(g, piles, rngOf(s + 99), 120); assert.equal(JSON.stringify(ids(g)), score); } });
test('Spider: a full run leaves the table, and an empty column stops a deal', () => {
  const g = new Spider(), card = (r, id, up = true) => ({ s: 0, r, up, id }); g.tab = Array.from({ length: 10 }, (_, i) => [card(5, 50 + i)]); g.tab[0] = [card(3, 90, false), ...Array.from({ length: 12 }, (_, i) => card(13 - i, i))]; g.tab[1] = [card(1, 12)];
  assert.ok(g.move(['tab', 1], 0, ['tab', 0])); assert.equal(g.found[0].length, 13); assert.equal(g.score, 599); assert.deepEqual(g.tab[0].map((c) => c.up), [true]); assert.equal(g.deal(), false); g.tab[1] = [card(2, 13)]; assert.ok(g.deal()); assert.equal(g.stock.length, 40);
});
test('Spider: hints are always legal', () => { for (let s = 1; s < 60; s++) { const g = new Spider({ suits: [1, 2, 4][s % 3], rng: rngOf(s) }); for (let i = 0; i < 60; i++) { const h = g.hint(); if (!h) break; if (h.n < 0) assert.ok(g.deal()); else assert.ok(g.move(h.from, h.n, h.to)); } } });
