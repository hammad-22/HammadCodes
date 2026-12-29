import test from 'node:test';
import assert from 'node:assert/strict';
import { KEYS, changes, parse, write } from '../../js/core/access-file.js';
import { settings } from '../../js/core/settings.js';

const now = () => Object.fromEntries(KEYS.map((k) => [k, settings.get(k)])), fit = (k, v) => settings.accepts(k, v);
test('a settings file brings back every option, and leaves out what makes no sense', () => {
  const want = { ...now(), fontSize: 'large', theme: 'contrast-1', autoTools: ['magnifier'], stickyKeys: true }; assert.deepEqual(parse(write(want), fit), want);
  assert.deepEqual(parse('[Accessibility Wizard]\nfontSize="huge"\ncalm=true\nvolume=0\nnonsense\ntheme={', fit), { calm: true }); assert.equal(parse('hello', fit), null); assert.equal(parse('[Accessibility Wizard]\n', fit), null);
});
test('changes are told in words, and only the changes', () => {
  const a = now(); assert.deepEqual(changes(a, a), []); assert.deepEqual(changes(a, { ...a, barSize: 'xlarge', theme: 'contrast-white', swapButtons: true, soundSentry: true, autoTools: ['narrator', 'magnifier'] }), ['Scroll bars and window borders: extra large', 'Colors: High Contrast White', 'Starts with Windows: Narrator, Magnifier', 'SoundSentry: on', 'Mouse buttons: left-handed']);
  for (const k of KEYS) assert.ok(changes(a, { ...a, [k]: typeof a[k] === 'boolean' ? !a[k] : k === 'autoTools' ? ['osk'] : { fontSize: 'large', barSize: 'large', theme: 'contrast', pointerScheme: 'black', accessResetAfter: 10 }[k] })[0], k);
});
