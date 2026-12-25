// Darkroom Pinball: the table and its rules. No DOM. Give it a seed and the
// same inputs and it plays the same game.
import { STEP, BALL_R, Flipper, Rail, wall, post, chain, arc } from './pinball-physics.js';
import { PinballBase, H, REST_Y } from './pinball-base.js';

export { W, H, DRAIN, rankScore } from './pinball-base.js';
export const RANKS = ['Hobbyist', 'Shutterbug', 'Darkroom Assistant', 'Photographer', 'Printer', 'Master Printer', 'Gallery Artist', 'Darkroom Legend'];
export const MISSIONS = [
  { id: 'portrait', name: 'Portrait', goal: 'Shoot the ramps', need: 3, on: ['ramp'], shot: 'ramps' },
  { id: 'street', name: 'Street', goal: 'Hit the bumpers', need: 14, on: ['bumper'], shot: 'bumpers' },
  { id: 'landscape', name: 'Landscape', goal: 'Shoot the outer loops', need: 2, on: ['orbit'], shot: 'orbits' },
  { id: 'color', name: 'Color', goal: 'Hit the C, M and Y filters', need: 4, on: ['filter'], shot: 'filters' },
  { id: 'night', name: 'Night', goal: 'Advance the film with the spinner', need: 22, on: ['spin'], shot: 'orbits' },
  { id: 'still', name: 'Still Life', goal: 'Knock down the FILM targets', need: 6, on: ['drop'], shot: 'drops' },
];
export const ROLL = MISSIONS.length;
const MISSION_TIME = 75;
const mirror = (x) => 392 - x;

/** Horizontal switches: [id, x1, x2, y] */
const SWITCHES = [
  ['lane0', 145, 179, 130], ['lane1', 179, 213, 130], ['lane2', 213, 247, 130],
  ['orbitL', 20, 64, 262], ['orbitR', 340, 372, 262], ['spin', 20, 72, 330],
  ['outL', 20, 44, 660], ['outR', 348, 372, 660], ['inL', 44, 78, 640], ['inR', 314, 348, 640],
];

function buildTable() {
  const walls = [], posts = [];
  const add = (points, o) => walls.push(...chain(points, o));
  const both = (points, o = {}) => { add(points, o); add(points.map(([x, y]) => [mirror(x), y]), { ...o, id: o.id && `${o.id}R` }); };
  walls.push(...arc(210, 210, 190, Math.PI, Math.PI * 2, 48, { e: 0.35, id: 'arch' }));
  add([[20, 210], [20, H]], { e: 0.35 });
  add([[400, 210], [400, 800]], { e: 0.3 });
  add([[372, 250], [372, H]], { e: 0.35 });
  add([[372, REST_Y + BALL_R], [400, REST_Y + BALL_R]], { e: 0.15, id: 'plunger' });
  walls.push(wall(372, 250, 400, 208, { e: 0.3, front: 1, id: 'gate' })); // lets the launched ball out, keeps others from falling in
  if (walls.at(-1).ny > 0) walls.at(-1).front = -1;
  // Outlanes and inlanes
  both([[44, 602], [44, 688], [126, 729]], { e: 0.25 });
  // Slings: the long face kicks
  for (const s of ['L', 'R']) {
    const m = s === 'L' ? (x) => x : mirror;
    add([[m(78), 612], [m(78), 675], [m(116), 696]], { e: 0.35 });
    add([[m(82), 610], [m(119), 692]], { e: 0.4, id: `sling${s}` });
    posts.push(post(m(80), 611, 3.500), post(m(79), 675, 2.500), post(m(117), 694, 4), post(m(44), 600, 3));
  }
  // Loops: a lane down each side, open at both ends
  add([[340, 250], [340, 400]], { e: 0.35 });
  posts.push(post(340, 249, 3), post(340, 401, 3), post(62, 249, 3));
  // Ramps: walls around the mouth, a roof to shed balls from above
  add([[80, 446], [73, 345], [62, 250]], { e: 0.35 }); // also the inner wall of the left loop
  add([[66, 288], [120, 345], [124, 446]], { e: 0.35 });
  add([[312, 446], [316, 345], [294, 325], [272, 345], [268, 446]], { e: 0.35 });
  for (const x of [80, 124, 268, 312]) posts.push(post(x, 447, 3));
  // FILM bank with a solid block behind it
  add([[147, 399], [147, 382], [194, 344], [245, 364], [245, 379]], { e: 0.35 });
  add([[147, 393], [245, 373]], { e: 0.3 });
  const drops = Array.from({ length: 4 }, (_, i) => { const x = 149.500 + i * 23.500; const y = (q) => 402 - (q - 147) * 0.204; const w = wall(x, y(x), x + 21.500, y(x + 21.500), { e: 0.12, id: `drop${i}`, drop: i }); walls.push(w); return w; });
  // Filters: C, M, Y stand-up targets on the left wall
  const filters = Array.from({ length: 3 }, (_, i) => { const y = 452 + i * 34; const w = wall(25, y, 25, y + 26, { e: 0.55, id: `filter${i}`, filter: i }); walls.push(w); add([[20, y - 4], [25, y]], { e: 0.4 }); add([[25, y + 26], [20, y + 30]], { e: 0.4 }); return w; });
  // Top lanes I, S, O
  for (const x of [145, 179, 213, 247]) { add([[x, 114], [x, 146]], { e: 0.35 }); posts.push(post(x, 113, 3), post(x, 147, 3)); }
  const bumpers = [[156, 226], [236, 226], [196, 294]].map(([x, y], i) => { const p = post(x, y, 20, { id: `bumper${i}`, bumper: i, e: 0.6 }); posts.push(p); return p; });
  const rails = {
    L: new Rail([[102, 432], [99, 350], [92, 262], [76, 218], [63, 226], [61, 290], [61, 440], [61, 586]], { crest: 0.42 }),
    R: new Rail([[290, 432], [293, 350], [300, 262], [316, 218], [329, 226], [331, 290], [331, 440], [331, 586]], { crest: 0.42 }),
  };
  const flippers = [new Flipper({ id: 'flipL', x: 128, y: 740, dir: 1 }), new Flipper({ id: 'flipR', x: 264, y: 740, dir: -1 })];
  return { walls, posts, flippers, rails, drops, filters, bumpers, switches: SWITCHES };
}
export const TABLE = buildTable(); // geometry for drawing; each game builds its own

export class PinballGame extends PinballBase {
  constructor({ seed = 1 } = {}) { super(buildTable(), seed); }
  fresh() {
    this.world.drops.forEach((d) => { d.on = true; });
    return { lanes: [false, false, false], dropsDown: [false, false, false, false], filters: [false, false, false], mission: null, nextMission: 0, frames: MISSIONS.map(() => false), rolls: 0, rank: 0, ramps: 0, combo: 0, comboUntil: 0, locks: 0, lockLit: false, jackpots: 0, extraLit: false, kickback: true, spinner: 0, spinSpeed: 0, dropReset: 0 };
  }
  freshBall() { return { lanes: [false, false, false] }; }
  get opening() { return 'Load the camera. Hold and release the plunger.'; }
  tiltedOut() { this.mission = null; }
  get rankName() { return RANKS[Math.min(RANKS.length - 1, this.rank)]; }
  get missionLeft() { return this.mission ? Math.max(0, this.mission.until - this.time) : 0; }

  flipped(d) { const l = this.lanes; this.lanes = d < 0 ? [l[1], l[2], l[0]] : [l[2], l[0], l[1]]; }
  beforeBalls() {
    if (this.spinSpeed) { const before = Math.floor(this.spinner); this.spinner += this.spinSpeed * STEP; this.spinSpeed *= 1 - 1.300 * STEP; if (Math.floor(this.spinner) > before) this.#award('spin'); if (this.spinSpeed < 1.200) this.spinSpeed = 0; }
  }
  rules() {
    if (this.dropReset && this.time > this.dropReset && !this.balls.some((b) => b.x > 135 && b.x < 257 && b.y > 370 && b.y < 420)) { this.dropReset = 0; this.dropsDown.fill(false); this.world.drops.forEach((d) => { d.on = true; }); this.emit('reset'); }
    if (this.mission && this.time > this.mission.until) { this.say(`${this.mission.name}: missed the shot. Try the enlarger again.`); this.mission = null; this.emit('fail'); }
    if (this.comboUntil && this.time > this.comboUntil) { this.combo = 0; this.comboUntil = 0; }
    if (this.multiball && this.balls.length + this.pending.length < 2) { this.multiball = false; this.jackpots = 0; this.say('Multiball over'); }
  }
  capture(b) {
    if (this.mouth(b, 'L', 86, 118, 432) || this.mouth(b, 'R', 274, 306, 432)) return true;
    if (b.x > 318 && b.x < 338 && b.y > 340 && b.y < 392 && !(b.free > this.time)) { this.#scoop(b); return true; } // the enlarger
    return false;
  }
  release(b) { b.held = 0; b.vx = -60 - this.random() * 50; b.vy = 330; b.y = 404; b.x = 328; b.free = this.time + 1; this.emit('eject'); }
  crested() { this.#award('ramp'); }

  roll(id, up, b) {
    if (id.startsWith('lane')) { const i = +id[4]; this.add(1500); this.bonus += 300; if (!this.lanes[i]) { this.lanes[i] = true; this.emit('lane'); if (this.lanes.every(Boolean)) { this.lanes.fill(false); this.mult = Math.min(8, this.mult + 1); this.add(10000); this.say(`Bonus x${this.mult}`, true); this.emit('good'); } } } else if (id === 'spin') { this.spinSpeed = Math.min(26, Math.max(this.spinSpeed, Math.abs(b.vy) / 55)); } else if (id.startsWith('orbit')) { if (up) this.#award('orbit'); } else if (id === 'outL' && !up) {
      if (this.kickback && !this.tilted) { this.kickback = false; b.vy = -1250; b.vx = 0; b.x = 32; this.emit('kickback'); this.say('Fixer saved it!'); } else { this.add(3000); this.emit('out'); }
    } else if (id === 'outR' && !up) { this.add(3000); this.emit('out'); } else if (id.startsWith('in') && !up) { this.add(700); this.bonus += 100; this.emit('in'); }
  }

  struck(t, v) {
    const id = t.id;
    if (t.bumper !== undefined) { this.lit[id] = this.time; this.#award('bumper'); this.emit('bumper', { i: t.bumper }); return 520; }
    if (t.drop !== undefined) { if (v < 45) return 0; t.on = false; this.dropsDown[t.drop] = true; this.#award('drop'); if (this.dropsDown.every(Boolean)) this.#film(); return 0; }
    if (t.filter !== undefined) { if (v < 25) return 0; this.lit[id] = this.time; const was = this.filters[t.filter]; this.filters[t.filter] = true; this.#award('filter'); if (!was && this.filters.every(Boolean)) { this.filters.fill(false); this.add(15000); if (!this.kickback) { this.kickback = true; this.say('Fixer ready on the left outlane'); } else { this.add(15000); this.say('Full color: 30,000'); } this.emit('good'); } return 90; }
    return undefined; // an ordinary bump
  }
  #film() {
    this.dropReset = this.time + 0.9; this.add(20000); this.bonus += 2000; this.emit('good');
    if (!this.multiball && !this.lockLit) { this.lockLit = true; this.say('FILM loaded. Double exposure lit at the enlarger.', true); } else this.say('FILM: 20,000');
  }

  #award(kind) {
    if (this.tilted) return;
    if (kind === 'bumper') { this.add(500 + this.rolls * 100); this.bonus += 40; } else if (kind === 'spin') { this.add(250); this.bonus += 30; this.emit('spin'); } else if (kind === 'drop') { this.add(2000); this.bonus += 200; this.emit('drop'); } else if (kind === 'filter') { this.add(1500); this.bonus += 150; this.emit('filter'); } else if (kind === 'orbit') { this.add(5000); this.bonus += 400; this.emit('orbit'); if (this.extraLit) { this.extraLit = false; this.extraBalls++; this.say('EXTRA BALL', true); this.emit('extra'); } } else if (kind === 'ramp') {
      this.combo++; this.comboUntil = this.time + 5; this.ramps++;
      const worth = 6000 * Math.min(5, this.combo); this.add(worth); this.bonus += 600; this.emit('ramp', { combo: this.combo });
      if (this.multiball) { this.jackpots++; const j = 50000 * Math.min(5, this.jackpots); this.add(j); this.say(`JACKPOT ${j.toLocaleString('en-US')}`, true); this.emit('jackpot'); } else if (this.combo > 1) this.say(`Combo x${this.combo}: ${worth.toLocaleString('en-US')}`);
      if (this.ramps % 10 === 0) this.#lightExtra();
    }
    const m = this.mission;
    if (m && MISSIONS[m.i].on.includes(kind)) { m.left--; this.emit('progress'); if (m.left <= 0) this.#develop(); }
  }
  #lightExtra() { if (!this.extraLit && this.extraBalls < 2) { this.extraLit = true; this.say('Extra ball lit on the outer loops', true); this.emit('good'); } }
  #develop() { // one finished shot
    const i = this.mission.i; this.mission = null; this.frames[i] = true; this.rank++;
    const n = this.frames.filter(Boolean).length, worth = 25000 * n * (1 + this.rolls); this.add(worth); this.bonus += 2500;
    this.emit('develop', { frame: i });
    this.say(`${MISSIONS[i].name} developed: ${worth.toLocaleString('en-US')}`, true);
    if (this.frames.every(Boolean)) { this.rolls++; this.frames.fill(false); this.add(500000 * this.rolls); this.emit('roll'); this.say(`ROLL COMPLETE: ${(500000 * this.rolls).toLocaleString('en-US')}`, true); this.#lightExtra(); }
    if (this.rank < RANKS.length) this.emit('rank', { name: this.rankName });
    this.#pickNext();
  }
  #pickNext() { for (let k = 1; k <= ROLL; k++) { const i = (this.nextMission + k) % ROLL; if (!this.frames[i]) { this.nextMission = i; return; } } }
  #scoop(b) {
    if (this.tilted) { Object.assign(b, { x: 328, y: 372, vx: 0, vy: 0, held: this.time + 0.3 }); return; }
    Object.assign(b, { x: 328, y: 372, vx: 0, vy: 0, held: this.time + 1.300 });
    this.add(2500); this.emit('scoop');
    if (this.lockLit) {
      this.lockLit = false; this.locks++;
      if (this.locks < 2) { this.say('First exposure captured. Load FILM again.', true); this.add(15000); } else {
        this.locks = 0; this.multiball = true; this.jackpots = 0; this.saveUntil = Math.max(this.saveUntil, this.time + 15); this.serve(true); this.serve(true);
        this.say('DOUBLE EXPOSURE MULTIBALL! Shoot the ramps.', true); this.emit('multiball');
      }
      return;
    }
    if (this.multiball) { const j = 25000 * (1 + this.jackpots); this.add(j); this.say(`Super print ${j.toLocaleString('en-US')}`, true); this.emit('jackpot'); return; }
    if (!this.mission) {
      if (this.frames[this.nextMission]) this.#pickNext();
      const i = this.nextMission, m = MISSIONS[i], need = Math.ceil(m.need * (1 + this.rolls * 0.4));
      this.mission = { i, name: m.name, need, left: need, until: this.time + MISSION_TIME };
      this.say(`${m.name}: ${m.goal}`, true); this.emit('mission');
    } else { this.mission.until += 15; this.say('15 more seconds of exposure'); }
  }
}
