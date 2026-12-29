// Print Wash: in the spirit of Pipe Dream. Lay pipe across the sink so that the
// water runs far enough. The rules are in js/core/wash-game.js.
import { h, clamp } from '../core/util.js';
import { settings } from '../core/settings.js';
import { channel } from '../core/sound.js';
import { lostTune, wonTune } from './level-game.js';
import { COLS, NAMES, PIECES, ROWS, Wash } from '../core/wash-game.js';

const Z = 44, RIM = 10, SIDE = 60, X0 = RIM + SIDE + RIM, W = X0 + COLS * Z + RIM, H = ROWS * Z + RIM * 2, MOVES = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }, MID = [[Z / 2, 0], [Z, Z / 2], [Z / 2, Z], [0, Z / 2]];
/** The middle line of a piece from one side to another, or from the middle of the tap. Returns its length. */
function line(x, from, to) {
  x.beginPath(); const [bx, by] = MID[to]; if (from === null) { x.moveTo(Z / 2, Z / 2); x.lineTo(bx, by); return Z / 2; } const [ax, ay] = MID[from]; if ((from + 2) % 4 === to) { x.moveTo(ax, ay); x.lineTo(bx, by); return Z; }
  const cx = from % 2 ? ax : bx, cy = from % 2 ? by : ay, a = Math.atan2(ay - cy, ax - cx), b = Math.atan2(by - cy, bx - cx), turn = Math.atan2(Math.sin(b - a), Math.cos(b - a)); x.arc(cx, cy, Z / 2, a, a + turn, turn < 0); return Z / 2 * Math.PI / 2;
}
const layers = (x, from, to, list) => { for (const [w, c] of list) { line(x, from, to); x.lineWidth = w; x.strokeStyle = c; x.stroke(); } }, STEEL = [[21, '#20262c'], [18, '#7e8a95'], [14, '#c3ccd4'], [10, '#5c6872'], [8, '#1d2f3b']], DARK = '#20262c';
const collar = (x, side) => { const [a, b] = MID[side]; x.save(); x.translate(a, b); x.rotate(side * Math.PI / 2); x.fillStyle = DARK; x.fillRect(-13, 0, 26, 7); x.fillStyle = '#a4afb9'; x.fillRect(-12, 1, 24, 5); x.fillStyle = '#e4eaef'; x.fillRect(-12, 1, 8, 5); x.restore(); };

/** Draws one piece in a square of Z, with `now` as the water on its way through it. */
function piece(x, p, now) {
  x.save(); x.lineCap = 'butt'; if (p.type === 'block') { x.fillStyle = DARK; x.beginPath(); x.arc(Z / 2, Z / 2, 17, 0, 7); x.fill(); x.fillStyle = '#8d99a4'; x.beginPath(); x.arc(Z / 2, Z / 2, 15, 0, 7); x.fill(); x.fillStyle = '#12181d'; for (const [a, b] of [[0, 0], [-7, 0], [7, 0], [0, -7], [0, 7], [-5, -5], [5, 5], [-5, 5], [5, -5]]) { x.beginPath(); x.arc(Z / 2 + a, Z / 2 + b, 2, 0, 7); x.fill(); } x.restore(); return; }
  const pairs = p.type === 'tap' ? [[null, p.side]] : PIECES[p.type], water = (from, to, part) => { const n = line(x, from, to); x.setLineDash([n * part, 999]); x.lineWidth = 8; x.strokeStyle = '#2f9be8'; x.stroke(); line(x, from, to); x.lineWidth = 3; x.strokeStyle = '#a5dcff'; x.stroke(); x.setLineDash([]); };
  for (const [a, b] of pairs) { layers(x, a, b, STEEL); for (const w of p.wet) if (w.includes(b)) water(w[0], w[1], 1); if (now && (now.to === b || now.to === a)) water(now.from, now.to, now.t); if (p.type === 'x') continue; }
  for (const [a, b] of pairs) for (const q of [a, b]) if (q !== null) collar(x, q);
  if (p.type[0] === 't' && p.type !== 'tap') { const full = p.wet.length ? 1 : now ? now.t : 0; x.fillStyle = DARK; x.beginPath(); x.roundRect(7, 7, 30, 30, 7); x.fill(); x.fillStyle = '#1d2f3b'; x.beginPath(); x.roundRect(9, 9, 26, 26, 5); x.fill(); x.save(); x.clip(); x.fillStyle = '#2f9be8'; x.fillRect(9, 35 - 26 * full, 26, 26); x.fillStyle = 'rgba(255, 255, 255, .28)'; x.fillRect(12, 9, 5, 26); x.restore(); }
  if (p.type === 'tap') { x.fillStyle = DARK; x.beginPath(); x.arc(Z / 2, Z / 2, 14, 0, 7); x.fill(); x.fillStyle = '#d8452f'; x.beginPath(); x.arc(Z / 2, Z / 2, 12, 0, 7); x.fill(); x.fillStyle = '#ff9a80'; x.beginPath(); x.arc(Z / 2 - 3, Z / 2 - 4, 4.5, 0, 7); x.fill(); x.strokeStyle = '#7d1c0f'; x.lineWidth = 3; x.beginPath(); x.moveTo(Z / 2 - 8, Z / 2); x.lineTo(Z / 2 + 8, Z / 2); x.moveTo(Z / 2, Z / 2 - 8); x.lineTo(Z / 2, Z / 2 + 8); x.stroke(); }
  x.restore();
}

export const app = {
  open(win, args, os) {
    const s = win.scope, game = new Wash(), at = [COLS >> 1, ROWS >> 1]; let shown = false, keys = false, ch = null, k = 1, last = 0, running = false, paused = false;
    const canvas = h('canvas', { class: 'wash-board', tabIndex: 0, role: 'application' }), x = canvas.getContext('2d'), title = h('strong'), text = h('p'), go = h('button', { type: 'button', class: 'btn', 'data-autofocus': '' }), note = h('div', { class: 'ink-note' }, title, text, go), stage = h('div', { class: 'ink-stage crop-stage' }, canvas, note);
    const cells = Object.fromEntries(['Level', 'Pipes', 'Water', 'Score', 'Best'].map((n) => [n, h('b')])), rush = h('button', { type: 'button', class: 'btn crop-turn', onclick: () => { hurry(); canvas.focus({ preventScroll: true }); } }, 'Fast Water');
    win.body.append(h('div', { class: 'tilt' }, h('div', { class: 'tilt-bar' }, Object.entries(cells).map(([n, el]) => h('span', null, `${n}: `, el)), rush), stage));
    const tone = (o) => { if (settings.get('washSound')) (ch ||= channel(s, 0.6)).tone(o); };

    function draw() {
      x.setTransform(k, 0, 0, k, 0, 0); x.fillStyle = '#39434b'; x.fillRect(0, 0, W, H); x.fillStyle = '#20272d'; x.fillRect(RIM, RIM, SIDE, H - RIM * 2);
      game.next.forEach((type, i) => { const y = H - RIM - 8 - Z - i * (Z + 13); x.save(); x.translate(RIM + 8, y); if (!i) { x.fillStyle = '#ffd34d'; x.fillRect(-4, -4, Z + 8, Z + 8); } x.fillStyle = i ? '#2d3840' : '#e9e2d2'; x.fillRect(-2, -2, Z + 4, Z + 4); x.globalAlpha = i ? 0.8 : 1; piece(x, { type, wet: [] }); x.restore(); });
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const p = game.at(c, r), g = game.head, live = g.c === c && g.r === r && game.wait <= 0 && game.state === 'play'; x.save(); x.translate(X0 + c * Z, RIM + r * Z); x.fillStyle = (c + r) % 2 ? '#e4ddcc' : '#ece6d8'; x.fillRect(0, 0, Z, Z); x.strokeStyle = '#b9b09c'; x.lineWidth = 1; x.strokeRect(0.5, 0.5, Z - 1, Z - 1); if (p) piece(x, p, live && g); x.restore();
      }
      if (game.spill && game.state !== 'play') { const [c, r] = game.spill, a = X0 + clamp(c + 0.5, 0, COLS) * Z, b = RIM + clamp(r + 0.5, 0, ROWS) * Z; x.fillStyle = 'rgba(47, 155, 232, .75)'; for (const [u, v, q] of [[0, 0, 15], [13, 8, 7], [-12, 9, 6], [9, -12, 6], [-10, -10, 7]]) { x.beginPath(); x.arc(a + u, b + v, q, 0, 7); x.fill(); } }
      if (shown && game.state === 'play') { const [c, r] = at, p = game.at(c, r), no = p && (p.fixed || p.wet.length); if (!p) { x.save(); x.globalAlpha = 0.35; x.translate(X0 + c * Z, RIM + r * Z); piece(x, { type: game.next[0], wet: [] }); x.restore(); } x.strokeStyle = no ? '#b3261a' : '#1b57c4'; x.lineWidth = 3; x.strokeRect(X0 + c * Z + 1.5, RIM + r * Z + 1.5, Z - 3, Z - 3); }
      if (paused) { x.fillStyle = '#39434b'; x.fillRect(X0, RIM, COLS * Z, ROWS * Z); x.fillStyle = '#fff'; x.font = '700 22px Tahoma, Verdana, sans-serif'; x.textAlign = 'center'; x.fillText('Paused', X0 + COLS * Z / 2, H / 2); }
    }
    const size = () => { const d = Math.min(2, devicePixelRatio || 1), z = Math.min(Math.max(40, stage.clientWidth - 12) / W, Math.max(40, stage.clientHeight - 12) / H, 2); canvas.style.width = `${Math.floor(W * z)}px`; canvas.style.height = `${Math.floor(H * z)}px`; canvas.width = Math.round(W * z * d); canvas.height = Math.round(H * z * d); k = canvas.width / W; draw(); };
    const put = (el, t) => { if (el.textContent !== String(t)) el.textContent = t; };
    function bar() { put(cells.Level, game.level); put(cells.Pipes, `${game.count} of ${game.need}`); put(cells.Water, game.wait > 0 ? `in ${Math.ceil(game.wait)} s` : game.state === 'play' ? 'running' : 'stopped'); put(cells.Score, game.score); put(cells.Best, settings.get('washBest') || '-'); rush.disabled = game.state !== 'play' || game.fast; }
    const tell = () => { const p = game.at(...at); canvas.setAttribute('aria-label', `Print Wash, level ${game.level}. Column ${at[0] + 1}, row ${at[1] + 1}: ${p ? NAMES[p.type] + (p.type === 'tap' ? `, opens ${['up', 'right', 'down', 'left'][p.side]}` : '') + (p.wet.length ? ', wet' : '') : 'empty'}. Next: ${NAMES[game.next[0]]}, then ${NAMES[game.next[1]]}. Arrow keys move, Space lays the pipe.`); };

    // ---- Playing ----
    function wake() { if (running || win.closed) return; running = true; last = 0; s.loop((now) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now; if (!paused && !document.hidden && !win.minimized && os.wm.active === win) for (const e of game.step(dt)) happened(e); draw(); bar(); if (game.state !== 'play' || paused) running = false; return running;
    }); }
    function happened(e) {
      if (e.type === 'flow') { tone({ f: 180, to: 320, d: 0.5, v: 0.08, type: 'sawtooth' }); os.announce('The water is running.'); } else if (e.type === 'cross') { tone({ f: 784, d: 0.1, v: 0.1 }); tone({ f: 1175, t: 0.09, d: 0.2, v: 0.1 }); os.announce('Crossed. 500 points.'); } else if (e.type === 'tank') tone({ f: 140, to: 420, d: 0.35, v: 0.1 }); else if (e.type === 'piece') { tone({ f: 330 + (game.count % 8) * 40, to: 480 + (game.count % 8) * 40, d: 0.07, v: 0.05 }); if (game.count === game.need) os.announce('Far enough. More pipes earn double.'); } else finish(e); tell();
    }
    function finish(e) {
      const won = e.type === 'won', best = settings.get('washBest'), record = game.score > best; if (record) settings.set('washBest', game.score); const spare = game.spare ? ` ${game.spare} ${game.spare === 1 ? 'pipe was' : 'pipes were'} left dry, which cost ${game.spare * 50}.` : '';
      title.textContent = won ? `Level ${game.level} done` : 'The water ran out'; text.textContent = won ? `The water went through ${game.count} pipes.${spare} You have ${game.score} points.` : `It went through ${game.count} of ${game.need} pipes.${spare} You reached level ${game.level} with ${game.score} points.${record && game.score ? ' That is a new best.' : ''}`;
      go.textContent = won ? 'Next Level' : 'New Game'; go.onclick = won ? () => begin(game.level + 1) : fresh; note.hidden = false; (won ? wonTune : lostTune)(tone); os.announce(`${title.textContent}. ${text.textContent}`); if (os.wm.active === win) go.focus();
    }
    function begin(n) { game.set(n); paused = false; note.hidden = true; draw(); bar(); tell(); canvas.focus({ preventScroll: true }); wake(); }
    function fresh() { game.fresh(); begin(1); }
    const hold = () => { if (game.state !== 'play') return; paused = !paused; draw(); os.announce(paused ? 'Paused' : 'Playing'); if (!paused) wake(); }, hurry = () => { if (game.state === 'play' && !paused) { game.fast = true; bar(); } };
    function lay(c, r) { if (paused) { hold(); return; } const did = game.lay(c, r); if (did) tone({ f: did === 'laid' ? 240 : 150, d: 0.05, v: 0.09, type: 'square' }); else if (game.state === 'play') tone({ f: 110, d: 0.08, v: 0.06, type: 'square' }); tell(); draw(); bar(); }
    const spot = (e) => { const b = canvas.getBoundingClientRect(), z = b.width / W, c = Math.floor(((e.clientX - b.left) / z - X0) / Z), r = Math.floor(((e.clientY - b.top) / z - RIM) / Z); return c >= 0 && r >= 0 && c < COLS && r < ROWS ? [c, r] : null; };
    s.on(canvas, 'pointerdown', (e) => { if (!note.hidden || e.button) return; e.preventDefault(); canvas.focus({ preventScroll: true }); const p = spot(e); if (!p) return; [at[0], at[1]] = p; keys = false; shown = e.pointerType === 'mouse'; lay(...p); });
    s.on(canvas, 'pointermove', (e) => { if (e.pointerType !== 'mouse') return; const p = spot(e); if (p) [at[0], at[1]] = p; shown = !!p; keys = false; if (!running) draw(); }); s.on(canvas, 'pointerleave', () => { if (!keys) { shown = false; if (!running) draw(); } });
    s.on(canvas, 'keydown', (e) => { const q = e.key.toLowerCase(), m = MOVES[q]; if (e.ctrlKey || e.metaKey || e.altKey || !note.hidden) return; if (m) { at[0] = clamp(at[0] + m[0], 0, COLS - 1); at[1] = clamp(at[1] + m[1], 0, ROWS - 1); } else if (q === ' ' || q === 'enter') lay(...at); else if (q === 'f') hurry(); else return; e.preventDefault(); keys = shown = true; tell(); draw(); });

    const help = () => os.dialogs.alert({ title: 'How to play Print Wash', owner: win, text: `The red tap opens soon, and the prints need water. Lay pipes so that it runs through as many as the level asks for before it spills.\n\nThe piece in the yellow frame is laid next, and the ones above it follow. A dry pipe can be changed for the next piece, which costs 50 points. Drains are in the way. Tanks take longer to fill.\n\nEach pipe earns 50 points, and 100 once the water has gone far enough. Crossing a cross both ways earns 500, a tank 200. Every pipe left dry costs 50.\n\nMouse or finger: click where the pipe goes.\nKeyboard: arrow keys, Space to lay, F for fast water, F3 to pause.` });
    win.setMenu(() => [
      { label: '&Game', items: [{ label: '&New Game', shortcut: 'F2', action: fresh }, { label: '&Pause', shortcut: 'F3', checked: paused, disabled: game.state !== 'play', action: hold }, { label: '&Fast Water', shortcut: 'F', disabled: game.state !== 'play' || game.fast || paused, action: hurry }, { sep: true }, { label: '&Sound', checked: settings.get('washSound'), action: () => settings.set('washSound', !settings.get('washSound')) }, { label: 'Reset &Best Score', disabled: !settings.get('washBest'), action: () => { settings.set('washBest', 0); bar(); } }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Help', items: [{ label: '&How to Play', icon: 'help', action: help }] },
    ]);
    win.keys({ F2: fresh, F3: hold }); const eye = new ResizeObserver(() => requestAnimationFrame(() => { if (!win.closed) size(); })); eye.observe(stage); s.add(() => eye.disconnect()); win.wash = game; // for the tests
    title.textContent = 'Print Wash'; text.textContent = 'Lay pipes from the red tap before the water comes.'; go.textContent = 'Start'; go.onclick = () => begin(1); bar(); tell();
  },
};
