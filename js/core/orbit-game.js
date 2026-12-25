// Deep Orbit Pinball: a space table with missions, fuel, wormholes and a warp
// gate. Original layout, names and rules on the shared pinball base. No DOM.
import { STEP, BALL_R, Flipper, Rail, wall, post, chain, arc } from './pinball-physics.js';
import { PinballBase, H, REST_Y } from './pinball-base.js';

export const RANKS = ['Stowaway', 'Deckhand', 'Pilot', 'Navigator', 'Flight Lead', 'Captain', 'Pathfinder', 'Star Warden'];
export const LAMPS = 6; // progress lamps that make one promotion
export const FUEL = 5;
const BURN = 16; // seconds one fuel lamp lasts during a mission
/** Three choices for each stage of a career. The signal targets pick, the launch ramp accepts. */
export const MISSIONS = [
  { name: 'Shakedown Flight', goal: 'Fly the launch ramp', need: 2, on: 'ramp', shot: 'ramp', lamps: 3, worth: 60000 },
  { name: 'Meteor Drill', goal: 'Hit the reactors', need: 10, on: 'reactor', shot: 'reactors', lamps: 3, worth: 50000 },
  { name: 'Radio Check', goal: 'Hit the signal targets', need: 4, on: 'signal', shot: 'signals', lamps: 3, worth: 50000 },
  { name: 'Supply Run', goal: 'Knock down the cargo targets', need: 5, on: 'cargo', shot: 'cargo', lamps: 4, worth: 120000 },
  { name: 'Radar Sweep', goal: 'Spin the radar dish', need: 24, on: 'radar', shot: 'fuel', lamps: 4, worth: 110000 },
  { name: 'Moon Relay', goal: 'Travel through wormholes', need: 2, on: 'wormhole', shot: 'wormholes', lamps: 4, worth: 130000 },
  { name: 'Reactor Breach', goal: 'Hit the reactors before they blow', need: 24, on: 'reactor', shot: 'reactors', lamps: 5, worth: 250000 },
  { name: 'Long Haul', goal: 'Fly the fuel chute', need: 3, on: 'chute', shot: 'fuel', lamps: 5, worth: 260000 },
  { name: 'Rescue at Io', goal: 'Shoot the warp gate', need: 2, on: 'warp', shot: 'warp', lamps: 6, worth: 300000 },
];
export const HOLES = [{ x: 90, y: 196, vx: 90, vy: 60 }, { x: 252, y: 338, vx: 40, vy: 190 }, { x: 104, y: 424, vx: 70, vy: 210 }];
export const HOLE_NAMES = ['Red', 'Green', 'Gold'];
export const GATE = { x: 351, y: 372 };
const HOLE_R = 9, mirror = (x) => 392 - x;

const SWITCHES = [
  ['lane0', 130, 164, 118], ['lane1', 164, 198, 118], ['lane2', 198, 232, 118],
  ['fuel0', 20, 56, 460], ['fuel1', 20, 56, 410], ['fuel2', 20, 56, 340], ['radar', 20, 56, 380],
  ['outL', 20, 44, 660], ['outR', 348, 372, 660], ['inL', 44, 78, 640], ['inR', 314, 348, 640],
];

function buildTable() {
  const walls = [], posts = [];
  const add = (points, o) => walls.push(...chain(points, o));
  const both = (points, o = {}) => { add(points, o); add(points.map(([x, y]) => [mirror(x), y]), o); };
  walls.push(...arc(210, 210, 190, Math.PI, Math.PI * 2, 48, { e: 0.35, id: 'arch' }));
  add([[20, 210], [20, H]], { e: 0.35 });
  add([[400, 210], [400, 800]], { e: 0.3 });
  add([[372, 250], [372, H]], { e: 0.35 });
  add([[372, REST_Y + BALL_R], [400, REST_Y + BALL_R]], { e: 0.15, id: 'plunger' });
  walls.push(wall(372, 250, 400, 208, { e: 0.3, front: 1, id: 'gate' }));
  if (walls.at(-1).ny > 0) walls.at(-1).front = -1;
  walls.push(wall(54, 101.500, 98, 130, { e: 0.3, front: 1, id: 'dock' })); // a launch drops in here; balls from the chute pass under it
  add([[20, 512], [37, 540], [20, 562]], { e: 0.3 }); // steers the chute away from the outlane
  both([[44, 602], [44, 688], [126, 729]], { e: 0.25 }); // outlanes and inlanes
  for (const s of ['L', 'R']) {
    const m = s === 'L' ? (x) => x : mirror;
    add([[m(78), 612], [m(78), 675], [m(116), 696]], { e: 0.35 });
    add([[m(82), 610], [m(119), 692]], { e: 0.4, id: `sling${s}` });
    posts.push(post(m(80), 611, 3.500), post(m(79), 675, 2.500), post(m(117), 694, 4), post(m(44), 600, 3));
  }
  // Fuel chute: a lane up the left side
  add([[56, 318], [56, 500]], { e: 0.35 }); posts.push(post(56, 317, 3), post(56, 501, 3));
  // Launch ramp: an island with the mouth at the bottom and a peaked roof
  add([[174, 430], [178, 330], [196, 308], [214, 330], [218, 430]], { e: 0.35 }); posts.push(post(174, 431, 3), post(218, 431, 3));
  // Cargo bay: three drop targets on the underside of a block
  add([[86, 330], [82, 304], [122, 268], [152, 280], [154, 292]], { e: 0.35 }); add([[86, 327], [154, 289]], { e: 0.3 });
  const at = (t) => [87 + 66 * t, 337 - 37 * t];
  const drops = [0, 1, 2].map((i) => { const w = wall(...at(i / 3 + 0.015), ...at((i + 1) / 3 - 0.015), { e: 0.12, id: `cargo${i}`, drop: i }); walls.push(w); return w; });
  // Signal targets on the right wall
  const signals = [0, 1, 2].map((i) => { const y = 446 + i * 36, w = wall(367, y, 367, y + 26, { e: 0.55, id: `signal${i}`, signal: i }); walls.push(w); add([[372, y - 5], [367, y]], { e: 0.4 }); add([[367, y + 26], [372, y + 31]], { e: 0.4 }); return w; });
  // Warp gate: a pocket under the reactors, open at the bottom
  add([[372, 322], [330, 346], [330, 400]], { e: 0.35 }); posts.push(post(330, 401, 3));
  // Docking lanes across the top
  for (const x of [130, 164, 198, 232]) { add([[x, 102], [x, 134]], { e: 0.35 }); posts.push(post(x, 101, 3), post(x, 135, 3)); }
  const reactors = [[196, 196], [262, 178], [246, 246], [316, 232]].map(([x, y], i) => { const p = post(x, y, 19, { id: `reactor${i}`, reactor: i, e: 0.6 }); posts.push(p); return p; });
  const rails = { launch: new Rail([[196, 416], [197, 350], [206, 292], [190, 236], [140, 214], [84, 232], [60, 290], [60, 420], [61, 586]], { crest: 0.34, climb: 700, fall: 420, top: 460 }) };
  const flippers = [new Flipper({ id: 'flipL', x: 128, y: 740, dir: 1 }), new Flipper({ id: 'flipR', x: 264, y: 740, dir: -1 })];
  return { walls, posts, flippers, rails, drops, signals, reactors, switches: SWITCHES };
}
export const TABLE = buildTable(); // geometry for drawing; each game builds its own

const n0 = (n) => n.toLocaleString('en-US');

export class OrbitGame extends PinballBase {
  constructor({ seed = 1 } = {}) { super(buildTable(), seed); }
  fresh() {
    this.world.drops.forEach((d) => { d.on = true; });
    return { lanes: [false, false, false], cargo: [false, false, false], signals: [false, false, false], holes: [false, false, false], pick: 0, mission: null, done: 0, rank: 0, lamps: 0, fuel: FUEL, burnAt: 0, warp: 0, warpUntil: 0, extraGiven: 0, shields: [true, true], jackpots: 0, level: 1, radar: 0, radarSpeed: 0, cargoReset: 0, chute: null };
  }
  freshBall() { return { lanes: [false, false, false], level: 1, warp: 0, warpUntil: 0, chute: null, skill: Math.floor(this.random() * 3) }; }
  get opening() { return 'Awaiting launch. Hold and release the plunger.'; }
  tiltedOut() { this.mission = null; }
  get rankName() { return RANKS[Math.min(RANKS.length - 1, this.rank)]; }
  /** The three missions on offer at this rank. */
  get offered() { const t = Math.min(2, Math.floor(this.rank / 2)) * 3; return [t, t + 1, t + 2]; }
  get choice() { return MISSIONS[this.offered[this.pick]]; }

  flipped(d) { const l = this.lanes; this.lanes = d < 0 ? [l[1], l[2], l[0]] : [l[2], l[0], l[1]]; }
  beforeBalls() {
    if (!this.radarSpeed) return;
    const before = Math.floor(this.radar);
    this.radar += this.radarSpeed * STEP; this.radarSpeed *= 1 - 1.300 * STEP;
    if (Math.floor(this.radar) > before) { this.add(300); this.bonus += 30; this.emit('spin'); this.progress('radar'); }
    if (this.radarSpeed < 1.200) this.radarSpeed = 0;
  }
  rules() {
    if (this.cargoReset && this.time > this.cargoReset && !this.balls.some((b) => b.x > 76 && b.x < 170 && b.y > 285 && b.y < 360)) { this.cargoReset = 0; this.cargo.fill(false); this.world.drops.forEach((d) => { d.on = true; }); this.emit('reset'); }
    if (this.mission && !this.balls.some((b) => !this.inLane(b))) this.burnAt += STEP; // the engine idles on the plunger
    if (this.mission && this.time > this.burnAt) {
      this.fuel--; this.burnAt = this.time + BURN;
      if (this.fuel <= 0) { this.say(`Out of fuel. ${this.mission.name} aborted.`, true); this.mission = null; this.fuel = FUEL; this.emit('fail'); } else if (this.fuel === 1) { this.say('Fuel low. Shoot the fuel chute.'); this.emit('warn'); }
    }
    if (this.warp && this.time > this.warpUntil) this.warp = 0;
    if (this.multiball && this.balls.length + this.pending.length < 2) { this.multiball = false; this.jackpots = 0; this.say('Supernova over'); }
  }

  // ---- Shots ----
  capture(b) {
    if (this.mouth(b, 'launch', 180, 212, 416)) return true;
    if (b.free > this.time) return false;
    if (b.x > 334 && b.x < 370 && b.y > 352 && b.y < 386) { this.#gate(b); return true; }
    for (let i = 0; i < HOLES.length; i++) if (Math.hypot(b.x - HOLES[i].x, b.y - HOLES[i].y) < HOLE_R && Math.hypot(b.vx, b.vy) < 760) { this.#enter(b, i); return true; }
    return false;
  }
  #hold(b, x, y, seconds, out) { Object.assign(b, { x, y, vx: 0, vy: 0, held: this.time + seconds, out }); }
  release(b) {
    const o = b.out; b.held = 0; b.out = null; b.free = this.time + 1.200;
    if (o === 'gate') Object.assign(b, { x: 349, y: 398, vx: -110 - this.random() * 60, vy: 330 });
    else { const p = HOLES[o]; Object.assign(b, { x: p.x, y: p.y, vx: p.vx + (this.random() - 0.5) * 60, vy: p.vy }); }
    b.px = b.x; b.py = b.y;
    this.emit('eject', { hole: o });
  }
  #enter(b, i) {
    if (this.tilted) { this.#hold(b, HOLES[i].x, HOLES[i].y, 0.2, i); return; }
    const to = (i + 1) % HOLES.length;
    this.#hold(b, HOLES[i].x, HOLES[i].y, 0.9, to);
    this.add(7500); this.bonus += 500; this.lit[`hole${i}`] = this.time; this.emit('wormhole', { from: i, to });
    this.say(`${HOLE_NAMES[i]} wormhole. Coming out at ${HOLE_NAMES[to].toLowerCase()}.`);
    this.progress('wormhole');
    this.holes[i] = true;
    if (this.holes.every(Boolean) && !this.multiball) {
      this.holes.fill(false); this.multiball = true; this.jackpots = 0; this.saveUntil = Math.max(this.saveUntil, this.time + 15); this.serve(true); this.serve(true);
      this.say('SUPERNOVA! Three balls. Ramp scores jackpots.', true); this.emit('multiball');
    }
  }
  #gate(b) {
    if (this.tilted) { this.#hold(b, GATE.x, GATE.y, 0.2, 'gate'); return; }
    this.#hold(b, GATE.x, GATE.y, 1.100, 'gate');
    this.warp = Math.min(4, this.warp + 1); this.warpUntil = this.time + 45; this.lit.gate = this.time; this.bonus += 1000;
    this.emit('warp', { n: this.warp });
    if (this.warp === 1) { this.add(20000); this.say('Warp 1: 20,000'); } else if (this.warp === 2) { this.shields = [true, true]; this.add(30000); this.say('Warp 2: shields up'); } else if (this.warp === 3) {
      this.add(50000);
      if (this.extraGiven < 2) { this.extraGiven++; this.extraBalls++; this.say('Warp 3: EXTRA BALL', true); this.emit('extra'); } else this.say('Warp 3: 50,000');
    } else { this.add(150000); this.say('WARP 4: 150,000', true); this.emit('jackpot'); }
    this.progress('warp');
  }
  crested() {
    this.bonus += 800;
    if (this.multiball) { this.jackpots++; const j = 60000 * Math.min(5, this.jackpots); this.add(j); this.say(`JACKPOT ${n0(j)}`, true); this.emit('jackpot'); } else { this.add(10000); this.emit('ramp', { combo: 1 }); }
    if (this.mission) { this.progress('ramp'); return; }
    const m = this.choice;
    this.mission = { ...m, left: m.need }; this.fuel = FUEL; this.burnAt = this.time + BURN;
    this.say(`${m.name}: ${m.goal}`, true); this.emit('mission');
  }
  roll(id, up, b) {
    const i = +id.at(-1);
    if (id.startsWith('lane')) {
      this.add(2000); this.bonus += 300;
      if (this.skill !== null) { if (this.skill === i) { this.add(25000); this.say('Skill shot: 25,000', true); this.emit('good'); } this.skill = null; }
      if (this.lanes[i]) return;
      this.lanes[i] = true; this.emit('lane');
      if (this.lanes.every(Boolean)) { this.lanes.fill(false); this.level = Math.min(4, this.level + 1); this.mult = Math.min(8, this.mult + 1); this.add(12000); this.say(`Reactors at level ${this.level}. Bonus x${this.mult}`, true); this.emit('good'); }
    } else if (id === 'radar') this.radarSpeed = Math.min(26, Math.max(this.radarSpeed, Math.abs(b.vy) / 55));
    else if (id.startsWith('fuel')) {
      if (this.fuel < FUEL) { this.fuel = Math.min(FUEL, this.fuel + 1); this.burnAt = this.time + BURN; this.emit('fuel'); }
      this.add(500);
      if (up && i === 0) this.chute = { b, until: this.time + 2 }; else if (up && i === 2 && this.chute?.b === b && this.time < this.chute.until) { this.chute = null; if (this.fuel < FUEL) this.fuel = FUEL; this.add(8000); this.bonus += 400; this.emit('orbit'); this.progress('chute'); }
    } else if (id.startsWith('out')) {
      if (up) return;
      const side = id === 'outL' ? 0 : 1;
      if (this.shields[side] && !this.tilted) { this.shields[side] = false; b.vy = -1250; b.vx = 0; b.x = side ? 358 : 32; this.emit('kickback'); this.say('Shield held!'); } else { this.add(4000); this.emit('out'); }
    } else if (id.startsWith('in') && !up) { this.skill = null; this.add(800); this.bonus += 100; this.emit('in'); }
  }
  struck(t, v) {
    const { id } = t;
    if (t.reactor !== undefined) { this.lit[id] = this.time; this.add(400 + this.level * 200); this.bonus += 40; this.emit('bumper', { i: t.reactor, level: this.level }); this.progress('reactor'); return 510; }
    if (t.drop !== undefined) {
      if (v < 45) return 0;
      t.on = false; this.cargo[t.drop] = true; this.add(3000); this.bonus += 200; this.emit('drop'); this.progress('cargo');
      if (this.cargo.every(Boolean)) { this.cargoReset = this.time + 0.9; this.add(20000); this.saveUntil = Math.max(this.saveUntil, this.time + 10); this.say('Cargo loaded. Ball save on.', true); this.emit('good'); }
      return 0;
    }
    if (t.signal !== undefined) {
      if (v < 25) return 0;
      this.lit[id] = this.time; this.add(1500); this.bonus += 150; this.emit('filter');
      if (this.mission) this.progress('signal'); else { this.pick = t.signal; this.say(`${this.choice.name}. Fly the launch ramp to accept.`); }
      this.signals[t.signal] = true;
      if (this.signals.every(Boolean)) { this.signals.fill(false); this.add(15000); this.shields = [true, true]; this.say('Signals locked. Shields up.'); this.emit('good'); }
      return 90;
    }
    return undefined;
  }

  // ---- Missions ----
  progress(kind) {
    const m = this.mission;
    if (!m || m.on !== kind || this.tilted) return;
    m.left--; this.emit('progress');
    if (m.left > 0) return;
    this.mission = null; this.done++; this.fuel = FUEL; this.bonus += 3000;
    const worth = m.worth * (1 + this.rank * 0.25); this.add(worth);
    this.say(`${m.name} complete: ${n0(worth)}`, true); this.emit('develop', {});
    this.lamps += m.lamps;
    if (this.lamps < LAMPS) return;
    this.lamps -= LAMPS;
    if (this.rank < RANKS.length - 1) { this.rank++; this.say(`Promoted to ${this.rankName}`, true); this.emit('roll'); this.emit('rank', { name: this.rankName }); } else { this.add(1000000); this.say('DEEP ORBIT: 1,000,000', true); this.emit('roll'); }
  }
}
