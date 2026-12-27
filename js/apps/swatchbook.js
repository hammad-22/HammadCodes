// Swatchbook: swap two color swatches to line up three or more. The rules are in
// js/core/swatch-game.js; this is the page, the hand and the sounds.
import { register } from '../core/registry.js';
import { h, reducedMotion, svg } from '../core/util.js';
import { settings } from '../core/settings.js';
import { channel } from '../core/sound.js';
import { lostTune, wonTune } from './level-game.js';
import { SIZE, SwatchGame, WILD, near, need } from '../core/swatch-game.js';

// Every color has a shape of its own, so that nobody has to tell the colors apart.
const SWATCHES = [
  ['red square', '#ff8d7a', '#d42a1c', '#6e0f08', '<rect x="7" y="7" width="34" height="34" rx="5"/>'],
  ['blue triangle', '#8cc4ff', '#1f63d6', '#0b2a66', '<path d="M24 5l20 35a3 3 0 0 1-3 4H7a3 3 0 0 1-3-4z"/>'],
  ['yellow diamond', '#fff3a6', '#f0b400', '#8a5a00', '<path d="M24 3l21 21-21 21L3 24z"/>'],
  ['green circle', '#b2f08a', '#36a01e', '#17500b', '<circle cx="24" cy="24" r="19.500"/>'],
  ['purple hexagon', '#e6b4ff', '#9038c8', '#451065', '<path d="M24 3l18 10.500v21L24 45 6 34.500v-21z"/>'],
  ['orange drop', '#ffd19a', '#ee7410', '#7d3300', '<path d="M24 2c4 9 15 15 15 27a15 15 0 0 1-30 0C9 17 20 11 24 2z"/>'],
  ['white star', '#ffffff', '#c3ccd8', '#5a6678', '<path d="M24 2l6.500 14 15.500 2-11.500 10.500 3 15.500L24 36.500 10.500 44l3-15.500L2 18l15.500-2z"/>'],
];
const CROSS = '<g class="sw-cross" fill="none" stroke-linecap="round"><path d="M24 13v22M13 24h22" stroke="#1a1f2b" stroke-width="7"/><path d="M24 13v22M13 24h22" stroke="#fff" stroke-width="3.500"/></g>';
const WHEEL = ['#d42a1c', '#ee7410', '#f0b400', '#36a01e', '#1f63d6', '#9038c8'].map((c, i) => { const p = (a) => `${(24 + 19.5 * Math.sin((a * Math.PI) / 3)).toFixed(2)} ${(24 - 19.5 * Math.cos((a * Math.PI) / 3)).toFixed(2)}`; return `<path d="M24 24L${p(i)}A19.500 19.500 0 0 1 ${p(i + 1)}z" fill="${c}"/>`; }).join('');
let made = 0;
function art({ kind, power }) {
  const id = `sw${++made}`; if (kind === WILD) return `<svg viewBox="0 0 48 48" aria-hidden="true">${WHEEL}<circle cx="24" cy="24" r="19.500" fill="none" stroke="#1a1f2b" stroke-width="2"/><circle cx="24" cy="24" r="6.500" fill="#fff" stroke="#1a1f2b" stroke-width="2"/></svg>`;
  const [, light, mid, dark, shape] = SWATCHES[kind]; return `<svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="${id}" x2=".6" y2="1"><stop stop-color="${light}"/><stop offset=".55" stop-color="${mid}"/><stop offset="1" stop-color="${mid}"/></linearGradient></defs><g fill="url(#${id})" stroke="${dark}" stroke-width="2" stroke-linejoin="round">${shape}</g><g fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2.500" transform="translate(6 6) scale(.75)">${shape}</g>${power ? CROSS : ''}</svg>`;
}
const nameOf = ({ kind, power }) => (kind === WILD ? 'wild swatch' : `${power ? 'crossed ' : ''}${SWATCHES[kind][0]}`);
const MODES = { classic: 'Classic', timed: 'Against the light' };

register({
  id: 'swatchbook', name: 'Swatchbook', icon: 'swatchbook', category: 'Games', width: 560, height: 520, minWidth: 300, minHeight: 330, keywords: 'game match three swap colors gems puzzle',
  open(win, args, os) {
    const s = win.scope; let game = new SwatchGame(settings.get('swatchMode')), busy = false, held = null, at = 27, turn = 0, paused = false, ch = null, light = null, last = 0, drag = null, warned = false; const tiles = new Map();
    const board = h('div', { class: 'sw-board', tabIndex: 0, role: 'application', 'data-autofocus': '' }), cursor = h('i', { class: 'sw-cursor', 'aria-hidden': 'true' }), stage = h('div', { class: 'ink-stage' }, board);
    const out = (label) => h('output', { class: 'led', 'aria-label': label }), score = out('Score'), level = out('Level'), best = out('Best score'), bar = h('progress', { max: 1, value: 0 }), barName = h('span', { 'aria-hidden': 'true' });
    const title = h('strong'), text = h('p'), act = h('button', { type: 'button', class: 'btn' }), note = h('div', { class: 'ink-note', hidden: true }, title, text, act); stage.append(note);
    const button = (label, fn) => h('button', { type: 'button', class: 'btn', onclick: fn }, label), hintBtn = button('Hint', () => { hint(); board.focus({ preventScroll: true }); }), hold = button('Pause', () => (paused ? resume() : pause()));
    win.body.append(h('div', { class: 'swatchbook' }, h('div', { class: 'sw-side' }, ...[['Score', score], ['Level', level], ['Best', best]].map(([t, el]) => h('div', { class: 'sw-count' }, h('span', { 'aria-hidden': 'true' }, t), el)), h('div', { class: 'sw-count wide' }, barName, bar), h('div', { class: 'sw-acts' }, hintBtn, hold)), stage));

    const tone = (o) => { if (settings.get('swatchSound') && (ch ||= channel(s, 0.6))) ch.tone(o); };
    const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319], SOUNDS = {
      pick: () => tone({ f: 880, d: 0.05, v: 0.06, type: 'triangle' }), no: () => { tone({ f: 200, d: 0.1, v: 0.1, type: 'triangle' }); tone({ f: 160, t: 0.1, d: 0.14, v: 0.1, type: 'triangle' }); },
      clear: (n) => { const f = SCALE[Math.min(n, SCALE.length) - 1]; tone({ f, d: 0.22, v: 0.12 }); tone({ f: f * 1.5, t: 0.06, d: 0.25, v: 0.07 }); }, special: () => [659, 880, 1175].forEach((f, i) => tone({ f, t: i * 0.05, d: 0.2, v: 0.08 })), low: () => tone({ f: 440, d: 0.12, v: 0.1, type: 'square' }),
    };
    /** Resolves later, unless the window is closed or another game has begun by then. */
    const wait = (ms) => new Promise((done) => { const mine = turn; s.timeout(() => { if (mine === turn) done(); }, reducedMotion() ? Math.min(ms, 60) : ms); });
    const wide = (i) => i % SIZE, tall = (i) => Math.floor(i / SIZE), place = (el, i, y = tall(i)) => { el.style.transform = `translate(${wide(i) * 100}%, ${y * 100}%)`; };

    // ---- The page ----
    function head() {
      const top = Math.max(settings.get('swatchBest')[game.mode] || 0, game.score), timed = game.mode === 'timed'; score.textContent = String(game.score); level.textContent = String(game.level); best.textContent = String(top);
      bar.value = timed ? game.light : game.got / need(game.level); barName.textContent = timed ? 'Light left' : 'Next level'; bar.setAttribute('aria-label', barName.textContent); bar.classList.toggle('low', timed && game.light < 0.2);
    }
    /** Puts every swatch where the rules say it is. New ones start above the page. */
    function sync(fresh = {}) {
      const left = new Set(tiles.keys()), late = [];
      game.cells.forEach((c, i) => {
        if (!c) return; left.delete(c.id); let el = tiles.get(c.id);
        if (!el) { el = h('div', { class: 'sw-tile', 'aria-hidden': 'true' }, svg(art(c))); tiles.set(c.id, el); place(el, i, fresh[c.id] ?? tall(i)); board.append(el); if (c.id in fresh) { late.push([el, i]); return; } el.classList.add('born'); }
        place(el, i);
      });
      if (late.length) { board.getBoundingClientRect(); for (const [el, i] of late) place(el, i); }
      for (const id of left) { tiles.get(id).remove(); tiles.delete(id); } head(); mark();
    }
    function mark() {
      place(cursor, at); board.classList.toggle('holding', held !== null); for (const [id, el] of tiles) el.classList.toggle('held', held !== null && game.cells[held]?.id === id);
      const c = game.cells[at]; if (c) board.setAttribute('aria-label', `Swatchbook. Row ${tall(at) + 1}, column ${wide(at) + 1}: ${nameOf(c)}${held === at ? ', picked up' : ''}.`);
    }
    function pop(points, [x, y]) { if (reducedMotion()) return; const el = h('b', { class: 'sw-points', 'aria-hidden': 'true', style: { left: `${((x + 0.5) / SIZE) * 100}%`, top: `${((y + 0.5) / SIZE) * 100}%` } }, `+${points}`); board.append(el); s.timeout(() => el.remove(), 800); }
    function show(a, b, label, fn) { title.textContent = a; text.textContent = b; act.textContent = label; act.onclick = fn; note.hidden = false; }

    // ---- A turn ----
    async function swap(a, b) {
      held = null; if (busy || paused || game.state !== 'playing' || !near(a, b)) { mark(); return; }
      busy = true; at = b; const x = tiles.get(game.cells[a].id), y = tiles.get(game.cells[b].id); x.classList.add('front');
      if (!game.swap(a, b)) { place(x, b); place(y, a); SOUNDS.no(); os.announce('Nothing lines up there.'); await wait(170); sync(); await wait(170); x.classList.remove('front'); busy = false; return; }
      SOUNDS.pick(); sync(); await wait(180); x.classList.remove('front'); const from = game.score, was = game.level;
      for (let c; (c = game.clear());) {
        for (const id of c.gone) tiles.get(id)?.classList.add('gone'); SOUNDS.clear(game.chain); if (c.made.length) SOUNDS.special(); pop(c.points, c.at); head(); await wait(230);
        sync(); if (c.made.length) await wait(90); sync(game.fall()); await wait(300);
      }
      const end = game.settle(), parts = [`${game.score - from} points${game.chain > 1 ? `, ${game.chain} in a row` : ''}.`];
      if (game.level > was) { wonTune(tone); parts.push(`Level ${game.level}.`); pop(`Level ${game.level}`, [3.5, 3.5]); } if (end === 'dealt') { parts.push('No moves were left, so here is a new page.'); sync(); }
      busy = false; held = null; os.announce(parts.join(' ')); if (end === 'over' || game.state === 'over') over(); else mark();
    }
    function over() {
      light?.(); light = null; const old = settings.get('swatchBest')[game.mode] || 0, record = game.score > old; if (record) settings.set('swatchBest', { ...settings.get('swatchBest'), [game.mode]: game.score });
      lostTune(tone); hintBtn.disabled = hold.disabled = true; board.classList.add('done'); head(); show(game.mode === 'timed' ? 'The light is gone' : 'No more moves', `${game.score} points on level ${game.level}.${record ? ' That is your best yet.' : ''}`, 'Play Again', () => start());
      os.announce(`${title.textContent}. ${text.textContent}`); if (win.el.classList.contains('active')) act.focus();
    }
    function hint() { const m = !busy && !paused && game.state === 'playing' && game.hint(); if (!m) return; held = null; at = m[0]; mark(); for (const i of m) { const el = tiles.get(game.cells[i].id); el.classList.remove('hint'); el.getBoundingClientRect(); el.classList.add('hint'); s.timeout(() => el.classList.remove('hint'), 1300); } os.announce(`Swap the ${nameOf(game.cells[m[0]])} in row ${tall(m[0]) + 1}, column ${wide(m[0]) + 1} with the one ${m[0] - m[1] === 1 ? 'to its left' : 'above it'}.`); }
    function start(mode = settings.get('swatchMode')) {
      turn++; settings.set('swatchMode', mode); game = new SwatchGame(mode); busy = paused = warned = false; held = null; at = 27; note.hidden = true; board.classList.remove('done', 'covered'); hintBtn.disabled = false; hold.disabled = hold.hidden = mode !== 'timed'; hold.textContent = 'Pause';
      for (const el of tiles.values()) el.remove(); tiles.clear(); board.append(cursor); win.setTitle(`Swatchbook - ${MODES[mode]}`); sync(Object.fromEntries(game.cells.map((c, i) => [c.id, tall(i) - SIZE])));
      light?.(); light = mode === 'timed' ? s.loop(fade) : null; last = 0; board.focus({ preventScroll: true });
    }
    // The light waits while swatches fall, so a long chain costs nothing.
    function fade(now) { const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now; if (paused || busy) return true; game.tick(dt); bar.value = game.light; const low = game.light < 0.2; if (low !== warned) { warned = low; bar.classList.toggle('low', low); if (low) { SOUNDS.low(); os.announce('The light is nearly gone.'); } } if (game.state === 'over') { light = null; over(); return false; } return true; }
    function pause() { if (paused || game.mode !== 'timed' || game.state !== 'playing') return; paused = true; held = null; mark(); board.classList.add('covered'); hold.textContent = 'Continue'; hintBtn.disabled = true; show('Paused', 'The light waits until you come back.', 'Continue', resume); os.announce('Paused.'); }
    function resume() { if (!paused) return; paused = false; last = 0; note.hidden = true; board.classList.remove('covered'); hold.textContent = 'Pause'; hintBtn.disabled = false; board.focus({ preventScroll: true }); }

    // ---- The hand ----
    const spot = (e) => { const r = board.getBoundingClientRect(), x = Math.floor(((e.clientX - r.left) / r.width) * SIZE), y = Math.floor(((e.clientY - r.top) / r.height) * SIZE); return x < 0 || y < 0 || x >= SIZE || y >= SIZE ? -1 : y * SIZE + x; };
    const choose = (i) => { at = i; if (busy || paused || game.state !== 'playing') return; if (held === null) { held = i; SOUNDS.pick(); mark(); } else if (held === i) { held = null; mark(); } else if (near(held, i)) swap(held, i); else { held = i; SOUNDS.pick(); mark(); } };
    s.on(board, 'pointerdown', (e) => { const i = spot(e); if (e.button || i < 0) return; e.preventDefault(); board.focus({ preventScroll: true }); try { board.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } const had = held; choose(i); drag = had === null || !near(had, i) ? { i, x: e.clientX, y: e.clientY } : null; });
    s.on(board, 'pointermove', (e) => { if (!drag || busy) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y, far = board.clientWidth / SIZE / 2.2; if (Math.max(Math.abs(dx), Math.abs(dy)) < far) return; const side = Math.abs(dx) > Math.abs(dy), to = drag.i + (side ? Math.sign(dx) : Math.sign(dy) * SIZE), from = drag.i; drag = null; if (to >= 0 && to < SIZE * SIZE && near(from, to)) swap(from, to); });
    for (const t of ['pointerup', 'pointercancel']) s.on(board, t, () => { drag = null; });
    s.on(board, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], k = e.key.toLowerCase();
      if (d) { const x = wide(at) + d[0], y = tall(at) + d[1]; if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) { const to = y * SIZE + x; if (held !== null) swap(held, to); else { at = to; mark(); os.announce(nameOf(game.cells[at] || { kind: WILD })); } } } else if (k === ' ' || k === 'enter') choose(at); else if (k === 'h') hint(); else if (k === 'p') { if (paused) resume(); else pause(); } else if (k === 'escape' && held !== null) { held = null; mark(); } else return;
      e.preventDefault();
    });
    const fit = () => { const n = Math.floor(Math.min(stage.clientWidth, stage.clientHeight) / SIZE) * SIZE; if (n > 80) board.style.width = board.style.height = `${n}px`; }, look = new ResizeObserver(() => requestAnimationFrame(() => { if (!win.closed) fit(); })); look.observe(stage); s.add(() => look.disconnect());
    win.on('blur', () => { if (!win.children.size) pause(); }); win.on('minimize', pause); s.on(document, 'visibilitychange', () => { if (document.hidden) pause(); });

    // ---- Menus ----
    const scores = () => os.dialogs.modal({ title: 'Best Scores', owner: win, width: 300, build(w, done) {
      const list = h('table', { class: 'ink-scores' }), draw = () => list.replaceChildren(h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Game'), h('th', { scope: 'col' }, 'Score'))), h('tbody', null, Object.entries(MODES).map(([k, t]) => h('tr', null, h('td', null, t), h('td', null, settings.get('swatchBest')[k] || '-')))));
      draw(); w.body.append(h('div', { class: 'tool-pad' }, list), h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', onclick: () => { settings.set('swatchBest', {}); draw(); head(); } }, 'Reset Scores'), h('button', { type: 'button', class: 'btn', 'data-autofocus': '', onclick: () => done(true) }, 'OK')));
    } });
    const help = () => { pause(); os.dialogs.alert({ title: 'How to play Swatchbook', owner: win, text: 'Swap two swatches that sit side by side, so that three or more of a color line up. They are taken out, and the ones above fall down. When that lines up more, the points double, then triple, and so on.\n\nFour in a line, or two lines that meet, leave a crossed swatch. Line it up to clear its row and its column.\n\nFive in a line leave a wild swatch. Swap it with any color to clear all of that color.\n\nClassic ends when no swap is left. Against the light ends when the light is gone. Every swatch you clear brings some back.\n\nMouse or finger: drag a swatch, or click two.\nKeyboard: arrow keys move, Space picks up, an arrow key swaps. H gives a hint, P pauses.' }); };
    win.setMenu(() => [
      { label: '&Game', items: [
        { label: '&New', shortcut: 'F2', action: () => start() }, { label: paused ? '&Continue' : '&Pause', shortcut: 'F3', disabled: game.mode !== 'timed' || game.state !== 'playing', action: () => (paused ? resume() : pause()) }, { label: '&Hint', shortcut: 'H', disabled: hintBtn.disabled, action: hint }, { sep: true },
        ...Object.entries(MODES).map(([k, t]) => ({ label: t.replace(/^/, '&'), radio: game.mode === k, action: () => start(k) })), { sep: true },
        { label: 'Best &Scores...', action: scores }, { label: 'S&ound', checked: settings.get('swatchSound'), action: () => settings.set('swatchSound', !settings.get('swatchSound')) }, { sep: true }, { label: 'E&xit', action: () => win.close() },
      ] },
      { label: '&Help', items: [{ label: '&How to Play', icon: 'help', action: help }] },
    ]);
    win.keys({ F2: () => start(), F3: () => (paused ? resume() : pause()) });
    win.swatch = { get game() { return game; }, get busy() { return busy; }, sync }; // for the tests
    start();
  },
});
