import test from 'node:test';
import assert from 'node:assert/strict';
import { FormulaError, UNITS, Worksheet, convert, format, gridStep } from '../../js/core/formula.js';

const w = new Worksheet(), is = (src, v) => { const r = w.enter(src).value; assert.ok(Math.abs(r - v) < 1e-9 * Math.max(1, Math.abs(v)), `${src} gave ${r}, not ${v}`); }, bad = (src, re) => assert.throws(() => w.enter(src), (e) => e instanceof FormulaError && re.test(e.message), src);

test('formulas follow the order of operations', () => {
  is('2+3*4', 14); is('(2+3)*4', 20); is('-2^2', -4); is('2^3^2', 512); is('2^-1', 0.5); is('10-4-3', 3); is('100/5/2', 10); is('5!', 120); is('3!^2', 36); is('--3', 3); is('7 % 4', 3); is('50%', 0.5); is('200*15%', 30); is('1.5e3+1', 1501); is('2 × 3 ÷ 4 − 1', 0.5); is('.5+.5', 1);
});
test('names, implied multiplication and functions', () => {
  is('2pi', 2 * Math.PI); is('2(3+4)', 14); is('(1+1)(2+2)', 8); is('√16', 4); is('sqrt(2)^2', 2); is('log(1000)', 3); is('log(8, 2)', 3); is('ln(e)', 1); is('max(1, 7, 3)', 7); is('avg(2,4)', 3); is('gcd(12, 18)+lcm(4,6)', 18); is('root(-27, 3)', -3); is('mod(-1, 5)', 4); is('sin(pi)', 0); is('round(-2.5)', -3);
  is('r = 5', 5); is('pi r^2', Math.PI * 25); is('2r', 10); is('ans+1', 11); assert.deepEqual(Object.keys(w.enter('f(x) = x^2 + r')), ['fn']); is('f(3)', 14); is('2f(1)', 12); is('r = 1', 1); is('f(3)', 10); w.enter('g(x, y) = f(x) y'); is('g(2, 3)', 15); is('f(f(1))', 5);
});
test('mistakes are explained, and leave everything as it was', () => {
  bad('2+', /stops too soon/); bad('(2', /closing parenthesis is missing/); bad('2)', /too many/); bad('q', /no variable q/); bad('q(2)', /no function q/); bad('1/0', /divides by zero/); bad('sqrt(-1)', /no real answer/); bad('2 $ 3', /"\$"/); bad('pi = 3', /already means/); bad('sin(1,2)', /takes 1 value/); bad('sin', /parentheses/); bad('f(1,2)', /takes 1 value/); bad('3 = 4', /left of/); bad('', /Type a formula/); bad('h(x, x) = x', /name of its own/); bad('*2', /not expected/);
  bad('constructor', /no variable/); bad('toString(1)', /no function/); bad('__proto__ = 2', /cannot be used/); bad('('.repeat(60), /inside one another/); bad('-'.repeat(60) + '1', /inside one another/); bad('1'.repeat(500), /too long/);
  w.enter('loop(x) = 1'); w.enter('loop(x) = loop(x) + 1'); bad('loop(1)', /refers to itself/); assert.ok(Number.isNaN(w.at('loop', 1))); is('f(3)', 10);
});
test('degrees, saving, and forgetting', () => {
  const a = new Worksheet(); a.setDegrees(true); assert.equal(a.enter('sin(30)').value.toFixed(12), '0.500000000000'); assert.equal(a.enter('atan(1)').value, 45);
  a.enter('k = 3'); a.enter('f(x) = k x'); a.enter('g(x) = f(x) + 1'); const b = new Worksheet(JSON.parse(JSON.stringify(a))); assert.equal(b.at('g', 2), 7); assert.equal(b.degrees, true); assert.deepEqual(b.functions.map((f) => f.src), ['f(x) = k x', 'g(x) = f(x) + 1']);
  b.forget('f'); assert.ok(Number.isNaN(b.at('g', 2))); assert.throws(() => b.enter('g(2)'), /no function f/); new Worksheet({ vars: { a: 'x' }, fns: ['f(x) = ('] });
});
test('units and the lines of a graph', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ${b}`); near(convert('Temperature', 'Celsius', 'Fahrenheit', 100), 212); near(convert('Temperature', 'Fahrenheit', 'Kelvin', 32), 273.15); near(convert('Length', 'Miles', 'Kilometers', 1), 1.609344); near(convert('Velocity', 'Knots', 'Kilometers per hour', 10), 18.52);
  for (const [k, u] of Object.entries(UNITS)) for (const a of Object.keys(u)) for (const b of Object.keys(u)) near(convert(k, b, a, convert(k, a, b, 7)), 7);
  assert.equal(gridStep(56), 1); assert.equal(gridStep(30), 2); assert.equal(gridStep(560), 0.1); assert.equal(gridStep(0.6), 100); assert.equal(format(0.1 + 0.2), '0.3'); assert.equal(format(1e20), '1e20'); assert.equal(format(-0), '0');
});
