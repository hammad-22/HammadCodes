// Backgammon rules and a computer player. No DOM.
// Each side counts points from its own end: 1 to 24, with 25 the bar and 0 the
// tray. My point p is the other side's point 25 - p. Side 0 is the person.
export const LEVELS = ['beginner', 'intermediate', 'expert'];
const START = { 24: 2, 13: 5, 8: 3, 6: 5 };
const fresh = () => Array.from({ length: 26 }, (_, p) => START[p] || 0);
const copy = (b) => [[...b[0]], [...b[1]]];

const highest = (a) => { let p = 25; while (p && !a[p]) p--; return p; };
/** Where a checker on point `from` lands with this die, or null. */
export function target(b, side, from, die) {
  const me = b[side], other = b[1 - side], top = highest(me);
  if (!me[from] || (me[25] && from !== 25)) return null;
  const to = from - die;
  if (to > 0) return other[25 - to] > 1 ? null : to;
  return top <= 6 && (to === 0 || from === top) ? 0 : null; // bearing off
}
/** Moves a checker in place and says whether it hit. */
export function shift(b, side, from, to) {
  b[side][from]--; b[side][to]++;
  if (to && b[1 - side][25 - to] === 1) { b[1 - side][25 - to] = 0; b[1 - side][25]++; return true; }
  return false;
}
/** Every way to play the dice as far as the rules demand: [{ steps, board }], one for each different result. */
export function plays(b, side, dice) {
  const found = new Map(); let most = 0;
  const walk = (now, left, steps) => {
    let moved = false;
    for (const die of new Set(left)) for (let from = 25; from; from--) {
      const to = target(now, side, from, die); if (to === null) continue;
      moved = true; const next = copy(now), rest = [...left]; rest.splice(rest.indexOf(die), 1); shift(next, side, from, to); walk(next, rest, [...steps, { from, to, die }]);
    }
    if (moved || steps.length < most) return;
    if (steps.length > most) { most = steps.length; found.clear(); }
    const key = `${now}${steps.length === 1 ? steps[0].die : ''}`; if (!found.has(key)) found.set(key, { steps, board: now });
  };
  if (dice.length < 3) for (const order of dice[0] === dice[1] ? [dice] : [dice, [...dice].reverse()]) walk(b, order, []); else walkSame(b, side, dice, found);
  let list = [...found.values()]; most = Math.max(0, ...list.map((l) => l.steps.length)); list = list.filter((l) => l.steps.length === most);
  if (most === 1 && new Set(dice).size === 2) { const big = Math.max(...dice), high = list.filter((l) => l.steps[0].die === big); if (high.length) list = high; } // only one die fits: it must be the larger
  return most ? list : [];
}
/** Doubles: the same die up to four times, from the back so that no order is tried twice. */
function walkSame(b, side, dice, found) {
  const walk = (now, n, start, steps) => {
    let moved = false;
    if (n) for (let from = start; from; from--) { const to = target(now, side, from, dice[0]); if (to === null) continue; moved = true; const next = copy(now); shift(next, side, from, to); walk(next, n - 1, 25, [...steps, { from, to, die: dice[0] }]); }
    if (!moved) { const key = String(now); if (!found.has(key) || found.get(key).steps.length < steps.length) found.set(key, { steps, board: now }); }
  };
  walk(b, dice.length, 25, []);
}
export const pips = (a) => a.reduce((n, c, p) => n + c * p, 0);
/** Ways out of 36 that a checker `gap` points away gets hit, ignoring blocks. */
const SHOTS = [0, 11, 12, 14, 15, 15, 17, 6, 6, 5, 3, 2, 3, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 0, 1];

/** How good a position is for a side that has just moved. */
export function value(b, side) {
  const me = b[side], other = b[1 - side], mine = highest(me), theirs = highest(other), race = mine + theirs < 25;
  let v = (pips(other) - pips(me)) * (race ? 1.2 : 0.75) + me[0] * (race ? 9 : 5) - other[0] * 5;
  if (race) return v - me.reduce((n, c, p) => n + (p > 6 && p < 25 ? c * 1.5 : 0), 0) - (me[1] + me[2]) * 0.4;
  let run = 0, best = 0, home = 0;
  for (let p = 1; p <= 24; p++) {
    if (me[p] > 1) { run++; best = Math.max(best, run); if (p <= 6) { home++; v += [0, 3, 5, 8, 11, 12, 11][p]; } else if (p <= 11) v += 6; else if (p >= 18 && p < 24) v += 8; } else run = 0;
    if (me[p] > 3) v -= (me[p] - 3);
    if (me[p] === 1) { // a lone checker
      let shots = 0; for (let q = 1; q < 25; q++) if (other[q + 25 - p]) shots += SHOTS[q] / (1 + Math.max(0, q - 6) * 0.05);
      if (other[25] && 25 - p <= 6) shots += SHOTS[25 - p];
      v -= Math.min(shots, 34) / 36 * ((25 - p) * 0.75 + 7 + (other.slice(1, 7).filter((c) => c > 1).length) * 4);
    }
  }
  v += [0, 0, 2, 6, 14, 24, 40][Math.min(best, 6)] + other[25] * (9 + home * 5) - me[25] * 20;
  return v;
}

export class Backgammon {
  constructor({ rng = Math.random } = {}) {
    this.rng = rng; this.board = [fresh(), fresh()]; this.past = []; this.winner = -1;
    do { this.dice = [this.#die(), this.#die()]; } while (this.dice[0] === this.dice[1]);
    this.turn = this.dice[0] > this.dice[1] ? 0 : 1; this.#begin();
  }
  #die() { return 1 + Math.floor(this.rng() * 6); }
  #begin() { this.left = this.dice[0] === this.dice[1] ? Array(4).fill(this.dice[0]) : [...this.dice]; this.options = plays(this.board, this.turn, this.left); this.past = []; }
  get over() { return this.winner >= 0; }
  /** Whether the side to move has a move left. */
  get stuck() { return !this.over && !this.legal().length; }
  /** The single steps that can come next and still use as many dice as the rules demand. */
  legal() {
    if (this.over || !this.left.length) return [];
    if (!this.past.length) this.length = this.options[0]?.steps.length || 0;
    if (this.past.length >= this.length) return [];
    const need = this.length - this.past.length, out = [], one = this.length === 1 && this.options.length ? new Set(this.options.map((o) => o.steps[0].die)) : null;
    for (const die of new Set(this.left)) {
      if (one && !one.has(die)) continue;
      const rest = [...this.left]; rest.splice(rest.indexOf(die), 1);
      for (let from = 25; from; from--) {
        const to = target(this.board, this.turn, from, die); if (to === null) continue;
        if (need > 1) { const b = copy(this.board); shift(b, this.turn, from, to); if (plays(b, this.turn, rest).reduce((n, p) => Math.max(n, p.steps.length), 0) < need - 1) continue; }
        out.push({ from, to, die });
      }
    }
    return out;
  }
  /** Places one checker can reach now, with the steps that take it there. */
  reach(from) {
    const map = new Map(), trail = [];
    const walk = (at) => { for (const m of this.legal().filter((x) => x.from === at)) { const path = [...trail, m]; if (!map.has(m.to) || map.get(m.to).length > path.length) map.set(m.to, path); if (!m.to) continue; trail.push(m); this.step(m); if (!this.over) walk(m.to); this.back(); trail.pop(); } };
    walk(from); return map;
  }
  step({ from, to, die }) {
    const m = this.legal().find((x) => x.from === from && x.to === to && x.die === die); if (!m) return null;
    this.past.push({ board: copy(this.board), left: [...this.left] }); this.left.splice(this.left.indexOf(die), 1);
    const hit = shift(this.board, this.turn, from, to); if (this.board[this.turn][0] === 15) this.winner = this.turn;
    return { hit };
  }
  back() { const p = this.past.pop(); if (!p) return false; this.board = p.board; this.left = p.left; this.winner = -1; return true; }
  /** Hands the dice over. Only when the side to move has nothing left to play. */
  pass() { if (this.over || this.legal().length) return false; this.turn = 1 - this.turn; this.dice = [this.#die(), this.#die()]; this.#begin(); return true; }
  /** 1 for a win, 2 when the loser took nothing off, 3 when they also have a checker on the bar or in the winner's home. */
  get stake() { if (!this.over) return 0; const l = this.board[1 - this.winner]; return l[0] ? 1 : l.slice(19).some(Boolean) ? 3 : 2; }
  choose(level = 'intermediate') {
    const side = this.turn, list = plays(this.board, side, this.left); if (!list.length) return [];
    const slack = { beginner: 60, intermediate: 20, expert: 0 }[level];
    return list.map((l) => [value(l.board, side) + (l.board[side][0] === 15 ? 1000 : 0) + this.rng() * slack, l.steps]).reduce((a, x) => (x[0] > a[0] ? x : a))[1];
  }
}
