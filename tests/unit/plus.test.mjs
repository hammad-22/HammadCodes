import test from 'node:test';
import assert from 'node:assert/strict';
import { clockText, daysText, isAlarm, nextRing, soon } from '../../js/core/alarm.js';
import { DESIGNS, drawLabel, fitSize, isLabel, KINDS } from '../../js/core/cd-label.js';

const alarm = (o) => ({ id: 'a1', name: 'Up', time: '07:30', days: [1, 2, 3, 4, 5], ring: 'bell', snooze: 9, soft: false, on: true, ...o });
test('an alarm rings on its days, or once', () => {
  const sunday = new Date(2026, 11, 27, 8, 0), next = (a, from = sunday) => { const t = nextRing(a, from.getTime()); return t && new Date(t); };
  assert.equal(+next(alarm()), +new Date(2026, 11, 28, 7, 30)); assert.equal(+next(alarm({ days: [0] })), +new Date(2027, 0, 3, 7, 30)); assert.equal(next(alarm({ on: false })), null);
  const once = alarm({ days: [], once: soon('09:15', sunday), time: '09:15' }); assert.equal(+next(once), +new Date(2026, 11, 27, 9, 15)); assert.equal(next(once, new Date(2026, 11, 27, 9, 16)), null); assert.equal(soon('07:59', sunday), '2026-12-28');
  assert.ok(isAlarm(alarm()) && isAlarm(once)); for (const bad of [{ time: '7:30' }, { days: [7] }, { days: [] }, { ring: 'toString' }, { snooze: 7 }, { name: 'x'.repeat(61) }]) assert.ok(!isAlarm(alarm(bad)), JSON.stringify(bad));
  assert.deepEqual([[1, 2, 3, 4, 5], [0, 6], [0, 1, 2, 3, 4, 5, 6], [5, 1], []].map(daysText), ['Weekdays', 'Weekends', 'Every day', 'Mon, Fri', 'Once']); assert.deepEqual([0, 59.2, 60, 3725].map(clockText), ['0:00', '1:00', '1:00', '1:02:05']);
});
const design = (o) => ({ title: 'Night & Day', artist: 'Me', tracks: ['One <b>', 'Two'], design: 'waves', colors: 'ocean', font: 'Tahoma', picture: '', ...o });
test('CD labels draw every design, and text can never become markup', () => {
  for (const kind of Object.keys(KINDS)) for (const d of Object.keys(DESIGNS)) { const s = drawLabel(kind, design({ design: d }), 'x'); assert.ok(s.startsWith('<svg') && s.endsWith('</svg>')); assert.ok(!/NaN|undefined|<b>/.test(s), `${kind} ${d}`); assert.ok(s.includes('Night &amp; Day')); }
  const many = drawLabel('back', design({ tracks: Array.from({ length: 30 }, (_, i) => `Song ${i + 1}`) })), ys = [...many.matchAll(/ y="([\d.]+)"[^>]*>\d+\. Song/g)].map((m) => +m[1]); assert.equal(ys.length, 30); assert.ok(Math.max(...ys) < KINDS.back.h - 4);
  assert.ok(isLabel(design())); for (const bad of [{ font: 'x' }, { tracks: Array(31).fill('a') }, { picture: 'https://example.com/a.png' }, { colors: 'constructor' }]) assert.ok(!isLabel(design(bad))); assert.ok(fitSize('a'.repeat(80), 300, 38, 6) < 8);
});
