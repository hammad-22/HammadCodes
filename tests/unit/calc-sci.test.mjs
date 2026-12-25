import test from 'node:test';
import assert from 'node:assert/strict';
import { Scientific, factorial, toDms, fromDms } from '../../js/core/calc-sci.js';

const run = (keys, c = new Scientific()) => { for (const k of keys.split(' ')) { if (k.startsWith('@')) { const [what, v] = k.slice(1).split(':'); if (what === 'base') c.setBase(v); else if (what === 'word') c.setWord(v); else c[what] = v ?? !c[what]; } else c.press(k); } return c; };
const all = (rows) => { for (const [keys, want] of rows) assert.equal(run(keys).display, want, keys); };

test('operators follow precedence, with parentheses', () => all([
  ['2 + 3 * 4 =', '14'], ['( 2 + 3 ) * 4 =', '20'], ['2 * ( 3 + ( 4 - 1 ) =', '12'], ['2 pow 3 * 2 =', '16'], ['1 0 - 4 - 3 =', '3'], ['2 + * 5 =', '10'],
  ['5 + = =', '15'], ['2 + 3 = = =', '11'], ['1 7 mod 5 =', '2'], ['1 / 3 * 3 =', '1'], ['. 1 + . 2 =', '0.3'], [') 5 =', '5'], ['2 7 @inv pow 3 =', '3'],
]));
test('functions, with Inv and Hyp for one use', () => {
  all([['3 0 sin', '0.5'], ['1 8 0 sin', '0'], ['9 0 cos', '0'], ['4 5 tan', '1'], ['. 5 @inv sin', '30'], ['1 0 0 @angle:grad sin', '1'], ['pi @angle:rad sin', '0'], ['1 @hyp sin', '1.1752011936438'], ['0 @hyp cos', '1'],
    ['1 0 0 0 log', '3'], ['3 @inv log', '1000'], ['1 @inv ln', '2.718281828459'], ['5 fact', '120'], ['1 2 sq', '144'], ['9 @inv sq', '3'], ['3 cube', '27'], ['2 7 @inv cube', '3'], ['8 1/x', '0.125'], ['3 . 7 int', '3'], ['3 . 7 @inv int', '0.7'], ['1 . 5 dms', '1.3'], ['1 . 3 @inv dms', '1.5']]);
  const c = run('3 0 @inv @hyp sin'); assert.deepEqual([c.inv, c.hyp], [false, false]);
});
test('number systems and word sizes', () => all([
  ['2 5 5 @base:hex', 'FF'], ['@base:hex F F @base:dec', '255'], ['@base:bin 1 0 1 1 @base:oct', '13'], ['@base:hex 0 - 1 =', 'FFFFFFFFFFFFFFFF'], ['@base:hex @word:byte F F + 1 =', '0'], ['@base:hex @word:byte F F F', 'FF'],
  ['@base:hex F 0 and 3 C =', '30'], ['@base:hex F 0 or F =', 'FF'], ['@base:hex F 0 xor F F =', 'F'], ['@base:hex 1 lsh 8 =', '100'], ['@base:hex 1 0 0 @inv lsh 4 =', '10'], ['@base:hex @word:byte 0 not', 'FF'], ['5 not', '-6'],
  ['@base:bin 2 9 1', '1'], ['@base:hex sin 1 0', '10'], ['1 . 9 @base:hex', '1'], ['@base:hex 7 / 2 =', '3'], ['@base:hex 1 2 Back', '1'], ['@base:hex 1 0 0 0 0 @word:word', '0'], ['@base:hex @word:byte 1 +/-', 'FF'],
]));
test('exponents and the F-E key', () => {
  all([['1 . 5 exp 3 +', '1500'], ['2 exp 3 +/- =', '0.002'], ['1 2 5 0 fe', '1.25e+3'], ['1 2 5 0 fe fe', '1250'], ['3 exp 1 2 Back Back Back', '3.']]);
  assert.equal(run('1 exp 9 9 9').error, ''); assert.ok(Number.isFinite(run('1 exp 9 9 9').value));
});
test('errors lock the keys until they are cleared', () => {
  for (const [keys, want] of [['1 / 0 =', /zero/], ['1 mod 0 =', /zero/], ['0 1/x', /zero/], ['9 0 tan', /Invalid/], ['1 +/- @inv sq', /Invalid/], ['0 ln', /Invalid/], ['2 @inv sin', /Invalid/], ['1 7 1 fact', /large/], ['1 exp 3 0 0 sq', /large/], ['@base:hex 5 / 0 =', /zero/]]) { const c = run(keys); assert.match(c.error, want, keys); c.press('7'); assert.match(c.error, want); c.press('Clr'); assert.equal(c.error, ''); assert.equal(c.display, '0'); }
});
test('statistics', () => {
  const c = new Scientific(); assert.equal(c.allows('ave'), false); c.data = []; run('2 dat 4 dat 4 dat 4 dat 5 dat 5 dat 7 dat 9 dat', c); assert.equal(c.data.length, 8);
  assert.equal(run('sum', c).display, '40'); assert.equal(run('ave', c).display, '5'); assert.equal(run('@inv dev', c).display, '2'); assert.equal(run('@inv sum', c).display, '232'); assert.ok(run('dev', c).value > 2.13);
});
test('memory crosses number systems, and gamma and degrees agree with themselves', () => {
  assert.equal(run('2 5 5 MS @base:hex Clr MR').display, 'FF'); assert.ok(Math.abs(factorial(0.5) - 0.886226925452758) < 1e-12); assert.ok(Math.abs(factorial(-0.5) - Math.sqrt(Math.PI)) < 1e-12);
  for (const v of [0, 1.999999, 12.3456, -7.25, 59.99972222]) assert.ok(Math.abs(fromDms(toDms(v)) - v) < 1e-9, String(v));
});
