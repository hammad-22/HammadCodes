// Pocket-calculator logic: immediate execution, repeat equals, percent, memory.
const MAX = 16;
const tidy = (n) => (Number.isFinite(n) ? Number(n.toPrecision(14)) : NaN);
export function formatNumber(n) {
  if (!Number.isFinite(n)) return 'Error';
  if (Object.is(n, -0)) n = 0;
  const abs = Math.abs(n);
  if (abs !== 0 && (abs >= 1e16 || abs < 1e-9)) return n.toExponential(9).replace(/\.?0+e/, 'e');
  return String(tidy(n)).includes('e') ? tidy(n).toFixed(15).replace(/\.?0+$/, '') : String(tidy(n));
}
const apply = (a, op, b) => tidy({ '+': a + b, '-': a - b, '*': a * b, '/': b === 0 ? NaN : a / b }[op]);

export class Calculator {
  constructor() { this.memory = 0; this.clear(); }
  clear() { this.display = '0'; this.acc = null; this.op = null; this.fresh = true; this.entered = false; this.last = null; this.error = ''; }
  get value() { return Number(this.display); }
  #show(n, message = 'Cannot calculate that') { if (Number.isFinite(n)) this.display = formatNumber(n); else { this.error = message; this.display = '0'; } this.fresh = true; }
  press(key) {
    if (key === 'C') { this.clear(); return this; }
    if (this.error) { if (key === 'CE') this.clear(); return this; } // locked until cleared, like the real thing
    if (/^[0-9.%]$|^(sqrt|1\/x|MR|\+\/-)$/.test(key)) this.entered = true; // an operand exists, typed or computed
    if (/^[0-9]$/.test(key)) { if (this.fresh) { this.display = key; this.fresh = false; } else if (this.display.replace(/[-.]/g, '').length < MAX) this.display = this.display === '0' ? key : this.display === '-0' ? `-${key}` : this.display + key; }
    else if (key === '.') { if (this.fresh) { this.display = '0.'; this.fresh = false; } else if (!this.display.includes('.')) this.display += '.'; }
    else if (key === 'CE') { this.display = '0'; this.fresh = true; }
    else if (key === 'Back') { if (!this.fresh) { this.display = this.display.slice(0, -1); if (!this.display || this.display === '-') this.display = '0'; } }
    else if (key === '+/-') { if (this.fresh) { this.#show(-this.value); } else this.display = this.display.startsWith('-') ? this.display.slice(1) : `-${this.display}`; }
    else if (['+', '-', '*', '/'].includes(key)) { if (this.op && this.entered) this.#equals(false); if (!this.error) { this.acc = this.value; this.op = key; this.fresh = true; this.entered = false; this.last = null; } }
    else if (key === '=') this.#equals(true);
    else if (key === '%') this.#show(this.acc !== null && this.op ? tidy(this.op === '+' || this.op === '-' ? this.acc * this.value / 100 : this.value / 100) : this.value / 100);
    else if (key === 'sqrt') this.#show(this.value < 0 ? NaN : tidy(Math.sqrt(this.value)), 'Invalid input for square root');
    else if (key === '1/x') this.#show(this.value === 0 ? NaN : tidy(1 / this.value), 'Cannot divide by zero');
    else if (key === 'MC') this.memory = 0;
    else if (key === 'MR') this.#show(this.memory);
    else if (key === 'MS') { this.memory = this.value; this.fresh = true; }
    else if (key === 'M+') { this.memory = tidy(this.memory + this.value); this.fresh = true; }
    return this;
  }
  #equals(final) {
    let a, op, b;
    if (this.op) { a = this.acc; op = this.op; b = this.value; } else if (final && this.last) { a = this.value; ({ op, b } = this.last); } else { this.fresh = true; return; }
    const r = apply(a, op, b);
    this.#show(r, op === '/' && b === 0 ? 'Cannot divide by zero' : 'Number is too large');
    this.acc = null;
    this.op = null;
    if (final) this.last = { op, b };
  }
}
