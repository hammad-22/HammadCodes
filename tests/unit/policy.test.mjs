import test from 'node:test';
import assert from 'node:assert/strict';
import { settings } from '../../js/core/settings.js';

const root = { safe: false, classList: { contains: (c) => c === 'safe-mode' && root.safe } }; globalThis.document ??= {}; document.documentElement ??= root;
if (document.documentElement !== root) Object.defineProperty(document, 'documentElement', { value: root, configurable: true });
const { REFUSED, barred, exeOf, panel, refusal, wording } = await import('../../js/core/policy.js');

test('a policy counts only when it is Enabled, and never in Safe Mode', () => {
  assert.equal(refusal('cmd'), ''); settings.set('policies', { noCmd: { state: 'on' }, noRegedit: { state: 'off' }, ieTitle: { state: 'off', value: 'x' } });
  assert.match(refusal('cmd'), /command prompt/); assert.equal(refusal('regedit'), ''); assert.equal(wording('ieTitle'), ''); assert.equal(barred('noCmd'), true);
  root.safe = true; assert.equal(refusal('cmd'), ''); root.safe = false;
});
test('Control Panel and named programs are refused, but never Group Policy or the desktop', () => {
  panel.add('mouse'); settings.set('policies', { noControl: { state: 'on' }, noPrograms: { state: 'on', value: 'WinMine.exe, sol.exe;mmc.exe explorer.exe' } });
  for (const id of ['control', 'mouse', 'mines', 'solitaire', 'services']) assert.equal(refusal(id), REFUSED, id);
  for (const id of ['gpedit', 'explorer', 'notepad']) assert.equal(refusal(id), '', id); assert.equal(exeOf('paint'), 'mspaint.exe'); assert.equal(exeOf('notepad'), 'notepad.exe');
});
test('the setting takes only policies', () => {
  for (const bad of [[], { a1: { state: 'on' } }, { noRun: 'on' }, { noRun: { state: 'maybe' } }, { noRun: { state: 'on', value: 4 } }]) assert.equal(settings.accepts('policies', bad), false, JSON.stringify(bad));
  assert.equal(settings.accepts('policies', { noRun: { state: 'on' } }), true);
});
