// Spades rules and three computer players. No DOM. Cards are { s, r, id } with
// suits 0 spades, 1 hearts, 2 clubs, 3 diamonds, and the ace (r 1) high.
// Seats 0 and 2 are partners against 1 and 3.
const rank = (c) => (c.r === 1 ? 14 : c.r);
const ORDER = [3, 2, 1, 0]; // diamonds, clubs, hearts, then spades on the right
const sortHand = (h) => h.sort((a, b) => ORDER.indexOf(a.s) - ORDER.indexOf(b.s) || rank(a) - rank(b));

/** Points one side gets for a hand: { points, bags } from its two bids and tricks. */
export function scoreSide(bids, tricks, bagsBefore = 0) {
  let points = 0, bags = 0, need = 0, took = 0;
  bids.forEach((b, i) => { if (b === 0) { points += tricks[i] ? -100 : 100; if (tricks[i]) took += tricks[i]; } else { need += b; took += tricks[i]; } });
  if (need) { if (took >= need) { points += need * 10; bags = took - need; } else points -= need * 10; } else bags = took;
  points += bags;
  if (Math.floor((bagsBefore + bags) / 10) > Math.floor(bagsBefore / 10)) points -= 100;
  return { points, bags };
}

export class Spades {
  constructor({ rng = Math.random, limit = 500, floor = -200 } = {}) { this.rng = rng; this.limit = limit; this.floor = floor; this.scores = [0, 0]; this.bags = [0, 0]; this.history = []; this.round = 0; this.dealer = 3; this.deal(); }
  deal() {
    const d = Array.from({ length: 52 }, (_, i) => ({ s: Math.floor(i / 13), r: (i % 13) + 1, id: i }));
    for (let i = 51; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    this.hands = [0, 1, 2, 3].map((p) => sortHand(d.slice(p * 13, p * 13 + 13)));
    this.taken = [[], [], [], []]; this.trick = []; this.bids = [null, null, null, null]; this.broken = false; this.played = 0; this.seen = new Set(); this.voids = [0, 1, 2, 3].map(() => new Set());
    this.turn = (this.dealer + 1) % 4; this.phase = 'bid';
  }
  get tricks() { return this.taken.map((t) => t.length / 4); }
  bid(n) {
    if (this.phase !== 'bid' || !Number.isInteger(n) || n < 0 || n > 13) return false;
    this.bids[this.turn] = n; this.turn = (this.turn + 1) % 4;
    if (this.bids.every((b) => b !== null)) { this.phase = 'play'; this.turn = (this.dealer + 1) % 4; }
    return true;
  }
  legal(p = this.turn) {
    const hand = this.hands[p]; if (this.phase !== 'play' || p !== this.turn) return [];
    if (!this.trick.length) { const plain = hand.filter((c) => c.s); return this.broken || !plain.length ? hand : plain; }
    const follow = hand.filter((c) => c.s === this.trick[0].card.s); return follow.length ? follow : hand;
  }
  play(id) {
    const p = this.turn, card = this.legal().find((c) => c.id === id); if (!card) return false;
    if (this.trick.length && card.s !== this.trick[0].card.s) this.voids[p].add(this.trick[0].card.s);
    this.hands[p] = this.hands[p].filter((c) => c !== card); this.trick.push({ p, card }); this.seen.add(id); this.played++; if (!card.s) this.broken = true;
    if (this.trick.length === 4) this.phase = 'trick'; else this.turn = (p + 1) % 4;
    return true;
  }
  /** Whether card a beats b when suit led was led. */
  #beats(a, b) { return a.s === b.s ? rank(a) > rank(b) : a.s === 0; }
  get best() { return this.trick.length ? this.trick.reduce((a, t) => (this.#beats(t.card, a.card) ? t : a)) : null; }
  get winner() { return this.best?.p ?? null; }
  collect() {
    if (this.phase !== 'trick') return null;
    const w = this.winner; this.taken[w].push(...this.trick.map((t) => t.card)); this.trick = []; this.turn = w; this.phase = 'play'; if (this.played === 52) this.#score();
    return w;
  }
  #score() {
    const row = [0, 1].map((k) => scoreSide([this.bids[k], this.bids[k + 2]], [this.tricks[k], this.tricks[k + 2]], this.bags[k]));
    row.forEach((r, k) => { this.scores[k] += r.points; this.bags[k] += r.bags; }); this.history.push(row.map((r) => r.points)); this.round++;
    const [a, b] = this.scores; this.phase = a !== b && (Math.max(a, b) >= this.limit || Math.min(a, b) <= this.floor) ? 'over' : 'scored';
  }
  next() { if (this.phase !== 'scored') return false; this.dealer = (this.dealer + 1) % 4; this.deal(); return true; }
  /** The side ahead: 0 for seats 0 and 2, 1 for seats 1 and 3. */
  get leader() { return this.scores[0] > this.scores[1] ? 0 : 1; }

  // ---- The computer players only use what a person in their seat could know ----
  chooseBid(p = this.turn) {
    const hand = this.hands[p], of = (s) => hand.filter((c) => c.s === s), spades = of(0); let n = 0;
    for (const s of [1, 2, 3]) { const l = of(s), has = (r) => l.some((c) => rank(c) === r); if (has(14)) n += l.length > 6 ? 0.6 : 1; if (has(13) && l.length > 1) n += l.length > 5 ? 0.3 : 0.7; if (has(12) && l.length > 2 && l.length < 5) n += 0.3; }
    for (const c of spades) n += rank(c) >= 13 ? 1 : rank(c) === 12 ? (spades.length > 2 ? 0.9 : 0.5) : rank(c) === 11 ? (spades.length > 3 ? 0.7 : 0.2) : 0;
    n += Math.max(0, spades.length - 4) * 0.8 + (spades.length > 1 && spades.length < 5 ? [1, 2, 3].filter((s) => of(s).length < 2).length * 0.5 : 0);
    const mate = this.bids[(p + 2) % 4], quiet = !spades.some((c) => rank(c) > 10) && spades.length < 4 && [1, 2, 3].every((s) => { const l = of(s).map(rank).sort((a, b) => a - b); return !l.length || (l[0] < 6 && (l.length < 2 || l[1] < 10) && !(l.length < 3 && l.at(-1) > 11)); });
    if (n < 0.8 && quiet && mate !== 0) return 0;
    return Math.max(1, Math.min(13 - (mate || 0), Math.round(n + 0.3)));
  }
  choosePlay(p = this.turn) {
    const can = this.legal(p); if (can.length <= 1) return can[0]?.id;
    const low = [...can].sort((a, b) => rank(a) - rank(b) || b.s - a.s), high = [...low].reverse(), mate = (p + 2) % 4, tricks = this.tricks;
    const nil = this.bids[p] === 0 && !tricks[p], need = (this.bids[p] || 0) + (this.bids[mate] || 0) - (this.bids[p] ? tricks[p] : 0) - (this.bids[mate] ? tricks[mate] : 0);
    const plainLow = [...can].sort((a, b) => (a.s === 0) - (b.s === 0) || rank(a) - rank(b)), out = (s, above) => { for (let r = above + 1; r <= 14; r++) { const id = s * 13 + (r === 14 ? 0 : r - 1); if (!this.seen.has(id) && !this.hands[p].some((c) => c.id === id)) return true; } return false; };
    const boss = (c) => !out(c.s, rank(c)); // nobody else can still hold a higher one of its suit
    if (!this.trick.length) {
      if (nil) return plainLow[0].id;
      const sure = can.filter((c) => boss(c) && (c.s === 0 || ![1, 3].some((k) => this.voids[(p + k) % 4].has(c.s))));
      if (need > 0 && sure.length) return (sure.find((c) => c.s) || sure[0]).id;
      const long = (c) => this.hands[p].filter((x) => x.s === c.s).length;
      return [...can].sort((a, b) => (a.s === 0) - (b.s === 0) || rank(a) - rank(b) || long(a) - long(b))[0].id;
    }
    const now = this.best, wins = (c) => this.#beats(c, now.card) && (c.s === this.trick[0].card.s || c.s === 0), last = this.trick.length === 3;
    const duck = high.filter((c) => !wins(c)), take = low.filter(wins);
    if (nil) return (duck.sort((a, b) => (b.s === 0) - (a.s === 0) || rank(b) - rank(a))[0] || low[0]).id;
    const mateNil = this.bids[mate] === 0 && !tricks[mate], held = now.p === mate && !mateNil && (last || boss(now.card) || (now.card.s === 0 && rank(now.card) > 9));
    if (mateNil && now.p === mate && take.length) return take[0].id; // cover a partner who bid nil
    if (held) return plainLow.find((c) => !wins(c))?.id ?? low[0].id;
    if (need <= 0) { const plain = duck.filter((c) => c.s); return (plain[0] || duck[0] || low[0]).id; } // enough tricks: extra ones cost points
    if (!take.length) return plainLow[0].id;
    const ruff = take.every((c) => c.s === 0) && this.trick[0].card.s !== 0;
    if (last || ruff) return take[0].id;
    const top = take.at(-1); return boss(top) || this.trick.length === 2 ? top.id : plainLow.find((c) => !wins(c))?.id ?? take[0].id;
  }
}
