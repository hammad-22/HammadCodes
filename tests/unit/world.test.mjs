import test from 'node:test';
import assert from 'node:assert/strict';
import { CITIES, LAND, cityOf, clockZone, hasDaylight, isDay, nearest, offsetAt, offsetText, standardOffset, sunAt, wrap } from '../../js/core/world.js';

test('every listed zone is one the browser knows, once, and near its place on the map', () => {
  assert.equal(new Set(CITIES.map((c) => c[1])).size, CITIES.length);
  for (const [name, zone, lon, lat] of CITIES) {
    assert.ok(Math.abs(lon) <= 180 && Math.abs(lat) < 70, name);
    const away = Math.abs(wrap(lon - standardOffset(zone) / 4)); assert.ok(away < 48, `${name} is ${away} degrees from its own time`);
  }
});
test('the coastlines are pairs of real coordinates', () => { for (const p of LAND) { assert.equal(p.length % 2, 0); assert.ok(p.length >= 6); p.forEach((n, i) => assert.ok(i % 2 ? Math.abs(n) <= 90 : Math.abs(n) <= 190)); } });
test('offsets, with and without daylight saving time', () => {
  const winter = Date.UTC(2026, 0, 15), summer = Date.UTC(2026, 6, 15);
  assert.equal(offsetAt('America/New_York', winter), -300); assert.equal(offsetAt('America/New_York', summer), -240); assert.equal(standardOffset('America/New_York', summer), -300);
  assert.equal(offsetAt('Asia/Kathmandu', summer), 345); assert.equal(offsetText(345), '+05:45'); assert.equal(offsetText(-210), '-03:30');
  assert.equal(standardOffset('Australia/Sydney', winter), 600); assert.equal(hasDaylight('Australia/Sydney', winter), true); assert.equal(hasDaylight('Asia/Tokyo', winter), false);
});
test('a clock without daylight saving stays on standard time', () => {
  const hour = (zone) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', timeZone: zone }).format(Date.UTC(2026, 6, 15, 12));
  assert.equal(hour(clockZone('America/New_York', true)), '08'); assert.equal(hour(clockZone('America/New_York', false)), '07'); assert.equal(clockZone('Asia/Tokyo', false), 'Asia/Tokyo'); assert.equal(clockZone('', true), undefined);
});
test('the sun is where it should be', () => {
  const june = sunAt(Date.UTC(2026, 5, 21, 12)), december = sunAt(Date.UTC(2026, 11, 21, 12)), march = sunAt(Date.UTC(2026, 2, 20, 0));
  assert.ok(Math.abs(june.lat - 23.4) < 0.5 && Math.abs(june.lon) < 3); assert.ok(Math.abs(december.lat + 23.4) < 0.5); assert.ok(Math.abs(march.lat) < 1.5 && Math.abs(march.lon) > 175);
  assert.equal(isDay(0, 51, june), true); assert.equal(isDay(180, 20, june), false); assert.equal(isDay(20, 80, june), true); assert.equal(isDay(20, 80, december), false);
});
test('a click finds the nearest place, across the date line too', () => { assert.equal(nearest(139, 37)[1], 'Asia/Tokyo'); assert.equal(nearest(-75, 42)[1], 'America/New_York'); assert.equal(nearest(179, -21)[1], 'Pacific/Fiji'); assert.equal(nearest(-179, -37)[1], 'Pacific/Auckland'); assert.equal(cityOf('Mars/Base'), null); });
