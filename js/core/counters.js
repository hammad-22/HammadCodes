// Performance's sums: a window of samples for each counter, and what they come to. No DOM.
export const SPAN = 100;
export const SCALES = [0.001, 0.01, 0.1, 1, 10, 100];

/** The last SPAN samples, written round and round as System Monitor draws them. */
export class Track {
  constructor() { this.clear(); }
  clear() { this.slots = new Array(SPAN).fill(null); this.at = -1; }
  push(v) { this.at = (this.at + 1) % SPAN; this.slots[this.at] = v; }
  /** Oldest first. */
  list() { return [...this.slots.slice(this.at + 1), ...this.slots.slice(0, this.at + 1)].filter((v) => v !== null); }
  stats() {
    const l = this.list(); if (!l.length) return { last: 0, average: 0, min: 0, max: 0 };
    return { last: l.at(-1), average: l.reduce((a, b) => a + b, 0) / l.length, min: Math.min(...l), max: Math.max(...l) };
  }
}
/** The largest scale that keeps a value on a graph from 0 to 100. */
export const fitScale = (max) => [...SCALES].reverse().find((s) => max * s <= 100) || SCALES[0];
