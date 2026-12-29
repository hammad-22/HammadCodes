// Skimmer: glide through a maze and catch every red flag before the rivals
// catch the blue ones. The maze, the craft and the points; js/apps/skim.js draws them.
export const RADIUS = 0.24, WALL_TIME = 9, TURN = 2.7;
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]], THRUST = 5.4, DRAG = 1.15, BOOST = 7, SHIELD = 9;

/** An odd-sized maze with loops and rooms. 0 is open, 1 to 4 are kinds of wall. */
export function maze(n, random) {
  const pick = (k) => Math.min(k - 1, Math.floor(random() * k)), g = Array.from({ length: n }, () => Array(n).fill(1)), stack = [[1, 1]]; g[1][1] = 0;
  while (stack.length) { const [c, r] = stack.at(-1), ways = DIRS.filter(([a, b]) => g[r + b * 2]?.[c + a * 2] === 1 && c + a * 2 > 0 && r + b * 2 > 0); if (!ways.length) { stack.pop(); continue; } const [a, b] = ways[pick(ways.length)]; g[r + b][c + a] = 0; g[r + b * 2][c + a * 2] = 0; stack.push([c + a * 2, r + b * 2]); }
  for (let r = 1; r < n - 1; r++) for (let c = 1; c < n - 1; c++) if (g[r][c] && (r % 2) !== (c % 2) && random() < 0.3) g[r][c] = 0;
  for (let k = 0; k < Math.floor(n / 5); k++) { const c = 1 + pick((n - 3) / 2) * 2, r = 1 + pick((n - 3) / 2) * 2; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) if (c + x < n - 1 && r + y < n - 1) g[r + y][c + x] = 0; }
  const half = n / 2; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (g[r][c]) g[r][c] = (r < half ? 1 : 3) + (c < half ? 0 : 1); return g;
}

export class Skim {
  constructor(random = Math.random) { this.random = random; this.fresh(); }
  fresh() { this.score = 0; this.set(1); this.state = 'ready'; }
  set(n) {
    const size = Math.min(23, 11 + n * 2), flags = Math.min(6, 2 + Math.ceil(n / 2)); Object.assign(this, { level: n, size, map: maze(size, this.random), flags, items: [], craft: [], temp: [], got: 0, lost: 0, time: 0, state: 'play', keys: { go: 0, turn: 0 } });
    this.me = { x: 1.5, y: 1.5, vx: 0, vy: 0, a: this.map[1][2] ? Math.PI / 2 : 0, spin: 0, boost: 0, shield: 0, walls: 1, safe: 2 };
    for (let k = 0; k < flags; k++) { this.#put('red', 5); this.#put('blue', 3); } for (const kind of ['speed', 'shield', 'wall', 'speed']) this.#put(kind, 2);
    const rivals = [...Array(Math.min(3, 1 + Math.floor(n / 7))).fill('seeker'), ...Array(Math.min(3, Math.ceil(n / 4))).fill('chaser')]; for (const kind of rivals) { const [x, y] = this.#place(size / 2); this.craft.push({ kind, x, y, vx: 0, vy: 0, a: 0, stun: 1.5, away: 0, goal: null, speed: Math.min(kind === 'seeker' ? 1.6 : 2.3, (kind === 'seeker' ? 0.7 : 1.1) + n * 0.05) }); }
  }
  solid(c, r) { return !!(this.map[r]?.[c] ?? 1); }
  /** A free square at least `far` from the player. */
  #place(far) { let best = null, much = -1; for (let k = 0; k < 80; k++) { const c = 1 + Math.floor(this.random() * (this.size - 2)), r = 1 + Math.floor(this.random() * (this.size - 2)); if (this.solid(c, r) || this.items.some((i) => Math.floor(i.x) === c && Math.floor(i.y) === r)) continue; const d = Math.hypot(c + 0.5 - this.me.x, r + 0.5 - this.me.y); if (d >= far) return [c + 0.5, r + 0.5]; if (d > much) { much = d; best = [c + 0.5, r + 0.5]; } } return best || [this.me.x, this.me.y]; }
  #put(kind, far) { const [x, y] = this.#place(far); this.items.push({ kind, x, y }); }

  /** The first step from one square toward another, or null when there is no way. */
  way(from, to) {
    const n = this.size, start = to[1] * n + to[0], goal = from[1] * n + from[0], came = new Int16Array(n * n).fill(-1), list = [start]; came[start] = start;
    for (let i = 0; i < list.length && came[goal] < 0; i++) { const at = list[i]; for (const [a, b] of DIRS) { const c = at % n + a, r = Math.floor(at / n) + b, k = r * n + c; if (!this.solid(c, r) && came[k] < 0) { came[k] = at; list.push(k); } } }
    return came[goal] < 0 ? null : [came[goal] % n, Math.floor(came[goal] / n)];
  }
  /** Puts up a wall behind the player for a while. */
  wall() {
    const m = this.me; if (this.state !== 'play' || !m.walls) return false;
    for (const back of [0.95, 1.3]) { const c = Math.floor(m.x - Math.cos(m.a) * back), r = Math.floor(m.y - Math.sin(m.a) * back); if (this.solid(c, r)) return false; if ([m, ...this.craft].some((q) => Math.abs(q.x - c - 0.5) < 0.5 + RADIUS && Math.abs(q.y - r - 0.5) < 0.5 + RADIUS)) continue; m.walls--; this.map[r][c] = 5; this.temp.push({ c, r, t: WALL_TIME }); return true; }
    return false;
  }
  /** Moves one craft and bounces it off walls. True when it hit one hard. */
  #move(q, dt, bounce) { let hard = false; for (const [p, v] of [['x', 'vx'], ['y', 'vy']]) { const was = q[p]; q[p] += q[v] * dt; if (this.#blocked(q)) { q[p] = was; hard ||= Math.abs(q[v]) > 1.2; q[v] *= -bounce; } } return hard; }
  #blocked(q) { const R = RADIUS; for (const [a, b] of [[-R, -R], [R, -R], [-R, R], [R, R]]) if (this.solid(Math.floor(q.x + a), Math.floor(q.y + b))) return true; return false; }

  /** Returns what happened: { type: 'wall' | 'bump' | 'red' | 'blue' | 'dropped' | 'saved' | 'speed' | 'shield' | 'walls' | 'won' | 'over' }. */
  step(dt) {
    const out = [], m = this.me; if (this.state !== 'play') return out; this.time += dt;
    for (const k of ['boost', 'shield', 'safe']) m[k] = Math.max(0, m[k] - dt); for (const t of this.temp) if ((t.t -= dt) <= 0) this.map[t.r][t.c] = 0; this.temp = this.temp.filter((t) => t.t > 0);
    m.spin += (this.keys.turn * TURN - m.spin) * Math.min(1, dt * 11); m.a += m.spin * dt; const push = this.keys.go * THRUST * (this.keys.go < 0 ? 0.6 : 1) * (m.boost ? 1.6 : 1), drag = Math.exp(-DRAG * dt); m.vx = (m.vx + Math.cos(m.a) * push * dt) * drag; m.vy = (m.vy + Math.sin(m.a) * push * dt) * drag; if (this.#move(m, dt, 0.5)) out.push({ type: 'wall' });
    for (const q of this.craft) this.#drive(q, dt, out);
    for (const i of [...this.items]) {
      if (Math.hypot(i.x - m.x, i.y - m.y) < 0.5 && i.kind !== 'blue') { this.items.splice(this.items.indexOf(i), 1); if (i.kind === 'red') { this.got++; this.score += 100 * this.level; out.push({ type: 'red' }); } else { if (i.kind === 'speed') m.boost = BOOST; else if (i.kind === 'shield') m.shield = SHIELD; else m.walls = Math.min(5, m.walls + 2); this.#put(i.kind, 4); out.push({ type: i.kind === 'wall' ? 'walls' : i.kind }); } }
      else if (i.kind === 'blue') { const q = this.craft.find((c) => c.kind === 'seeker' && !c.stun && Math.hypot(i.x - c.x, i.y - c.y) < 0.5); if (q) { this.items.splice(this.items.indexOf(i), 1); this.lost++; q.stun = Math.max(4, 9 - this.level * 0.3); q.aim = null; out.push({ type: 'blue' }); } }
    }
    if (this.got >= this.flags) { this.bonus = (this.flags - this.lost) * 150 * this.level; this.score += this.bonus; this.state = 'won'; out.push({ type: 'won' }); } else if (this.lost >= this.flags) { this.state = 'over'; out.push({ type: 'over' }); }
    return out;
  }
  #drive(q, dt, out) {
    const m = this.me, at = [Math.floor(q.x), Math.floor(q.y)], mine = [Math.floor(m.x), Math.floor(m.y)]; q.stun = Math.max(0, q.stun - dt); q.away = Math.max(0, q.away - dt);
    if (!q.stun) {
      if (q.kind === 'seeker') { if (!this.items.includes(q.aim)) { const left = this.items.filter((i) => i.kind === 'blue'); q.aim = left[Math.floor(this.random() * left.length)]; } q.goal = q.aim ? [Math.floor(q.aim.x), Math.floor(q.aim.y)] : null; }
      else if (!q.away && Math.hypot(m.x - q.x, m.y - q.y) < 3.5 + this.level * 0.25) q.goal = mine; else if (!q.goal || (q.goal[0] === at[0] && q.goal[1] === at[1]) || (q.away && q.goal[0] === mine[0] && q.goal[1] === mine[1])) { const [x, y] = this.#place(q.away ? 4 : 0); q.goal = [Math.floor(x), Math.floor(y)]; }
      const next = q.goal && this.way(at, q.goal); let tx = q.x, ty = q.y; if (next) { const last = next[0] === at[0] && next[1] === at[1]; tx = last && q.goal === mine ? m.x : next[0] + 0.5; ty = last && q.goal === mine ? m.y : next[1] + 0.5; if (!last) { if (next[0] !== at[0] && Math.abs(q.y - at[1] - 0.5) > 0.2) tx = q.x; if (next[1] !== at[1] && Math.abs(q.x - at[0] - 0.5) > 0.2) ty = q.y; if (next[0] === at[0]) tx = at[0] + 0.5; if (next[1] === at[1]) ty = at[1] + 0.5; } } else if (q.kind === 'chaser') q.goal = null;
      const d = Math.hypot(tx - q.x, ty - q.y) || 1, k = Math.min(1, dt * 7); q.vx += ((tx - q.x) / d * q.speed * Math.min(1, d * 4) - q.vx) * k; q.vy += ((ty - q.y) / d * q.speed * Math.min(1, d * 4) - q.vy) * k;
    } else { const f = Math.exp(-2 * dt); q.vx *= f; q.vy *= f; }
    this.#move(q, dt, 0.4); const dx = q.x - m.x, dy = q.y - m.y, d = Math.hypot(dx, dy) || 0.001; if (d >= RADIUS * 2) return;
    const nx = dx / d, ny = dy / d, hit = (m.vx - q.vx) * nx + (m.vy - q.vy) * ny, was = [m.x, m.y, q.x, q.y], apart = (RADIUS * 2 - d) / 2 + 0.001; m.x -= nx * apart; m.y -= ny * apart; if (this.#blocked(m)) [m.x, m.y] = was; q.x += nx * apart; q.y += ny * apart; if (this.#blocked(q)) { q.x = was[2]; q.y = was[3]; }
    if (hit > 0) { const p = hit * 1.05 + 0.4; m.vx -= nx * p * (m.shield ? 0.4 : 1); m.vy -= ny * p * (m.shield ? 0.4 : 1); q.vx += nx * p; q.vy += ny * p; if (hit > 0.5) out.push({ type: 'bump' }); }
    if (m.shield) { if (!q.stun) { q.stun = 3; if (q.kind === 'seeker' && this.lost) { this.lost--; this.score += 50 * this.level; this.#put('blue', 3); out.push({ type: 'saved' }); } } }
    else if (q.kind === 'seeker') { if (!q.stun) q.stun = 1.5; } else if (!m.safe && !q.away) { q.away = 8; q.goal = null; m.safe = 4; if (this.got) { this.got--; this.#put('red', 5); out.push({ type: 'dropped' }); } }
  }
  /** Where the nearest thing of a kind is, seen from the player: { far, side } with side from -PI (left) to PI (right). */
  nearest(kind) { const m = this.me, i = this.items.filter((q) => q.kind === kind).sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0]; if (!i) return null; const t = Math.atan2(i.y - m.y, i.x - m.x) - m.a; return { far: Math.hypot(i.x - m.x, i.y - m.y), side: Math.atan2(Math.sin(t), Math.cos(t)) }; }
}
