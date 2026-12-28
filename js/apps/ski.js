// Powder Run: ski down a hill of trees, ramps and slalom gates. The hill and the
// rules are in js/core/ski-game.js; this is the picture, the hands and the sounds.
import { h, clamp } from '../core/util.js';
import { settings } from '../core/settings.js';
import { channel } from '../core/sound.js';
import { lostTune, wonTune } from './level-game.js';
import { FALLS, HILL, MISS, MODES, Run, STYLE_TIME, clock } from '../core/ski-game.js';

const BIG = { pine: [40, 82], fir: [30, 54], rock: [40, 26], stump: [28, 24], mogul: [62, 22], ramp: [56, 26], snowman: [30, 40] }; // the picture of each thing
const LEFT = ['arrowleft', 'a'], RIGHT = ['arrowright', 'd'], DOWN = ['arrowdown', 's'], UP = ['arrowup', 'w', ' '], ALL = [...LEFT, ...RIGHT, ...DOWN, ...UP];
const FELL = { landing: 'That landing was not straight.', pine: 'You hit a tree.', fir: 'You hit a tree.', rock: 'You hit a rock.', stump: 'You hit a stump.' };

/** Draws one thing with its foot at 0, 0. */
function paintThing(g, kind) {
  const shade = (w, y = 0) => { g.fillStyle = 'rgba(60, 90, 140, .22)'; g.beginPath(); g.ellipse(4, y, w, w * 0.3, 0, 0, 7); g.fill(); }, tri = (w, top, foot, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, top); g.lineTo(w, foot); g.quadraticCurveTo(0, foot + w * 0.3, -w, foot); g.fill(); };
  if (kind === 'pine' || kind === 'fir') {
    const s = kind === 'pine' ? 1 : 0.68; shade(17 * s); g.scale(s, s); g.fillStyle = '#6a4526'; g.fillRect(-3, -14, 6, 14);
    for (const [w, top, foot] of [[17, -46, -9], [14, -62, -27], [10, -77, -44]]) { tri(w, top, foot, '#1f5b3a'); g.save(); g.beginPath(); g.rect(-20, -90, 20, 90); g.clip(); tri(w, top, foot, '#2f7a4d'); g.restore(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, top); g.lineTo(w * 0.42, top + (foot - top) * 0.44); g.lineTo(w * 0.14, top + (foot - top) * 0.34); g.lineTo(-w * 0.12, top + (foot - top) * 0.5); g.lineTo(-w * 0.46, top + (foot - top) * 0.46); g.fill(); }
  } else if (kind === 'rock') {
    shade(18); g.fillStyle = '#6d7683'; g.beginPath(); g.moveTo(-17, 0); g.lineTo(-12, -13); g.lineTo(-2, -19); g.lineTo(10, -15); g.lineTo(17, 0); g.quadraticCurveTo(0, 5, -17, 0); g.fill(); g.fillStyle = '#8d97a4'; g.beginPath(); g.moveTo(-17, 0); g.lineTo(-12, -13); g.lineTo(-2, -19); g.lineTo(-4, -4); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-12, -13); g.lineTo(-2, -20); g.lineTo(10, -15.500); g.lineTo(4, -12); g.lineTo(-3, -14.500); g.fill();
  } else if (kind === 'stump') {
    shade(12); g.fillStyle = '#7a4f2b'; g.beginPath(); g.moveTo(-10, 0); g.lineTo(-8, -12); g.lineTo(8, -12); g.lineTo(10, 0); g.quadraticCurveTo(0, 5, -10, 0); g.fill(); g.fillStyle = '#e4bd88'; g.beginPath(); g.ellipse(0, -12, 8, 3.200, 0, 0, 7); g.fill(); g.strokeStyle = '#a8763f'; g.lineWidth = 1; g.beginPath(); g.ellipse(0, -12, 4, 1.600, 0, 0, 7); g.stroke();
  } else if (kind === 'mogul') {
    const c = g.createLinearGradient(0, -12, 0, 6); c.addColorStop(0, '#fff'); c.addColorStop(1, '#b9cdea'); g.fillStyle = c; g.beginPath(); g.moveTo(-28, 4); g.quadraticCurveTo(-12, -14, 0, -12); g.quadraticCurveTo(14, -13, 28, 4); g.quadraticCurveTo(0, 9, -28, 4); g.fill(); g.strokeStyle = '#8fabd4'; g.lineWidth = 1.200; g.beginPath(); g.moveTo(-28, 4); g.quadraticCurveTo(0, 9, 28, 4); g.stroke();
  } else if (kind === 'ramp') {
    g.fillStyle = '#c0392b'; g.fillRect(-24, -9, 48, 15); g.fillStyle = '#f3a43a'; g.beginPath(); g.moveTo(-24, -9); g.lineTo(24, -9); g.lineTo(20, -19); g.lineTo(-20, -19); g.fill(); g.fillStyle = '#fff'; for (const x of [-15, 0, 15]) { g.beginPath(); g.moveTo(x - 4, -12); g.lineTo(x, -16.500); g.lineTo(x + 4, -12); g.lineTo(x, -13.500); g.fill(); }
  } else {
    shade(13); for (const [y, r] of [[-8, 10], [-22, 7.500], [-32, 5.500]]) { const c = g.createRadialGradient(-3, y - 3, 1, 0, y, r); c.addColorStop(0, '#fff'); c.addColorStop(1, '#c3d4ec'); g.fillStyle = c; g.beginPath(); g.arc(0, y, r, 0, 7); g.fill(); } g.fillStyle = '#22262e'; for (const [x, y] of [[-2, -33], [2, -33], [0, -24], [0, -19]]) { g.beginPath(); g.arc(x, y, 0.900, 0, 7); g.fill(); } g.fillStyle = '#ee7a1c'; g.beginPath(); g.moveTo(0, -32); g.lineTo(6, -30.500); g.lineTo(0, -30); g.fill();
  }
}
/** The skier with the skis at 0, 0. `a` is the way they point, 0 for down the hill. */
function paintSkier(g, { a, tuck, fallen, flying }) {
  const r = (a * Math.PI) / 180, sx = Math.sin(r), sy = Math.cos(r), lean = clamp(a / 90, -1, 1), bar = (x1, y1, x2, y2, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }; g.lineCap = 'round';
  if (fallen) { bar(-15, 1, 6, -9, 2.400, '#1d3b8f'); bar(2, 5, 17, -4, 2.400, '#1d3b8f'); bar(-4, -3, -10, 3, 4, '#28304a'); bar(-4, -3, 2, 4, 4, '#28304a'); bar(-3, -4, 7, -7, 8, '#e0432c'); g.fillStyle = '#f5c79b'; g.beginPath(); g.arc(12, -8, 4, 0, 7); g.fill(); g.fillStyle = '#2c6fd6'; g.beginPath(); g.arc(13, -9, 4.200, -1.900, 1.400); g.fill(); bar(-8, -10, -16, -14, 1.200, '#444'); return; }
  const px = sy * 3.200, py = -sx * 1.800, L = 12, F = 0.62; // across the skis, and their length seen from above
  for (const q of [-1, 1]) bar(q * px - sx * L * 0.8, q * py - sy * L * F * 0.8, q * px + sx * L, q * py + sy * L * F, 2.400, '#1d3b8f');
  const low = tuck ? 5 : 0, hip = -11 + low * 0.6, top = -22 + low * 1.300, bx = lean * 3 + (tuck ? sx * 4 : 0);
  for (const q of [-1, 1]) bar(q * px, q * py - 1, lean * 1.500 + q * 1.800, hip, 3.400, '#28304a');
  const hand = flying ? -4 : 0; for (const q of [-1, 1]) { bar(bx + q * 9, top + 7 + hand, bx + q * 11 - sx * (tuck ? 12 : 5), flying ? top + 12 : tuck ? top + 5 : 0, 1.200, '#555d6b'); bar(bx + q * 3.500, top + 3, bx + q * 9, top + 7 + hand, 3, '#b8301c'); }
  bar(lean * 1.500, hip, bx, top + 3, 8, '#e0432c'); bar(lean * 1.500, hip + 0.500, lean * 1.500 + (bx - lean * 1.500) * 0.2, hip - 1, 8, '#ffd23f');
  g.fillStyle = '#f5c79b'; g.beginPath(); g.arc(bx + sx * 1.500, top - 3, 4.200, 0, 7); g.fill(); g.fillStyle = '#2c6fd6'; g.beginPath(); g.arc(bx + sx * 1.200, top - 4, 4.700, Math.PI, 0); g.fill(); g.fillRect(bx + sx * 1.200 - 4.700, top - 4.500, 9.400, 1.800); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(bx + sx * 1.200, top - 9, 1.800, 0, 7); g.fill();
  if (Math.abs(a) < 100) { g.fillStyle = '#20252f'; g.fillRect(bx + sx * 3.500 - 3, top - 2.800, 6, 1.900); }
}

export const app = {
  open(win, args, os) {
    const s = win.scope, down = new Set(), pics = {}, trail = [], flakes = []; let run = null, ch = null, k = 1, wide = 0, tall = 0, aim = null, finger = null, tucked = false, hop = false, running = false, last = 0, waiting = 0, paused = false, says = null, slide = 0;
    const canvas = h('canvas', { class: 'ski-hill', tabIndex: 0, role: 'application', 'data-autofocus': '' }), x = canvas.getContext('2d'), stage = h('div', { class: 'ink-stage ski-stage' }, canvas), hint = h('p', { class: 'ski-hint', 'aria-hidden': 'true' });
    const title = h('strong'), text = h('p'), go = h('button', { type: 'button', class: 'btn', onclick: () => start() }, 'Ski Again'), other = h('button', { type: 'button', class: 'btn' }), note = h('div', { class: 'ink-note', hidden: true }, title, text, h('div', { class: 'button-row center' }, go, other));
    const press = (label, on, off) => { const b = h('button', { type: 'button', class: 'btn ski-pad' }, label); s.on(b, 'pointerdown', (e) => { e.preventDefault(); on(); wake(); }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) s.on(b, t, () => off?.()); s.on(b, 'click', (e) => { if (e.detail === 0) { on(); wake(); s.timeout(() => off?.(), 900); } }); return b; };
    const pads = h('div', { class: 'ski-pads' }, press('Tuck', () => { tucked = true; }, () => { tucked = false; }), press('Hop', () => { hop = true; })); stage.append(hint, note, pads);
    const bar = h('div', { class: 'tilt-bar' }); win.body.append(h('div', { class: 'tilt' }, bar, stage));
    const mode = () => settings.get('skiMode'), best = () => settings.get('skiBest')[mode()], on = () => settings.get('skiSound') && (ch ||= channel(s, 0.6)), tone = (o) => { if (on()) ch.tone(o); }, hiss = (o) => { if (on()) ch.noise(o); };

    // ---- The picture ----
    function pic(kind) { if (pics[kind]) return pics[kind]; const [w, t] = BIG[kind], c = h('canvas', { width: Math.ceil((w + 12) * k), height: Math.ceil((t + 14) * k) }), g = c.getContext('2d'); g.scale(k, k); g.translate(w / 2 + 6, t + 4); paintThing(g, kind); return (pics[kind] = { c, w: w + 12, t: t + 14, dx: w / 2 + 6, dy: t + 4 }); }
    function pole(px, py, c) { x.strokeStyle = 'rgba(60, 90, 140, .25)'; x.lineWidth = 2; x.beginPath(); x.moveTo(px, py); x.lineTo(px + 12, py + 3); x.stroke(); x.strokeStyle = c; x.lineWidth = 2.400; x.beginPath(); x.moveTo(px, py); x.lineTo(px, py - 32); x.stroke(); x.fillStyle = c; x.beginPath(); x.moveTo(px, py - 32); x.lineTo(px + 13, py - 27); x.lineTo(px, py - 21); x.fill(); }
    function banner(y, words, c) { const w = 190; for (const q of [-1, 1]) { x.fillStyle = '#7a4f2b'; x.fillRect(q * w / 2 - 3, y - 66, 6, 66); } x.fillStyle = c; x.fillRect(-w / 2 - 3, y - 68, w + 6, 20); x.fillStyle = '#fff'; x.font = '700 13px Tahoma, sans-serif'; x.textAlign = 'center'; x.fillText(words, 0, y - 53.500); }
    function draw() {
      const left = run.x - wide / 2, top = run.y - tall * 0.34; x.setTransform(k, 0, 0, k, 0, 0); x.fillStyle = '#f7fbff'; x.fillRect(0, 0, wide, tall); x.translate(-left, -top);
      x.fillStyle = 'rgba(160, 190, 230, .16)'; for (let cy = Math.floor(top / 170); cy <= (top + tall) / 170; cy++) for (let cx = Math.floor(left / 260); cx <= (left + wide) / 260; cx++) { const q = ((cx * 73 + cy * 151) % 97 + 97) % 97; x.beginPath(); x.ellipse(cx * 260 + q * 2, cy * 170 + (q * 7) % 110, 60 + q * 0.5, 9 + (q % 7), 0.12, 0, 7); x.fill(); }
      x.strokeStyle = '#c9daf0'; x.lineWidth = 2.200; for (const q of [-3, 3]) { x.beginPath(); let pen = false; for (const p of trail) { if (!p) { pen = false; continue; } const px = p[0] + q * p[2], py = p[1] - q * p[3] * 0.5; if (pen) x.lineTo(px, py); else x.moveTo(px, py); pen = true; } x.stroke(); }
      const list = run.things(left - 40, top - 10, left + wide + 40, top + tall + 90).filter((t) => !(run.gone.has(t.id) && t.kind === 'snowman')).map((t) => [t.y, () => { const p = pic(t.kind); x.drawImage(p.c, t.x - p.dx, t.y - p.dy, p.w, p.t); }]);
      run.gates.forEach((g, i) => { if (g.y < top - 10 || g.y > top + tall + 40) return; const c = run.passed[i] === undefined ? (i % 2 ? '#1f5fd0' : '#d8301c') : run.passed[i] ? '#2a9a3c' : '#8a929e'; for (const q of [-1, 1]) list.push([g.y, () => pole(g.x + q * g.w / 2, g.y, c)]); });
      if (top < 40) list.push([-8, () => banner(-8, MODES[run.mode].toUpperCase(), '#1f5fd0')]); if (run.end < top + tall + 60) list.push([run.end, () => banner(run.end, 'FINISH', '#c0392b')]);
      const flying = run.z > 0, shrink = Math.max(0.5, 1 - run.z / 160);
      list.push([run.y, () => { x.fillStyle = 'rgba(60, 90, 140, .28)'; x.beginPath(); x.ellipse(run.x + 2 + run.z * 0.2, run.y + 2, 12 * shrink, 4 * shrink, 0, 0, 7); x.fill(); x.save(); x.translate(run.x, run.y - run.z); if (run.why !== 'ball') paintSkier(x, { a: run.a + run.spin, tuck: tucked && !flying, fallen: run.state === 'fallen' || run.why === 'falls', flying }); x.restore(); }]);
      if (run.ball) { const b = run.ball; list.push([b.y, () => { x.fillStyle = 'rgba(60, 90, 140, .3)'; x.beginPath(); x.ellipse(b.x + 6, b.y + 3, b.r * 1.050, b.r * 0.34, 0, 0, 7); x.fill(); const c = x.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 1.350, b.r * 0.1, b.x, b.y - b.r, b.r); c.addColorStop(0, '#fff'); c.addColorStop(0.7, '#dbe7f6'); c.addColorStop(1, '#9db5d8'); x.fillStyle = c; x.beginPath(); x.arc(b.x, b.y - b.r, b.r, 0, 7); x.fill(); x.save(); x.beginPath(); x.arc(b.x, b.y - b.r, b.r, 0, 7); x.clip(); x.strokeStyle = 'rgba(110, 140, 185, .5)'; x.lineWidth = 3; for (let i = 0; i < 4; i++) { const q = ((b.turn / 3 + i / 4) % 1) * 2 - 1; x.beginPath(); x.ellipse(b.x, b.y - b.r + q * b.r, b.r * Math.sqrt(1 - q * q) * 0.9, 5, 0, 0.300, 2.600); x.stroke(); } x.restore(); }]); }
      for (const [, f] of list.sort((a, b) => a[0] - b[0])) f();
      x.fillStyle = '#fff'; x.strokeStyle = 'rgba(120, 150, 195, .6)'; x.lineWidth = 0.6; for (const f of flakes) { x.beginPath(); x.arc(f.x, f.y, f.r, 0, 7); x.fill(); x.stroke(); }
      if (says) { x.font = '700 15px Tahoma, sans-serif'; x.textAlign = 'center'; x.lineWidth = 3.500; x.strokeStyle = '#fff'; x.fillStyle = '#b3261a'; const y = run.y - 48 - run.z - says.t * 14; x.globalAlpha = clamp(2.200 - says.t, 0, 1); x.strokeText(says.words, run.x, y); x.fillText(says.words, run.x, y); x.globalAlpha = 1; }
    }
    const size = () => { const w = Math.max(60, stage.clientWidth), t = Math.max(60, stage.clientHeight), d = Math.min(2, devicePixelRatio || 1), z = clamp(Math.min(t / 400, w / 330), 0.75, 1.700); canvas.width = Math.round(w * d); canvas.height = Math.round(t * d); canvas.style.width = `${w}px`; canvas.style.height = `${t}px`; k = canvas.width / (w / z); wide = w / z; tall = t / z; for (const q of Object.keys(pics)) delete pics[q]; draw(); };
    const shown = (m, v) => (v === undefined ? '-' : m === 'slalom' ? clock(v / 10) : `${v}`);
    let line = '';
    function figures() {
      const m = run.mode, speed = `${Math.round((run.v / 10) * 3.600)} km/h`, list = m === 'slalom' ? [['Time', clock(run.total)], ['Gates', `${run.gate} of ${run.gates.length}`], ['Missed', run.missed], ['Speed', speed]] : m === 'style' ? [['Time left', clock(run.left)], ['Points', run.points], ['Speed', speed]] : [['Distance', `${run.meters} m`], ['Points', run.points], ['Falls', `${run.falls} of ${FALLS}`], ['Speed', speed]]; list.push(['Best', shown(m, best())]);
      const now = list.join('|'); if (now !== line) { line = now; if (bar.childElementCount !== list.length) bar.replaceChildren(...list.map(() => h('span', null, '', h('b')))); list.forEach(([n, v], i) => { const q = bar.children[i]; q.firstChild.data = `${n}: `; q.lastChild.textContent = v; }); }
      hint.textContent = paused ? 'Paused. Press P to go on.' : matchMedia('(pointer: coarse)').matches ? 'Touch the snow where you want to ski' : 'Move the mouse to steer and click to hop, or use the arrow keys'; hint.hidden = !(run.state === 'ready' || paused) || !note.hidden;
    }
    const tell = () => canvas.setAttribute('aria-label', `Powder Run, ${MODES[run.mode]}. Left and Right turn, Down points you down the hill and tucks, Up or Space hops. Turn in the air for tricks.`);

    // ---- Skiing ----
    const input = () => { const has = (l) => l.some((q) => down.has(q)), turn = (has(RIGHT) ? 1 : 0) - (has(LEFT) ? 1 : 0), i = { turn, aim: turn ? null : has(DOWN) ? 0 : aim, tuck: has(DOWN) || tucked, hop: hop || has(UP) }; hop = false; return i; };
    function wake() { if (win.closed || !note.hidden) return; run.begin(); if (running) return; running = true; last = 0; let spare = 0; s.loop((now) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now; const away = document.hidden || win.minimized || os.wm.active !== win; if (away) { down.clear(); tucked = false; if (run.state !== 'ready' && !['over', 'done'].includes(run.state)) paused = true; }
      if (paused || away) { draw(); figures(); running = false; return false; }
      spare += dt; let i = input(); while (spare >= 1 / 120) { spare -= 1 / 120; for (const e of run.step(1 / 120, i)) happened(e); i = { ...i, hop: false }; }
      if (run.state === 'run') { const r = (run.a * Math.PI) / 180; if (run.z > 0) { if (trail.at(-1)) trail.push(null); } else trail.push([run.x, run.y, Math.cos(r), Math.sin(r)]); while (trail.length > 420) trail.shift(); }
      const carve = run.state === 'run' && !run.z ? Math.abs(run.a) / 90 * run.v / 340 : 0; if (carve > 0.3 && flakes.length < 40) flakes.push({ x: run.x, y: run.y, dx: -Math.sign(run.a) * 30 + (Math.random() - 0.5) * 50, dy: -50 * Math.random(), r: 1 + Math.random() * 1.500, t: 0 });
      for (const f of flakes) { f.t += dt; f.x += f.dx * dt; f.y += (f.dy + f.t * 160) * dt; } for (let n = flakes.length; n--;) if (flakes[n].t > 0.500) flakes.splice(n, 1); if (says && (says.t += dt) > 2.200) says = null;
      slide += dt; if (slide > 0.110 && run.state === 'run' && !run.z && run.v > 60) { slide = 0; hiss({ d: 0.130, v: 0.012 + run.v / 340 * 0.018 + carve * 0.050, f: 1500 + run.v * 4, q: 0.6 }); }
      if (run.state === 'over' || run.state === 'done') { waiting += dt; if (waiting > 0.900) finish(); }
      draw(); figures(); const busy = note.hidden && run.state !== 'ready'; if (!busy) running = false; return busy;
    }); }
    const say = (words) => { says = { words, t: 0 }; };
    function happened(e) {
      if (e.type === 'fall') { say('Ouch!'); hiss({ d: 0.350, v: 0.140, f: 500 }); tone({ f: 240, to: 90, d: 0.300, v: 0.100, type: 'triangle' }); os.announce(`${FELL[e.by] || 'You fell.'}${run.mode === 'free' ? ` ${Math.max(0, FALLS - run.falls)} falls left.` : ''}`); trail.push(null); } else if (e.type === 'ramp') tone({ f: 260, to: 720, d: 0.300, v: 0.080, type: 'triangle' });
      else if (e.type === 'hop' || e.type === 'mogul') tone({ f: 300, to: 420, d: 0.090, v: 0.050, type: 'triangle' }); else if (e.type === 'land') { hiss({ d: 0.120, v: 0.080, f: 700 }); if (e.points) { say(`${e.turns ? `${e.turns * 360}! ` : ''}+${e.points}`); tone({ f: 660, to: 990, d: 0.160, v: 0.070 }); if (e.turns) os.announce(`A full turn. ${e.points} points.`); } }
      else if (e.type === 'gate') tone({ f: 880, d: 0.070, v: 0.060 }); else if (e.type === 'miss') { say(`Missed, +${MISS} s`); tone({ f: 196, d: 0.200, v: 0.080, type: 'square', cut: 900 }); } else if (e.type === 'snowman') { say(`+${e.points}`); hiss({ d: 0.200, v: 0.120, f: 900 }); }
      else if (e.type === 'ball') { say('Look out! Tuck!'); hiss({ d: 1.600, v: 0.180, f: 110, q: 0.5, type: 'lowpass' }); os.announce('A giant snowball is behind you. Hold Down to tuck and outrun it.'); } else if (e.type === 'escaped') { say(`Got away! +${e.points}`); wonTune(tone); os.announce(`You got away. ${e.points} points.`); }
    }
    function finish() {
      const m = run.mode, slalom = m === 'slalom', got = slalom ? Math.max(1, Math.round(run.total * 10)) : run.score, old = best(), record = got > 0 && (old === undefined || (slalom ? got < old : got > old)); if (record) settings.set('skiBest', { ...settings.get('skiBest'), [m]: got });
      title.textContent = slalom ? 'Finish!' : m === 'style' ? 'Time is up' : run.why === 'ball' ? 'The snowball got you' : 'That was the last fall'; const sum = slalom ? `Your time is ${clock(got / 10)}${run.missed ? `, with ${run.missed * MISS} seconds for ${run.missed} missed gate${run.missed === 1 ? '' : 's'}` : ''}.` : m === 'style' ? `You scored ${got} points.` : `You went ${run.meters} m and scored ${run.points} points for style. Together that is ${got}.`;
      text.textContent = `${sum} ${record ? (old === undefined ? 'That is your first result here.' : 'That is a new best!') : `The best is ${shown(m, old)}.`}`; const names = Object.keys(MODES), next = names[(names.indexOf(m) + 1) % names.length]; other.textContent = `Try ${MODES[next]}`; other.onclick = () => start(next);
      (record ? wonTune : lostTune)(tone); note.hidden = false; down.clear(); tucked = false; aim = null; draw(); figures(); os.announce(`${title.textContent}. ${text.textContent}`); if (os.wm.active === win) go.focus();
    }
    function start(m = mode()) { settings.set('skiMode', m); run = new Run(m, m === 'free' ? 1 + Math.floor(Math.random() * 1e6) : HILL); win.ski = run; /* for the tests */ trail.length = flakes.length = 0; says = null; waiting = 0; paused = false; aim = null; finger = null; tucked = hop = false; down.clear(); note.hidden = true; figures(); tell(); if (wide) draw(); canvas.focus({ preventScroll: true }); }
    const pause = () => { if (paused) { paused = false; wake(); } else if (['run', 'fallen'].includes(run.state)) paused = true; figures(); };

    // ---- The hands: the skier turns toward the mouse or finger, and keys push ----
    const toward = (e) => { const r = stage.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height * 0.34; return clamp((Math.atan2(dx, Math.max(dy, 0)) * 180) / Math.PI, -90, 90); };
    s.on(stage, 'pointerdown', (e) => { if (e.button || !note.hidden || e.target.closest('button')) return; e.preventDefault(); canvas.focus({ preventScroll: true }); if (paused) { pause(); return; } if (e.pointerType === 'mouse') { if (run.state === 'ready') aim = toward(e); else hop = true; } else if (finger === null) { finger = e.pointerId; aim = toward(e); try { stage.setPointerCapture(e.pointerId); } catch { /* it already let go */ } } wake(); });
    s.on(stage, 'pointermove', (e) => { if (run.state !== 'ready' && (e.pointerType === 'mouse' || finger === e.pointerId)) { aim = toward(e); } });
    for (const t of ['pointerup', 'pointercancel']) s.on(stage, t, (e) => { if (finger === e.pointerId) finger = null; });
    s.on(canvas, 'keydown', (e) => { const q = e.key.toLowerCase(); if (e.ctrlKey || e.metaKey || e.altKey) return; if (q === 'p') { e.preventDefault(); pause(); return; } if (!ALL.includes(q)) return; e.preventDefault(); if (!note.hidden) return; if (paused) pause(); if (UP.includes(q)) { if (!e.repeat) hop = true; } else down.add(q); aim = null; wake(); });
    s.on(window, 'keyup', (e) => down.delete(e.key.toLowerCase())); s.on(canvas, 'blur', () => down.clear());

    start();
    const help = () => os.dialogs.alert({ title: 'How to play Powder Run', owner: win, text: `Free Run: go as far as you can. ${FALLS} falls end the run, and after two kilometers something large comes rolling after you. Tuck to outrun it.\nSlalom: pass between each pair of flags. A missed gate costs ${MISS} seconds.\nFreestyle: score as much as you can in ${STYLE_TIME} seconds. Ramps throw you high. Turn all the way around in the air, and land pointing the way you took off.\n\nMouse: the skier turns toward the pointer. Click to hop.\nKeyboard: Left and Right turn, Down points down the hill and tucks, Up or Space hops, P pauses.\nFinger: touch the snow where you want to go. Tuck and Hop are buttons.` });
    win.setMenu(() => [
      { label: '&Game', items: [{ label: '&New Run', shortcut: 'F2', action: () => start() }, { label: '&Pause', shortcut: 'P', checked: paused, disabled: !['run', 'fallen'].includes(run.state), action: pause }, { sep: true }, ...Object.entries(MODES).map(([m, label]) => ({ label: label.replace(/^(.)/, '&$1').replace('&Freestyle', 'Free&style').replace('&Slalom', 'S&lalom'), radio: run.mode === m, action: () => start(m) })), { sep: true }, { label: 'S&ound', checked: settings.get('skiSound'), action: () => settings.set('skiSound', !settings.get('skiSound')) }, { label: 'Reset &Best Results', disabled: !Object.keys(settings.get('skiBest')).length, action: () => { settings.set('skiBest', {}); figures(); } }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Help', items: [{ label: '&How to Play', icon: 'help', action: help }] },
    ]);
    win.keys({ F2: () => start() }); win.on('focus', () => { if (!paused && run.state !== 'ready') wake(); });
    const eye = new ResizeObserver(() => requestAnimationFrame(() => { if (!win.closed) size(); })); eye.observe(stage); s.add(() => eye.disconnect());
  },
};
