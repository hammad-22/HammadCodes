// American checkers rules and the computer player. No DOM.
// 1 is a black man and 2 a black king (black moves first, up the board); red is negative.
const SKILL = { beginner: 2, intermediate: 5, expert: 7 };
export const LEVELS = Object.keys(SKILL);
const side = (v) => Math.sign(v), inside = (x, y) => x >= 0 && y >= 0 && x < 8 && y < 8;
const steps = (v) => (Math.abs(v) === 2 ? [[-1, -1], [1, -1], [-1, 1], [1, 1]] : v > 0 ? [[-1, -1], [1, -1]] : [[-1, 1], [1, 1]]);
export const isDark = (i) => ((i & 7) + (i >> 3)) % 2 === 1;

function jumps(b, from, v, path, taken, out) {
  const x = path.at(-1) & 7, y = path.at(-1) >> 3; let more = false;
  for (const [dx, dy] of steps(v)) {
    const mx = x + dx, my = y + dy, tx = x + 2 * dx, ty = y + 2 * dy; if (!inside(tx, ty)) continue;
    const mid = my * 8 + mx, to = ty * 8 + tx;
    if (side(b[mid]) !== -side(v) || taken.includes(mid) || (b[to] && to !== from)) continue;
    more = true;
    if (Math.abs(v) === 1 && ty === (v > 0 ? 0 : 7)) out.push({ path: [...path, to], taken: [...taken, mid] }); // a new king stops there
    else jumps(b, from, v, [...path, to], [...taken, mid], out);
  }
  if (!more && taken.length) out.push({ path, taken });
}
/** Every legal move. When a jump is possible, only jumps are legal. */
export function moves(b, who) {
  const caught = [], plain = [];
  for (let i = 0; i < 64; i++) {
    if (side(b[i]) !== who) continue;
    jumps(b, i, b[i], [i], [], caught);
    if (caught.length) continue;
    for (const [dx, dy] of steps(b[i])) { const x = (i & 7) + dx, y = (i >> 3) + dy; if (inside(x, y) && !b[y * 8 + x]) plain.push({ path: [i, y * 8 + x], taken: [] }); }
  }
  return caught.length ? caught : plain;
}
export function apply(b, m) {
  const n = b.slice(), to = m.path.at(-1), v = n[m.path[0]];
  n[m.path[0]] = 0; for (const t of m.taken) n[t] = 0;
  n[to] = Math.abs(v) === 1 && (to >> 3) === (v > 0 ? 0 : 7) ? v * 2 : v;
  return n;
}
function rate(b, who) {
  let s = 0;
  for (let i = 0; i < 64; i++) {
    const v = b[i]; if (!v) continue;
    const y = i >> 3, x = i & 7, mid = x > 1 && x < 6 ? 3 : 0;
    s += side(v) * (Math.abs(v) === 2 ? 165 + mid * 2 + (y > 1 && y < 6 ? 6 : 0) : 100 + (v > 0 ? 7 - y : y) * 3 + mid + (y === (v > 0 ? 7 : 0) ? 8 : 0));
  }
  return s * who;
}
function search(b, who, depth, lo, hi) {
  const list = moves(b, who);
  if (!list.length) return -10000 - depth;
  if (depth <= 0 && !list[0].taken.length) return rate(b, who);
  if (depth < -8) return rate(b, who);
  for (const m of list) { const s = -search(apply(b, m), -who, depth - 1, -hi, -lo); if (s >= hi) return s; if (s > lo) lo = s; }
  return lo;
}

export class Checkers {
  constructor(rng = Math.random) {
    this.rng = rng; this.turn = 1; this.winner = null; this.quiet = 0; this.last = null; this.past = [];
    this.board = Array.from({ length: 64 }, (_, i) => (!isDark(i) ? 0 : i < 24 ? -1 : i >= 40 ? 1 : 0));
  }
  get over() { return this.winner !== null; }
  legal() { return this.over ? [] : moves(this.board, this.turn); }
  count(who) { return this.board.filter((v) => side(v) === who).length; }
  play({ path }) {
    const m = this.legal().find((l) => l.path.join() === path.join()); if (!m) return false;
    const man = Math.abs(this.board[m.path[0]]) === 1;
    this.past.push({ board: this.board, turn: this.turn, quiet: this.quiet, last: this.last });
    this.board = apply(this.board, m); this.last = m; this.quiet = man || m.taken.length ? 0 : this.quiet + 1;
    if (!moves(this.board, -this.turn).length) this.winner = this.turn; else if (this.quiet >= 80) this.winner = 0; // forty moves each without progress
    this.turn = -this.turn;
    return true;
  }
  undo(who = 1) {
    let p = null; while (this.past.length) { p = this.past.pop(); if (p.turn === who) break; p = null; }
    if (!p) return false; Object.assign(this, p, { winner: null }); return true;
  }
  choose(level = 'intermediate') {
    const list = this.legal(); if (list.length < 2) return list[0] || null;
    if (level === 'beginner' && this.rng() < 0.3) return list[Math.floor(this.rng() * list.length)];
    let best = -Infinity, pick = [];
    for (const m of list) { const s = -search(apply(this.board, m), -this.turn, SKILL[level] - 1, -Infinity, Infinity); if (s > best) { best = s; pick = [m]; } else if (s === best) pick.push(m); }
    return pick[Math.floor(this.rng() * pick.length)];
  }
}
