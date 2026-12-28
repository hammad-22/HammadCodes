import test from 'node:test';
import assert from 'node:assert/strict';

test('each battery alarm rings once, and again only after the battery was above its mark or on power', async () => {
  const { ALARMS, alarmDue, isAlarms } = await import('../../js/core/power.js'), rang = new Set(), at = (level, charging = false) => { const k = alarmDue({ level, charging }, ALARMS, rang); if (k) rang.add(k); return k; };
  assert.deepEqual([0.5, 0.1, 0.09, 0.03, 0.02].map((l) => at(l)), [null, 'low', null, 'critical', null]); assert.equal(at(0.02, true), null); assert.equal(at(0.02), 'critical'); assert.equal(at(0.02), 'low');
  assert.equal(at(0.5), null); assert.equal(at(0.1), 'low'); assert.equal(alarmDue(null, ALARMS, rang), null); assert.equal(rang.size, 0);
  assert.equal(alarmDue({ level: 0.01, charging: false }, { low: { ...ALARMS.low, on: false }, critical: { ...ALARMS.critical, on: false } }, new Set()), null);
  assert.ok(isAlarms(ALARMS)); assert.ok(!isAlarms({ low: ALARMS.low })); assert.ok(!isAlarms({ ...ALARMS, low: { ...ALARMS.low, at: 0 } }));
});
