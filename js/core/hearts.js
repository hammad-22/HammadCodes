// Hearts rules and three computer players. No DOM. Cards are { s, r, id } with
// suits 0 spades, 1 hearts, 2 clubs, 3 diamonds, and the ace (r 1) high.
export const rank = (c) => (c.r === 1 ? 14 : c.r);
export const points = (c) => (c.s === 1 ? 1 : c.s === 0 && c.r === 12 ? 13 : 0);
const QUEEN = 11, TWO_CLUBS = 27; // ids
export const PASS = ['left', 'right', 'across', 'none'];
const TO = { left: 1, right: 3, across: 2 };
const ORDER = [2, 3, 0, 1]; // clubs, diamonds, spades, hearts
export const sortHand = (h) => h.sort((a, b) => ORDER.indexOf(a.s) - ORDER.indexOf(b.s) || rank(a) - rank(b));

export class Hearts {
  /** Seat 0 is the person; 1 is on their left, then across, then right. */
  constructor({ rng = Math.random, limit = 100 } = {}) { this.rng = rng; this.limit = limit; this.scores = [0, 0, 0, 0]; this.round = 0; this.history = []; this.deal(); }
  deal() {
    const d = Array.from({ length: 52 }, (_, i) => ({ s: Math.floor(i / 13), r: (i % 13) + 1, id: i }));
    for (let i = 51; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    this.hands = [0, 1, 2, 3].map((p) => sortHand(d.slice(p * 13, p * 13 + 13)));
    this.taken = [[], [], [], []]; this.trick = []; this.broken = false; this.played = 0; this.seen = new Set(); this.voids = [0, 1, 2, 3].map(() => new Set()); this.pass = PASS[this.round % 4]; this.got = [];
    this.phase = this.pass === 'none' ? 'play' : 'pass';
    if (this.phase === 'play') this.#open();
  }
  #open() { this.turn = this.hands.findIndex((h) => h.some((c) => c.id === TWO_CLUBS)); this.leader = this.turn; }
  passCards(ids) {
    if (this.phase !== 'pass' || new Set(ids).size !== 3 || !ids.every((id) => this.hands[0].some((c) => c.id === id))) return false;
    const give = [ids, ...[1, 2, 3].map((p) => this.choosePass(p))].map((list, p) => list.map((id) => this.hands[p].find((c) => c.id === id)));
    give.forEach((cards, p) => { this.hands[p] = this.hands[p].filter((c) => !cards.includes(c)); });
    give.forEach((cards, p) => { const to = (p + TO[this.pass]) % 4; this.hands[to].push(...cards); if (to === 0) this.got = cards.map((c) => c.id); });
    this.hands.forEach(sortHand); this.phase = 'play'; this.#open();
    return true;
  }
  legal(p = this.turn) {
    const hand = this.hands[p];
    if (this.phase !== 'play' || p !== this.turn) return [];
    if (!this.trick.length) {
      if (!this.played) return hand.filter((c) => c.id === TWO_CLUBS);
      const safe = hand.filter((c) => c.s !== 1);
      return this.broken || !safe.length ? hand : safe;
    }
    const follow = hand.filter((c) => c.s === this.trick[0].card.s);
    if (follow.length) return follow;
    if (this.played < 4) { const clean = hand.filter((c) => !points(c)); if (clean.length) return clean; } // no points on the first trick
    return hand;
  }
  play(id) {
    const p = this.turn, card = this.legal().find((c) => c.id === id);
    if (!card || this.trick.length === 4) return false;
    if (this.trick.length && card.s !== this.trick[0].card.s) this.voids[p].add(this.trick[0].card.s);
    this.hands[p] = this.hands[p].filter((c) => c !== card); this.trick.push({ p, card }); this.seen.add(id); this.played++;
    if (card.s === 1) this.broken = true;
    if (this.trick.length === 4) this.phase = 'trick'; else this.turn = (p + 1) % 4;
    return true;
  }
  get winner() { if (!this.trick.length) return null; const led = this.trick[0].card.s; return this.trick.filter((t) => t.card.s === led).reduce((a, t) => (rank(t.card) > rank(a.card) ? t : a)).p; }
  /** Clears a finished trick, and scores the hand after the last one. */
  collect() {
    if (this.phase !== 'trick') return null;
    const w = this.winner; this.taken[w].push(...this.trick.map((t) => t.card)); this.trick = []; this.turn = this.leader = w; this.phase = 'play';
    if (this.played === 52) this.#score();
    return w;
  }
  handPoints() { return this.taken.map((t) => t.reduce((a, c) => a + points(c), 0)); }
  #score() {
    let got = this.handPoints(); const moon = got.indexOf(26);
    if (moon >= 0) got = got.map((_, p) => (p === moon ? 0 : 26));
    this.scores = this.scores.map((v, p) => v + got[p]); this.history.push(got); this.moon = moon; this.round++; this.phase = this.scores.some((v) => v >= this.limit) ? 'over' : 'scored';
  }
  next() { if (this.phase !== 'scored') return false; this.deal(); return true; }
  get leaders() { const low = Math.min(...this.scores); return this.scores.map((v, p) => (v === low ? p : -1)).filter((p) => p >= 0); }

  // ---- The computer players only use what a person in their seat could know ----
  choosePass(p) {
    const hand = this.hands[p], spades = hand.filter((c) => c.s === 0).length, count = (s) => hand.filter((c) => c.s === s).length;
    const worth = (c) => {
      if (c.s === 0) return rank(c) >= 12 ? (spades >= 5 ? 5 : 60 + rank(c)) : -10;
      return rank(c) * (c.s === 1 ? 2.6 : 1.8) + (count(c.s) <= 3 ? 9 : 0);
    };
    return [...hand].sort((a, b) => worth(b) - worth(a)).slice(0, 3).map((c) => c.id);
  }
  choosePlay(p = this.turn) {
    const can = this.legal(p); if (can.length <= 1) return can[0]?.id;
    const low = [...can].sort((a, b) => rank(a) - rank(b)), high = [...low].reverse(), queenOut = this.seen.has(QUEEN), hasQueen = this.hands[p].some((c) => c.id === QUEEN);
    if (!this.trick.length) { // lead low, and draw spades out while the queen is about
      const left = (s) => 13 - [...this.seen].filter((id) => Math.floor(id / 13) === s).length - this.hands[p].filter((c) => c.s === s).length;
      const cost = (c) => { const above = left(c.s) ? rank(c) : 20; if (c.s === 0 && !queenOut) return hasQueen ? 40 + rank(c) : rank(c) < 12 ? rank(c) - 6 : 60; return above + (c.s === 1 ? 3 : 0) + [1, 2, 3].filter((k) => this.voids[(p + k) % 4].has(c.s)).length * 4; };
      return can.reduce((a, c) => (cost(c) < cost(a) ? c : a)).id;
    }
    const led = this.trick[0].card.s, best = Math.max(...this.trick.filter((t) => t.card.s === led).map((t) => rank(t.card))), pot = this.trick.reduce((a, t) => a + points(t.card), 0), last = this.trick.length === 3;
    if (can[0].s !== led) { // cannot follow: get rid of what hurts most
      const queen = can.find((c) => c.id === QUEEN); if (queen) return queen.id;
      const hurt = (c) => (c.s === 0 && rank(c) > 12 && !queenOut ? 50 : 0) + (c.s === 1 ? 14 : 0) + rank(c); return can.reduce((a, c) => (hurt(c) > hurt(a) ? c : a)).id;
    }
    const queen = can.find((c) => c.id === QUEEN); if (queen && best > 12) return queen.id;
    const under = high.filter((c) => rank(c) < best && c.id !== QUEEN), safeOver = (list) => list.find((c) => c.id !== QUEEN) || list[0];
    if (last && !pot) return safeOver(led === 0 && !queenOut ? high.filter((c) => rank(c) !== 12) : high)?.id ?? high[0].id;
    if (under.length) return under[0].id;
    if (this.played < 4) return safeOver(high).id;
    return (last ? safeOver(high) : safeOver(low)).id;
  }
}
