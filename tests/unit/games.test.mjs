import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Klondike } from '../../js/core/klondike.js';
import { FreeCell } from '../../js/core/freecell.js';
import { Spider } from '../../js/core/spider.js';

const ace = () => [[{ s: 0, r: 1, up: true, id: 0 }], [], [], [], [], [], []];
test('solitaire: Vegas charges for the deck, pays for each card and limits the passes', () => {
  for (const [draw, passes] of [[1, 1], [3, 3]]) {
    const g = new Klondike({ draw, scoring: 'vegas', bank: 10 }); assert.equal(g.score, -42);
    let redeals = 0; for (let i = 0; i < 400 && g.canDeal; i++) { const was = g.stock.length; g.deal(); if (!was) redeals++; }
    assert.equal(redeals, passes - 1); assert.equal(g.deal(), false); assert.equal(g.score, -42);
    g.tab = ace(); assert.ok(g.move(['tab', 0], 0, ['found', 0])); assert.equal(g.score, -37); g.undo(); assert.equal(g.score, -42);
  }
});
test('solitaire: standard scoring charges for extra passes, and no scoring stays at zero', () => {
  const run = (o, n) => { const g = new Klondike(o); g.score = 500; for (let k = 0; k < n; k++) { while (g.stock.length) g.deal(); g.deal(); } return g.score; };
  assert.equal(run({ draw: 1 }, 2), 300); assert.equal(run({ draw: 3 }, 2), 500); assert.equal(run({ draw: 3 }, 4), 460); assert.equal(run({ draw: 1, scoring: 'none' }, 2), 500);
});
test('solitaire: a timed game loses points while it lasts and earns a bonus for speed', () => {
  const g = new Klondike({ timed: true }); g.score = 100; for (let i = 1; i <= 30; i++) g.tick(i); assert.equal(g.score, 94);
  assert.equal(g.bonus(29), 0); assert.equal(g.bonus(100), 7000); assert.equal(g.score, 7094);
  const v = new Klondike({ timed: true, scoring: 'vegas' }); v.tick(10); assert.equal(v.bonus(100), 0); assert.equal(v.score, -52);
});
test('freecell: says why a move is refused', () => {
  const g = new FreeCell({ number: 1 }), c = (s, r) => ({ s, r, up: true, id: s * 13 + r - 1 }), full = () => [[c(0, 13)], [c(0, 12)], [c(0, 11)], [c(0, 10)]];
  g.tab = [[c(1, 6), c(2, 5), c(3, 4)], [c(2, 7)], [c(1, 13)], [c(1, 12)], [c(1, 11)], [c(1, 10)], [c(1, 9)], [c(1, 8)]]; g.cell = full();
  assert.equal(g.whyNot(['tab', 0], 0, ['tab', 1]), 'That move requires moving 3 cards. You only have enough free space to move 1 card.');
  assert.equal(g.whyNot(['tab', 0], 2, ['tab', 2]), 'That move is not allowed.'); assert.equal(g.freeCell(['tab', 0]), null); g.cell[2] = []; assert.deepEqual(g.freeCell(['tab', 0]), ['cell', 2]);
});
test('spider: a saved game comes back card for card, and damage is refused', () => {
  const g = new Spider({ suits: 2 }); g.deal(); const m = g.hint(); if (m?.n >= 0) g.move(m.from, m.n, m.to);
  const text = g.save(75), back = Spider.load(text); assert.ok(text.length < 4000); assert.equal(back.secs, 75);
  for (const k of ['tab', 'stock', 'found', 'score', 'moves', 'suits']) assert.deepEqual(back.game[k], g[k], k); assert.equal(back.game.save(75), text);
  const start = Spider.load(back.game.first).game; assert.equal(start.moves, 0); assert.equal(start.stock.length, 50);
  for (const bad of ['', 'null', '{}', '[2]', text.replace('[[', '[[999,'), text.slice(0, -4)]) assert.equal(Spider.load(bad), null, bad.slice(0, 12));
});
