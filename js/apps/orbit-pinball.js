// Deep Orbit Pinball: the space table, tilted away from the player beside its score panel.
import { h } from '../core/util.js';
import { FUEL, LAMPS, OrbitGame } from '../core/orbit-game.js';
import { OrbitView } from './orbit-draw.js';
import { registerTable } from './pinball-window.js';

/** What each game event sounds like: soft synthesizer tones, with thumps for the machinery. */
function sounds(ch) {
  const v = (x) => Math.min(1, x / 1100);
  const run = (notes, gap, d, vol, t = 0, type = 'square') => notes.forEach((f, i) => { ch.tone({ f, t: t + i * gap, d, v: vol, type, cut: 2600 }); ch.tone({ f: f * 1.006, t: t + i * gap, d, v: vol * 0.6, type: 'triangle' }); });
  const sweep = (f, to, d, vol, t = 0) => { ch.tone({ f, to, t, d, v: vol, type: 'sawtooth', cut: 1900 }); ch.tone({ f: f * 1.500, to: to * 1.500, t, d, v: vol * 0.4 }); };
  return {
    flip: () => { ch.noise({ d: 0.03, v: 0.22, f: 700, q: 0.8 }); ch.tone({ f: 130, to: 62, d: 0.05, v: 0.24 }); },
    hit: (e) => { if (e.id === 'ball') ch.tone({ f: 3100, d: 0.05, v: 0.06 * v(e.v) + 0.01 }); else if (e.id === 'flipper') ch.noise({ d: 0.03, v: 0.13 * v(e.v), f: 620 }); else ch.noise({ d: 0.025, v: 0.16 * v(e.v), f: 1600, q: 2 }); },
    bumper: (e) => { sweep(260 + e.level * 70 + e.i * 45, 90, 0.13, 0.17); ch.noise({ d: 0.05, v: 0.14, f: 900 }); },
    sling: () => { sweep(420, 120, 0.08, 0.15); ch.noise({ d: 0.03, v: 0.12, f: 1300 }); },
    spin: () => ch.tone({ f: 1500, to: 1900, d: 0.025, v: 0.06, type: 'square', cut: 3000 }),
    drop: () => { ch.noise({ d: 0.06, v: 0.25, f: 420, q: 0.8 }); sweep(520, 260, 0.12, 0.09); },
    filter: () => run([1047, 1568], 0.05, 0.12, 0.07), lane: () => run([1319], 0, 0.18, 0.09), in: () => run([784], 0, 0.1, 0.05), out: () => sweep(500, 90, 0.5, 0.12),
    fuel: () => run([523, 659], 0.04, 0.09, 0.07), orbit: () => run([392, 523, 659, 784], 0.05, 0.14, 0.08),
    ramp: () => run([330, 440, 554, 659, 880], 0.05, 0.14, 0.09), rail: () => { ch.noise({ d: 0.6, v: 0.08, f: 500, to: 2600, q: 2 }); sweep(110, 330, 0.55, 0.06); },
    launch: (e) => { ch.noise({ d: 0.3, v: 0.26, f: 300, to: 2000, q: 0.7 }); sweep(70 + e.power * 60, 380, 0.3, 0.13); },
    wormhole: (e) => { sweep(1200, 80, 0.55, 0.15); sweep(80, 900 + e.to * 160, 0.35, 0.12, 0.55); }, eject: () => sweep(140, 620, 0.12, 0.17),
    warp: (e) => { sweep(90, 700 + e.n * 200, 0.7, 0.14); run([659, 988], 0.08, 0.2, 0.07, 0.65); }, kickback: () => { sweep(70, 720, 0.25, 0.22); ch.noise({ d: 0.2, v: 0.15, f: 600, to: 2400 }); },
    good: () => run([659, 831, 988, 1319], 0.06, 0.18, 0.08), mission: () => run([392, 392, 587, 784], 0.11, 0.2, 0.1), progress: () => run([1760], 0.05, 0.08, 0.05),
    develop: () => run([523, 659, 784, 1047, 784, 1047, 1319], 0.08, 0.2, 0.1, 0.05), roll: () => run([392, 523, 659, 784, 1047, 1319, 1568], 0.12, 0.35, 0.1, 0.7), fail: () => run([392, 330, 262], 0.16, 0.25, 0.09),
    multiball: () => { for (let i = 0; i < 6; i++) sweep(i % 2 ? 900 : 450, i % 2 ? 450 : 900, 0.16, 0.13, i * 0.16); }, jackpot: () => run([784, 988, 1175, 1568, 1175, 1568, 1976], 0.06, 0.18, 0.12), extra: () => run([523, 784, 1047, 1568, 2093], 0.1, 0.3, 0.1),
    save: () => run([587, 880, 1175], 0.07, 0.16, 0.08), drain: (e) => { if (e.last) { sweep(440, 45, 1, 0.16); ch.noise({ d: 0.8, v: 0.08, f: 900, to: 90 }); } }, bonus: () => run([523, 587, 659, 698, 784, 880, 988, 1047, 1175, 1319], 0.09, 0.09, 0.05), over: () => run([523, 494, 392, 330, 262], 0.2, 0.5, 0.1),
    nudge: () => ch.noise({ d: 0.09, v: 0.26, f: 130, q: 0.6, type: 'lowpass' }), warn: () => run([220, 220], 0.16, 0.12, 0.12), tilt: () => sweep(260, 38, 1.300, 0.28), reset: () => ch.noise({ d: 0.08, v: 0.22, f: 380 }),
  };
}

/** Rank progress and fuel, as rows of lamps under the mission text. */
function lamps() {
  const row = (label, n, cls) => { const dots = Array.from({ length: n }, () => h('i')), box = h('span', { class: `pb-dots ${cls}`, role: 'img' }, dots); return { el: h('div', null, h('span', null, label), box), set(on) { if (box.dataset.on === String(on)) return; box.dataset.on = on; box.setAttribute('aria-label', `${label}: ${on} of ${n}`); dots.forEach((d, i) => d.classList.toggle('on', i < on)); } }; };
  const rank = row('To next rank', LAMPS, 'gold'), fuel = row('Fuel', FUEL, 'cyan');
  return { el: h('div', { class: 'pb-lamps' }, rank.el, fuel.el), paint(g) { rank.set(g.lamps); fuel.set(g.state === 'playing' ? g.fuel : 0); } };
}

registerTable({
  id: 'orbit', name: 'Deep Orbit Pinball', icon: 'orbit', width: 700, height: 660, keywords: 'game arcade space cadet mission ball', scores: 'orbitScores', look: 'orbit',
  Game: OrbitGame, View: OrbitView, sounds, lamps,
  tagline: 'Fly missions, earn promotions, and keep the ball out of the dark.',
  shot: (g) => { const m = g.mission; return m ? `${m.name}: ${m.goal}. ${m.left} to go.` : g.state !== 'playing' ? 'Missions raise your rank.' : g.multiball ? 'Supernova: the launch ramp scores jackpots.' : `On offer: ${g.choice.name}. Fly the launch ramp to accept, or hit a signal target to choose another.`; },
  sparks(view, e) {
    if (e.type === 'develop' || e.type === 'roll') view.burst(196, 566, '#ffe08a', 50); else if (e.type === 'jackpot' || e.type === 'multiball') { view.burst(196, 330, '#7fd0ff', 40); view.burst(196, 330, '#ff9a5a', 30); } else if (e.type === 'drop') view.burst(120, 318, '#ffc07a', 8); else if (e.type === 'warp') view.burst(351, 372, '#c98bff', 24);
  },
  help: 'Pick a mission with the three signal targets on the right wall, then fly the launch ramp in the middle to accept it. The table blinks what to hit.\n\nMissions burn fuel. Roll up the fuel chute on the far left before the lamps go out. Finished missions light the ring around the planet, and a full ring is a promotion.\n\nWormholes swallow the ball and send it out of the next one. Visit all three for a three-ball supernova, where the ramp scores jackpots.\nThe warp gate on the right pays more each time you hit it, with an extra ball at warp 3.\nLight all three docking lanes at the top to strengthen the reactors. The flippers move the lights. The blinking lane is worth a skill shot at launch.\nGreen shield lamps throw the ball back once on each side.\n\nOn a phone, tap the left or right half of the table for the flippers. Hold and release the right half to launch.',
});
