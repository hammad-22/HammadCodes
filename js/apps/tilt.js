// Tilt Tray: roll a steel ball through a developing tray without losing it down a drain.
// The boards and the ball are in js/core/tilt-game.js; this is the picture, the hands and the sounds.
import { h, clamp, reducedMotion } from '../core/util.js';
import { settings } from '../core/settings.js';
import { channel } from '../core/sound.js';
import { lostTune, wonTune } from './level-game.js';
import { BALL, BALLS, HIGH, HOLE, MOST, Tray, WIDE, clock } from '../core/tilt-game.js';

const RIM = 14, W = WIDE + RIM * 2, H = HIGH + RIM * 2, KEYS = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] };

export const app = {
  open(win, args, os) {
    const s = win.scope, tray = new Tray(settings.get('tiltBoard')), down = new Set(), lean = [0, 0]; let ch = null, still = null, k = 1, held = false, want = [0, 0], finger = null, phone = null, last = 0, running = false, rest = 0, sink = 0, shown = '';
    const canvas = h('canvas', { class: 'tilt-board', tabIndex: 0, role: 'application', 'data-autofocus': '' }), x = canvas.getContext('2d'), stage = h('div', { class: 'ink-stage tilt-stage' }, canvas), hint = h('p', { class: 'tilt-hint', 'aria-hidden': 'true' });
    const title = h('strong'), text = h('p'), go = h('button', { type: 'button', class: 'btn' }), redo = h('button', { type: 'button', class: 'btn', onclick: () => start(tray.board.n) }, 'Play Again'), note = h('div', { class: 'ink-note', hidden: true }, title, text, h('div', { class: 'button-row center' }, go, redo));
    const cells = Object.fromEntries(['Board', 'Balls', 'Time', 'Best'].map((n) => [n, h('b')])); stage.append(hint, note);
    win.body.append(h('div', { class: 'tilt' }, h('div', { class: 'tilt-bar' }, Object.entries(cells).map(([n, el]) => h('span', null, `${n}: `, el))), stage));
    const best = () => settings.get('tiltBest')[tray.board.n], on = () => settings.get('tiltSound') && (ch ||= channel(s, 0.6)), tone = (o) => { if (on()) ch.tone(o); };

    // ---- The picture ----
    /** The tray without its ball, drawn once for each board and size. */
    function paint() {
      const c = h('canvas', { width: canvas.width, height: canvas.height }), g = c.getContext('2d'), { walls, holes, path, end, start: from } = tray.board; g.scale(k, k);
      const rim = g.createLinearGradient(0, 0, W, H); rim.addColorStop(0, '#f6f8fa'); rim.addColorStop(0.5, '#c3ccd4'); rim.addColorStop(1, '#8f9ba6'); g.fillStyle = rim; g.beginPath(); g.roundRect(0, 0, W, H, 12); g.fill(); g.translate(RIM, RIM);
      const floor = g.createLinearGradient(0, 0, WIDE, HIGH); floor.addColorStop(0, '#54779b'); floor.addColorStop(1, '#3b5877'); g.fillStyle = floor; g.fillRect(0, 0, WIDE, HIGH);
      g.fillStyle = 'rgba(255, 255, 255, .045)'; for (let y = 6; y < HIGH; y += 12) g.fillRect(0, y, WIDE, 5);
      if (settings.get('tiltPath')) { g.strokeStyle = '#f2c14e'; g.globalAlpha = 0.6; g.lineWidth = 2; g.lineJoin = 'round'; g.setLineDash([6, 5]); g.beginPath(); for (const p of path) g.lineTo(...p); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
      g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(...from, BALL + 4, 0, 7); g.stroke();
      // The way out is a fresh print, lit by the safelight.
      const glow = g.createRadialGradient(...end, 2, ...end, 26); glow.addColorStop(0, 'rgba(255, 92, 52, .95)'); glow.addColorStop(1, 'rgba(255, 60, 30, 0)'); g.fillStyle = glow; g.fillRect(end[0] - 26, end[1] - 26, 52, 52); g.fillStyle = '#fff'; g.fillRect(end[0] - 12, end[1] - 9, 24, 18); g.fillStyle = '#243447'; g.fillRect(end[0] - 9.5, end[1] - 6.5, 19, 13); g.fillStyle = '#8fb7dd'; g.beginPath(); g.moveTo(end[0] - 9.5, end[1] + 6.5); g.lineTo(end[0] - 2, end[1] - 3); g.lineTo(end[0] + 3, end[1] + 2); g.lineTo(end[0] + 6, end[1] - 1); g.lineTo(end[0] + 9.5, end[1] + 6.5); g.fill();
      for (const [a, b] of holes) { const d = g.createRadialGradient(a, b + 3, 1, a, b, HOLE); d.addColorStop(0, '#000'); d.addColorStop(0.8, '#0a1018'); d.addColorStop(1, '#22303f'); g.fillStyle = d; g.beginPath(); g.arc(a, b, HOLE, 0, 7); g.fill(); g.strokeStyle = 'rgba(255, 255, 255, .55)'; g.lineWidth = 1.2; g.beginPath(); g.arc(a, b, HOLE, 0.3, 2.8); g.stroke(); }
      g.save(); g.beginPath(); g.rect(0, 0, WIDE, HIGH); g.clip(); g.fillStyle = 'rgba(8, 18, 30, .38)'; for (const [a, b, w, t] of walls) g.fillRect(a + 3, b + 4, w, t); g.restore();
      for (const [i, [a, b, w, t]] of walls.entries()) { if (i < 4) continue; g.fillStyle = '#e9eef2'; g.fillRect(a, b, w, t); }
      for (const [i, [a, b, w, t]] of walls.entries()) { if (i < 4) continue; g.fillStyle = '#fff'; g.fillRect(a, b, w > t ? w : 1.5, w > t ? 1.5 : t); g.fillStyle = '#9fabb6'; if (w > t) g.fillRect(a, b + t - 1.5, w, 1.5); else g.fillRect(a + w - 1.5, b, 1.5, t); }
      still = c;
    }
    function draw() {
      if (!still) paint(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, canvas.width, canvas.height); x.drawImage(still, 0, 0); x.setTransform(k, 0, 0, k, RIM * k, RIM * k);
      const r = BALL * (1 - sink * 0.6), a = tray.x, b = tray.y; if (sink < 1) {
        x.globalAlpha = 1 - sink; x.fillStyle = 'rgba(5, 12, 22, .45)'; x.beginPath(); x.ellipse(a + 2.5 + lean[0] * 3, b + 3.5 + lean[1] * 3, r, r * 0.92, 0, 0, 7); x.fill();
        const g = x.createRadialGradient(a - r * 0.4, b - r * 0.45, r * 0.08, a, b, r); g.addColorStop(0, '#fff'); g.addColorStop(0.28, '#d5dde4'); g.addColorStop(0.62, '#7f8b97'); g.addColorStop(0.86, '#39434e'); g.addColorStop(1, '#a9b4be'); x.fillStyle = g; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); x.globalAlpha = 1;
      }
      canvas.style.transform = reducedMotion() ? '' : `perspective(900px) rotateY(${(lean[0] * 9).toFixed(2)}deg) rotateX(${(-lean[1] * 9).toFixed(2)}deg)`;
    }
    const size = () => { const wide = Math.max(40, stage.clientWidth - 30), tall = Math.max(40, stage.clientHeight - 24), d = Math.min(2, devicePixelRatio || 1), z = Math.min(wide / W, tall / H, 1.8); canvas.style.width = `${Math.floor(W * z)}px`; canvas.style.height = `${Math.floor(H * z)}px`; canvas.width = Math.round(W * z * d); canvas.height = Math.round(H * z * d); k = canvas.width / W; still = null; draw(); };
    /** The line of figures above the tray, and what a screen reader hears about it. */
    function bar() {
      const t = clock(tray.time); if (t !== shown) { shown = t; cells.Time.textContent = t; } cells.Board.textContent = tray.board.n; cells.Balls.textContent = tray.balls; cells.Best.textContent = best() ? clock(best() / 10) : '-';
      hint.textContent = phone ? 'Tilt your phone' : matchMedia('(pointer: coarse)').matches ? 'Drag anywhere to tilt the tray' : 'Click the tray, then move the mouse to tilt it. Arrow keys work too.'; hint.hidden = tray.state !== 'ready' || held || !!tray.time || !note.hidden;
    }
    const tell = () => canvas.setAttribute('aria-label', `Tilt Tray, board ${tray.board.n}. ${tray.state === 'done' ? 'Finished.' : `${tray.balls} ball${tray.balls === 1 ? '' : 's'} left.`} The arrow keys tilt the tray. Roll the ball from the top left to the print at the bottom right, around the holes.`);

    // ---- Playing ----
    function wake() { if (running || win.closed) return; running = true; last = 0; let spare = 0; s.loop((now) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now; const away = document.hidden || win.minimized || os.wm.active !== win; if (away) { down.clear(); want = [0, 0]; }
      const keys = [...down].reduce(([a, b], q) => [a + KEYS[q][0], b + KEYS[q][1]], [0, 0]), aim = down.size ? keys.map((v) => clamp(v, -1, 1) * 0.8) : phone && !away ? phone : want;
      for (const i of [0, 1]) lean[i] += (aim[i] - lean[i]) * Math.min(1, dt * (down.size ? 7 : 14)); if (!away) spare += dt;
      while (spare >= 1 / 240) { spare -= 1 / 240; const e = tray.step(1 / 240, ...lean); if (e) happened(e); }
      if (tray.state === 'lost' || tray.state === 'over') { sink = Math.min(1, sink + dt * 5); rest += dt; if (rest > 0.7) { rest = 0; if (tray.state === 'lost') { tray.again(); sink = 0; lean[0] = lean[1] = 0; } else finish(); } }
      draw(); bar(); const busy = tray.state === 'play' || tray.state === 'lost' || (tray.state === 'over' && note.hidden) || held || phone || down.size || Math.abs(lean[0]) + Math.abs(lean[1]) > 0.01; if (!busy) running = false; return !!busy;
    }); }
    let knock = 0;
    function happened(e) {
      if (e.type === 'wall') { if (performance.now() - knock > 60 && on()) { knock = performance.now(); ch.noise({ d: 0.03, v: 0.03 + e.force * 0.12, f: 1700 }); ch.tone({ f: 900 + e.force * 500, d: 0.05, v: 0.02 + e.force * 0.05, type: 'triangle' }); } return; }
      if (e.type === 'hole') { rest = 0; tone({ f: 420, to: 90, d: 0.45, v: 0.14, type: 'triangle' }); os.announce(`The ball fell in. ${tray.balls} left.`); tell(); return; }
      finish();
    }
    function finish() {
      const won = tray.state === 'done', n = tray.board.n, t = Math.max(1, Math.floor(tray.time * 10)), old = best(), record = won && (!old || t < old); let_go();
      if (record) { const all = Object.entries({ ...settings.get('tiltBest'), [n]: t }); settings.set('tiltBest', Object.fromEntries(all.slice(-500))); }
      title.textContent = won ? `Board ${n} done` : 'No balls left'; text.textContent = won ? `Your time is ${clock(t / 10)}. ${record ? (old ? 'That is a new best.' : 'That is the first time on this board.') : `The best is ${clock(old / 10)}.`}` : `The drains took all ${BALLS}.`;
      go.textContent = won ? 'Next Board' : 'Skip This Board'; go.onclick = () => start(n % MOST + 1); (won ? wonTune : lostTune)(tone); note.hidden = false; bar(); tell(); os.announce(`${title.textContent}. ${text.textContent}`); if (os.wm.active === win) (won ? go : redo).focus();
    }
    const let_go = () => { held = false; want = [0, 0]; finger = null; down.clear(); canvas.classList.remove('held'); };
    function start(n = tray.board.n) { let_go(); tray.set(n); settings.set('tiltBoard', n); still = null; sink = rest = 0; lean[0] = lean[1] = 0; note.hidden = true; draw(); bar(); tell(); canvas.focus({ preventScroll: true }); if (phone) wake(); }

    // ---- The hands: the mouse leans the tray once it is clicked, a finger drags, and keys push ----
    const over = (e) => { const r = stage.getBoundingClientRect(), z = Math.min(r.width, r.height) * 0.42; return [clamp((e.clientX - r.left - r.width / 2) / z, -1, 1), clamp((e.clientY - r.top - r.height / 2) / z, -1, 1)]; };
    s.on(stage, 'pointerdown', (e) => {
      if (e.button || !note.hidden || !['ready', 'play', 'lost'].includes(tray.state)) return; e.preventDefault(); canvas.focus({ preventScroll: true });
      if (e.pointerType === 'mouse') { held = !held; want = held ? over(e) : [0, 0]; canvas.classList.toggle('held', held); } else if (!finger) { finger = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { stage.setPointerCapture(e.pointerId); } catch { /* it already let go */ } } wake();
    });
    s.on(stage, 'pointermove', (e) => { if (finger?.id === e.pointerId) want = [clamp((e.clientX - finger.x) / 60, -1, 1), clamp((e.clientY - finger.y) / 60, -1, 1)]; else if (held && e.pointerType === 'mouse') want = over(e); });
    for (const t of ['pointerup', 'pointercancel']) s.on(stage, t, (e) => { if (finger?.id === e.pointerId) { finger = null; want = [0, 0]; } });
    s.on(stage, 'pointerleave', (e) => { if (e.pointerType === 'mouse') want = [0, 0]; });
    s.on(canvas, 'keydown', (e) => { const q = e.key.toLowerCase(); if (e.ctrlKey || e.metaKey || e.altKey) return; if (q === 'escape' && held) { let_go(); e.preventDefault(); return; } if (!KEYS[q]) return; e.preventDefault(); if (note.hidden) { down.add(q); wake(); } });
    s.on(window, 'keyup', (e) => down.delete(e.key.toLowerCase())); s.on(canvas, 'blur', () => down.clear());
    /** The phone's own tilt, measured from how it is held when this is turned on. iPhones ask first. */
    let level = null; const canTilt = () => 'DeviceOrientationEvent' in window && matchMedia('(any-pointer: coarse)').matches;
    const felt = (e) => {
      if (e.beta === null || e.gamma === null || !phone) return; const turn = screen.orientation?.angle ?? 0, [a, b] = turn === 90 ? [e.beta, -e.gamma] : turn === 270 ? [-e.beta, e.gamma] : turn === 180 ? [-e.gamma, -e.beta] : [e.gamma, e.beta];
      if (!level || level[2] !== turn) level = [a, b, turn]; phone = [clamp((a - level[0]) / 22, -1, 1), clamp((b - level[1]) / 22, -1, 1)];
    };
    async function usePhone() {
      if (phone) { phone = null; bar(); return; }
      try { if (window.DeviceOrientationEvent.requestPermission && await window.DeviceOrientationEvent.requestPermission() === 'denied') throw new Error('refused'); } catch { os.dialogs.alert({ title: 'Tilt Tray', owner: win, text: 'This phone did not let the page feel how it is held. Dragging with a finger works too.' }); return; }
      if (win.closed) return; level = null; phone = [0, 0]; bar(); wake();
    }
    s.on(window, 'deviceorientation', felt);

    async function select() { const v = await os.dialogs.prompt({ title: 'Select Board', owner: win, text: `Board number, from 1 to ${MOST}:`, value: String(tray.board.n), validate: (t) => (/^\d+$/.test(t.trim()) && +t >= 1 && +t <= MOST ? null : `Type a number from 1 to ${MOST}.`) }); if (v && !win.closed) start(+v); }
    const help = () => os.dialogs.alert({ title: 'How to play Tilt Tray', owner: win, text: `Tilt the tray to roll the steel ball from the ring at the top left to the print at the bottom right. The dashed line shows one way there. Each drain hole it falls into costs one of your ${BALLS} balls, and the ball starts again.\n\nMouse: click the tray, then move the mouse the way it should lean. Click again to let go.\nKeyboard: the arrow keys.\nFinger: drag anywhere on the tray. On a phone, Tilt with Phone in the Game menu uses the phone itself.\n\nEvery number is a different board, and higher ones have more holes.` });
    const flip = (key, label, then) => ({ label, checked: settings.get(key), action: () => { settings.set(key, !settings.get(key)); then?.(); } });
    win.setMenu(() => [
      { label: '&Game', items: [{ label: '&Restart Board', shortcut: 'F2', action: () => start() }, { label: '&Next Board', shortcut: 'F3', action: () => start(tray.board.n % MOST + 1) }, { label: '&Select Board...', action: select }, { sep: true }, flip('tiltPath', 'Show the &Way', () => { still = null; draw(); }), flip('tiltSound', 'S&ound'), { label: '&Tilt with Phone', checked: !!phone, disabled: !canTilt(), action: usePhone }, { sep: true }, { label: 'Reset &Best Times', disabled: !Object.keys(settings.get('tiltBest')).length, action: () => { settings.set('tiltBest', {}); bar(); } }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Help', items: [{ label: '&How to Play', icon: 'help', action: help }] },
    ]);
    win.keys({ F2: () => start(), F3: () => start(tray.board.n % MOST + 1) });
    const eye = new ResizeObserver(() => requestAnimationFrame(() => { if (!win.closed) size(); })); eye.observe(stage); s.add(() => eye.disconnect());
    win.tilt = tray; // for the tests
    bar(); tell();
  },
};
