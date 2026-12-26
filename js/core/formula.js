// Typed formulas for Power Calculator: "2x^2 + sin(x)", "r = 5", "f(x) = x^3".
// A formula is read into small functions, never handed to the browser to run.
import { factorial } from './calc-sci.js';

export class FormulaError extends Error { constructor(m) { super(m); this.name = 'FormulaError'; } }
const fail = (m) => { throw new FormulaError(m); };
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

export const CONSTANTS = { pi: Math.PI, e: Math.E, phi: (1 + Math.sqrt(5)) / 2 };
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
/** [how many values it takes, what it does]. A list of two is a range. `turn` is radians in one unit of angle. */
const BUILT_IN = {
  sin: [1, (t, a) => clean(Math.sin(a * t))], cos: [1, (t, a) => clean(Math.cos(a * t))], tan: [1, (t, a) => (Math.abs(Math.cos(a * t)) < 1e-15 ? NaN : clean(Math.tan(a * t)))],
  asin: [1, (t, a) => Math.asin(a) / t], acos: [1, (t, a) => Math.acos(a) / t], atan: [1, (t, a) => Math.atan(a) / t], sinh: [1, (t, a) => Math.sinh(a)], cosh: [1, (t, a) => Math.cosh(a)], tanh: [1, (t, a) => Math.tanh(a)],
  sqrt: [1, (t, a) => Math.sqrt(a)], cbrt: [1, (t, a) => Math.cbrt(a)], root: [2, (t, a, n) => (n % 2 && a < 0 ? -((-a) ** (1 / n)) : a ** (1 / n))], ln: [1, (t, a) => Math.log(a)], log: [[1, 2], (t, a, b = 10) => (b === 10 ? Math.log10(a) : Math.log(a) / Math.log(b))], exp: [1, (t, a) => Math.exp(a)],
  abs: [1, (t, a) => Math.abs(a)], floor: [1, (t, a) => Math.floor(a)], ceil: [1, (t, a) => Math.ceil(a)], round: [1, (t, a) => Math.sign(a) * Math.round(Math.abs(a))], sign: [1, (t, a) => Math.sign(a)], fact: [1, (t, a) => factorial(a)],
  min: [[1, 20], (t, ...a) => Math.min(...a)], max: [[1, 20], (t, ...a) => Math.max(...a)], mod: [2, (t, a, b) => a - b * Math.floor(a / b)], gcd: [2, (t, a, b) => gcd(a, b)], lcm: [2, (t, a, b) => (a && b ? Math.abs(a * b) / gcd(a, b) : 0)], avg: [[1, 20], (t, ...a) => a.reduce((p, q) => p + q, 0) / a.length],
};
const clean = (v) => (Math.abs(v) < 1e-15 ? 0 : v); // so that sin(pi) is 0
export const FUNCTIONS = Object.keys(BUILT_IN);
const MAX = 400, DEEP = 40;

function tokens(src) {
  if (src.length > MAX) fail('That formula is too long.');
  const out = [], re = /\s*(?:((?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)|([a-zA-Z][a-zA-Z0-9_]*)|(\*\*|[-+*/^()!,%=]|[×÷−√π]))/y;
  const text = src.trimEnd(); let at = 0;
  while (at < text.length) {
    re.lastIndex = at; const m = re.exec(text); if (!m) fail(`"${text.slice(at).trim()[0]}" cannot be used in a formula.`);
    at = re.lastIndex;
    if (m[1]) { let n = m[1]; if (/^\d+e$/i.test(n)) n = n.slice(0, -1); out.push({ n: Number(n) }); } else if (m[2]) out.push({ id: m[2] }); else { const c = { '×': '*', '÷': '/', '−': '-', '**': '^' }[m[3]] || m[3]; out.push(c === 'π' ? { id: 'pi' } : c === '√' ? { id: 'sqrt' } : { c }); }
  }
  return out;
}

/**
 * Reads a formula. `params` are the names that stand for its inputs. The result
 * is `(env, inputs) => number`, where env has { vars, fns, turn }.
 */
function read(list, params, env) {
  let i = 0, deep = 0;
  const is = (c) => list[i]?.c === c, take = (c) => is(c) && (i++, true), need = (c) => take(c) || fail(c === ')' ? 'A closing parenthesis is missing.' : `"${c}" is missing.`);
  const starts = () => list[i] && (list[i].n !== undefined || list[i].id || is('('));
  function sum() {
    if (++deep > DEEP) fail('That formula has too many parts inside one another.');
    let a = term(); for (;;) { if (take('+')) { const p = a, q = term(); a = (e, v) => p(e, v) + q(e, v); } else if (take('-')) { const p = a, q = term(); a = (e, v) => p(e, v) - q(e, v); } else { deep--; return a; } }
  }
  function term() {
    let a = unary();
    for (;;) {
      if (take('*')) { const p = a, q = unary(); a = (e, v) => p(e, v) * q(e, v); } else if (take('/')) { const p = a, q = unary(); a = (e, v) => p(e, v) / q(e, v); } else if (take('%')) { const p = a; if (starts()) { const q = unary(); a = (e, v) => p(e, v) % q(e, v); } else a = (e, v) => p(e, v) / 100; } else if (starts()) { const p = a, q = power(); a = (e, v) => p(e, v) * q(e, v); } else return a; // 2x
    }
  }
  function unary() {
    if (++deep > DEEP) fail('That formula has too many parts inside one another.');
    let out; if (take('-')) { const p = unary(); out = (e, v) => -p(e, v); } else if (take('+')) out = unary(); else out = power();
    deep--; return out;
  }
  function power() { const p = post(); if (!take('^')) return p; const q = unary(); return (e, v) => p(e, v) ** q(e, v); }
  function post() { let p = atom(); while (take('!')) { const q = p; p = (e, v) => factorial(q(e, v)); } return p; }
  function args() { const all = []; need('('); if (!is(')')) do all.push(sum()); while (take(',')); need(')'); return all; }
  function atom() {
    const t = list[i++]; if (!t) fail('The formula stops too soon.');
    if (t.n !== undefined) return () => t.n;
    if (t.c === '(') { const p = sum(); need(')'); return p; }
    if (!t.id) fail(t.c === ')' ? 'There is a closing parenthesis too many.' : `"${t.c}" is not expected there.`);
    const id = t.id, at = params.indexOf(id); if (at >= 0) return (e, v) => v[at];
    if (own(BUILT_IN, id)) {
      if (id === 'sqrt' && !is('(')) { const p = power(); return (e, v) => Math.sqrt(p(e, v)); }
      if (!is('(')) fail(`Put a value in parentheses after ${id}, as in ${id}(2).`);
      const [n, fn] = BUILT_IN[id], a = args(), [lo, hi] = Array.isArray(n) ? n : [n, n]; if (a.length < lo || a.length > hi) fail(`${id} takes ${lo === hi ? `${lo} value${lo === 1 ? '' : 's'}` : `from ${lo} to ${hi} values`}.`);
      return (e, v) => fn(e.turn, ...a.map((q) => q(e, v)));
    }
    if (is('(') && own(env.fns, id)) {
      const a = args(), n = env.fns[id].params.length; if (a.length !== n) fail(`${id} takes ${n} value${n === 1 ? '' : 's'}.`);
      return (e, v) => { const f = own(e.fns, id) ? e.fns[id] : fail(`There is no function ${id}.`); if ((e.depth = (e.depth || 0) + 1) > DEEP) { e.depth = 0; fail(`${id} refers to itself.`); } const r = f.run(e, a.map((q) => q(e, v))); e.depth--; return r; };
    }
    if (own(CONSTANTS, id)) return () => CONSTANTS[id];
    if (own(env.vars, id)) return (e) => (own(e.vars, id) ? e.vars[id] : fail(`There is no variable ${id}.`));
    return fail(is('(') ? `There is no function ${id}.` : `There is no variable ${id}. To make one, type ${id} = 5.`);
  }
  const out = sum(); if (i < list.length) fail(list[i].c === ')' ? 'There is a closing parenthesis too many.' : list[i].c === '=' ? 'Only a name can be on the left of "=".' : `"${list[i].c || list[i].id || list[i].n}" is not expected there.`);
  return out;
}

export class Worksheet {
  constructor(saved = {}) {
    this.env = { vars: { ans: 0 }, fns: {}, turn: 1 }; this.degrees = !!saved.degrees; this.env.turn = this.degrees ? Math.PI / 180 : 1;
    for (const [k, v] of Object.entries(saved.vars || {})) if (Number.isFinite(v)) this.env.vars[k] = v;
    for (const src of saved.fns || []) { try { this.enter(src); } catch (err) { if (!(err instanceof FormulaError)) throw err; } }
  }
  setDegrees(on) { this.degrees = on; this.env.turn = on ? Math.PI / 180 : 1; }
  /** Works out a line. Gives { value }, { name, value } for a variable, or { fn } for a function. */
  enter(src) {
    const list = tokens(src); if (!list.length) fail('Type a formula first.');
    const eq = list.findIndex((t) => t.c === '='); this.env.depth = 0;
    if (eq > 0 && list[0].id) {
      const name = list[0].id, free = () => (own(BUILT_IN, name) || own(CONSTANTS, name) || name === 'ans' ? fail(`${name} already means something. Choose another name.`) : null);
      if (eq === 1) { free(); const value = this.#ok(read(list.slice(2), [], this.env)(this.env, [])); delete this.env.fns[name]; this.env.vars[name] = value; this.env.vars.ans = value; return { name, value }; }
      const inside = list.slice(1, eq), params = inside.filter((t) => t.id).map((t) => t.id);
      if (inside[0]?.c === '(' && inside.at(-1).c === ')' && params.length && inside.length === params.length * 2 + 1 && inside.every((t, i) => (i % 2 ? t.id : t.c === (i === 0 ? '(' : i === inside.length - 1 ? ')' : ',')))) {
        free(); if (new Set(params).size < params.length) fail('Each input needs a name of its own.');
        const run = read(list.slice(eq + 1), params, this.env), fn = { name, params, run, src: `${name}(${params.join(', ')}) = ${src.slice(src.indexOf('=') + 1).trim()}` };
        delete this.env.vars[name]; this.env.fns[name] = fn; return { fn };
      }
    }
    const value = this.#ok(read(list, [], this.env)(this.env, [])); this.env.vars.ans = value; return { value };
  }
  #ok(v) { if (Number.isNaN(v)) fail('That has no real answer.'); if (!Number.isFinite(v)) fail('That is too large, or divides by zero.'); return v; }
  /** A point on a graph, or NaN where there is none. */
  at(name, x) { const f = this.env.fns[name]; if (!f || f.params.length !== 1) return NaN; this.env.depth = 0; try { return f.run(this.env, [x]); } catch { return NaN; } }
  forget(name) { delete this.env.vars[name]; delete this.env.fns[name]; }
  get functions() { return Object.values(this.env.fns); }
  get variables() { return Object.entries(this.env.vars).filter(([k]) => k !== 'ans'); }
  toJSON() { return { vars: Object.fromEntries(this.variables), fns: this.functions.map((f) => f.src), degrees: this.degrees }; }
}
export const format = (v) => { const t = Number(v.toPrecision(12)); return Math.abs(t) >= 1e15 || (t && Math.abs(t) < 1e-9) ? t.toExponential().replace('e+', 'e') : String(t); };

/** Each unit in terms of the first of its kind. Temperature has its own rule. */
export const UNITS = {
  Length: { Meters: 1, Kilometers: 1000, Centimeters: 0.01, Millimeters: 0.001, Inches: 0.0254, Feet: 0.3048, Yards: 0.9144, Miles: 1609.344, 'Nautical miles': 1852 },
  Mass: { Kilograms: 1, Grams: 0.001, Ounces: 0.028349523125, Pounds: 0.45359237, Stones: 6.35029318, 'Metric tons': 1000 },
  Velocity: { 'Meters per second': 1, 'Kilometers per hour': 1 / 3.6, 'Miles per hour': 0.44704, 'Feet per second': 0.3048, Knots: 1852 / 3600 },
  Temperature: { Celsius: [1, 0], Fahrenheit: [5 / 9, -32], Kelvin: [1, -273.15] },
  Time: { Seconds: 1, Minutes: 60, Hours: 3600, Days: 86400, Weeks: 604800 },
};
export function convert(kind, from, to, v) {
  const u = UNITS[kind]; if (kind !== 'Temperature') return (v * u[from]) / u[to];
  const [a, b] = u[from], [c, d] = u[to]; return ((v + b) * a) / c - d;
}
/** The space between lines on a graph: 1, 2 or 5 times a power of ten, and never crowded. */
export function gridStep(perUnit, gap = 56) { const raw = gap / perUnit, p = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 5, 10].find((k) => k * p >= raw * 0.999) * p; }
