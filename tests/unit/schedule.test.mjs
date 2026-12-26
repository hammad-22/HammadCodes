import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextRun, isDue, isTask, missed, inWords } from '../../js/core/schedule.js';
const at = (s) => new Date(s).getTime(), t = { id: 'a', name: 'A', app: 'paint', when: 'daily', time: '09:30', day: 1, on: true, last: 0 };
test('scheduled tasks: next run, today, tomorrow and by weekday', () => {
  assert.equal(nextRun(t, at('2026-12-25T08:00')), at('2026-12-25T09:30')); assert.equal(nextRun(t, at('2026-12-25T09:30')), at('2026-12-26T09:30'));
  assert.equal(nextRun({ ...t, when: 'weekly' }, at('2026-12-25T08:00')), at('2026-12-28T09:30')); assert.equal(nextRun({ ...t, on: false }), null); assert.equal(nextRun({ ...t, when: 'logon' }), null);
});
test('scheduled tasks: due once as the clock passes, never after a long sleep', () => {
  assert.equal(isDue(t, at('2026-12-25T09:29:57'), at('2026-12-25T09:30:02')), true); assert.equal(isDue(t, at('2026-12-25T09:30:02'), at('2026-12-25T09:30:07')), false); assert.equal(isDue(t, at('2026-12-25T07:00'), at('2026-12-25T10:00')), false);
  assert.ok(isTask(t)); assert.ok(!isTask({ ...t, time: '25:00' })); assert.ok(!isTask({ ...t, day: 9 })); assert.ok(!isTask(null));
});
test('scheduled tasks: every few days or weeks, on several days, between two dates', () => {
  const next = (part, from) => { const n = nextRun({ ...t, ...part }, at(from)); return n && new Date(n).toDateString(); };
  assert.equal(next({ each: 3, start: '2026-12-25' }, '2026-12-25T10:00'), 'Mon Dec 28 2026'); assert.equal(next({ start: '2027-02-01' }, '2026-12-25T10:00'), 'Mon Feb 01 2027'); assert.equal(next({ end: '2026-12-25' }, '2026-12-25T10:00'), null);
  const odd = { when: 'weekly', days: [1, 5], each: 2, start: '2026-12-25' }; assert.equal(next(odd, '2026-12-24T10:00'), 'Fri Dec 25 2026'); assert.equal(next(odd, '2026-12-25T10:00'), 'Mon Jan 04 2027'); assert.equal(next(odd, '2027-01-04T10:00'), 'Fri Jan 08 2027');
});
test('scheduled tasks: monthly by date or by weekday, and once', () => {
  const next = (part, from) => { const n = nextRun({ ...t, ...part }, at(from)); return n && new Date(n).toDateString(); };
  assert.equal(next({ when: 'monthly', date: 31 }, '2027-01-31T10:00'), 'Wed Mar 31 2027'); assert.equal(next({ when: 'monthly', date: 29, months: [1] }, '2026-12-25T10:00'), 'Tue Feb 29 2028'); assert.equal(next({ when: 'monthly', date: 30, months: [1] }, '2026-12-25T10:00'), null);
  assert.equal(next({ when: 'monthly', nth: 2, day: 2 }, '2027-01-01T10:00'), 'Tue Jan 12 2027'); assert.equal(next({ when: 'monthly', nth: 5, day: 0 }, '2027-01-01T10:00'), 'Sun Jan 31 2027');
  assert.equal(next({ when: 'once', once: '2027-05-04' }, '2026-12-25T10:00'), 'Tue May 04 2027'); assert.equal(next({ when: 'once', once: '2026-12-25' }, '2026-12-25T10:00'), null);
});
test('scheduled tasks: missed ones, words, and damaged ones', () => {
  assert.equal(missed([t], at('2026-12-25T09:00'), at('2026-12-26T08:00')).length, 1); assert.equal(missed([t], at('2026-12-25T10:00'), at('2026-12-26T08:00')).length, 0); assert.equal(missed([t], 0, at('2026-12-26T08:00')).length, 0);
  const words = (part) => inWords({ ...t, ...part }, { clock: (x) => x, day: (x) => x }); assert.equal(words({ each: 2 }), 'At 09:30 every 2 days'); assert.equal(words({ when: 'weekly' }), 'At 09:30 every Monday'); assert.equal(words({ when: 'weekly', days: [1, 3, 5], each: 2 }), 'At 09:30 every Monday, Wednesday and Friday, every 2 weeks'); assert.equal(words({ when: 'monthly', nth: 5, day: 0, months: [0, 5] }), 'At 09:30 on the last Sunday of January and June'); assert.equal(words({ when: 'idle', idle: 1 }), 'When idle for 1 minute');
  for (const bad of [{ days: [] }, { days: [7] }, { each: 0 }, { once: 'soon' }, { date: 32 }, { note: 5 }, { when: 'never' }]) assert.equal(isTask({ ...t, ...bad }), false);
});
