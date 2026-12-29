// Crop Marks: in the spirit of JezzBall. Draw lines across a covered print to
// shut the dust in, and see the picture. The rules are in js/core/crop-game.js.
import { h, clamp } from '../core/util.js';
import { settings } from '../core/settings.js';
import { channel } from '../core/sound.js';
import { resolveAsset } from '../core/pictures.js';
import { lostTune, wonTune } from './level-game.js';
import { CELL, COLS, Crop, GOAL, HIGH, R, ROWS, WIDE } from '../core/crop-game.js';

const RIM = 10, W = WIDE + RIM * 2, H = HIGH + RIM * 2, PRINTS = ['meadow-1920', 'golden-2560', 'night-2560'], MOVES = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };

export const app = {
  open(win, args, os) {
    const s = win.scope, game = new Crop(), at = [COLS >> 1, ROWS >> 1]; let across = false, keys = false, ch = null, k = 1, photo = null, cover = null, last = 0, running = false, paused = false, finger = null, heard = 0;
    const canvas = h('canvas', { class: 'crop-board', tabIndex: 0, role: 'application', 'data-autofocus': '' }), x = canvas.getContext('2d'), stage = h('div', { class: 'ink-stage crop-stage' }, canvas), title = h('strong'), text = h('p'), go = h('button', { type: 'button', class: 'btn' }), note = h('div', { class: 'ink-note' }, title, text, h('div', { class: 'button-row center' }, go));
    const cells = Object.fromEntries(['Level', 'Lives', 'Uncovered', 'Time', 'Score', 'Best'].map((n) => [n, h('b')])), turn = h('button', { type: 'button', class: 'btn crop-turn', onclick: () => { swap(); canvas.focus({ preventScroll: true }); } }); stage.append(note);
    win.body.append(h('div', { class: 'tilt' }, h('div', { class: 'tilt-bar' }, Object.entries(cells).map(([n, el]) => h('span', null, `${n}: `, el)), turn), stage));
    const on = () => settings.get('cropSound') && (ch ||= channel(s, 0.6)), tone = (o) => { if (on()) ch.tone(o); };

    // ---- The picture ----
    function print() { photo = null; const n = game.level, img = new Image(); img.src = resolveAsset(`assets/wallpapers/${PRINTS[(n - 1) % PRINTS.length]}.webp`); img.decode().then(() => { if (!win.closed && n === game.level) { photo = img; draw(); } }, () => {}); }
    /** The dull paper over the print, ruled like an easel. */
    const paper = () => { const c = h('canvas', { width: Math.ceil(WIDE * k) + 1, height: Math.ceil(HIGH * k) + 1 }), g = c.getContext('2d'); g.scale(k, k); const f = g.createLinearGradient(0, 0, WIDE, HIGH); f.addColorStop(0, '#5d3a2c'); f.addColorStop(1, '#3a2119'); g.fillStyle = f; g.fillRect(0, 0, WIDE + 2, HIGH + 2); g.strokeStyle = 'rgba(255, 214, 170, .13)'; g.lineWidth = 1 / k; g.beginPath(); for (let i = 1; i < COLS; i++) { g.moveTo(i * CELL, 0); g.lineTo(i * CELL, HIGH); } for (let i = 1; i < ROWS; i++) { g.moveTo(0, i * CELL); g.lineTo(WIDE, i * CELL); } g.stroke(); return c; };
    function draw() {
      cover ||= paper(); x.setTransform(k, 0, 0, k, 0, 0); x.fillStyle = '#f4efe6'; x.fillRect(0, 0, W, H); x.translate(RIM, RIM);
      if (photo) { const z = Math.max(WIDE / photo.naturalWidth, HIGH / photo.naturalHeight), w = WIDE / z, t = HIGH / z; x.drawImage(photo, (photo.naturalWidth - w) / 2, (photo.naturalHeight - t) / 2, w, t, 0, 0, WIDE, HIGH); } else { x.fillStyle = '#86a9c9'; x.fillRect(0, 0, WIDE, HIGH); }
      if (game.state !== 'won') {
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS;) { if (game.cells[r * COLS + c]) { c++; continue; } let e = c; while (e < COLS && !game.cells[r * COLS + e]) e++; x.drawImage(cover, c * CELL * k, r * CELL * k, (e - c) * CELL * k, CELL * k, c * CELL, r * CELL, (e - c) * CELL, CELL); c = e; }
        x.fillStyle = '#fffaf0'; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { if (game.cells[r * COLS + c]) continue; if (c && game.cells[r * COLS + c - 1]) x.fillRect(c * CELL - 1, r * CELL - 1, 2, CELL + 2); if (c < COLS - 1 && game.cells[r * COLS + c + 1]) x.fillRect((c + 1) * CELL - 1, r * CELL - 1, 2, CELL + 2); if (r && game.cells[(r - 1) * COLS + c]) x.fillRect(c * CELL - 1, r * CELL - 1, CELL + 2, 2); if (r < ROWS - 1 && game.cells[(r + 1) * COLS + c]) x.fillRect(c * CELL - 1, (r + 1) * CELL - 1, CELL + 2, 2); }
        for (const l of game.lines) { x.fillStyle = l.d < 0 ? '#ff6b4a' : '#5cb8ff'; for (const i of l.cells) x.fillRect((i % COLS) * CELL + 1, Math.floor(i / COLS) * CELL + 1, CELL - 2, CELL - 2); }
        if (keys && game.state === 'play') { const [c, r] = at; x.strokeStyle = '#ffe36b'; x.lineWidth = 2; x.strokeRect(c * CELL + 1, r * CELL + 1, CELL - 2, CELL - 2); x.beginPath(); if (across) { x.moveTo(c * CELL - 9, (r + 0.5) * CELL); x.lineTo(c * CELL, (r + 0.5) * CELL); x.moveTo((c + 1) * CELL, (r + 0.5) * CELL); x.lineTo((c + 1) * CELL + 9, (r + 0.5) * CELL); } else { x.moveTo((c + 0.5) * CELL, r * CELL - 9); x.lineTo((c + 0.5) * CELL, r * CELL); x.moveTo((c + 0.5) * CELL, (r + 1) * CELL); x.lineTo((c + 0.5) * CELL, (r + 1) * CELL + 9); } x.stroke(); }
        for (const b of game.balls) { x.save(); x.translate(b.x, b.y); x.fillStyle = 'rgba(0, 0, 0, .45)'; x.beginPath(); x.arc(1.5, 2, R + 0.8, 0, 7); x.fill(); x.rotate(b.turn); x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, R + 0.8, 0, 7); x.fill(); x.fillStyle = '#e0412b'; x.beginPath(); x.arc(0, 0, R + 0.8, 0, Math.PI); x.fill(); x.restore(); }
      }
      if (paused) { x.fillStyle = 'rgba(0, 0, 0, .5)'; x.fillRect(0, 0, WIDE, HIGH); x.fillStyle = '#fff'; x.font = '700 22px Tahoma, Verdana, sans-serif'; x.textAlign = 'center'; x.fillText('Paused', WIDE / 2, HIGH / 2); }
    }
    const size = () => { const d = Math.min(2, devicePixelRatio || 1), z = Math.min(Math.max(40, stage.clientWidth - 16) / W, Math.max(40, stage.clientHeight - 16) / H, 2); canvas.style.width = `${Math.floor(W * z)}px`; canvas.style.height = `${Math.floor(H * z)}px`; canvas.width = Math.round(W * z * d); canvas.height = Math.round(H * z * d); k = canvas.width / W; cover = null; draw(); };
    const put = (el, t) => { if (el.textContent !== String(t)) el.textContent = t; };
    function bar() { put(cells.Level, game.level); put(cells.Lives, Math.max(0, game.lives)); put(cells.Uncovered, `${game.done}%`); put(cells.Time, Math.ceil(game.left)); put(cells.Score, game.score); put(cells.Best, settings.get('cropBest') || '-'); }
    const tell = () => canvas.setAttribute('aria-label', `Crop Marks, level ${game.level}. ${game.done}% uncovered of ${GOAL}%, ${Math.max(0, game.lives)} lives. The line goes ${across ? 'across' : 'up and down'} from column ${at[0] + 1}, row ${at[1] + 1}. Arrow keys move, Space draws the line, T turns it.`);

    // ---- Playing ----
    function wake() { if (running || win.closed) return; running = true; last = 0; let spare = 0; s.loop((now) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now; if (!paused && !document.hidden && !win.minimized && os.wm.active === win) spare += dt;
      while (spare >= 1 / 200) { spare -= 1 / 200; for (const e of game.step(1 / 200)) happened(e); } draw(); bar(); if (game.state !== 'play' || paused) running = false; return running;
    }); }
    function happened(e) {
      if (e.type === 'bounce') { if (performance.now() - heard > 90) { heard = performance.now(); tone({ f: 620 + game.random() * 160, d: 0.03, v: 0.022, type: 'triangle' }); } return; }
      if (e.type === 'line') tone({ f: 520, to: 700, d: 0.09, v: 0.07, type: 'square' }); else if (e.type === 'fill') { tone({ f: 660, d: 0.14, v: 0.1 }); tone({ f: 990, t: 0.08, d: 0.2, v: 0.1 }); os.announce(`${game.done || ''}% uncovered`); }
      else if (e.type === 'hit') { tone({ f: 200, to: 70, d: 0.35, v: 0.14, type: 'sawtooth' }); os.announce(`The dust broke the line. ${Math.max(0, game.lives)} lives left.`); } else finish(e); tell();
    }
    function finish(e) {
      const won = e.type === 'won', best = settings.get('cropBest'), record = game.score > best; if (record) settings.set('cropBest', game.score); const b = game.bonus;
      title.textContent = won ? `Level ${game.level} done` : e.late ? 'Out of time' : 'No lives left'; text.textContent = won ? `${game.done}% uncovered. Bonus: ${b.area} for area, ${b.lives} for lives, ${b.time} for time.` : `You reached level ${game.level} with ${game.score} points.${record ? ' That is a new best.' : ''}`;
      go.textContent = won ? 'Next Level' : 'New Game'; go.onclick = won ? () => begin(game.level + 1) : fresh; note.hidden = false; (won ? wonTune : lostTune)(tone); os.announce(`${title.textContent}. ${text.textContent}`); if (os.wm.active === win) go.focus();
    }
    function begin(n) { game.set(n); paused = false; note.hidden = true; print(); draw(); bar(); tell(); canvas.focus({ preventScroll: true }); wake(); }
    function fresh() { game.fresh(); begin(1); }
    const hold = () => { if (game.state !== 'play') return; paused = !paused; draw(); os.announce(paused ? 'Paused' : 'Playing'); if (!paused) wake(); };
    function swap(to = !across) { across = to; turn.textContent = across ? 'Line: Across' : 'Line: Up and down'; canvas.classList.toggle('across', across); tell(); draw(); }
    const cut = (c, r, way = across) => { if (paused) hold(); else if (game.cut(c, r, way)) tone({ f: 300, d: 0.05, v: 0.05, type: 'square' }); }, spot = (e) => { const b = canvas.getBoundingClientRect(), z = b.width / W; return [clamp(Math.floor(((e.clientX - b.left) / z - RIM) / CELL), 0, COLS - 1), clamp(Math.floor(((e.clientY - b.top) / z - RIM) / CELL), 0, ROWS - 1)]; };

    // A click draws, the right button turns the line. A finger draws the way it swipes, or taps for the way that is set.
    s.on(canvas, 'pointerdown', (e) => { if (!note.hidden) return; e.preventDefault(); canvas.focus({ preventScroll: true }); keys = false; if (e.pointerType !== 'mouse') { finger = { id: e.pointerId, x: e.clientX, y: e.clientY, at: spot(e) }; try { canvas.setPointerCapture(e.pointerId); } catch { /* it already let go */ } } else if (e.button === 2) swap(); else if (!e.button) cut(...spot(e)); });
    s.on(canvas, 'pointerup', (e) => { if (finger?.id !== e.pointerId) return; const [a, b] = [Math.abs(e.clientX - finger.x), Math.abs(e.clientY - finger.y)]; if (Math.max(a, b) > 14) swap(a > b); cut(...finger.at); finger = null; }); s.on(canvas, 'pointercancel', () => { finger = null; });
    s.on(canvas, 'contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); });
    s.on(canvas, 'keydown', (e) => { const q = e.key.toLowerCase(), m = MOVES[q]; if (e.ctrlKey || e.metaKey || e.altKey || !note.hidden) return; if (m) { const n = e.shiftKey ? 5 : 1; at[0] = clamp(at[0] + m[0] * n, 0, COLS - 1); at[1] = clamp(at[1] + m[1] * n, 0, ROWS - 1); } else if (q === ' ' || q === 'enter') cut(...at); else if (q === 't') swap(); else return; e.preventDefault(); keys = true; tell(); draw(); });

    const help = () => os.dialogs.alert({ title: 'How to play Crop Marks', owner: win, text: `A print lies under dull paper, and dust bounces on top of it. Draw lines to shut the dust in. A part with no dust in it is uncovered. Uncover ${GOAL}% to finish the level.\n\nA line grows from where you start it in two halves. If dust touches a half before it reaches the edge, that half breaks and costs a life. Each level brings one more grain of dust and one more life.\n\nMouse: click to draw, right-click to turn the line.\nKeyboard: arrow keys, Space to draw, T to turn. Shift moves five at a time.\nFinger: swipe the way the line should go.` });
    win.setMenu(() => [
      { label: '&Game', items: [{ label: '&New Game', shortcut: 'F2', action: fresh }, { label: '&Pause', shortcut: 'F3', checked: paused, disabled: game.state !== 'play', action: hold }, { label: '&Turn the Line', shortcut: 'T', action: () => swap() }, { sep: true }, { label: '&Sound', checked: settings.get('cropSound'), action: () => settings.set('cropSound', !settings.get('cropSound')) }, { label: 'Reset &Best Score', disabled: !settings.get('cropBest'), action: () => { settings.set('cropBest', 0); bar(); } }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Help', items: [{ label: '&How to Play', icon: 'help', action: help }] },
    ]);
    win.keys({ F2: fresh, F3: hold }); const eye = new ResizeObserver(() => requestAnimationFrame(() => { if (!win.closed) size(); })); eye.observe(stage); s.add(() => eye.disconnect());
    win.crop = game; // for the tests
    title.textContent = 'Crop Marks'; text.textContent = `Draw lines to shut the dust in and uncover ${GOAL}% of the print.`; go.textContent = 'Start'; go.dataset.autofocus = ''; delete canvas.dataset.autofocus; go.onclick = () => begin(1); print(); swap(false); bar();
  },
};
