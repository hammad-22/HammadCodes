// Inkwell: draw on the page with a pen and the marbles bounce off the ink. The
// rules are in js/core/ink-game.js; this is the page, the pen and the sounds.
import { register } from '../core/registry.js';
import { h, reducedMotion } from '../core/util.js';
import { settings } from '../core/settings.js';
import { channel } from '../core/sound.js';
import { BOARDS, COLORS, H, INK, InkGame, R, SPILLS, W } from '../core/ink-game.js';

const DYE = [['#f4f5f7', '#a9b0bd', '#5f6877'], ['#ff9d8a', '#dc3a26', '#8c1509'], ['#9cc6ff', '#2f6fd6', '#123c8c'], ['#a9e88f', '#3f9c2c', '#1c5a10'], ['#ffeb9a', '#eab01e', '#94640a']];
const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const best = (i) => settings.get('inkBest')[i] || 0;

/** A mark for each color, so that the game does not depend on telling colors apart. */
function mark(x, color, r) {
  x.beginPath();
  if (color === 1) x.arc(0, 0, r * 0.5, 0, 7); else if (color === 2) { x.moveTo(-r * 0.6, 0); x.lineTo(r * 0.6, 0); x.moveTo(0, -r * 0.6); x.lineTo(0, r * 0.6); } else if (color === 3) { x.moveTo(0, -r * 0.65); x.lineTo(r * 0.6, r * 0.45); x.lineTo(-r * 0.6, r * 0.45); x.closePath(); } else if (color === 4) x.rect(-r * 0.45, -r * 0.45, r * 0.9, r * 0.9);
  if (color) x.stroke();
}
function marble(x, color, r = R, turn = 0) {
  const g = x.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r); DYE[color].forEach((c, i) => g.addColorStop([0, 0.45, 1][i], c));
  x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill();
  x.save(); x.rotate(turn); x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = r * 0.2; mark(x, color, r); x.restore();
  x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.ellipse(-r * 0.35, -r * 0.45, r * 0.28, r * 0.16, -0.6, 0, 7); x.fill();
}
/** Everything that stays still: the ruled page, the blocks and the wells. */
function page(x, game) {
  x.fillStyle = '#fffdf3'; x.fillRect(0, 0, W, H); x.strokeStyle = '#cfe0f4'; x.lineWidth = 0.035;
  for (let i = 1; i < W; i++) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, H); x.moveTo(0, i); x.lineTo(W, i); x.stroke(); }
  const block = (cx, cy, [a, b, c]) => {
    x.fillStyle = c; x.fillRect(cx, cy, 1, 1); x.fillStyle = b; x.fillRect(cx, cy, 0.94, 0.94); x.fillStyle = a; x.fillRect(cx, cy, 0.94, 0.09); x.fillRect(cx, cy, 0.09, 0.94);
  };
  for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) {
    const c = game.at(i, y); if (c === '.') continue;
    x.save();
    if (c === '#') block(i, y, ['#e2b98a', '#b98350', '#7b4f27']);
    else if (c === 'x') { block(i, y, ['#e9e4d8', '#c9c1ae', '#8d8470']); x.strokeStyle = '#6d6350'; x.lineWidth = 0.07; x.beginPath(); x.moveTo(i + 0.15, y + 0.2); x.lineTo(i + 0.45, y + 0.45); x.lineTo(i + 0.35, y + 0.65); x.lineTo(i + 0.8, y + 0.85); x.moveTo(i + 0.45, y + 0.45); x.lineTo(i + 0.8, y + 0.3); x.stroke(); }
    else if (c <= '4') { block(i, y, DYE[c]); x.translate(i + 0.5, y + 0.5); x.strokeStyle = '#fff'; x.lineWidth = 0.09; mark(x, +c, 0.36); }
    else { const n = 'abcd'.indexOf(c) + 1; x.fillStyle = DYE[n][0]; x.globalAlpha = 0.55; x.fillRect(i, y, 1, 1); x.globalAlpha = 1; x.fillStyle = DYE[n][1]; for (let k = 0; k < 3; k++) x.fillRect(i + 0.12 + k * 0.32, y, 0.12, 1); }
    x.restore();
  }
  for (const w of game.wells) {
    x.save(); x.translate(w.x, w.y);
    x.fillStyle = DYE[w.color][1]; x.beginPath(); x.arc(0, 0, 0.98, 0, 7); x.fill(); x.fillStyle = DYE[w.color][0]; x.beginPath(); x.arc(-0.03, -0.03, 0.88, 0, 7); x.fill();
    const g = x.createRadialGradient(0, 0.12, 0.1, 0, 0, 0.76); g.addColorStop(0, '#0d1018'); g.addColorStop(0.7, DYE[w.color][2]); g.addColorStop(1, '#0d1018'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 0.74, 0, 7); x.fill();
    x.strokeStyle = DYE[w.color][0]; x.globalAlpha = 0.75; x.lineWidth = 0.1; mark(x, w.color, 0.55); x.restore();
  }
  for (const s of game.spawns) { x.strokeStyle = '#8c96a8'; x.lineWidth = 0.06; x.setLineDash([0.14, 0.12]); x.beginPath(); x.arc(s.x, s.y, 0.46, 0, 7); x.stroke(); x.setLineDash([]); }
}

register({
  id: 'inkwell', name: 'Inkwell', icon: 'inkwell', category: 'Games', width: 500, height: 620, minWidth: 300, minHeight: 400, keywords: 'game ink pen ball draw marble tablet',
  open(win, args, os) {
    const s = win.scope, scale = 64, back = h('canvas', { width: W * scale, height: H * scale });
    let level = Math.min(settings.get('inkBoard'), BOARDS.length - 1), game, held = 'start', stroke = null, faded = [], drops = [], stale = true, ch = null, pen = { x: 8, y: 8, on: false }, rub = false, stop = null, last = 0, told = '';
    const cv = h('canvas', { class: 'ink-page', tabIndex: 0, role: 'application', 'data-autofocus': '' }), x = cv.getContext('2d');
    const queue = h('canvas', { class: 'ink-queue', role: 'img' }), qx = queue.getContext('2d'), out = (label) => h('output', { class: 'led', 'aria-label': label });
    const score = out('Score'), clock = out('Seconds left'), spills = h('span', { class: 'ink-spills', role: 'img' });
    const title = h('strong'), text = h('p'), act = h('button', { type: 'button', class: 'btn' }), note = h('div', { class: 'ink-note' }, title, text, act);
    const rubber = h('button', { type: 'button', class: 'btn small ink-rub', 'aria-pressed': 'false', onclick: () => { rub = !rub; rubber.setAttribute('aria-pressed', String(rub)); cv.classList.toggle('rubbing', rub); } }, 'Eraser');
    const hold = h('button', { type: 'button', class: 'btn small', onclick: () => (held ? resume() : pause()) }, 'Pause');
    const stage = h('div', { class: 'ink-stage' }, cv, note);
    win.body.append(h('div', { class: 'inkwell' }, h('div', { class: 'ink-head' }, queue, spills, score, clock), stage, h('div', { class: 'ink-foot' }, rubber, hold)));

    const tone = (o) => { if (settings.get('inkSound') && (ch ||= channel(s, 0.6))) ch.tone(o); };
    const SOUNDS = {
      wall: () => tone({ f: 210, to: 140, d: 0.05, v: 0.09, type: 'triangle' }), ink: () => { tone({ f: 640, to: 900, d: 0.09, v: 0.12 }); tone({ f: 1280, d: 0.05, v: 0.03 }); }, knock: () => tone({ f: 900, to: 760, d: 0.04, v: 0.12, type: 'triangle' }),
      ball: () => tone({ f: 330, to: 520, d: 0.14, v: 0.12 }), dye: () => [0, 0.07, 0.14].forEach((t, i) => tone({ f: 440 + i * 110, t, d: 0.1, v: 0.09 })), crack: () => { ch?.noise({ d: 0.09, v: settings.get('inkSound') ? 0.16 : 0, f: 1500 }); tone({ f: 160, to: 90, d: 0.08, v: 0.12 }); },
      well: () => { tone({ f: 520, to: 170, d: 0.22, v: 0.15 }); [659, 880].forEach((f, i) => tone({ f, t: 0.16 + i * 0.09, d: 0.22, v: 0.1 })); }, spill: () => { tone({ f: 240, to: 80, d: 0.4, v: 0.18, type: 'triangle' }); tone({ f: 252, to: 84, d: 0.4, v: 0.12, type: 'triangle' }); },
      won: () => [523, 659, 784, 1047].forEach((f, i) => tone({ f, t: i * 0.11, d: 0.4, v: 0.12 })), lost: () => [392, 330, 262].forEach((f, i) => tone({ f, t: i * 0.17, d: 0.4, v: 0.12 })),
    };

    // ---- The panels ----
    function head() {
      score.textContent = String(game.score).padStart(4, '0'); clock.textContent = String(Math.ceil(game.time)).padStart(3, '0'); clock.classList.toggle('low', game.time < 15);
      const waiting = `${game.queue.join('')}|${game.spills}`; if (told === waiting) return; told = waiting;
      const k = devicePixelRatio || 1; queue.width = 150 * k; queue.height = 24 * k; qx.scale(k, k);
      game.queue.forEach((c, i) => { qx.save(); qx.translate(13 + i * 20, 12); marble(qx, c, 8.5); qx.restore(); });
      queue.setAttribute('aria-label', game.queue.length ? `Waiting: ${game.queue.map((c) => COLORS[c]).join(', ')}` : 'No marbles waiting');
      spills.replaceChildren(...Array.from({ length: SPILLS }, (_, i) => h('i', { class: i < game.spills ? 'spilled' : null }))); spills.setAttribute('aria-label', `${game.spills} of ${SPILLS} spills`);
    }
    function show(head2, body, label, fn) { title.textContent = head2; text.textContent = body; act.textContent = label; act.onclick = fn; note.hidden = false; }
    function run() { note.hidden = true; held = ''; hold.disabled = false; hold.textContent = 'Pause'; last = 0; stop ||= s.loop(frame); }
    function halt(why) { held = why; stop?.(); stop = null; hold.textContent = 'Continue'; hold.disabled = why !== 'pause'; if (stroke) { game.end(stroke); stroke = null; } pen.on = false; paint(); }
    function resume() { if (held !== 'pause' && held !== 'start') return; run(); cv.focus({ preventScroll: true }); }
    function pause() { if (held) return; halt('pause'); show('Paused', 'The marbles wait until you come back.', 'Continue', resume); os.announce('Paused.'); }
    function load(i, go = false) {
      stop?.(); stop = null; level = i; game = new InkGame(i); faded = []; drops = []; stale = true; told = ''; stroke = null; pen = { x: 8, y: 8, on: false };
      win.setTitle(`Inkwell - ${i + 1}. ${game.board.name}`); cv.setAttribute('aria-label', `Board ${i + 1}, ${game.board.name}. Arrow keys move the pen, Space starts and ends a line.`);
      head(); hold.disabled = true; held = 'start'; paint();
      if (go) { run(); cv.focus({ preventScroll: true }); } else show(`${i + 1}. ${game.board.name}`, HINTS[i] || 'Lead each marble to the well of its own color.', 'Start', resume);
    }
    function over() {
      const won = game.state === 'won', got = game.score, record = won && got > best(level);
      halt('over'); if (won) { if (record) settings.set('inkBest', { ...settings.get('inkBest'), [level]: got }); if (level + 1 < BOARDS.length && settings.get('inkBoard') < level + 1) settings.set('inkBoard', level + 1); }
      if (!won) show(game.why === 'time' ? 'Time is up' : 'The page is spoiled', game.why === 'time' ? 'Some marbles never reached a well.' : 'Three marbles fell into the wrong well.', 'Try Again', () => load(level, true));
      else if (level + 1 < BOARDS.length) show('Board cleared', `${got} points, ${game.bonus} of them for time.${record ? ' That is your best on this board.' : ''}`, 'Next Board', () => load(level + 1));
      else show('Every page is full', `${got} points on the last board. You have finished Inkwell.`, 'Play Again', () => load(0));
      os.announce(`${title.textContent}. ${text.textContent}`); if (win.el.classList.contains('active')) act.focus();
    }

    // ---- Drawing ----
    function line(points, alpha = 1, width = INK * 2) {
      x.globalAlpha = alpha; x.strokeStyle = '#16203a'; x.lineWidth = width; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(points[0].x, points[0].y); for (const p of points.slice(1)) x.lineTo(p.x, p.y); if (points.length === 1) x.lineTo(points[0].x + 0.01, points[0].y); x.stroke(); x.globalAlpha = 1;
    }
    function paint() {
      const size = cv.width / W; if (!size) return;
      if (stale) { const b = back.getContext('2d'); b.setTransform(scale, 0, 0, scale, 0, 0); page(b, game); stale = false; }
      x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(back, 0, 0, cv.width, cv.height); x.setTransform(size, 0, 0, size, 0, 0);
      for (const d of drops) { x.globalAlpha = Math.max(0, d.life); x.fillStyle = DYE[d.color][1]; for (const [a, r] of d.dots) { x.beginPath(); x.arc(d.x + Math.cos(a) * r * (1.3 - d.life * 0.6), d.y + Math.sin(a) * r * (1.3 - d.life * 0.6), 0.13, 0, 7); x.fill(); } x.globalAlpha = 1; }
      for (const f of faded) line(f.points, f.life * 0.6, INK * 2 * (2 - f.life));
      for (const k of game.strokes) line(k.points);
      for (const b of game.balls) {
        const w = game.wells.find((q) => Math.hypot(q.x - b.x, q.y - b.y) < 0.8), sink = w ? 0.72 + 0.28 * (Math.hypot(w.x - b.x, w.y - b.y) / 0.8) : 1;
        x.save(); x.translate(b.x, b.y); if (!w) { x.fillStyle = 'rgba(30,40,70,.22)'; x.beginPath(); x.ellipse(0.1, 0.16, R, R * 0.9, 0, 0, 7); x.fill(); } marble(x, b.color, R * sink, reducedMotion() ? 0 : b.turn); x.restore();
      }
      if (document.activeElement === cv && pen.keys) { x.save(); x.translate(pen.x, pen.y); x.fillStyle = pen.on ? '#16203a' : '#3a7bea'; x.strokeStyle = '#fff'; x.lineWidth = 0.06; x.beginPath(); x.moveTo(0, 0); x.lineTo(0.22, -0.5); x.lineTo(0.75, -1.02); x.lineTo(1.02, -0.75); x.lineTo(0.5, -0.22); x.closePath(); x.fill(); x.stroke(); x.restore(); }
    }
    function frame(now) {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now; game.advance(dt);
      for (const e of game.events.splice(0)) {
        SOUNDS[e.type]?.();
        if (e.type === 'ink') { faded.push({ points: e.stroke.points, life: 1 }); if (stroke === e.stroke) { stroke = null; pen.on = false; } } else if (e.type === 'crack') stale = true;
        else if (e.type === 'well' || e.type === 'spill') { drops.push({ ...e.well, color: e.color, life: 1, dots: Array.from({ length: e.type === 'spill' ? 14 : 8 }, (_, i) => [i * 0.8, 0.8 + (i % 3) * 0.35]) }); os.announce(e.type === 'spill' ? `The ${COLORS[e.color]} marble fell in the wrong well. It goes back in line.` : `${cap(COLORS[e.color])} marble in. ${game.left} left.`); } else if (e.type === 'dye') os.announce(`The marble is ${COLORS[e.color]} now.`);
      }
      for (const f of faded) f.life -= dt * 5; faded = faded.filter((f) => f.life > 0); for (const d of drops) d.life -= dt * 1.6; drops = drops.filter((d) => d.life > 0);
      head(); paint(); if (game.state !== 'playing') { over(); return false; }
      return true;
    }
    const fit = () => { const r = stage.getBoundingClientRect(), n = Math.floor(Math.min(stage.clientWidth, stage.clientHeight)); if (n < 40 || !r.width) return; cv.style.width = cv.style.height = `${n}px`; cv.width = cv.height = Math.round(n * Math.min(2, devicePixelRatio || 1)); paint(); };
    const look = new ResizeObserver(() => requestAnimationFrame(() => { if (!win.closed) fit(); })); look.observe(stage); s.add(() => look.disconnect());

    // ---- The pen ----
    const at = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
    s.on(cv, 'pointerdown', (e) => {
      cv.focus({ preventScroll: true }); pen.keys = false; if (held || stroke) return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      if (rub || e.button === 2 || e.shiftKey) { pen.rubbing = e.pointerId; game.erase(...at(e)); } else if (e.button === 0) { stroke = game.begin(...at(e)); stroke.pointer = e.pointerId; }
    });
    s.on(cv, 'pointermove', (e) => {
      if (held) return;
      if (pen.rubbing === e.pointerId) game.erase(...at(e)); else if (stroke?.pointer === e.pointerId) for (const p of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) game.extend(stroke, ...at(p));
    });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) s.on(cv, t, (e) => { if (pen.rubbing === e.pointerId) pen.rubbing = null; if (stroke?.pointer === e.pointerId) { game.end(stroke); stroke = null; } });
    s.on(cv, 'contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); });
    s.on(cv, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], step = e.shiftKey ? 0.25 : 0.5;
      if (d) { pen.keys = true; pen.x = Math.max(0.5, Math.min(W - 0.5, pen.x + d[0] * step)); pen.y = Math.max(0.5, Math.min(H - 0.5, pen.y + d[1] * step)); if (pen.on && stroke) game.extend(stroke, pen.x, pen.y); } else if (e.key === ' ') {
        if (held) { resume(); e.preventDefault(); return; } pen.keys = true; if (pen.on) { game.end(stroke); stroke = null; pen.on = false; } else { stroke = game.begin(pen.x, pen.y); pen.on = true; }
      } else if (e.key === 'Delete' || e.key === 'Backspace') game.erase(pen.x, pen.y, 1); else if (e.key.toLowerCase() === 'p') { if (held) resume(); else pause(); } else return;
      e.preventDefault(); if (held) paint();
    });
    s.on(cv, 'blur', paint); s.on(cv, 'focus', paint);
    win.on('blur', () => { if (!win.children.size) pause(); }); win.on('minimize', pause); s.on(document, 'visibilitychange', () => { if (document.hidden) pause(); });

    // ---- Menus ----
    const scores = () => os.dialogs.modal({ title: 'Best Scores', owner: win, width: 330, build(w, done) {
      const list = h('table', { class: 'ink-scores' }), draw = () => { const total = BOARDS.reduce((n, _, i) => n + best(i), 0); list.replaceChildren(h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Board'), h('th', { scope: 'col' }, 'Score'))), h('tbody', null, BOARDS.map((b, i) => h('tr', null, h('td', null, `${i + 1}. ${b.name}`), h('td', null, best(i) || '-')))), h('tfoot', null, h('tr', null, h('th', { scope: 'row' }, 'Total'), h('td', null, total)))); };
      draw(); w.body.append(h('div', { class: 'tool-pad' }, list), h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', onclick: () => { settings.set('inkBest', {}); draw(); } }, 'Reset Scores'), h('button', { type: 'button', class: 'btn', 'data-autofocus': '', onclick: () => done(true) }, 'OK')));
    } });
    const help = () => { pause(); os.dialogs.alert({ title: 'How to play Inkwell', owner: win, text: 'Marbles roll across the page and bounce off whatever they meet. Draw lines to turn them, and lead each one to the well of its own color. A line is used up when a marble hits it.\n\nA gray marble may go in any well, and any marble may go in a gray well. The wrong well is a spill, and three spills spoil the page.\n\nColored blocks dye a marble, cracked blocks break, and striped gates let only their own color through.\n\nMouse or finger: drag to draw. Right-click a line, or use Eraser, to rub it out.\nKeyboard: arrow keys move the pen, Space starts and ends a line, Delete rubs out, P pauses.' }); };
    win.setMenu(() => [
      { label: '&Game', items: [
        { label: '&New', shortcut: 'F2', action: () => load(0) }, { label: '&Restart Board', shortcut: 'F4', action: () => load(level, true) }, { label: held === 'pause' ? '&Continue' : '&Pause', shortcut: 'F3', disabled: !!held && held !== 'pause', action: () => (held ? resume() : pause()) }, { sep: true },
        ...LEVELS.map((n, k) => ({ label: `&${n}`, items: BOARDS.slice(k * 4, k * 4 + 4).map((b, j) => { const i = k * 4 + j; return { label: `&${j + 1} ${b.name}`, radio: level === i, disabled: i > settings.get('inkBoard'), action: () => load(i) }; }) })), { sep: true },
        { label: 'Best &Scores...', action: scores }, { label: 'S&ound', checked: settings.get('inkSound'), action: () => settings.set('inkSound', !settings.get('inkSound')) }, { sep: true }, { label: 'E&xit', action: () => win.close() },
      ] },
      { label: '&Help', items: [{ label: '&How to Play', icon: 'help', action: help }] },
    ]);
    win.keys({ F2: () => load(0), F3: () => (held ? resume() : pause()), F4: () => load(level, true) });
    win.ink = { get game() { return game; }, get held() { return held; } }; // for the tests
    load(level);
  },
});
const HINTS = ['Draw a line in front of the marble. It bounces off the ink and the line is gone.', 'Red goes to red and blue goes to blue. Three marbles in the wrong well spoil the page.', '', 'A gray marble may go in any well for 25 points. Touch the blue blocks first and it is worth more.', 'Cracked blocks break when a marble hits them.', 'A striped gate lets only its own color through.', '', 'There is no red marble here, but there is red paint.'];
