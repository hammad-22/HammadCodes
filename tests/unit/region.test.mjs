import test from 'node:test';
import assert from 'node:assert/strict';
import { REGIONS, isIntl, isRegion, writer } from '../../js/core/region.js';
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
test('patterns and separators of your own win over the region', () => {
  const at = new Date(2003, 4, 6, 0, 8, 10), w = (intl, more) => writer({ region: 'en-US', ...more, intl }), a = w({ time: 'HH:mm:ss', short: 'dd-MMM-yy', long: 'dddd, dd MMMM, yyyy' });
  assert.equal(a.time(at), '00:08:10'); assert.equal(a.time(at, { hour: 'numeric', minute: '2-digit' }), '00:08'); assert.equal(a.date(at), '06-May-03'); assert.equal(a.date(at, { dateStyle: 'full' }), 'Tuesday, 06 May, 2003'); assert.equal(a.date(at, { month: 'long', year: 'numeric' }), 'May 2003');
  assert.equal(a.both(at, { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' }), '06-May-03, 00:08'); assert.equal(w({ short: 'yyyy-MM-dd', slash: '.' }).date(at), '2003.05.06'); assert.equal(w({ slash: '-' }).date(at), '5-6-2003');
  assert.equal(w({ am: 'in the morning'.slice(0, 12) }).time(at), '12:08:10 in the morni'); assert.equal(w({ time: 'h:mm:ss tt' }).time(Date.UTC(2003, 0, 1, 15), { timeZone: 'UTC' }), '3:00:00 PM'); assert.equal(w({ long: 'dd MMMM, yyyy' }, { region: 'fr-FR' }).date(at, { dateStyle: 'full' }), '06 mai, 2003');
  const n = 1234567.5; assert.equal(w({ dec: ',', sep: '.' }).number(n), '1.234.567,5'); assert.equal(w({ group: '0' }).number(n), '1234567.5'); assert.equal(w({ group: '32' }).number(n), '12,34,567.5'); assert.equal(w({ group: '3', sep: ' ' }, { region: 'en-IN' }).number(n), '1 234 567.5'); assert.equal(w({ group: '3' }).number(999), '999'); assert.equal(w({}).number(n), '1,234,567.5');
  assert.ok(isIntl({}) && isIntl({ dec: ',' })); for (const bad of [null, [], { dec: '1' }, { time: 'x' }, { other: '' }, { toString: '' }]) assert.ok(!isIntl(bad), JSON.stringify(bad));
});
test('no help note is written twice, which would lose the first one', async () => {
  const { readFile } = await import('node:fs/promises'), keys = [...(await readFile(new URL('../../js/core/whatsthis.js', import.meta.url), 'utf8')).matchAll(/^ {2}(?:'((?:[^'\\]|\\.)+)'|(\w+)): /gm)].map((m) => m[1] || m[2]);
  assert.ok(keys.length > 100); assert.deepEqual(keys.filter((k, i) => keys.indexOf(k) !== i), []);
});
