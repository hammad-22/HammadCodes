import test from 'node:test';
import assert from 'node:assert/strict';
import { inYear, isWords, normalizeUrl, showsHere } from '../../js/core/web-address.js';

test('only sites known to allow it show in the window', () => { for (const h of ['en.wikipedia.org', 'web.archive.org', 'rentback.nyc']) assert.ok(showsHere(h), h); for (const h of ['github.com', 'notwikipedia.org', 'wikipedia.org.evil.com', 'google.com']) assert.ok(!showsHere(h), h); });
test('words are searched, addresses are not', () => { for (const t of ['windows xp', 'pinball', 'what is a jpeg?']) assert.ok(isWords(t), t); for (const t of ['', 'rentback.nyc', 'javascript:alert(1)', 'https://a.b', 'C:\\Temp', 'localhost:80', 'a.com/b c']) assert.ok(!isWords(t), t); });
test('a year becomes a copy from the archive', () => { assert.equal(inYear('http://www.yahoo.com/', 2003), 'https://web.archive.org/web/20030615000000if_/http://www.yahoo.com/'); assert.equal(normalizeUrl('javascript:1'), null); });
