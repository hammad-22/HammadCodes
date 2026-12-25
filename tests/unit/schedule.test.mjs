import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextRun, isDue, isTask } from '../../js/core/schedule.js';
const at = (s) => new Date(s).getTime(), t = { id: 'a', name: 'A', app: 'paint', when: 'daily', time: '09:30', day: 1, on: true, last: 0 };
test('scheduled tasks: next run, today, tomorrow and by weekday', () => {
  assert.equal(nextRun(t, at('2026-12-25T08:00')), at('2026-12-25T09:30')); assert.equal(nextRun(t, at('2026-12-25T09:30')), at('2026-12-26T09:30'));
  assert.equal(nextRun({ ...t, when: 'weekly' }, at('2026-12-25T08:00')), at('2026-12-28T09:30')); assert.equal(nextRun({ ...t, on: false }), null); assert.equal(nextRun({ ...t, when: 'logon' }), null);
});
test('scheduled tasks: due once as the clock passes, never after a long sleep', () => {
  assert.equal(isDue(t, at('2026-12-25T09:29:57'), at('2026-12-25T09:30:02')), true); assert.equal(isDue(t, at('2026-12-25T09:30:02'), at('2026-12-25T09:30:07')), false); assert.equal(isDue(t, at('2026-12-25T07:00'), at('2026-12-25T10:00')), false);
  assert.ok(isTask(t)); assert.ok(!isTask({ ...t, time: '25:00' })); assert.ok(!isTask({ ...t, day: 9 })); assert.ok(!isTask(null));
});
