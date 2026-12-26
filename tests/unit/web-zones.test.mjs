import { test } from 'node:test';
import assert from 'node:assert/strict';
import { complete, hostOf, isSites, permits, zoneOf } from '../../js/core/web-zones.js';
test('zones: a site brings its subdomains, and the closest match wins', () => {
  const sites = { trusted: ['example.com'], restricted: ['bad.example.com', 'ads.net'] };
  assert.equal(zoneOf('www.example.com', sites), 'trusted'); assert.equal(zoneOf('x.bad.example.com', sites), 'restricted'); assert.equal(zoneOf('notexample.com', sites), 'internet'); assert.equal(zoneOf('ads.net', sites), 'restricted');
  assert.ok(isSites(sites)); assert.ok(!isSites({ trusted: ['a b'], restricted: [] })); assert.ok(!isSites({ trusted: [] }));
});
test('zones: hosts from what was typed, and what a frame may do', () => {
  assert.equal(hostOf(' https://WWW.Example.com/a?b '), 'www.example.com'); for (const bad of ['', 'a b.com', 'javascript:alert(1)', 'ftp://example.com', 'nodots']) assert.equal(hostOf(bad), null);
  assert.equal(permits('high', false), ''); assert.ok(!permits('medium', true).includes('popups')); assert.ok(permits('medium', false).includes('popups')); assert.ok(permits('low', true).includes('popups')); assert.ok(!permits('low', true).includes('top-navigation'));
});
test('AutoComplete: beginnings first, then the rest, each address once', () => {
  const known = [{ url: 'https://www.rentback.nyc/', name: 'RentBack' }, { url: 'https://foreman.build/', name: 'Foreman' }, { url: 'https://old.example/for', name: 'x' }, { url: 'https://foreman.build/', name: 'again' }];
  assert.deepEqual(complete('ren', known).map((x) => x.url), ['https://www.rentback.nyc/']); assert.deepEqual(complete('for', known).map((x) => x.url), ['https://foreman.build/', 'https://old.example/for']); assert.deepEqual(complete('https://www.r', known).length, 1); assert.deepEqual(complete('  ', known), []);
});
