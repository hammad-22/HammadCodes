// Plays many seeded games of Darkroom Pinball and checks nothing impossible happens.
// Run: node tests/sim-pinball.mjs [games] [skill|random|idle] [firstSeed] [darkroom|orbit]
import { PinballGame, W } from '../js/core/pinball-game.js';
import { OrbitGame } from '../js/core/orbit-game.js';
import { STEP, MAX_SPEED } from '../js/core/pinball-physics.js';

export function playGame(seed, style = 'skill', maxSeconds = 1800, Game = PinballGame) {
  const g = new Game({ seed });
  let r = seed * 7919 + 1; const rnd = () => { r = (r + 0x6d2b79f5) | 0; let t = Math.imul(r ^ (r >>> 15), 1 | r); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const stats = { seed, problems: [], events: {}, heat: null, seconds: 0 };
  const hold = [0, 0];
  g.start();
  let last = 0;
  while (g.state === 'playing' && g.time < maxSeconds) {
    if (style !== 'idle') for (const s of [0, 1]) {
      const f = g.world.flippers[s];
      if (style === 'skill') { if (hold[s] <= 0) for (const b of g.balls) { const along = (b.x - f.x) * f.dir; if (!b.rail && along > 14 + rnd() * 34 && along < 62 && b.y > 722 && b.y < 772 && b.vy > -50 && rnd() < 0.09) hold[s] = 0.16 + rnd() * 0.1; } } else if (hold[s] <= 0 && rnd() < 0.006) hold[s] = rnd() * (rnd() < 0.05 ? 6 : 0.4);
      hold[s] -= STEP; g.input[s ? 'right' : 'left'] = hold[s] > 0;
    }
    if (g.waiting && rnd() < 0.01) g.launch(style === 'random' ? rnd() : 0.55 + rnd() * 0.45);
    if (style === 'random' && rnd() < 0.0002) g.nudge(rnd() < 0.5 ? -1 : 1);
    g.step();
    for (const b of g.balls) {
      if (!Number.isFinite(b.x + b.y + b.vx + b.vy)) stats.problems.push(`NaN at ${g.time}`);
      else if (b.x < 26 || b.x > W - 26 || b.y < 26 || b.y > 860) stats.problems.push(`outside ${b.x.toFixed(1)},${b.y.toFixed(1)} at ${g.time.toFixed(2)}`);
      if (Math.hypot(b.x - b.px, b.y - b.py) > MAX_SPEED * STEP + 9 && !b.held && !b.rail && b.py < 340) stats.problems.push(`jump ${b.px.toFixed(0)},${b.py.toFixed(0)} to ${b.x.toFixed(0)},${b.y.toFixed(0)}`);
    }
    if (!Number.isSafeInteger(g.score) || g.score < last) stats.problems.push(`score ${last} to ${g.score}`);
    last = g.score;
    if (g.balls.length > 3) stats.problems.push(`${g.balls.length} balls`);
    for (const e of g.takeEvents()) stats.events[e.type] = (stats.events[e.type] || 0) + 1;
    if (stats.problems.length > 5) break;
  }
  return { ...stats, seconds: g.time, score: g.score, finished: g.state === 'over', rescues: g.rescues, rank: g.rank, rolls: g.rolls };
}
if (process.argv[1]?.endsWith('sim-pinball.mjs')) {
  const n = +(process.argv[2] || 50), style = process.argv[3] || 'skill', from = +(process.argv[4] || 1), all = [];
  for (let i = 0; i < n; i++) all.push(playGame(from + i, style, 1800, process.argv[5] === 'orbit' ? OrbitGame : PinballGame));
  const sum = {}; for (const g of all) for (const [k, v] of Object.entries(g.events)) sum[k] = (sum[k] || 0) + v;
  const mid = (k) => all.map((g) => g[k]).sort((a, b) => a - b)[n >> 1];
  console.log(JSON.stringify({ style, games: n, finished: all.filter((g) => g.finished).length, medianSeconds: Math.round(mid('seconds')), medianScore: mid('score'), best: Math.max(...all.map((g) => g.score)), rescues: all.reduce((t, g) => t + g.rescues, 0), ranks: all.map((g) => g.rank).sort((a, b) => a - b).join(''), problems: all.flatMap((g) => g.problems.map((p) => `seed ${g.seed}: ${p}`)).slice(0, 8), events: sum }, null, 1));
  if (all.some((g) => g.problems.length || !g.finished)) process.exitCode = 1;
}
