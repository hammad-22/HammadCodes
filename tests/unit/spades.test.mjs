import test from 'node:test';
import assert from 'node:assert/strict';
import { Spades, scoreSide } from '../../js/core/spades.js';

const seeded = (n) => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 2 ** 32; };
const card = (s, r) => ({ s, r, id: s * 13 + r - 1 });

test('scoring: made, set, extra tricks, nil and the ten bag penalty', () => {
  assert.deepEqual(scoreSide([3, 2], [4, 2]), { points: 51, bags: 1 });
  assert.deepEqual(scoreSide([4, 3], [3, 3]), { points: -70, bags: 0 });
  assert.deepEqual(scoreSide([0, 4], [0, 4]), { points: 140, bags: 0 });
  assert.deepEqual(scoreSide([0, 4], [1, 4]), { points: -59, bags: 1 });
  assert.deepEqual(scoreSide([2, 2], [3, 3], 8), { points: 42 - 100, bags: 2 });
});
test('must follow suit, spades trump, and spades cannot be led before they are broken', () => {
  const g = new Spades({ rng: seeded(1) }); g.phase = 'play'; g.turn = 0; g.bids = [1, 1, 1, 1];
  g.hands = [[card(0, 1), card(1, 5)], [card(1, 9), card(0, 2)], [card(0, 3), card(2, 4)], [card(1, 1), card(3, 4)]];
  assert.deepEqual(g.legal().map((c) => c.id), [card(1, 5).id]); assert.equal(g.play(card(0, 1).id), false); assert.ok(g.play(card(1, 5).id));
  assert.equal(g.play(card(0, 2).id), false); assert.ok(g.play(card(1, 9).id)); assert.equal(g.broken, false); assert.ok(g.play(card(0, 3).id)); assert.equal(g.broken, true); assert.ok(g.play(card(1, 1).id));
  assert.equal(g.winner, 2); assert.equal(g.collect(), 2); assert.equal(g.turn, 2); assert.equal(g.legal().length, 1);
});
const finish = (g, random = null) => {
  for (let n = 0; g.phase !== 'over' && n < 20000; n++) {
    if (g.phase === 'bid') assert.ok(g.bid(random && g.turn % 2 ? Math.min(4, g.chooseBid()) : g.chooseBid()));
    else if (g.phase === 'trick') g.collect(); else if (g.phase === 'scored') g.next();
    else { const l = g.legal(); assert.ok(l.length); assert.ok(g.play(random && g.turn % 2 ? l[Math.floor(random() * l.length)].id : g.choosePlay())); }
  }
  return g;
};
test('whole games end, every trick is counted and the scores add up', () => {
  for (let i = 1; i <= 30; i++) { const g = finish(new Spades({ rng: seeded(i) })); assert.equal(g.phase, 'over'); assert.equal(g.tricks.reduce((a, b) => a + b), 13); for (const k of [0, 1]) assert.equal(g.history.reduce((a, r) => a + r[k], 0), g.scores[k]); }
});
test('the computer bids close to what it takes and beats players who pick at random', () => {
  let won = 0, made = 0, hands = 0;
  for (let i = 1; i <= 60; i++) { const g = finish(new Spades({ rng: seeded(i * 7) }), seeded(i)); won += g.leader === 0; }
  for (let i = 1; i <= 40; i++) { const g = finish(new Spades({ rng: seeded(i * 13) })); for (const r of g.history) for (const v of r) { hands++; made += v > 0; } }
  assert.ok(won >= 54, `won ${won} of 60`); assert.ok(made / hands > 0.62, `made ${made} of ${hands}`);
});
