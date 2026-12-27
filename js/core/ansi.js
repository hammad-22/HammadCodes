// A terminal screen that understands ANSI codes: colors, cursor moves and
// clearing. No DOM: whoever draws it reads `lines` and `dirty`.
const blank = () => ({ ch: ' ', fg: 7, bg: 0 }), num = (s, d) => (s === '' || s === undefined ? d : Math.min(9999, parseInt(s, 10) || 0));

export class Screen {
  constructor(cols = 80, rows = 24, keep = 500) { Object.assign(this, { cols, rows, keep, plain: false }); this.reset(); }
  reset() { this.history = []; this.lines = Array.from({ length: this.rows }, () => this.#row()); this.x = this.y = 0; this.pen = { fg: 7, bg: 0, bold: false, flip: false }; this.saved = [0, 0]; this.wait = ''; this.wrap = false; this.dirty = new Set(this.lines.keys()); this.scrolled = 0; this.bell = false; }
  #row() { return Array.from({ length: this.cols }, blank); }
  #down() { if (this.y < this.rows - 1) { this.y++; return; } this.history.push(this.lines.shift()); if (this.history.length > this.keep) this.history.shift(); this.lines.push(this.#row()); this.scrolled++; this.#all(); }
  #all() { for (let i = 0; i < this.rows; i++) this.dirty.add(i); }
  #put(ch) {
    if (this.wrap) { this.x = 0; this.#down(); this.wrap = false; }
    const { fg, bg, bold, flip } = this.pen, f = bold && fg < 8 ? fg + 8 : fg; this.lines[this.y][this.x] = flip ? { ch, fg: bg, bg: f % 8 } : { ch, fg: f, bg }; this.dirty.add(this.y);
    if (this.x === this.cols - 1) this.wrap = true; else this.x++;
  }
  #wipe(y, from, to) { for (let i = from; i < to; i++) this.lines[y][i] = blank(); this.dirty.add(y); }
  write(text) {
    let s = this.wait + text; this.wait = '';
    for (let i = 0; i < s.length; ) {
      const c = s[i];
      if (c === '\x1b' && !this.plain) {
        const rest = s.slice(i, i + 40), m = /^\x1b\[([?0-9;]*)([@-~])/.exec(rest); if (m) { this.#code(m[2], m[1].replace(/^\?/, '').split(';')); i += m[0].length; continue; }
        if (/^\x1b(\[[?0-9;]*)?$/.test(rest) && rest.length < 40) { this.wait = rest; break; } // the rest of the code has not come yet
        if (rest[1] === 'c') { const h = this.history; this.reset(); this.history = h; i += 2; continue; } if (rest[1] === '7') { this.saved = [this.x, this.y]; i += 2; continue; } if (rest[1] === '8') { [this.x, this.y] = this.saved; i += 2; continue; }
        i++; continue;
      }
      const ch = String.fromCodePoint(s.codePointAt(i)); i += ch.length;
      if (ch === '\r') { this.x = 0; this.wrap = false; } else if (ch === '\n') { this.wrap = false; this.#down(); } else if (ch === '\b') { if (this.x) this.x--; this.wrap = false; } else if (ch === '\t') this.x = Math.min(this.cols - 1, (this.x >> 3) * 8 + 8); else if (ch === '\x07') this.bell = true; else if (ch === '\f') { this.#code('J', ['2']); this.x = this.y = 0; } else if (ch >= ' ') this.#put(ch);
    }
  }
  #code(kind, p) {
    const n = num(p[0], 1) || 1, line = this.lines[this.y]; this.wrap = false;
    if (kind === 'A') this.y = Math.max(0, this.y - n); else if (kind === 'B') this.y = Math.min(this.rows - 1, this.y + n); else if (kind === 'C') this.x = Math.min(this.cols - 1, this.x + n); else if (kind === 'D') this.x = Math.max(0, this.x - n);
    else if (kind === 'H' || kind === 'f') { this.y = Math.min(this.rows, n) - 1; this.x = Math.min(this.cols, num(p[1], 1) || 1) - 1; } else if (kind === 'G') this.x = Math.min(this.cols, n) - 1;
    else if (kind === 'J') { const w = num(p[0], 0); if (w === 0) { this.#wipe(this.y, this.x, this.cols); for (let y = this.y + 1; y < this.rows; y++) this.#wipe(y, 0, this.cols); } else if (w === 1) { this.#wipe(this.y, 0, this.x + 1); for (let y = 0; y < this.y; y++) this.#wipe(y, 0, this.cols); } else { for (let y = 0; y < this.rows; y++) this.#wipe(y, 0, this.cols); this.x = this.y = 0; } }
    else if (kind === 'K') { const w = num(p[0], 0); this.#wipe(this.y, w === 0 ? this.x : 0, w === 1 ? this.x + 1 : this.cols); } else if (kind === 'P') { line.splice(this.x, n); while (line.length < this.cols) line.push(blank()); this.dirty.add(this.y); }
    else if (kind === 's') this.saved = [this.x, this.y]; else if (kind === 'u') [this.x, this.y] = this.saved;
    else if (kind === 'm') for (const v of p.map((q) => num(q, 0))) {
      const o = this.pen; if (v === 0) Object.assign(o, { fg: 7, bg: 0, bold: false, flip: false }); else if (v === 1) o.bold = true; else if (v === 22) o.bold = false; else if (v === 7) o.flip = true; else if (v === 27) o.flip = false; else if (v >= 30 && v < 38) o.fg = v - 30; else if (v === 39) o.fg = 7; else if (v >= 40 && v < 48) o.bg = v - 40; else if (v === 49) o.bg = 0; else if (v >= 90 && v < 98) o.fg = v - 82;
    }
  }
  /** A line as runs of the same color. */
  static runs(line) { const out = []; let end = line.length; while (end && line[end - 1].ch === ' ' && !line[end - 1].bg) end--; for (const c of line.slice(0, end)) { const l = out.at(-1); if (l && l.fg === c.fg && l.bg === c.bg) l.text += c.ch; else out.push({ text: c.ch, fg: c.fg, bg: c.bg }); } return out; }
  text() { return [...this.history, ...this.lines].map((l) => l.map((c) => c.ch).join('').trimEnd()).join('\n').trimEnd(); }
}
