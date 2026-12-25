// Darkroom Pinball: the photography table.
import { MISSIONS, PinballGame } from '../core/pinball-game.js';
import { PinballView } from './pinball-draw.js';
import { registerTable } from './pinball-window.js';

/** What each game event sounds like. */
function sounds(ch) {
  const v = (x) => Math.min(1, x / 1100);
  return {
    flip: () => { ch.noise({ d: 0.035, v: 0.2, f: 900, q: 0.7 }); ch.tone({ f: 150, to: 70, d: 0.05, v: 0.2 }); },
    hit: (e) => { if (e.id === 'ball') ch.tone({ f: 2900, d: 0.05, v: 0.06 * v(e.v) + 0.01 }); else if (e.id === 'flipper') ch.noise({ d: 0.03, v: 0.13 * v(e.v), f: 700 }); else ch.noise({ d: 0.025, v: 0.17 * v(e.v), f: 1900, q: 2 }); },
    bumper: (e) => { ch.tone({ f: 330 + e.i * 90, to: 160, d: 0.11, v: 0.2, type: 'triangle' }); ch.bell(880 + e.i * 220, 0, 0.22, 0.09); },
    sling: () => { ch.tone({ f: 240, to: 90, d: 0.07, v: 0.22, type: 'triangle' }); ch.noise({ d: 0.03, v: 0.12, f: 1500 }); },
    spin: () => ch.noise({ d: 0.018, v: 0.12, f: 3600, q: 3 }),
    drop: () => { ch.noise({ d: 0.05, v: 0.25, f: 520, q: 0.8 }); ch.bell(659, 0, 0.25, 0.09); },
    filter: () => ch.bell(784, 0, 0.3, 0.1), lane: () => ch.bell(1047, 0, 0.35, 0.1), in: () => ch.bell(523, 0, 0.2, 0.06),
    orbit: () => [523, 659, 784].forEach((f, i) => ch.bell(f, i * 0.05, 0.3, 0.09)),
    ramp: (e) => [587, 740, 880, 1175].forEach((f, i) => ch.bell(f * 1.0595 ** Math.min(6, (e.combo - 1) * 2), i * 0.06, 0.35, 0.1)),
    rail: () => ch.noise({ d: 0.5, v: 0.07, f: 700, to: 2300, q: 2 }),
    launch: (e) => { ch.noise({ d: 0.22, v: 0.24, f: 400, to: 1700, q: 0.8 }); ch.tone({ f: 90 + e.power * 80, to: 340, d: 0.18, v: 0.15 }); },
    scoop: () => { ch.tone({ f: 220, to: 60, d: 0.3, v: 0.25 }); [440, 554, 659].forEach((f, i) => ch.bell(f, 0.12 + i * 0.09, 0.5, 0.1)); }, eject: () => ch.tone({ f: 120, to: 420, d: 0.12, v: 0.24, type: 'triangle' }), kickback: () => { ch.tone({ f: 80, to: 520, d: 0.22, v: 0.3, type: 'triangle' }); },
    good: () => [784, 988, 1175].forEach((f, i) => ch.bell(f, i * 0.07, 0.45, 0.1)), mission: () => [440, 440, 659].forEach((f, i) => ch.bell(f, i * 0.12, 0.4, 0.11)), progress: () => ch.bell(1319, 0.05, 0.2, 0.06),
    develop: () => { ch.noise({ d: 0.05, v: 0.3, f: 3200 }); [587, 740, 880, 1175, 1480].forEach((f, i) => ch.bell(f, 0.1 + i * 0.08, 0.7, 0.11)); }, roll: () => [392, 494, 587, 784, 988, 1175, 1568].forEach((f, i) => ch.bell(f, 0.5 + i * 0.1, 1, 0.12)),
    multiball: () => { for (let i = 0; i < 10; i++) ch.tone({ f: i % 2 ? 880 : 587, t: i * 0.09, d: 0.1, v: 0.12, type: 'square', cut: 1800 }); }, jackpot: () => [880, 1109, 1319, 1760, 1319, 1760].forEach((f, i) => ch.bell(f, i * 0.07, 0.5, 0.13)), extra: () => [659, 880, 1109, 1319, 1760].forEach((f, i) => ch.bell(f, i * 0.12, 0.8, 0.12)),
    save: () => [587, 880].forEach((f, i) => ch.bell(f, i * 0.12, 0.4, 0.1)), drain: (e) => { if (e.last) ch.tone({ f: 300, to: 60, d: 0.8, v: 0.18, type: 'triangle' }); }, bonus: () => { for (let i = 0; i < 12; i++) ch.bell(440 + i * 55, i * 0.09, 0.15, 0.06); }, over: () => [587, 494, 392, 294].forEach((f, i) => ch.bell(f, i * 0.22, 1.200, 0.11)),
    nudge: () => ch.noise({ d: 0.08, v: 0.25, f: 140, q: 0.6, type: 'lowpass' }), warn: () => ch.tone({ f: 190, d: 0.25, v: 0.16, type: 'square', cut: 800 }), tilt: () => ch.tone({ f: 170, to: 45, d: 1.200, v: 0.3, type: 'sawtooth', cut: 700 }), reset: () => ch.noise({ d: 0.07, v: 0.22, f: 420 }), fail: () => ch.tone({ f: 330, to: 220, d: 0.4, v: 0.1, type: 'triangle' }),
  };
}

registerTable({
  id: 'pinball', name: 'Darkroom Pinball', icon: 'pinball', keywords: 'game arcade film ball', scores: 'pinballScores',
  Game: PinballGame, View: PinballView, sounds,
  tagline: 'Six shots. One roll of film. Keep the ball out of the drain.',
  shot: (game) => { const m = game.mission; return m ? `Shot ${m.i + 1}A, ${m.name}: ${MISSIONS[m.i].goal}. ${m.left} to go, ${Math.ceil(game.missionLeft)}s` : game.state !== 'playing' ? 'Six shots make a roll of film.' : game.multiball ? 'Multiball: ramps score jackpots.' : game.waiting ? '' : `Shoot the enlarger to start ${MISSIONS[game.nextMission].name}.`; },
  sparks(view, e) {
    if (e.type === 'develop' || e.type === 'roll') view.burst(196, 580, '#ffb45a', 50); else if (e.type === 'jackpot' || e.type === 'multiball') { view.burst(102, 440, '#ff6a8a', 30); view.burst(290, 440, '#6ac4ff', 30); } else if (e.type === 'drop') view.burst(196, 396, '#ffd7a0', 8);
  },
  help: 'Load the camera, then develop six shots to finish a roll of film.\n\nThe enlarger, the green arrow on the right, starts a shot. The table then blinks what to hit.\nKnock down F, I, L and M to light a double exposure. Capture two at the enlarger for three-ball multiball, where ramps score jackpots.\nLight I, S and O to raise the end-of-ball bonus.\nHit C, M and Y to reload the fixer, which saves balls on the left side.\n\nOn a phone, tap the left or right half of the table for the flippers. Hold and release the right half to launch.',
});
