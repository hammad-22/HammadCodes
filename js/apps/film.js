// Loose Film: in the spirit of Rattler Race. A strip of film crawls round the
// darkroom, takes pictures and grows. The rules are in js/core/film-game.js.
import { h } from '../core/util.js';
import { settings } from '../core/settings.js';
import { channel } from '../core/sound.js';
import { lostTune, wonTune } from './level-game.js';
import { COLS, DOOR, Film, ROOMS, ROWS } from '../core/film-game.js';

const Z = 20, W = COLS * Z, H = ROWS * Z, KEYS = { arrowleft: 'left', arrowright: 'right', arrowup: 'up', arrowdown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' }, mid = (n) => n * Z + Z / 2;
const SCENES = [['#8accf8', '#5db52f', '#ffd23c'], ['#ffb667', '#2b5f8f', '#fff3c0'], ['#1c2f63', '#40507c', '#f4f0d0'], ['#cfe6f7', '#8a97ad', '#ffffff'], ['#ff9d7a', '#7a3f6b', '#ffe680']];
const HURT = { wall: 'The film ran into a wall.', film: 'The film ran into itself.', blade: 'The scissors cut the end of the film.' };

export const app = {
  open(win, args, os) {
    const s = win.scope, game = new Film({ speed: settings.get('filmSpeed') }); let ch = null, k = 1, last = 0, running = false, paused = false, room = null;
    const canvas = h('canvas', { class: 'film-board', tabIndex: 0, role: 'application' }), x = canvas.getContext('2d'), title = h('strong'), text = h('p'), go = h('button', { type: 'button', class: 'btn', 'data-autofocus': '' }), note = h('div', { class: 'ink-note' }, title, text, go), stage = h('div', { class: 'ink-stage film-stage' }, canvas, note);
    const cells = Object.fromEntries(['Level', 'Pictures', 'Worth', 'Rolls', 'Score', 'Best'].map((n) => [n, h('b')])); win.body.append(h('div', { class: 'tilt' }, h('div', { class: 'tilt-bar' }, Object.entries(cells).map(([n, el]) => h('span', null, `${n}: `, el))), stage));
    const tone = (o) => { if (settings.get('filmSound')) (ch ||= channel(s, 0.6)).tone(o); };

    /** The floor and the walls do not change while a room is played, so they are drawn once. */
    function paintRoom() {
      room = document.createElement('canvas'); room.width = canvas.width; room.height = canvas.height; const g = room.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0);
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { g.fillStyle = (c + r) % 2 ? '#efe3cf' : '#e8dac3'; g.fillRect(c * Z, r * Z, Z + 0.5, Z + 0.5); }
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (game.isWall(c, r) || (c === DOOR[0] && r === DOOR[1])) {
        const a = c * Z, b = r * Z; g.fillStyle = 'rgba(60, 30, 10, .22)'; if (!game.isWall(c, r + 1) && r < ROWS - 1) g.fillRect(a, b + Z, Z, 4); g.fillStyle = '#6d3526'; g.fillRect(a, b, Z + 0.5, Z + 0.5); g.fillStyle = '#93503a'; g.fillRect(a, b, Z + 0.5, 8); g.fillRect(a, b + 10, Z + 0.5, 8); g.fillStyle = '#6d3526'; g.fillRect(a + (c % 2 ? 4 : 14), b, 2, 9); g.fillRect(a + (c % 2 ? 14 : 4), b + 10, 2, 9); g.fillStyle = 'rgba(255, 255, 255, .16)'; g.fillRect(a, b, Z + 0.5, 1.500); g.fillRect(a, b + 10, Z + 0.5, 1.500);
      }
    }
    function door() {
      const a = DOOR[0] * Z, on = game.open; x.fillStyle = on ? '#1e6b2c' : '#3b2018'; x.fillRect(a - 3, 0, Z + 6, Z); x.fillStyle = on ? '#dfffe0' : '#8c2a1c'; x.fillRect(a, 2, Z, Z - 2); if (!on) { x.fillStyle = '#ffd9c9'; x.fillRect(a + 4, 8, Z - 8, 4); return; }
      x.fillStyle = '#1e6b2c'; x.beginPath(); x.moveTo(a + 10, 4); x.lineTo(a + 17, 12); x.lineTo(a + 12.500, 12); x.lineTo(a + 12.500, 18); x.lineTo(a + 7.500, 18); x.lineTo(a + 7.500, 12); x.lineTo(a + 3, 12); x.fill();
    }
    function film() {
      const b = game.body; x.lineJoin = 'round'; x.lineCap = 'round'; const path = () => { x.beginPath(); b.forEach(([c, r], i) => x[i ? 'lineTo' : 'moveTo'](mid(c), mid(r))); };
      for (const [w, c] of [[17, '#2a180a'], [14, game.state === 'crash' || game.state === 'over' ? '#8c3a2a' : '#7a4a22']]) { path(); x.lineWidth = w; x.strokeStyle = c; x.stroke(); }
      x.lineCap = 'butt'; path(); x.lineWidth = 6.500; x.strokeStyle = '#e9b36c'; x.setLineDash([Z * 0.62, Z * 0.38]); x.lineDashOffset = Z * 0.31; x.stroke(); x.setLineDash([]);
      for (let i = 1; i < b.length; i++) { const [c, r] = b[i], across = b[i - 1][1] === r; x.fillStyle = '#fff1d6'; for (const u of [-6, -1.200, 3.600]) for (const v of [-6, 4]) x.fillRect(mid(c) + (across ? u : v), mid(r) + (across ? v : u), 2, 2); }
      const [c, r] = b[0], t = { up: -Math.PI / 2, right: 0, down: Math.PI / 2, left: Math.PI }[game.dir]; x.save(); x.translate(mid(c), mid(r)); x.rotate(t); x.fillStyle = '#2a180a'; x.beginPath(); x.roundRect(-10, -9.500, 20, 19, 7); x.fill(); x.fillStyle = '#c98a45'; x.beginPath(); x.roundRect(-8.500, -8, 17, 16, 6); x.fill();
      for (const v of [-4, 4]) { x.fillStyle = '#fff'; x.beginPath(); x.arc(3, v, 3, 0, 7); x.fill(); x.fillStyle = '#10141f'; x.beginPath(); x.arc(4.200, v, 1.500, 0, 7); x.fill(); } x.restore();
    }
    function picture() {
      const p = game.picture; if (!p) return; const [sky, land, sun] = SCENES[game.taken % SCENES.length], a = p.c * Z, b = p.r * Z; x.fillStyle = 'rgba(40, 20, 0, .3)'; x.fillRect(a + 2, b + 3, Z - 1, Z - 2); x.fillStyle = '#fff'; x.fillRect(a, b, Z, Z); x.strokeStyle = '#4a3a2c'; x.lineWidth = 1; x.strokeRect(a + 0.5, b + 0.5, Z - 1, Z - 1); x.fillStyle = sky; x.fillRect(a + 2.500, b + 2.500, Z - 5, 12); x.fillStyle = sun; x.beginPath(); x.arc(a + 13, b + 6, 2.200, 0, 7); x.fill(); x.fillStyle = land; x.beginPath(); x.moveTo(a + 2.500, b + 14.500); x.lineTo(a + 7, b + 8); x.lineTo(a + 11, b + 12); x.lineTo(a + 13.500, b + 10); x.lineTo(a + Z - 2.500, b + 14.500); x.fill();
    }
    function scissors(q) {
      const open = 0.32 + Math.sin(q.spin * 1.600) * 0.22; x.save(); x.translate(q.x * Z, q.y * Z); x.rotate(Math.atan2(q.b, q.a)); for (const m of [-1, 1]) { x.save(); x.rotate(open * m); x.fillStyle = '#d7dfe8'; x.strokeStyle = '#26313c'; x.lineWidth = 1.200; x.beginPath(); x.moveTo(-1, -2.200 * m); x.lineTo(14, 0); x.lineTo(-1, 2.200 * m); x.closePath(); x.fill(); x.stroke(); x.beginPath(); x.arc(-8, 3 * m, 3.700, 0, 7); x.lineWidth = 3.200; x.strokeStyle = '#26313c'; x.stroke(); x.lineWidth = 2; x.strokeStyle = '#d8372a'; x.stroke(); x.restore(); }
      x.fillStyle = '#26313c'; x.beginPath(); x.arc(0, 0, 1.600, 0, 7); x.fill(); x.restore();
    }
    function draw() {
      if (!room) paintRoom(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(room, 0, 0); x.setTransform(k, 0, 0, k, 0, 0); door(); picture(); film(); game.blades.forEach(scissors);
      if (paused) { x.fillStyle = 'rgba(40, 16, 8, .82)'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; x.font = '700 24px Tahoma, Verdana, sans-serif'; x.textAlign = 'center'; x.fillText('Paused', W / 2, H / 2 + 8); }
    }
    const size = () => { const d = Math.min(2, devicePixelRatio || 1), z = Math.min(Math.max(40, stage.clientWidth - 12) / W, Math.max(40, stage.clientHeight - 12) / H, 2.500); canvas.style.width = `${Math.floor(W * z)}px`; canvas.style.height = `${Math.floor(H * z)}px`; canvas.width = Math.round(W * z * d); canvas.height = Math.round(H * z * d); k = canvas.width / W; room = null; draw(); };
    const put = (el, t) => { if (el.textContent !== String(t)) el.textContent = t; };
    function bar() { put(cells.Level, game.level); put(cells.Pictures, `${game.taken} of ${game.need}`); put(cells.Worth, game.picture ? Math.round(game.picture.worth / 10) * 10 : '-'); put(cells.Rolls, game.rolls); put(cells.Score, game.score); put(cells.Best, settings.get('filmBest') || '-'); }
    const tell = () => { const [c, r] = game.body[0], p = game.picture, off = (a, b, one, two) => (a ? `${Math.abs(a)} ${a < 0 ? one : two}` : '') + (a && b ? ' and ' : ''), to = p ? [p.c - c, p.r - r] : [DOOR[0] - c, DOOR[1] - r]; canvas.setAttribute('aria-label', `Loose Film, level ${game.level}, ${game.room}. ${p ? 'The picture' : 'The open door'} is ${off(to[0], to[1], 'left', 'right')}${to[1] ? `${Math.abs(to[1])} ${to[1] < 0 ? 'up' : 'down'}` : ''}. Arrow keys turn the film, P pauses.`); };

    // ---- Playing ----
    function wake() { if (running || win.closed) return; running = true; last = 0; s.loop((now) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now; if (!paused && !document.hidden && !win.minimized && os.wm.active === win && note.hidden) for (const e of game.step(dt)) happened(e); if (win.closed) return false; draw(); bar(); if (game.state !== 'play' || paused) running = false; return running;
    }); }
    function happened(e) {
      if (e.type === 'take') { tone({ f: 1400, d: 0.03, v: 0.1, type: 'square' }); tone({ f: 620 + e.worth * 4, t: 0.04, d: 0.12, v: 0.12 }); os.announce(`${e.worth} points. ${game.taken} of ${game.need}.`); tell(); return; }
      if (e.type === 'door') { tone({ f: 523, t: 0.12, d: 0.12, v: 0.12 }); tone({ f: 784, t: 0.24, d: 0.25, v: 0.12 }); os.announce('That was the last picture. The door at the top is open.'); return; }
      finish(e);
    }
    function finish(e) {
      const best = settings.get('filmBest'), record = game.score > best; if (record) settings.set('filmBest', game.score);
      if (e.type === 'won') { title.textContent = `${game.room} is done`; text.textContent = `All ${game.need} pictures are on the film. The way out was worth ${game.bonus}. You have ${game.score} points.`; go.textContent = 'Next Room'; go.onclick = () => { game.next(); begin(); }; wonTune(tone); }
      else if (e.type === 'crash') { title.textContent = 'The film is damaged'; text.textContent = `${HURT[e.by]} You have ${game.rolls} ${game.rolls === 1 ? 'roll' : 'rolls'} left, and the pictures you took still count.`; go.textContent = 'Load a New Roll'; go.onclick = () => { game.again(); begin(); }; tone({ f: 220, to: 70, d: 0.35, v: 0.14, type: 'sawtooth' }); }
      else { title.textContent = 'Out of film'; text.textContent = `${HURT[e.by]} You reached level ${game.level} with ${game.score} points.${record && best ? ' That is a new best score.' : ''}`; go.textContent = 'New Game'; go.onclick = fresh; lostTune(tone); }
      note.hidden = false; os.announce(`${title.textContent}. ${text.textContent}`); bar(); tell(); if (os.wm.active === win) go.focus({ preventScroll: true });
    }
    function begin() { paused = false; room = null; note.hidden = true; draw(); bar(); tell(); os.announce(`Level ${game.level}, ${game.room}.`); canvas.focus({ preventScroll: true }); wake(); }
    function fresh() { game.fresh(); begin(); }
    const hold = () => { if (game.state !== 'play' || !note.hidden) return; paused = !paused; draw(); os.announce(paused ? 'Paused' : 'Playing'); if (!paused) wake(); };
    s.on(canvas, 'keydown', (e) => { const q = e.key.toLowerCase(); if (e.ctrlKey || e.metaKey || e.altKey || !note.hidden) return; if (KEYS[q]) { if (paused) hold(); game.turn(KEYS[q]); } else if (q === 'p' || q === ' ') { if (!e.repeat) hold(); } else return; e.preventDefault(); });
    // A finger or the mouse steers by dragging, and each new way is a turn, so it can stay down.
    let from = null; s.on(stage, 'pointerdown', (e) => { if (e.button || !note.hidden) return; e.preventDefault(); canvas.focus({ preventScroll: true }); if (paused) hold(); from = [e.clientX, e.clientY]; stage.setPointerCapture?.(e.pointerId); });
    s.on(stage, 'pointermove', (e) => { if (!from) return; const a = e.clientX - from[0], b = e.clientY - from[1]; if (Math.max(Math.abs(a), Math.abs(b)) < 16) return; game.turn(Math.abs(a) > Math.abs(b) ? (a < 0 ? 'left' : 'right') : b < 0 ? 'up' : 'down'); from = [e.clientX, e.clientY]; }); for (const t of ['pointerup', 'pointercancel']) s.on(stage, t, () => { from = null; });

    const speed = (v, label) => ({ label, radio: settings.get('filmSpeed') === v, action: () => { settings.set('filmSpeed', v); game.speed = v; } }), help = () => { if (!paused) hold(); os.dialogs.alert({ title: 'How to play Loose Film', owner: win, text: 'The film crawls by itself. Turn it with the arrow keys, or drag a finger or the mouse the way it should go. Run it over the pictures: each one makes it longer, and is worth less the longer it waits.\n\nWhen all the pictures of a room are taken, the door at the top opens. Go out there to reach the next room.\n\nWalls, the film itself and the flying scissors damage it. You have three rolls. P or the space bar pauses.' }); };
    win.setMenu(() => [
      { label: '&Game', items: [{ label: '&New Game', shortcut: 'F2', action: fresh }, { label: '&Pause', shortcut: 'F3', checked: paused, disabled: game.state !== 'play' || !note.hidden, action: hold }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Options', items: [speed('slow', '&Slow'), speed('normal', '&Normal'), speed('fast', '&Fast'), { sep: true }, { label: 'S&ound', checked: settings.get('filmSound'), action: () => settings.set('filmSound', !settings.get('filmSound')) }, { label: '&Reset Best Score', disabled: !settings.get('filmBest'), action: () => { settings.set('filmBest', 0); bar(); } }] },
      { label: '&Help', items: [{ label: '&How to Play', icon: 'help', action: help }] },
    ]);
    win.keys({ F2: fresh, F3: hold }); const eye = new ResizeObserver(() => requestAnimationFrame(() => { if (!win.closed) size(); })); eye.observe(stage); s.add(() => eye.disconnect()); win.on('focus', wake); win.film = game; // for the tests
    title.textContent = 'Loose Film'; text.textContent = `Take ${game.need} pictures, then leave by the door. Arrow keys or a drag turn the film. There are ${ROOMS.length} rooms.`; go.textContent = 'Start'; go.onclick = begin; bar(); tell();
  },
};
