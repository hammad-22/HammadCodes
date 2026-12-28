// Canister Lanes: ten-pin bowling with film cans, down a darkroom lane. The rules
// and the physics are in js/core/bowling.js; this is the picture, the hand and the sounds.
import { h, clamp, reducedMotion } from '../core/util.js';
import { settings } from '../core/settings.js';
import { channel } from '../core/sound.js';
import { lostTune, wonTune } from './level-game.js';
import { Alley, BALL, CAN, FRAMES, LANE, SPOTS, Sheet, computerThrow } from '../core/bowling.js';

const MODES = { one: 'One player', two: 'Two players', computer: 'Against the computer' };
const TOPS = ['#f0b400', '#d42a1c', '#36a01e', '#1f63d6']; // the lids, by row
const DIALS = [['x', 'Position', 0], ['aim', 'Aim', 0], ['speed', 'Speed', 60], ['spin', 'Curve', 0]];
const said = (key, v) => (key === 'speed' ? `${v} percent` : v === 0 ? (key === 'spin' ? 'None' : 'Middle') : `${Math.abs(v)} to the ${v < 0 ? 'left' : 'right'}`);
const TALL = 0.36; // a can, in meters: taller than a real one, so that it falls like a pin

export const app = {
  open(win, args, os) {
    const s = win.scope, alley = new Alley(); let mode = 'one', sheets = [], names = [], who = 0, state = 'aim', before = 10, look = 0, going = null, ch = null, last = 0, hold = 0, drag = null, ended = false;
    const canvas = h('canvas', { class: 'bowl-lane', tabIndex: 0, role: 'application', 'data-autofocus': '' }), x = canvas.getContext('2d'), stage = h('div', { class: 'ink-stage bowl-stage' }, canvas);
    const title = h('strong'), text = h('p'), again = h('button', { type: 'button', class: 'btn', onclick: () => start() }, 'Play Again'), note = h('div', { class: 'ink-note', hidden: true }, title, text, again), call = h('b', { class: 'bowl-call', 'aria-hidden': 'true', hidden: true }); stage.append(note, call);
    const dials = Object.fromEntries(DIALS.map(([key, name, v]) => { const el = h('input', { type: 'range', min: key === 'speed' ? 0 : -100, max: 100, step: 2, value: v, 'aria-label': name }); el.addEventListener('input', () => { el.setAttribute('aria-valuetext', said(key, +el.value)); draw(); }); el.setAttribute('aria-valuetext', said(key, v)); return [key, el]; }));
    const roll = h('button', { type: 'button', class: 'btn', onclick: () => { send(); canvas.focus({ preventScroll: true }); } }, 'Roll'), sheet = h('div', { class: 'bowl-sheet' });
    win.body.append(h('div', { class: 'bowl' }, sheet, stage, h('div', { class: 'bowl-dials' }, DIALS.map(([key, name]) => h('label', null, h('span', { 'aria-hidden': 'true' }, name), dials[key])), roll)));
    const hand = () => Object.fromEntries(DIALS.map(([key]) => [key, dials[key].value / 100])), turn = (key, to) => { dials[key].value = to; dials[key].dispatchEvent(new Event('input')); };
    const human = () => !(mode === 'computer' && who === 1);

    // ---- Sounds ----
    const on = () => settings.get('bowlSound') && (ch ||= channel(s, 0.6)), tone = (o) => { if (on()) ch.tone(o); };
    const SOUNDS = { roll: () => { if (on()) ch.noise({ d: 1.6, v: 0.05, f: 190 }); }, can: (f) => { if (on()) { ch.noise({ d: 0.05, v: 0.05 + f * 0.12, f: 2200 }); ch.tone({ f: 640 + Math.random() * 500, d: 0.07, v: 0.03 + f * 0.05, type: 'triangle' }); } }, gutter: () => tone({ f: 120, d: 0.3, v: 0.12, type: 'triangle' }) };

    // ---- The picture: one eye above the lane, which follows the ball ----
    const size = () => { const r = stage.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); canvas.width = Math.max(2, Math.round(r.width * d)); canvas.height = Math.max(2, Math.round(r.height * d)); draw(); };
    function draw() {
      const W = canvas.width, H = canvas.height, eye = { y: 1.15 - look * 0.012, z: -1.9 + look }, f = Math.min(H * 1.25, W * 1.5), sky = H * 0.2;
      const at = (px, py, pz) => { const d = Math.max(0.15, pz - eye.z); return [W / 2 + (px * f) / d, sky + ((eye.y - py) * f) / d, f / d]; };
      const quad = (pts, fill) => { x.fillStyle = fill; x.beginPath(); for (const p of pts) x.lineTo(...at(...p).slice(0, 2)); x.closePath(); x.fill(); };
      const near = eye.z + 0.4, end = LANE.back, G = LANE.half + 0.24;
      x.fillStyle = '#160807'; x.fillRect(0, 0, W, H);
      // The room is lit by a safelight over the cans.
      const [lx, ly, lk] = at(0, 1.25, end), glow = x.createRadialGradient(lx, ly, 0, lx, ly, lk * 2.6); glow.addColorStop(0, 'rgba(255, 74, 40, .75)'); glow.addColorStop(1, 'rgba(255, 40, 20, 0)'); x.fillStyle = glow; x.fillRect(0, 0, W, H);
      quad([[-4, 0, near], [-4, 0, end], [4, 0, end], [4, 0, near]], '#3a1712'); quad([[-G - 0.4, 0, end], [G + 0.4, 0, end], [G + 0.4, 1.02, end], [-G - 0.4, 1.02, end]], '#0c0403');
      quad([[-G, 0, near], [-G, 0, end], [G, 0, end], [G, 0, near]], '#1a0c0a');
      const boards = 13; for (let i = 0; i < boards; i++) { const a = -LANE.half + (i * 2 * LANE.half) / boards; quad([[a, 0, near], [a, 0, end], [a + (2 * LANE.half) / boards, 0, end], [a + (2 * LANE.half) / boards, 0, near]], i % 2 ? '#c98a4b' : '#d69a59'); }
      quad([[-LANE.half, 0, -0.06], [-LANE.half, 0, 0.02], [LANE.half, 0, 0.02], [LANE.half, 0, -0.06]], '#2a1408');
      for (const k of [-3, -2, -1, 0, 1, 2, 3]) { const z = 3.6 - Math.abs(k) * 0.32; if (z > near) quad([[k * 0.13 - 0.022, 0, z], [k * 0.13, 0, z + 0.3], [k * 0.13 + 0.022, 0, z]], '#5a2a12'); }
      // Where the ball will go, while it waits.
      const b = alley.ball, w = hand(); if (state === 'aim' && human()) { const sx = w.x * (LANE.half - BALL), t = Math.tan(w.aim * 0.07); quad([[sx - 0.012, 0, 0.25], [sx + t * 2.4, 0, 2.6], [sx + 0.012, 0, 0.25]], 'rgba(255, 255, 255, .85)'); }
      const things = alley.cans.filter((c) => !c.gone && !c.swept).map((c) => [c.z, () => can(c, at)]); const spot = state === 'aim' ? { x: w.x * (LANE.half - BALL), z: 0, turn: 0 } : b; if (spot && !spot.gone) things.push([spot.z, () => ball(spot, at)]);
      for (const [, go] of things.sort((p, q) => q[0] - p[0])) go();
      canvas.dataset.up = String(alley.up.length);
    }
    function can(c, at) {
      const [px, py, k] = at(c.x, 0, c.z), r = CAN * k, side = c.dx || 0, lie = c.tilt * (Math.PI / 2), tall = TALL * k * (1 - (1 - Math.abs(side)) * 0.62 * c.tilt);
      x.save(); x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(px, py, r * 1.25, r * 0.45, 0, 0, 7); x.fill();
      x.translate(px, py - r * 0.9 * c.tilt); x.rotate(lie * (Math.abs(side) < 0.08 ? 0.12 : side)); const g = x.createLinearGradient(-r, 0, r, 0); g.addColorStop(0, '#0d0d10'); g.addColorStop(0.3, '#77787f'); g.addColorStop(0.45, '#34353a'); g.addColorStop(1, '#08080a');
      x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, r, r * 0.32, 0, 0, Math.PI); x.lineTo(-r, -tall * 0.82); x.lineTo(r, -tall * 0.82); x.closePath(); x.fill();
      const top = TOPS[c.n === 0 ? 0 : c.n < 3 ? 1 : c.n < 6 ? 2 : 3]; x.fillStyle = '#efe6d2'; x.fillRect(-r, -tall * 0.62, r * 2, tall * 0.3); x.fillStyle = top; x.fillRect(-r, -tall * 0.46, r * 2, tall * 0.08); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(r * 0.45, -tall * 0.62, r * 0.55, tall * 0.3);
      x.fillStyle = top; x.beginPath(); x.ellipse(0, -tall * 0.82, r * 1.1, r * 0.34, 0, 0, Math.PI); x.lineTo(-r * 1.1, -tall * 0.96); x.lineTo(r * 1.1, -tall * 0.96); x.closePath(); x.fill(); x.fillStyle = '#fff'; x.globalAlpha = 0.3; x.beginPath(); x.ellipse(0, -tall * 0.96, r * 1.1, r * 0.34, 0, 0, 7); x.fill(); x.globalAlpha = 1; x.fillStyle = top; x.beginPath(); x.ellipse(0, -tall * 0.96, r * 0.9, r * 0.26, 0, 0, 7); x.fill(); x.restore();
    }
    function ball(b, at) {
      const [px, py, k] = at(b.x, b.gutter ? -0.05 : 0, b.z), r = BALL * k, cy = py - r; x.fillStyle = 'rgba(0,0,0,.4)'; x.beginPath(); x.ellipse(px, py, r, r * 0.3, 0, 0, 7); x.fill();
      const g = x.createRadialGradient(px - r * 0.35, cy - r * 0.45, r * 0.05, px, cy, r); g.addColorStop(0, '#cfe0ff'); g.addColorStop(0.25, '#4c78d8'); g.addColorStop(1, '#0a1740'); x.fillStyle = g; x.beginPath(); x.arc(px, cy, r, 0, 7); x.fill();
      x.fillStyle = '#050a1c'; for (const [a, o] of [[0, -0.34], [0.08, -0.1], [0.5, -0.12]]) { const t = b.turn + a + 0.9, front = Math.cos(t); if (front > 0) { x.beginPath(); x.ellipse(px + o * r * 1.3, cy + Math.sin(t - Math.PI / 2 + 0.9) * r * 0.75, r * 0.1, r * 0.1 * Math.max(0.3, front), 0, 0, 7); x.fill(); } }
    }

    // ---- The score sheet ----
    function paper() {
      sheet.replaceChildren(h('table', null, h('caption', { class: 'visually-hidden' }, 'Score sheet'), h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Player'), Array.from({ length: FRAMES }, (_, i) => h('th', { scope: 'col' }, i + 1)), h('th', { scope: 'col' }, 'Total'))),
        h('tbody', null, sheets.map((q, p) => { const rows = q.rows(), now = p === who && !ended; return h('tr', { class: now ? 'now' : null }, h('th', { scope: 'row' }, names[p]), Array.from({ length: FRAMES }, (_, i) => h('td', { class: now && i === q.frame ? 'at' : null }, h('span', { class: 'marks' }, (rows[i]?.marks || []).join(' ') || '\u00a0'), h('b', null, rows[i]?.total ?? '\u00a0'))), h('td', { class: 'sum' }, h('b', null, q.total))); }))));
      sheet.querySelector('.at')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const up = alley.up; canvas.setAttribute('aria-label', `Bowling lane. ${ended ? 'The game is over.' : `${names[who]}, frame ${sheets[who].frame + 1}. ${up.length === 10 ? 'All ten cans are up.' : `${up.length} up: ${up.map((n) => n + 1).join(', ')}.`} Left and Right move the ball, Up and Down set the speed, A and D aim, Q and E curve it, Space rolls.`}`);
      roll.disabled = state !== 'aim' || !human(); for (const el of Object.values(dials)) el.disabled = roll.disabled;
    }
    function shout(t) { call.textContent = t; call.hidden = !t; }

    // ---- A roll ----
    function ready() {
      state = 'aim'; look = 0; shout(''); alley.set(sheets[who].fresh ? undefined : alley.up); draw(); paper();
      if (!human()) { const mine = going = {}, take = () => { if (going !== mine) return; if (win.minimized) s.timeout(take, 900); else send(computerThrow(alley.up)); }; s.timeout(take, reducedMotion() ? 200 : 900); }
    }
    function send(how = null) {
      if (state !== 'aim' || (!how && !human())) return;
      before = alley.up.length; alley.throw(how || hand()); state = 'roll'; hold = 0; last = 0; SOUNDS.roll(); paper();
      if (reducedMotion()) { alley.finish(); draw(); settle(); return; }
      const mine = going = {}; let spare = 0; s.loop((now) => {
        if (going !== mine) return false; const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now; spare += dt; const heard = [];
        while (spare >= 1 / 240) { heard.push(...alley.step(1 / 240)); spare -= 1 / 240; }
        const hits = heard.filter((e) => e.type === 'can'); if (hits.length) SOUNDS.can(Math.max(...hits.map((e) => e.force))); if (heard.some((e) => e.type === 'gutter')) SOUNDS.gutter();
        const b = alley.ball; look += (clamp(b.z - 1.4, 0, LANE.end - 1.3) - look) * Math.min(1, dt * 6); draw(); if (alley.still || alley.time > 9) { hold += dt; if (hold > 0.35) { settle(); return false; } } return true;
      });
    }
    function settle() {
      const q = sheets[who], down = before - alley.up.length, clear = !alley.up.length, name = names[who], strike = clear && before === 10, frame = q.frame; q.roll(down); state = 'wait';
      const what = strike ? 'Strike!' : clear ? 'Spare!' : down ? `${down} down` : alley.ball?.gutter ? 'Gutter ball' : 'Missed'; shout(what); if (clear) wonTune(tone); paper(); os.announce(`${name}: ${what} ${alley.up.length ? `${alley.up.length} left. ` : ''}Total ${q.total}.`);
      const over = q.done || q.frame !== frame; if (over && sheets.length > 1) { const to = 1 - who; if (!sheets[to].done) who = to; }
      if (sheets.every((z) => z.done)) { ended = true; going = null; s.timeout(finish, reducedMotion() ? 50 : 1300); return; }
      const mine = going = {}; s.timeout(() => { if (going === mine) ready(); }, reducedMotion() ? 50 : 1300);
    }
    function finish() {
      if (!ended) return; shout(''); const [a, b] = sheets.map((q) => q.total), top = mode === 'computer' || mode === 'one' ? a : Math.max(a, b), record = top > settings.get('bowlBest'); if (record) settings.set('bowlBest', top);
      title.textContent = b === undefined ? `${a} points` : a === b ? 'A tie' : a > b ? (mode === 'computer' ? 'You win' : `${names[0]} wins`) : `${names[1]} wins`; text.textContent = `${b === undefined ? '' : `${a} to ${b}. `}${record ? 'That is the best score yet.' : `The best score is ${settings.get('bowlBest')}.`}`;
      (b > a && mode === 'computer' ? lostTune : wonTune)(tone); note.hidden = false; paper(); os.announce(`${title.textContent}. ${text.textContent}`); if (win.el.classList.contains('active')) again.focus();
    }
    function start(next = settings.get('bowlMode')) {
      settings.set('bowlMode', next); mode = next; going = null; ended = false; who = 0; names = mode === 'one' ? ['You'] : mode === 'two' ? ['Player 1', 'Player 2'] : ['You', 'Computer']; sheets = names.map(() => new Sheet()); alley.set(); note.hidden = true; for (const [key, , v] of DIALS) turn(key, v); ready(); canvas.focus({ preventScroll: true });
    }

    // ---- The hand: drag the ball sideways, then push it up the lane ----
    const across = (e) => { const r = canvas.getBoundingClientRect(), f = Math.min(r.height * 1.25, r.width * 1.5) / 1.9; return clamp(((e.clientX - r.left - r.width / 2) / f / (LANE.half - BALL)) * 100, -100, 100); };
    s.on(canvas, 'pointerdown', (e) => { if (e.button || state !== 'aim' || !human()) return; e.preventDefault(); canvas.focus({ preventScroll: true }); try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } drag = { x: e.clientX, y: e.clientY, path: [[e.timeStamp, e.clientX, e.clientY]] }; turn('x', across(e)); });
    s.on(canvas, 'pointermove', (e) => { if (!drag) return; drag.path.push([e.timeStamp, e.clientX, e.clientY]); if (drag.path.length > 40) drag.path.shift(); if (Math.abs(e.clientY - drag.y) < 14) turn('x', across(e)); });
    s.on(canvas, 'pointerup', (e) => {
      if (!drag) return; const { path } = drag; drag = null; const up = path[0][2] - e.clientY; if (up < 40 || state !== 'aim') return;
      const [t0, x0, y0] = path.find(([t]) => e.timeStamp - t < 260) || path[0], dy = Math.max(1, y0 - e.clientY), tall = canvas.clientHeight, fast = (dy / tall) / Math.max(0.02, (e.timeStamp - t0) / 1000);
      turn('aim', clamp(((e.clientX - x0) / dy) * 160, -100, 100)); turn('speed', clamp(fast * 45, 10, 100)); send();
    });
    s.on(canvas, 'pointercancel', () => { drag = null; });
    s.on(canvas, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(), d = { arrowleft: ['x', -4], arrowright: ['x', 4], arrowup: ['speed', 4], arrowdown: ['speed', -4], a: ['aim', -4], d: ['aim', 4], q: ['spin', -10], e: ['spin', 10] }[k];
      if (d) { if (state === 'aim' && human()) turn(d[0], +dials[d[0]].value + d[1]); } else if (k === ' ' || k === 'enter') { if (!e.repeat) send(); } else return; e.preventDefault();
    });
    const eye = new ResizeObserver(() => requestAnimationFrame(() => { if (!win.closed) size(); })); eye.observe(stage); s.add(() => eye.disconnect());

    const help = () => os.dialogs.alert({ title: 'How to play Canister Lanes', owner: win, text: 'Knock down all ten film cans. You get two rolls in each of ten frames.\n\nA strike (X) is all ten at once, and counts 10 plus your next two rolls. A spare (/) is all ten in two rolls, and counts 10 plus the next one. The tenth frame gives a third roll after either.\n\nMouse or finger: drag the ball sideways, then push it up the lane. How fast and how straight you push is how it rolls. Or set the sliders and choose Roll.\n\nKeyboard: Left and Right move the ball, A and D aim, Up and Down set the speed, Q and E curve it, Space rolls.\n\nCurve takes hold in the second half of the lane. A little to one side of the front can works better than the middle.' });
    win.setMenu(() => [
      { label: '&Game', items: [{ label: '&New', shortcut: 'F2', action: () => start() }, { sep: true }, ...Object.entries(MODES).map(([k, t]) => ({ label: `&${t}`, radio: mode === k, action: () => start(k) })), { sep: true }, { label: 'S&ound', checked: settings.get('bowlSound'), action: () => settings.set('bowlSound', !settings.get('bowlSound')) }, { label: '&Reset Best Score', disabled: !settings.get('bowlBest'), action: () => settings.set('bowlBest', 0) }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Help', items: [{ label: '&How to Play', icon: 'help', action: help }] },
    ]);
    win.keys({ F2: () => start() });
    win.bowl = { alley, get sheets() { return sheets; }, get state() { return state; }, get ended() { return ended; }, get who() { return who; }, spots: SPOTS }; // for the tests
    start();
  },
};
