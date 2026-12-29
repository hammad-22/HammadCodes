import test from 'node:test';
import assert from 'node:assert/strict';
import { settings } from '../../js/core/settings.js';
globalThis.document ??= { documentElement: { classList: { contains: () => false } } };
const { reportOf, reportText, traceOf } = await import('../../js/shell/faults.js');

const err = (stack) => Object.assign(new Error('x is not a function'), { stack });
test('a report names the program, the file and the place, without the address of the site', () => {
  const e = err('TypeError: x is not a function\n    at Object.open (http://127.0.0.1:8766/js/apps/paint.js:40:12)\n    at start (http://127.0.0.1:8766/js/core/registry.js:98:7)'), r = reportOf('Paint', 'mspaint.exe', e, 0);
  assert.deepEqual([r.module, r.offset, r.error], ['paint.js', '40:12', 'x is not a function']); assert.deepEqual(r.trace, ['at Object.open (js/apps/paint.js:40:12)', 'at start (js/core/registry.js:98:7)']); assert.match(reportText(r), /AppName: mspaint\.exe[^]*ModName: paint\.js[^]*Program: Paint[^]*Where it happened/); assert.doesNotMatch(reportText(r), /127\.0/);
  assert.deepEqual(traceOf(err('open@file:///Users/someone/Desktop/Windows-XP-preview.html:9:8')), ['open@Windows-XP-preview.html:9:8']);
});
test('an error without a stack still makes a report', () => { const r = reportOf('Windows', 'explorer.exe', 'odd'); assert.deepEqual([r.error, r.module, r.offset, r.trace], ['odd', 'explorer.exe', '0:0', []]); });
test('the setting is all three choices', () => { assert.equal(settings.accepts('errorReporting', { on: true, notify: false, sound: true }), true); assert.equal(settings.accepts('errorReporting', { on: true }), false); });
