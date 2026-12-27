// Light Leak: pull curtains across a darkroom until the print can develop. The
// rules are in js/core/leak-game.js; this is the room, the hand and the sounds.
import { register } from '../core/registry.js';
import { h, reducedMotion } from '../core/util.js';
import { settings } from '../core/settings.js';
import { channel } from '../core/sound.js';
import { bestOf, bestScores, lostTune, wonTune } from './level-game.js';
import { resolveAsset } from '../core/pictures.js';
import { GOAL, H, LeakGame, LIGHTS, R, ROOMS, W } from '../core/leak-game.js';

const GLOW = { w: ['#ffffff', '#fff3b8', '#d8a400'], b: ['#e6f3ff', '#6db4ff', '#1450b8'], r: ['#ffd9cf', '#f2492c', '#8c1509'], a: ['#fff0c8', '#ffab2e', '#a65a00'] };
const PRINTS = ['meadow-1920', 'night-2560', 'golden-2560'];
const HINTS = ['Click to pull a curtain both ways from the pointer. Right-click turns it. Keep the light off it until it reaches the walls.', 'What has no light in it goes dark. Darken 75 percent of the room.', 'The red safelight slips through a curtain while you pull it, but it still lights the room.', 'Curtains stop at the furniture.', 'Blue lights are quick.', '', 'Amber lights turn whenever they like.', '', '', 'One of each. Shut a light in a tiny corner for 50 extra points.'];
const best = (i) => bestOf('leakBest', i);

function lamp(x, kind, r = R) {
  const g = x.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r); GLOW[kind].forEach((c, i) => g.addColorStop([0, 0.55, 1][i], c));
  x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill();
  // A mark for each kind, so that nobody has to tell the colors apart.
  x.strokeStyle = 'rgba(40,20,0,.75)'; x.lineWidth = r * 0.2; x.beginPath(); const k = r * 0.42;
  if (kind === 'b') { x.moveTo(-k, k); x.lineTo(k, -k); x.moveTo(-k, 0); x.lineTo(0, -k); } else if (kind === 'r') { x.moveTo(-k, 0); x.lineTo(k, 0); } else if (kind === 'a') { x.moveTo(-k, k); x.lineTo(-k, -k * 0.6); x.lineTo(k, -k * 0.6); }
  x.stroke();
}

register({
  id: 'lightleak', name: 'Light Leak', icon: 'lightleak', category: 'Games', width: 640, height: 540, minWidth: 300, minHeight: 330, keywords: 'game walls bounce balls curtain darkroom light puzzle',
  open(win, args, os) {
    const s = win.scope; let level = Math.min(settings.get('leakRoom'), ROOMS.length - 1), game, held = 'start', across = false, hand = null, torn = [], ch = null, stop = null, last = 0, told = '', print = null, shown = 0;
    const cv = h('canvas', { class: 'ink-page leak-room', tabIndex: 0, role: 'application', 'data-autofocus': '' }), x = cv.getContext('2d'), out = (label) => h('output', { class: 'led', 'aria-label': label });
    const lamps = h('canvas', { class: 'ink-queue', role: 'img' }), lx = lamps.getContext('2d'), dark = out('Percent dark'), lives = out('Curtains left'), clock = out('Seconds left');
    const title = h('strong'), text = h('p'), act = h('button', { type: 'button', class: 'btn' }), note = h('div', { class: 'ink-note' }, title, text, act), stage = h('div', { class: 'ink-stage' }, cv, note);
    const way = h('button', { type: 'button', class: 'btn', onclick: () => { turn(); cv.focus({ preventScroll: true }); } }), hold = h('button', { type: 'button', class: 'btn', onclick: () => (held ? resume() : pause()) }, 'Pause');
    win.body.append(h('div', { class: 'inkwell' }, h('div', { class: 'ink-head' }, lamps, ...[['Dark', dark], ['Curtains', lives], ['Time', clock]].map(([t, el]) => h('span', { class: 'leak-count' }, h('span', { 'aria-hidden': 'true' }, t), el))), stage, h('div', { class: 'ink-foot' }, way, hold)));

    const tone = (o) => { if (settings.get('leakSound') && (ch ||= channel(s, 0.6))) ch.tone(o); }, hiss = (o) => { if (settings.get('leakSound') && (ch ||= channel(s, 0.6))) ch.noise(o); };
    const SOUNDS = {
      pull: () => hiss({ d: 0.25, v: 0.05, f: 2600 }), bump: () => tone({ f: 1500, to: 1200, d: 0.02, v: 0.025, type: 'triangle' }), dark: () => { tone({ f: 180, to: 90, d: 0.16, v: 0.16 }); hiss({ d: 0.12, v: 0.05, f: 700 }); },
      tear: () => { hiss({ d: 0.3, v: 0.16, f: 1800 }); tone({ f: 300, to: 110, d: 0.3, v: 0.12, type: 'triangle' }); },
      won: () => wonTune(tone), lost: () => lostTune(tone),
    };

    // ---- The panels ----
    function turn(to = !across) { across = to; way.textContent = across ? 'Pull: Across' : 'Pull: Up and Down'; cv.classList.toggle('across', across); if (held || !stop) paint(); }
    function head() {
      const now = [game.percent, game.lives, Math.ceil(game.time)].join(); if (now === told) return; told = now;
      dark.textContent = `${game.percent}%`; lives.textContent = String(game.lives); clock.textContent = String(Math.ceil(game.time)).padStart(3, '0'); clock.classList.toggle('low', game.time < 15);
    }
    function row() {
      const k = devicePixelRatio || 1; lamps.width = 150 * k; lamps.height = 24 * k; lx.scale(k, k);
      game.lights.forEach((l, i) => { lx.save(); lx.translate(13 + i * 22, 12); lamp(lx, l.kind, 9); lx.restore(); }); lamps.setAttribute('aria-label', `Lights: ${game.lights.map((l) => LIGHTS[l.kind].name).join(', ')}`);
    }
    function show(head2, body, label, fn) { title.textContent = head2; text.textContent = body; act.textContent = label; act.onclick = fn; note.hidden = false; }
    function run() { note.hidden = true; held = ''; hold.disabled = false; hold.textContent = 'Pause'; last = 0; stop ||= s.loop(frame); }
    function halt(why) { held = why; stop?.(); stop = null; hold.textContent = 'Continue'; hold.disabled = why !== 'pause'; paint(); }
    function resume() { if (held !== 'pause' && held !== 'start') return; run(); cv.focus({ preventScroll: true }); }
    function pause() { if (held) return; halt('pause'); show('Paused', 'The lights wait until you come back.', 'Continue', resume); os.announce('Paused.'); }
    function load(i, go = false) {
      stop?.(); stop = null; level = i; game = new LeakGame(i); torn = []; told = ''; shown = 0; hand = null;
      const url = resolveAsset(`assets/wallpapers/${PRINTS[i % PRINTS.length]}.webp`), img = new Image(); print = null; img.src = url; img.decode().then(() => { if (!win.closed && game.room === ROOMS[i]) { print = img; paint(); } }).catch(() => { /* the dark stays plain */ });
      win.setTitle(`Light Leak - ${i + 1}. ${game.room.name}`); cv.setAttribute('aria-label', `Room ${i + 1}, ${game.room.name}. Arrow keys move the hand, X turns the curtain, Space pulls it.`);
      head(); row(); hold.disabled = true; held = 'start'; paint();
      if (go) { run(); cv.focus({ preventScroll: true }); } else show(`${i + 1}. ${game.room.name}`, HINTS[i] || `Darken ${GOAL} percent of the room.`, 'Start', resume);
    }
    function over() {
      const won = game.state === 'won', got = game.score, record = won && got > best(level); shown = won && reducedMotion() ? 1 : 0;
      if (won) { if (record) settings.set('leakBest', { ...settings.get('leakBest'), [level]: got }); if (level + 1 < ROOMS.length && settings.get('leakRoom') < level + 1) settings.set('leakRoom', level + 1); }
      halt('over'); if (won && !shown) stop = s.loop((now) => { shown = Math.min(1, shown + (last ? (now - last) / 1200 : 0)); last = now; paint(); if (shown < 1) return true; stop = null; return false; });
      const extra = game.boxed ? ` ${game.boxed === 1 ? 'One light' : `${game.boxed} lights`} shut in a corner.` : '';
      if (!won) show(game.why === 'time' ? 'Time is up' : 'Out of curtains', `${game.percent} percent of the room was dark. It takes ${GOAL}.`, 'Try Again', () => load(level, true));
      else if (level + 1 < ROOMS.length) show('The print is made', `${game.percent} percent dark, ${got} points.${extra}${record ? ' That is your best in this room.' : ''}`, 'Next Room', () => load(level + 1));
      else show('Every print is made', `${got} points in the last room.${extra} You have finished Light Leak.`, 'Play Again', () => load(0));
      os.announce(`${title.textContent}. ${text.textContent}`); if (win.el.classList.contains('active')) act.focus();
    }

    // ---- Drawing ----
    function picture() {
      if (!print) { x.fillStyle = '#3a0d08'; x.fillRect(0, 0, W, H); return; }
      const want = W / H, have = print.width / print.height, w = have > want ? print.height * want : print.width, k = have > want ? print.height : print.width / want; x.drawImage(print, (print.width - w) / 2, (print.height - k) / 2, w, k, 0, 0, W, H);
    }
    function paint() {
      const size = cv.width / W; if (!size) return; x.setTransform(size, 0, 0, size, 0, 0);
      // The print lies under everything, red as in a darkroom, and shows wherever it is dark.
      picture(); if (shown < 1) { x.globalAlpha = 1 - shown; x.globalCompositeOperation = 'multiply'; x.fillStyle = '#a8261a'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; }
      x.globalAlpha = 1 - shown;
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const c = game.at(i, j);
        if (c === 0) { x.fillStyle = (i + j) % 2 ? '#fdf8e2' : '#f5edcd'; x.fillRect(i, j, 1.02, 1.02); }
      }
      x.strokeStyle = '#4a0f08'; x.lineWidth = 0.12; x.beginPath();
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (game.at(i, j) === 0) { if (game.at(i - 1, j)) { x.moveTo(i, j); x.lineTo(i, j + 1); } if (game.at(i + 1, j)) { x.moveTo(i + 1, j); x.lineTo(i + 1, j + 1); } if (game.at(i, j - 1)) { x.moveTo(i, j); x.lineTo(i + 1, j); } if (game.at(i, j + 1)) { x.moveTo(i, j + 1); x.lineTo(i + 1, j + 1); } } x.stroke();
      for (const [bx, by, bw, bh] of game.room.blocks) { x.fillStyle = '#5b3a1e'; x.fillRect(bx, by, bw, bh); x.fillStyle = '#b98350'; x.fillRect(bx + 0.08, by + 0.08, bw - 0.2, bh - 0.2); x.fillStyle = '#e2b98a'; x.fillRect(bx + 0.08, by + 0.08, bw - 0.2, 0.14); x.fillRect(bx + 0.08, by + 0.08, 0.14, bh - 0.2); if (bw > 2 && bh > 2) { x.fillStyle = '#7b4f27'; x.fillRect(bx + 0.6, by + 0.6, bw - 1.2, bh - 1.2); x.fillStyle = '#cfd8de'; x.fillRect(bx + 0.75, by + 0.75, bw - 1.5, bh - 1.5); } }
      game.arms.forEach((arm, i) => { x.fillStyle = i ? '#1f4fb4' : '#a3201a'; for (const [a, b] of game.covers(arm)) x.fillRect(a + 0.06, b + 0.06, 0.88, 0.88); x.fillStyle = 'rgba(255,255,255,.35)'; for (const [a, b] of game.covers(arm)) if (arm.dx) x.fillRect(a + 0.3, b + 0.06, 0.16, 0.88); else x.fillRect(a + 0.06, b + 0.3, 0.88, 0.16); });
      for (const t of torn) { x.globalAlpha = Math.max(0, t.life); x.fillStyle = '#a3201a'; for (const [i, [a, b]] of t.cells.entries()) x.fillRect(a + 0.2 + Math.sin(i * 2) * (1 - t.life), b + 0.2 + (1 - t.life) * 1.5, 0.5, 0.5); x.globalAlpha = 1 - shown; }
      for (const l of game.lights) { const g = x.createRadialGradient(l.x, l.y, R * 0.6, l.x, l.y, 1.5); g.addColorStop(0, `${GLOW[l.kind][1]}cc`); g.addColorStop(1, `${GLOW[l.kind][1]}00`); x.fillStyle = g; x.fillRect(l.x - 1.5, l.y - 1.5, 3, 3); x.save(); x.translate(l.x, l.y); lamp(x, l.kind); x.restore(); }
      if (hand && !held && !game.arms.length && !game.at(hand.x, hand.y)) { x.globalAlpha = 0.35; x.fillStyle = '#16203a'; const [dx, dy] = across ? [1, 0] : [0, 1]; for (const k of [-1, 1]) for (let i = k < 0 ? 1 : 0, a, b; a = hand.x + dx * i * k, b = hand.y + dy * i * k, !game.at(a, b); i++) x.fillRect(a + (across ? 0 : 0.42), b + (across ? 0.42 : 0), across ? 1 : 0.16, across ? 0.16 : 1); x.globalAlpha = 1; x.strokeStyle = '#16203a'; x.lineWidth = 0.1; x.strokeRect(hand.x + 0.05, hand.y + 0.05, 0.9, 0.9); }
      x.globalAlpha = 1;
    }
    function frame(now) {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now; game.advance(dt);
      for (const e of game.events.splice(0)) {
        SOUNDS[e.type]?.();
        if (e.type === 'tear') { if (!reducedMotion()) torn.push({ cells: e.cells, life: 1 }); os.announce(`Torn by the ${LIGHTS[e.light.kind].name} light. ${game.lives} ${game.lives === 1 ? 'curtain' : 'curtains'} left.`); } else if (e.type === 'dark' && game.state === 'playing') os.announce(`${game.percent} percent dark.`);
      }
      for (const t of torn) t.life -= dt * 2.5; torn = torn.filter((t) => t.life > 0);
      head(); if (game.state !== 'playing') { stop = null; over(); return false; } paint();
      return true;
    }
    const fit = () => { const k = Math.min(stage.clientWidth / W, stage.clientHeight / H), w = Math.floor(W * k), t = Math.floor(H * k); if (w < 40) return; cv.style.width = `${w}px`; cv.style.height = `${t}px`; const d = Math.min(2, devicePixelRatio || 1); cv.width = w * d; cv.height = t * d; paint(); };
    const look = new ResizeObserver(() => requestAnimationFrame(() => { if (!win.closed) fit(); })); look.observe(stage); s.add(() => look.disconnect());

    // ---- The hand ----
    const at = (e) => { const r = cv.getBoundingClientRect(); return { x: Math.min(W - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * W))), y: Math.min(H - 1, Math.max(0, Math.floor(((e.clientY - r.top) / r.height) * H))) }; };
    const pull = () => { if (!held && hand) game.pull(hand.x, hand.y, across); }; let down = null;
    s.on(cv, 'pointerdown', (e) => {
      cv.focus({ preventScroll: true }); if (held) return; e.preventDefault();
      if (e.pointerType === 'touch') { try { cv.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } down = { id: e.pointerId, x: e.clientX, y: e.clientY }; hand = at(e); } else if (e.button === 2) turn(); else if (e.button === 0) { hand = at(e); pull(); }
    });
    s.on(cv, 'pointermove', (e) => { if (e.pointerType !== 'touch') hand = at(e); else if (down?.id === e.pointerId) { const dx = Math.abs(e.clientX - down.x), dy = Math.abs(e.clientY - down.y); if (Math.max(dx, dy) > 12 && dx > dy !== across) turn(dx > dy); } });
    // A finger swipes the way the curtain should go, or taps to use the way it went last.
    s.on(cv, 'pointerup', (e) => { if (down?.id !== e.pointerId) return; down = null; pull(); hand = null; }); s.on(cv, 'pointercancel', () => { down = null; hand = null; });
    s.on(cv, 'pointerleave', (e) => { if (e.pointerType !== 'touch') hand = null; });
    s.on(cv, 'contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); });
    s.on(cv, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], k = e.key.toLowerCase(), far = e.shiftKey ? 4 : 1;
      if (d) { hand ||= { x: W / 2, y: H / 2 }; hand = { x: Math.max(0, Math.min(W - 1, hand.x + d[0] * far)), y: Math.max(0, Math.min(H - 1, hand.y + d[1] * far)) }; } else if (k === ' ') { if (held) resume(); else { hand ||= { x: W / 2, y: H / 2 }; pull(); } } else if (k === 'x' || k === 'enter') turn(); else if (k === 'p') { if (held) resume(); else pause(); } else return;
      e.preventDefault();
    });
    win.on('blur', () => { if (!win.children.size) pause(); }); win.on('minimize', pause); s.on(document, 'visibilitychange', () => { if (document.hidden) pause(); });

    // ---- Menus ----
    const scores = () => bestScores(os, win, 'leakBest', 'Room', ROOMS.map((b) => b.name));
    const help = () => { pause(); os.dialogs.alert({ title: 'How to play Light Leak', owner: win, text: `A print needs the dark, and lights are loose in the darkroom. Pull curtains across the room. A curtain grows both ways until it meets a wall, and every part of the room with no light left in it goes dark. Darken ${GOAL} percent before the time is up.\n\nA light that touches a curtain while it grows tears it. You have only a few to spare.\n\nWhite lights are plain, blue ones are quick, amber ones turn when they like, and the red safelight slips through a growing curtain.\n\nMouse: click to pull, right-click to turn.\nFinger: swipe the way the curtain should go.\nKeyboard: arrow keys move, X turns, Space pulls, P pauses.` }); };
    win.setMenu(() => [
      { label: '&Game', items: [
        { label: '&New', shortcut: 'F2', action: () => load(0) }, { label: '&Restart Room', shortcut: 'F4', action: () => load(level, true) }, { label: held === 'pause' ? '&Continue' : '&Pause', shortcut: 'F3', disabled: !!held && held !== 'pause', action: () => (held ? resume() : pause()) }, { sep: true },
        { label: 'Roo&m', items: ROOMS.map((r, i) => ({ label: `${i + 1} ${r.name}`, radio: level === i, disabled: i > settings.get('leakRoom'), action: () => load(i) })) }, { label: '&Turn Curtain', shortcut: 'X', action: () => turn() }, { sep: true },
        { label: 'Best &Scores...', action: scores }, { label: 'S&ound', checked: settings.get('leakSound'), action: () => settings.set('leakSound', !settings.get('leakSound')) }, { sep: true }, { label: 'E&xit', action: () => win.close() },
      ] },
      { label: '&Help', items: [{ label: '&How to Play', icon: 'help', action: help }] },
    ]);
    win.keys({ F2: () => load(0), F3: () => (held ? resume() : pause()), F4: () => load(level, true) });
    win.leak = { get game() { return game; }, get held() { return held; } }; // for the tests
    load(level); turn(false);
  },
});
