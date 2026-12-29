import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAD_BUTTONS, PAD_KEYS, buttonName, keyFor, keysDown, padName } from '../../js/core/pad.js';

const pad = (down = [], axes = [0, 0]) => ({ buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: down.includes(i), value: +down.includes(i) })), axes });
test('buttons and sticks become keys, together', () => { assert.deepEqual([...keysDown(pad([0, 14]), {}, 0.4)], ['space', 'left']); assert.deepEqual([...keysDown(pad([], [-0.6, 0.9]), {}, 0.4)], ['left', 'down']); assert.deepEqual([...keysDown(pad([], [0.3, 0]), {}, 0.4)], []); assert.deepEqual([...keysDown(pad([], [0.3, 0]), {}, 0.2)], ['right']); });
test('a trigger counts once it is half way', () => { const p = pad(); p.buttons[7] = { pressed: false, value: 0.4 }; assert.equal(keysDown(p, {}, 0.4).size, 0); p.buttons[7].value = 0.6; assert.ok(keysDown(p, {}, 0.4).has('up')); });
test('a button can press something else or nothing, and an unknown key is nothing', () => { assert.equal(keyFor({ 0: 'enter' }, 0), 'enter'); assert.equal(keyFor({ 0: '' }, 0), ''); assert.equal(keyFor({}, 40), ''); assert.equal(keyFor({ 0: 'constructor' }, 0), ''); });
test('every button has a name and a key that exists', () => { for (const [i, [name, key]] of PAD_BUTTONS.entries()) { assert.ok(name && Object.hasOwn(PAD_KEYS, key)); assert.equal(buttonName(i), name); } assert.equal(buttonName(20), 'Button 21'); });
test('controller names lose their numbers', () => { assert.equal(padName('Xbox 360 Controller (XInput STANDARD GAMEPAD)'), 'Xbox 360 Controller (XInput STANDARD GAMEPAD)'); assert.equal(padName('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'), 'Wireless Controller'); assert.equal(padName('045e-02fd-Xbox Wireless Controller'), 'Xbox Wireless Controller'); assert.equal(padName(''), 'Game controller'); });
