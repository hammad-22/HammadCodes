import test from 'node:test';
import assert from 'node:assert/strict';
import { visit, prune, byDay, recentAddresses, isVisit, isFavorite, MAX_VISITS } from '../../js/core/web-log.js';
import { normalizeUrl, HOME, BLANK } from '../../js/core/web-address.js';

const at = (d, h = 12) => new Date(2026, 5, d, h).getTime();
test('history: a page appears once a day, newest first, and old days fall off', () => {
  let l = visit([], 'https://a.com/', 'A', 20, at(10)); l = visit(l, 'https://b.com/', 'B', 20, at(10, 13)); l = visit(l, 'https://a.com/', 'A', 20, at(10, 14));
  assert.deepEqual(l.map((v) => v.title), ['A', 'B']); l = visit(l, 'https://a.com/', 'A', 20, at(11)); assert.equal(l.length, 3);
  assert.equal(prune(l, 0, at(11, 23)).length, 1); assert.equal(prune(l, 1, at(11, 23)).length, 3); assert.equal(visit(l, 'https://c.com/', 'C', 2, at(30)).length, 1);
  for (let i = 0; i < MAX_VISITS + 20; i++) l = visit(l, `https://x.com/${i}`, 'x', 20, at(12)); assert.equal(l.length, MAX_VISITS); assert.ok(l.every(isVisit));
});
test('history: grouped by day, then by site', () => {
  const l = [{ url: 'https://www.b.com/1', title: '1', at: at(11, 9) }, { url: 'https://a.com/', title: '2', at: at(11, 8) }, { url: 'https://b.com/2', title: '3', at: at(10) }];
  assert.deepEqual(byDay(l, at(11, 20)).map(([d, s]) => [d, s.map(([n, p]) => [n, p.length])]), [['Today', [['a.com', 1], ['b.com', 1]]], ['Yesterday', [['b.com', 1]]]]);
  assert.deepEqual(recentAddresses([...l, l[0]], 2), ['https://www.b.com/1', 'https://a.com/']);
});
test('only web addresses are kept or opened', () => {
  assert.equal(isVisit({ url: 'javascript:alert(1)', title: 'x', at: 1 }), false); assert.equal(isFavorite({ name: 'x', url: 'data:text/html,x' }), false); assert.equal(isFavorite({ name: '', url: 'https://a.com' }), false);
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'file:///etc/passwd', 'about:srcdoc', 'two words']) assert.equal(normalizeUrl(bad), null, bad);
  assert.equal(normalizeUrl('home'), HOME); assert.equal(normalizeUrl('about:blank'), BLANK); assert.equal(normalizeUrl('rentback.nyc'), 'https://rentback.nyc/');
});
