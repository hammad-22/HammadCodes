// Reversi rules and the computer player. No DOM.
// 1 is black (moves first), -1 is white, 0 is empty.
const DIRS = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
export const LEVELS = { beginner: 1, intermediate: 3, expert: 5 };
// Corners are worth holding; the squares beside them give corners away.
const W = [120, -20, 20, 5, 5, 20, -20, 120, -20, -40, -5, -5, -5, -5, -40, -20, 20, -5, 15, 3, 3, 15, -5, 20, 5, -5, 3, 3, 3, 3, -5, 5];
const worth = (i) => W[i < 32 ? i : (7 - (i >> 3)) * 8 + (i & 7)];

/** The discs a move turns over, or an empty list when it is not legal. */
export function flips(b, i, who) {
  if (b[i]) return [];
  const x = i & 7, y = i >> 3, out = [];
  for (const [dx, dy] of DIRS) {
    const run = [];
    let a = x + dx, c = y + dy;
    while (a >= 0 && c >= 0 && a < 8 && c < 8 && b[c * 8 + a] === -who) { run.push(c * 8 + a); a += dx; c += dy; }
    if (run.length && a >= 0 && c >= 0 && a < 8 && c < 8 && b[c * 8 + a] === who) out.push(...run);
  }
  return out;
}
export const moves = (b, who) => { const out = []; for (let i = 0; i < 64; i++) if (!b[i] && flips(b, i, who).length) out.push(i); return out; };
export const count = (b, who) => b.reduce((n, v) => n + (v === who), 0);
const after = (b, i, who) => { const n = b.slice(); n[i] = who; for (const f of flips(b, i, who)) n[f] = who; return n; };

function rate(b, who) {
  let s = 0;
  for (let i = 0; i < 64; i++) if (b[i]) s += b[i] * who * worth(i);
  return s + 6 * (moves(b, who).length - moves(b, -who).length);
}
function search(b, who, depth, lo, hi, passed) {
  if (depth <= 0) return rate(b, who);
  const list = moves(b, who).sort((p, q) => worth(q) - worth(p));
  if (!list.length) return passed ? 10000 * (count(b, who) - count(b, -who)) : -search(b, -who, depth - 1, -hi, -lo, true);
  for (const i of list) { const s = -search(after(b, i, who), -who, depth - 1, -hi, -lo, false); if (s >= hi) return s; if (s > lo) lo = s; }
  return lo;
}

export class Reversi {
  constructor(rng = Math.random) {
    this.rng = rng;
    this.board = Array(64).fill(0);
    this.board[27] = this.board[36] = -1; this.board[28] = this.board[35] = 1;
    this.turn = 1; this.over = false; this.passed = 0; this.last = -1; this.past = [];
  }
  legal() { return this.over ? [] : moves(this.board, this.turn); }
  get score() { return { black: count(this.board, 1), white: count(this.board, -1) }; }
  /** Plays a square. Returns the discs turned over, or null when not legal. `passed` names a side that then had to miss its turn. */
  play(i) {
    if (this.over || !(i >= 0 && i < 64)) return null;
    const turned = flips(this.board, i, this.turn), who = this.turn;
    if (!turned.length) return null;
    this.past.push({ board: this.board, turn: who, last: this.last });
    this.board = after(this.board, i, who); this.last = i; this.passed = 0; this.turn = -who;
    if (!moves(this.board, -who).length) { if (moves(this.board, who).length) { this.turn = who; this.passed = -who; } else this.over = true; }
    return turned;
  }
  /** Goes back to the last position in which `who` was to move. */
  undo(who = 1) {
    let p = null;
    while (this.past.length) { p = this.past.pop(); if (p.turn === who) break; p = null; }
    if (!p) return false;
    Object.assign(this, p, { over: false, passed: 0 });
    return true;
  }
  choose(level = 'intermediate') {
    const list = this.legal(); if (!list.length) return -1;
    if (level === 'beginner' && this.rng() < 0.35) return list[Math.floor(this.rng() * list.length)];
    const left = count(this.board, 0), depth = level === 'expert' && left <= 9 ? left + 2 : LEVELS[level];
    let best = -Infinity, pick = [];
    for (const i of list) { const s = -search(after(this.board, i, this.turn), -this.turn, depth - 1, -Infinity, Infinity, false); if (s > best) { best = s; pick = [i]; } else if (s === best) pick.push(i); }
    return pick[Math.floor(this.rng() * pick.length)];
  }
}
