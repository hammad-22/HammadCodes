import test from 'node:test';
import assert from 'node:assert/strict';
import { REGIONS, isRegion, writer } from '../../js/core/region.js';
import { batteryText, idleStep, schemeFor, waitName } from '../../js/core/power.js';
const when = new Date(2003, 4, 6, 19, 8, 10), plain = (t) => t.replace(/[\u202f\u00a0]/g, ' ');

test('regions write dates, times, numbers and money their own way', () => {
  const us = writer({ region: 'en-US' }), de = writer({ region: 'de-DE' });
  assert.equal(us.date(when), '5/6/2003'); assert.equal(de.date(when), '6.5.2003'); assert.equal(plain(us.time(when)), '7:08:10 PM'); assert.equal(de.time(when), '19:08:10'); assert.equal(de.number(1234.5), '1.234,5'); assert.equal(plain(de.money(3)), '3,00 €');
  for (const [id] of REGIONS) { const w = writer({ region: id }); assert.ok(w.date(when) && w.money(1) && w.firstDay() < 7, id); }
  assert.ok(isRegion('')); assert.ok(!isRegion('xx')); assert.ok(!isRegion(null));
});
test('the clock and first day can differ from the region', () => {
  assert.equal(plain(writer({ region: 'en-US', clock: '24' }).time(when, { hour: 'numeric', minute: '2-digit' })), '19:08'); assert.match(writer({ region: 'de-DE', clock: '12' }).time(when), /^7:08:10/);
  assert.equal(writer({ region: 'en-US' }).firstDay(), 0); assert.equal(writer({ region: 'en-GB' }).firstDay(), 1); assert.equal(writer({ region: 'en-US', weekStart: '1' }).firstDay(), 1); assert.equal(writer({ region: 'en-US', clock: '24' }).date(when), '5/6/2003');
});
test('power: schemes, idle steps and the battery line', () => {
  assert.equal(schemeFor(20, 0, 'always'), 'always'); assert.equal(schemeFor(20, 0, 'laptop'), 'home'); assert.equal(schemeFor(3, 0, 'home'), 'custom');
  assert.equal(idleStep(4, 5, 0), null); assert.equal(idleStep(5, 5, 0), 'monitor'); assert.equal(idleStep(9, 5, 8), 'standby'); assert.equal(idleStep(900, 0, 0), null);
  assert.equal(waitName(1), 'After 1 min'); assert.equal(waitName(120), 'After 2 hours');
  assert.equal(batteryText({ charging: false, level: 0.5, dischargingTime: 5400 }), '1 hr 30 min (50%) remaining'); assert.equal(batteryText({ charging: true, level: 1, chargingTime: 0 }), 'On AC power, fully charged'); assert.equal(batteryText({ charging: false, level: 0.2, dischargingTime: Infinity }), '20% remaining');
});
