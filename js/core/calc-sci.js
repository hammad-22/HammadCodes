// The Scientific view of Calculator: operators in order of precedence,
// parentheses, number systems with a word size, functions and statistics.
import { formatNumber } from './calc-engine.js';

export const BASES = { hex: 16, dec: 10, oct: 8, bin: 2 };
export const WORDS = { qword: 64, dword: 32, word: 16, byte: 8 };
const ORDER = { or: 0, xor: 0, and: 1, '+': 2, '-': 2, '*': 3, '/': 3, mod: 3, lsh: 3, rsh: 3, pow: 4, root: 4 };
/** Keys that make no sense for whole numbers in another base. */
export const DECIMAL_ONLY = ['.', 'fe', 'dms', 'exp', 'sin', 'cos', 'tan', 'pi'];
const ZERO = 'Cannot divide by zero', BAD = 'Invalid input for function', BIG = 'Number is too large', MAX_PARENS = 25;
class Oops extends Error {}

const tidy = (n) => Number(n.toPrecision(15)); // so that 0.1 + 0.2 is 0.3
const TURN = { deg: 360, rad: 2 * Math.PI, grad: 400 };

/** n! for whole numbers, and the gamma function between them. */
export function factorial(n) {
  if (Number.isInteger(n)) { if (n < 0) return NaN; let r = 1; for (let i = 2; i <= Math.min(n, 171); i++) r *= i; return r; }
  if (n < -0.5) return Math.PI / (Math.sin(Math.PI * (n + 1)) * factorial(-n - 1));
  const C = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  let x = 0.99999999999980993; C.forEach((c, i) => { x += c / (n + i + 1); });
  const t = n + 7.5;
  return Math.sqrt(2 * Math.PI) * t ** (n + 0.5) * Math.exp(-t) * x;
}
/** 1.5 is one degree and thirty minutes: 1.3. The seconds follow in the next two places. */
export function toDms(v) {
  const s = Math.sign(v), a = Math.abs(v); let d = Math.floor(a), sec = Number(((a - d) * 3600).toPrecision(12)), m = Math.floor(sec / 60); sec -= m * 60;
  if (sec > 59.9999999999) { sec = 0; m++; } if (m === 60) { m = 0; d++; }
  return s * tidy(d + m / 100 + sec / 10000);
}
export function fromDms(v) {
  const s = Math.sign(v), a = Number(Math.abs(v).toPrecision(14)), d = Math.floor(a), rest = Number(((a - d) * 100).toPrecision(12)), m = Math.floor(rest);
  return s * tidy(d + m / 60 + (rest - m) / 36);
}

export class Scientific {
  constructor(value = 0, memory = 0) { this.memory = memory; this.base = 'dec'; this.word = 'qword'; this.angle = 'deg'; this.inv = false; this.hyp = false; this.fe = false; this.data = null; this.clear(); this.#set(value); this.entered = value !== 0; }
  clear() { this.stack = []; this.value = this.#zero(); this.text = null; this.fresh = true; this.entered = false; this.last = null; this.error = ''; }

  get whole() { return this.base !== 'dec'; }
  get parens() { return this.stack.filter((s) => s.paren).length; }
  get display() { return this.text ?? this.format(this.value); }
  format(v) {
    if (this.whole) return v.toString(BASES[this.base]).toUpperCase();
    if (this.fe) return v.toExponential(14).replace(/\.?0+e/, 'e');
    return formatNumber(v);
  }
  #zero() { return this.whole ? 0n : 0; }
  #wrap(n) { return BigInt.asUintN(WORDS[this.word], n); }
  /** Turns any number into one this number system can hold. */
  #cast(n) {
    if (typeof n === 'bigint') return this.whole ? this.#wrap(n) : Number(n);
    if (!Number.isFinite(n)) throw new Oops(BIG);
    return this.whole ? this.#wrap(BigInt(Math.trunc(n))) : Math.abs(n) < 1e-300 ? 0 : n;
  }
  #set(n) { this.value = this.#cast(n); this.text = null; this.fresh = true; }

  setBase(base) { if (this.error) return; const old = this.value, at = this.base; this.base = base; if (at === base) return; if (base !== 'dec') this.fe = false; for (const s of this.stack) if (!s.paren) s.a = this.#cast(s.a); if (this.last) this.last.b = this.#cast(this.last.b); this.#set(old); }
  setWord(word) { this.word = word; if (this.whole && !this.error) { for (const s of this.stack) if (!s.paren) s.a = this.#wrap(s.a); this.#set(this.value); } }

  /** Puts a number on the display, as if it had been worked out. */
  load(n) { if (!this.error) { this.#set(n); this.entered = true; } }

  /** Can this key be used now? */
  allows(key) {
    if (/^[0-9A-F]$/.test(key)) return parseInt(key, 16) < BASES[this.base];
    if (['ave', 'sum', 'dev', 'dat'].includes(key)) return !!this.data;
    return !(this.whole && DECIMAL_ONLY.includes(key));
  }

  press(key) {
    if (key === 'Clr') { this.clear(); this.inv = this.hyp = false; return this; }
    if (this.error) { if (key === 'CE') this.clear(); return this; }
    if (!this.allows(key)) return this;
    try { this.#press(key); } catch (e) { if (!(e instanceof Oops)) throw e; this.error = e.message; this.stack = []; this.value = this.#zero(); this.text = null; this.fresh = true; }
    return this;
  }

  #digit(d) {
    if (this.fresh) { this.text = null; this.fresh = false; this.value = this.#zero(); }
    const t = this.text ?? '0', exp = t.match(/^(.*e[+-])(\d*)$/);
    if (exp) this.text = exp[1] + String(Number(exp[2] + d) % 1000 === Number(exp[2] + d) ? Number(exp[2] + d) : Number(exp[2]));
    else if (this.whole) { const n = this.value * BigInt(BASES[this.base]) + BigInt(parseInt(d, 16)); if (n === this.#wrap(n)) { this.value = n; this.text = this.format(n); } return; }
    else if (t.replace(/[-.]/g, '').length < 16) this.text = t === '0' ? d : t === '-0' ? `-${d}` : t + d;
    else this.text = t;
    this.value = Number(this.text);
    if (!Number.isFinite(this.value)) { this.text = exp?.[0] ?? t; this.value = Number(this.text); }
  }

  #press(key) {
    const inv = this.inv, v = this.value;
    if (/^[0-9A-F]$/.test(key)) { this.#digit(key); this.entered = true; return; }
    if (key in ORDER || key === 'lsh') { this.#operator(key === 'lsh' && inv ? 'rsh' : key === 'pow' && inv ? 'root' : key); if (['lsh', 'pow'].includes(key)) this.inv = false; return; }
    switch (key) {
      case '.': if (this.fresh) { this.text = '0'; this.fresh = false; } if (!/[.e]/.test(this.text ?? '0')) this.text = `${this.text ?? '0'}.`; this.value = Number(this.text); this.entered = true; return;
      case 'exp': if (this.fresh || this.text === null) this.text = this.fresh && !this.entered ? '0' : this.format(v); this.fresh = false; if (!this.text.includes('e')) this.text += `${this.text.includes('.') ? '' : '.'}e+0`; this.value = Number(this.text); this.entered = true; return;
      case 'CE': this.#set(this.#zero()); return;
      case 'Back': {
        if (this.fresh || this.text === null) return;
        const e = this.text.match(/^(.*)e([+-])(\d+)$/);
        if (e) this.text = e[3].length > 1 ? `${e[1]}e${e[2]}${e[3].slice(0, -1)}` : e[3] !== '0' ? `${e[1]}e${e[2]}0` : e[1];
        else { this.text = this.text.slice(0, -1); if (!this.text || this.text === '-') this.text = '0'; }
        this.value = this.whole ? BigInt(`${{ hex: '0x', oct: '0o', bin: '0b' }[this.base]}${this.text}`) : Number(this.text); return;
      }
      case '+/-':
        if (this.whole) this.#set(-v);
        else if (!this.fresh && this.text !== null) { this.text = this.text.includes('e') ? this.text.replace(/e([+-])/, (_, s) => `e${s === '+' ? '-' : '+'}`) : this.text.startsWith('-') ? this.text.slice(1) : `-${this.text}`; this.value = Number(this.text); return; } else this.#set(-v);
        this.entered = true; return;
      case '(': if (this.parens < MAX_PARENS) { this.stack.push({ paren: true }); this.#set(this.#zero()); this.entered = false; } return;
      case ')': if (this.parens) { this.#reduce(-1); this.stack.pop(); this.entered = true; this.fresh = true; this.text = null; } return;
      case '=': this.#equals(); return;
      case 'MC': this.memory = 0; return;
      case 'MR': this.#set(this.memory); this.entered = true; return;
      case 'MS': this.memory = Number(v); this.fresh = true; return;
      case 'M+': this.memory = tidy(this.memory + Number(v)); this.fresh = true; return;
      case 'fe': this.fe = !this.fe; this.text = null; this.fresh = true; return;
      case 'dat': this.data.push(Number(v)); this.fresh = true; return;
      default: this.#set(this.#fn(key, v)); this.entered = true; this.inv = false; this.hyp = false;
    }
  }

  #operator(op) {
    const top = this.stack.at(-1);
    if (top && !top.paren && !this.entered) top.op = op; // a second operator replaces the first
    else { this.#reduce(ORDER[op]); this.stack.push({ a: this.value, op }); }
    this.fresh = true; this.text = null; this.entered = false; this.last = null;
  }
  /** Works out what is waiting, back to a parenthesis or an operator that binds less than `order`. */
  #reduce(order) { for (let top; (top = this.stack.at(-1)) && !top.paren && ORDER[top.op] >= order;) { this.stack.pop(); this.#set(this.#apply(top.a, top.op, this.value)); } }
  #equals() {
    if (!this.stack.length) { if (this.last) this.#set(this.#apply(this.value, this.last.op, this.last.b)); this.text = null; this.fresh = true; this.entered = true; return; }
    const top = this.stack.at(-1), last = top.paren ? null : { op: top.op, b: this.value };
    while (this.stack.length) { this.#reduce(-1); if (this.stack.at(-1)?.paren) this.stack.pop(); }
    this.last = last; this.text = null; this.fresh = true; this.entered = true;
  }

  #apply(a, op, b) {
    if ((op === '/' || op === 'mod') && !Number(b)) throw new Oops(ZERO);
    if (['and', 'or', 'xor', 'lsh', 'rsh'].includes(op)) {
      const w = (n) => (typeof n === 'bigint' ? n : BigInt(Math.trunc(n))), x = w(a), y = w(b);
      if (op === 'and') return x & y; if (op === 'or') return x | y; if (op === 'xor') return x ^ y;
      if (y < 0n) throw new Oops(BAD);
      return y >= 64n ? 0n : op === 'lsh' ? BigInt.asIntN(65, x << y) : x >> y;
    }
    if (this.whole) {
      if (op === 'pow') { let r = 1n, base = a; for (let e = b; e > 0n; e >>= 1n) { if (e & 1n) r = this.#wrap(r * base); base = this.#wrap(base * base); } return r; }
      if (op === 'root') { if (!b) throw new Oops(BAD); return Number(a) ** (1 / Number(b)); }
      return { '+': a + b, '-': a - b, '*': a * b, '/': b ? a / b : 0n, mod: b ? a % b : 0n }[op];
    }
    if (op === 'root') { if (!b || (a < 0 && Math.abs(b % 2) !== 1)) throw new Oops(BAD); return Math.sign(a) * Math.abs(a) ** (1 / b); }
    if (op === 'pow' && ((a === 0 && b < 0) || (a < 0 && !Number.isInteger(b)))) throw new Oops(BAD);
    return tidy({ '+': a + b, '-': a - b, '*': a * b, '/': a / b, mod: a % b, pow: a ** b }[op]);
  }

  #fn(key, raw) {
    const v = Number(raw), { inv, hyp, whole } = this, ok = (n) => { if (Number.isNaN(n)) throw new Oops(BAD); return n; };
    const turn = TURN[this.angle], rad = (n) => (n / turn) * 2 * Math.PI, back = (n) => (n / (2 * Math.PI)) * turn;
    switch (key) {
      case 'sin': case 'cos': case 'tan': {
        if (hyp) return ok(Math[inv ? `a${key}h` : `${key}h`](v));
        if (inv) return ok(back(Math[`a${key}`](v)));
        if (key === 'tan' && Math.abs(Math.cos(rad(v))) < 1e-15 * Math.max(1, Math.abs(rad(v)))) throw new Oops(BAD);
        return Number(Math[key](rad(v % turn)).toFixed(15));
      }
      case 'ln': if (inv) return Math.exp(v); if (v <= 0) throw new Oops(BAD); return Math.log(v);
      case 'log': if (inv) return 10 ** v; if (v <= 0) throw new Oops(BAD); return Math.log10(v);
      case 'sq': if (inv) return ok(Math.sqrt(v)); return whole ? raw * raw : v * v;
      case 'cube': if (inv) return Math.cbrt(v); return whole ? raw * raw * raw : v ** 3;
      case 'fact': if (!whole) return ok(factorial(v)); { let r = 1n; for (let i = 2n; i <= raw && i <= 70n; i++) r = this.#wrap(r * i); return r; }
      case '1/x': if (!v) throw new Oops(ZERO); return 1 / v;
      case 'pi': return inv ? 2 * Math.PI : Math.PI;
      case 'dms': return inv ? fromDms(v) : toDms(v);
      case 'int': return inv ? (whole ? 0 : v - Math.trunc(v)) : (whole ? raw : Math.trunc(v));
      case 'not': return whole ? ~raw : -Math.trunc(v) - 1;
      case 'ave': case 'sum': case 'dev': {
        const d = this.data, n = d.length, sum = d.reduce((a, b) => a + (inv && key !== 'dev' ? b * b : b), 0);
        if (key === 'sum') return sum; if (!n || (key === 'dev' && !inv && n < 2)) throw new Oops(key === 'dev' && n ? BAD : ZERO);
        const mean = sum / n; return key === 'ave' ? mean : Math.sqrt(d.reduce((a, b) => a + (b - mean) ** 2, 0) / (inv ? n : n - 1));
      }
      default: return raw;
    }
  }
}
