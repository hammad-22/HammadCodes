// What every pinball table shares: serving, launching, nudging, tilt, lost and
// stuck balls, end-of-ball bonus. A table supplies its geometry and its rules.
// No DOM. Give a game a seed and the same inputs and it plays the same way.
import { STEP, moveBall, bounceBalls, limit } from './pinball-physics.js';

export const W = 420, H = 860, DRAIN = 848, LANE_X = 386, REST_Y = 784;
export const BALLS = 3, SAVE = 12;

export class PinballBase {
  /** @param table freshly built geometry: { walls, posts, flippers, rails, switches } */
  constructor(table, seed = 1) {
    this.world = table;
    this.seed = seed >>> 0;
    this.events = [];
    this.input = { left: false, right: false, plunger: 0 };
    this.state = 'ready'; // ready | playing | over
    this.time = 0;
    this.carry = 0;
    this.clear();
  }
  // ---- A table fills these in ----
  /** Fields a new game starts with. */ fresh() { return {}; }
  /** Fields each new ball starts with. */ freshBall() { return {}; }
  /** Table timers, once a step. */ rules() {}
  /** Holes and ramps. Returns true when it took the ball. */ capture() { return false; }
  /** A held ball's time is up. */ release(b) { b.held = 0; }
  /** The ball crossed a rollover switch. */ roll() {}
  /** The ball hit something with an id. Returns a kick speed or 0. */ struck() { return 0; }
  /** The ball passed the top of a ramp. */ crested() {}
  tiltedOut() {}
  get opening() { return 'Hold and release the plunger.'; }

  clear() {
    Object.assign(this, { score: 0, ball: 0, balls: [], pending: [], bonus: 0, mult: 1, extraBalls: 0, multiball: false, saveUntil: 0, saving: false, tilt: 0, tilted: false, slingHeat: 0, bonusUntil: 0, rescues: 0, lit: {} }, this.fresh());
  }
  random() { let t = (this.seed = (this.seed + 0x6d2b79f5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  emit(type, data = {}) { if (this.events.length < 400) this.events.push({ type, ...data }); }
  takeEvents() { const e = this.events; this.events = []; return e; }
  say(text, big = false) { this.emit('say', { text, big }); }
  add(points) { if (this.tilted || this.state !== 'playing') return; this.score = Math.min(Number.MAX_SAFE_INTEGER, this.score + Math.round(points)); }
  get saveOn() { return this.saving || this.time < this.saveUntil; }
  get waiting() { return this.balls.some((b) => this.inLane(b)); }

  // ---- Game flow ----
  start() { this.clear(); this.state = 'playing'; this.nextBall(); this.emit('start'); this.say(this.opening); }
  nextBall() {
    Object.assign(this, { ball: this.ball + 1, bonus: 0, mult: 1, tilt: 0, tilted: false, multiball: false, saveUntil: 0, saving: true, bonusUntil: 0 }, this.freshBall());
    this.serve();
  }
  serve(auto = false) { this.pending.push({ auto, at: this.time + (auto ? 0.5 : 0) }); }
  spawn(auto) { this.balls.push({ x: LANE_X, y: REST_Y, px: LANE_X, py: REST_Y, vx: 0, vy: 0, rail: null, held: 0, auto: auto ? this.time + 0.7 : 0, still: 0, sx: LANE_X, sy: REST_Y, tries: 0, onFlipper: null, spin: 0 }); }
  inLane(b) { return !b.rail && !b.held && b.x > 372 && b.y > 250; }
  /** Fires balls resting on the plunger. `pull` is 0 to 1. */
  launch(pull) {
    const p = Math.max(0, Math.min(1, Number(pull) || 0));
    for (const b of this.balls) if (this.inLane(b) && b.y > REST_Y - 14 && Math.abs(b.vy) < 60) { b.vy = -(420 + 1280 * p); this.emit('launch', { power: p }); return true; }
    return false;
  }
  nudge(dx, dy = -0.5) {
    if (this.state !== 'playing' || this.tilted) return;
    for (const b of this.balls) if (!b.rail && !b.held && !this.inLane(b)) { b.vx += dx * 150; b.vy += dy * 130; limit(b); }
    this.tilt += 1;
    this.emit('nudge', { dx, dy });
    if (this.tilt > 4) { this.tilted = true; this.tiltedOut(); this.emit('tilt'); this.say('TILT', true); } else if (this.tilt > 2) { this.emit('warn'); this.say('Careful! Tilt warning'); }
  }
  /** Moves time on. Returns how far we are into the next step, for smooth drawing. */
  advance(seconds) {
    this.carry += Math.min(0.1, Math.max(0, seconds));
    while (this.carry >= STEP) { this.carry -= STEP; this.step(); }
    return this.carry / STEP;
  }

  step() {
    this.time += STEP;
    const { world } = this, alive = !this.tilted && this.state === 'playing';
    const [l, r] = world.flippers;
    for (const [f, on] of [[l, this.input.left], [r, this.input.right]]) { if (on && !f.pressed && alive) { this.emit('flip'); this.flipped(f === l ? -1 : 1); } f.pressed = on; f.step(STEP, alive); }
    this.tilt = Math.max(0, this.tilt - 0.45 * STEP);
    this.slingHeat = Math.max(0, this.slingHeat - 1.500 * STEP); // tired slings let the ball fall instead of batting it back and forth
    this.beforeBalls();
    if (this.pending.length && this.pending[0].at <= this.time && !this.balls.some((b) => this.inLane(b) || (b.x > 360 && b.y > 200 && b.y < 260))) this.spawn(this.pending.shift().auto);
    for (const b of this.balls) this.stepBall(b);
    bounceBalls(this.balls, world, (t, v) => this.emit('hit', { id: 'ball', v }));
    this.balls = this.balls.filter((b) => !b.gone);
    this.rules();
    if (this.state === 'playing' && !this.balls.length && !this.pending.length) this.ballOver();
  }
  flipped() {}
  beforeBalls() {}

  stepBall(b) {
    b.px = b.x; b.py = b.y;
    if (b.held) { if (this.time >= b.held) this.release(b); return; }
    if (b.rail) {
      const rail = this.world.rails[b.rail.id], end = rail.step(b, STEP);
      if (b.rail.s > rail.crest && !b.rail.made) { b.rail.made = true; this.crested(b); }
      if (end) { const [x, y] = rail.pos(end === 'end' ? rail.length : 0); Object.assign(b, { x, y: y + (end === 'end' ? 0 : 3), vx: 0, vy: end === 'end' ? 170 : Math.max(60, -b.rail.v), rail: null }); }
      return;
    }
    b.onFlipper = null;
    moveBall(b, this.world, STEP, (thing, v, ball) => this.touch(thing, v, ball));
    for (const [id, x1, x2, y] of this.world.switches) if ((b.py < y) !== (b.y < y) && b.x > x1 && b.x < x2) { this.lit[id] = this.time; this.roll(id, b.y < b.py, b); }
    const inLane = this.inLane(b);
    if (!inLane && this.capture(b)) return;
    if (inLane) { if (b.y > REST_Y - 3 && b.auto && this.time > b.auto) { b.auto = this.time + 2; b.vy = -1480 - this.random() * 120; this.emit('launch', { power: 0.85 }); } } else if (b.y < 400 && this.saving) { this.saving = false; this.saveUntil = this.time + SAVE; }
    if (b.y > DRAIN) { this.drain(b); return; }
    this.watch(b, inLane);
  }
  /** Puts a ball on a ramp if it is moving up through the ramp's mouth. */
  mouth(b, id, x1, x2, y) {
    if (!(b.vy < 0 && b.y < y && b.y > y - 42 && b.x > x1 && b.x < x2)) return false;
    const v = Math.hypot(b.vx * 0.5, b.vy);
    b.rail = { id, s: Math.max(0, y - b.y), v, made: false };
    this.emit('rail', { v });
    return true;
  }
  /** Recovers balls that stop moving or leave the table. */
  watch(b, inLane) {
    if (!Number.isFinite(b.x + b.y + b.vx + b.vy) || b.x < 10 || b.x > 410 || b.y < 10) { this.rescue(b); return; }
    const cradled = b.onFlipper?.pressed && !this.tilted, waiting = inLane && b.y > REST_Y - 14;
    if (cradled || waiting || Math.hypot(b.x - b.sx, b.y - b.sy) > 14) { b.sx = b.x; b.sy = b.y; b.still = 0; if (!cradled && !waiting && Math.hypot(b.vx, b.vy) > 200) b.tries = 0; return; }
    b.still += STEP;
    if (b.still < 3) return;
    b.still = 0;
    if (++b.tries > 3) { this.rescue(b); return; }
    const a = this.random() * Math.PI * 2; b.vx += Math.cos(a) * 260; b.vy += Math.sin(a) * 260 - 120; // ball search
    this.emit('search', { x: b.x, y: b.y });
  }
  rescue(b) { b.gone = true; this.rescues++; this.serve(true); this.emit('rescue'); }

  touch(t, v, b) {
    const id = t.id;
    if (!id) { if (v > 130) this.emit('hit', { id: 'wall', v }); return 0; }
    if (this.tilted) return 0;
    if (id.startsWith('sling')) { if (v < 70 || this.slingHeat > 3.500) return 0; this.slingHeat++; this.lit[id] = this.time; this.add(120); this.emit('sling', { id }); return 430; }
    const kick = this.struck(t, v, b);
    if (kick !== undefined) return kick;
    if (v > 90) this.emit('hit', { id: id.startsWith('flip') ? 'flipper' : 'wall', v });
    return 0;
  }

  drain(b) {
    b.gone = true;
    const others = this.balls.filter((x) => !x.gone).length + this.pending.length;
    if (this.saveOn && !this.tilted) { this.serve(true); this.emit('save'); this.say('Ball saved!', true); if (!this.multiball) { this.saveUntil = 0; this.saving = false; } return; }
    this.emit('drain', { last: !others });
  }
  ballOver() {
    if (!this.bonusUntil) { // count the bonus, then move on
      const total = this.tilted ? 0 : this.bonus * this.mult;
      this.add(total); this.bonusUntil = this.time + 2.200;
      if (total) { this.say(`Bonus ${this.bonus.toLocaleString('en-US')} x ${this.mult} = ${total.toLocaleString('en-US')}`, true); this.emit('bonus'); }
      this.tiltedOut(); return;
    }
    if (this.time < this.bonusUntil) return;
    if (this.extraBalls) { this.extraBalls--; this.ball--; this.say('Shoot again', true); this.nextBall(); return; }
    if (this.ball >= BALLS) { this.state = 'over'; this.bonusUntil = 0; this.emit('over', { score: this.score }); this.say('GAME OVER', true); return; }
    this.nextBall();
  }
}

/** Puts a score into the table, highest first, at most `max` entries. */
export function rankScore(list, name, score, max = 8) {
  if (!Number.isSafeInteger(score) || score <= 0) return { list, place: -1 };
  const entry = { name: (String(name).trim() || 'Anonymous').slice(0, 20), score };
  const next = [...list, entry].sort((a, b) => b.score - a.score || (a === entry ? 1 : b === entry ? -1 : 0)).slice(0, max);
  return { list: next, place: next.indexOf(entry) };
}
