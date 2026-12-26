// The window every pinball table plays in.
import { register, launch } from '../core/registry.js';
import { h, reducedMotion } from '../core/util.js';
import { settings } from '../core/settings.js';
import { channel } from '../core/sound.js';
import { rankScore } from '../core/pinball-base.js';

const ACTIONS = [['left', 'Left flipper', 'KeyZ'], ['right', 'Right flipper', 'Slash'], ['plunger', 'Plunger', 'Space'], ['nudgeLeft', 'Nudge left', 'KeyX'], ['nudgeRight', 'Nudge right', 'Period'], ['nudgeUp', 'Nudge up', 'ArrowUp']];
const SPARE = { ArrowLeft: 'left', ShiftLeft: 'left', ArrowRight: 'right', ShiftRight: 'right', ArrowDown: 'plunger', Enter: 'plunger' };
const keyName = (c) => ({ Slash: '/', Period: '.', Comma: ',', Semicolon: ';', Quote: "'", Space: 'Space', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`' }[c] || c.replace(/^(Key|Digit)/, '').replace(/([a-z])([A-Z])/g, '$1 $2'));
const num = (n) => n.toLocaleString('en-US');

/** Turns a table's map of event sounds into a player that skips crowded repeats. */
function eventSounds(S) {
  const last = {};
  return (e, now) => { if (!S[e.type] || now - (last[e.type] ?? -1) < 0.028) return; last[e.type] = now; S[e.type](e); };
}

/**
 * Registers a pinball table as an app. `t` brings the table's rules (Game), its
 * picture (View), its sounds, words, score list and lamps; the window, controls,
 * pausing, high scores and menus are the same for every table.
 */
export const registerTable = (t) => register({
  id: t.id, name: t.name, icon: t.icon, category: 'Games', width: t.width || 640, height: t.height || 700, minWidth: 300, minHeight: 380, single: true, keywords: t.keywords,
  open(win, args, os) {
    const s = win.scope;
    const game = new t.Game({ seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0 });
    const canvas = h('canvas', { class: 'pb-canvas', role: 'img', 'aria-label': 'Pinball table' });
    const view = new t.View(canvas);
    let running = null, paused = false, last = 0, pullAt = 0, ch = null, sound = null, busy = false, savedKeys = {};
    const keys = () => { savedKeys = Object.fromEntries(ACTIONS.map(([id, , d]) => [id, settings.get('pinballKeys')[id] || d])); };
    keys();

    // ---- Panel ----
    const field = (label, cls = '') => { const v = h('output', { class: cls, 'aria-label': label }); return [h('div', { class: 'pb-cell' }, h('span', { 'aria-hidden': 'true' }, label), v), v]; };
    const [cScore, score] = field('Score', 'pb-score'), [cBall, ball] = field('Ball'), [cRank, rank] = field('Rank'), [cBonus, bonus] = field('Bonus');
    const message = h('div', { class: 'pb-message', role: 'status' }), shot = h('div', { class: 'pb-shot' });
    const board = h('ol', { class: 'pb-board', 'aria-label': 'High scores' });
    const help = h('p', { class: 'pb-keys' });
    const newBtn = h('button', { type: 'button', class: 'btn', onclick: () => newGame() }, 'New game'), pauseBtn = h('button', { type: 'button', class: 'btn', onclick: () => (paused ? resume() : pause()) }, 'Pause');
    const lamps = t.lamps?.(), panel = h('div', { class: 'pb-panel' }, t.sign?.(), h('div', { class: 'pb-top' }, cScore, h('div', { class: 'pb-trio' }, cBall, cBonus, cRank)), message, shot, lamps?.el, h('div', { class: 'pb-buttons' }, newBtn, pauseBtn), h('section', { class: 'pb-scores' }, h('h2', null, 'High scores'), board), help);
    const title = h('h2'), sub = h('p'), go = h('button', { type: 'button', class: 'btn primary', 'data-autofocus': '' });
    const cover = h('div', { class: 'pb-cover' }, title, sub, go);
    const nudgeL = h('button', { type: 'button', class: 'pb-nudge left', 'aria-label': 'Nudge left', tabIndex: -1 }, '‹'), nudgeR = h('button', { type: 'button', class: 'pb-nudge right', 'aria-label': 'Nudge right', tabIndex: -1 }, '›');
    const stage = h('div', { class: 'pb-stage', tabIndex: 0, role: 'application', 'aria-label': `${t.name} table. Z and slash work the flippers, Space pulls the plunger, P pauses.` }, h('div', { class: 'pb-table' }, canvas, nudgeL, nudgeR), cover);
    win.body.classList.add('pb'); if (t.look) win.body.classList.add(t.look);
    win.body.append(stage, panel);
    const put = (el, t) => { if (el.textContent !== t) el.textContent = t; };
    function paintPanel() {
      put(score, num(game.score)); put(ball, game.state === 'playing' ? `${game.ball} of 3` : '-'); put(bonus, `${num(game.bonus)} x${game.mult}`); put(rank, game.rankName);
      put(shot, t.shot(game)); lamps?.paint(game);
      pauseBtn.disabled = game.state !== 'playing'; put(pauseBtn, paused ? 'Resume' : 'Pause');
    }
    const paintBoard = () => { const l = settings.get(t.scores); board.replaceChildren(...(l.length ? l.slice(0, 8).map((r) => h('li', null, h('span', null, r.name), h('b', null, num(r.score)))) : [h('li', { class: 'none' }, 'No scores yet')])); };
    const paintKeys = () => { help.textContent = `${keyName(savedKeys.left)} and ${keyName(savedKeys.right)}: flippers\n${keyName(savedKeys.plunger)}: hold and release to launch\n${keyName(savedKeys.nudgeLeft)}, ${keyName(savedKeys.nudgeRight)}, ${keyName(savedKeys.nudgeUp)}: nudge\nP: pause`; };
    let messages = [], messageUntil = 0;
    const say = (text, big) => { if (big) messages = messages.filter((m) => m.big); messages.push({ text, big }); if (messages.length > 3) messages.shift(); if (big) messageUntil = 0; };
    function showMessage(now) { if (now < messageUntil) return; const m = messages.shift(); if (m) { put(message, m.text); message.classList.toggle('big', !!m.big); messageUntil = now + (m.big ? 1900 : 1500); } else if (!game.waiting && now > messageUntil + 1200) put(message, ''); }
    const coverUp = (t, text, label) => { title.textContent = t; sub.textContent = text; go.textContent = label; cover.hidden = false; };

    // ---- Running ----
    const release = () => { game.input.left = game.input.right = false; pullAt = 0; view.pull = 0; touches.clear(); };
    function run() {
      if (running) return;
      last = 0;
      const life = s.child('pinball-run'); os.saver?.hold?.(life);
      const stop = life.loop((now) => {
        const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
        last = now;
        if (pullAt && game.waiting) view.pull = Math.min(1, (now - pullAt) / 1100); else if (!pullAt) view.pull = Math.max(0, view.pull - dt * 14);
        const alpha = game.advance(dt);
        for (const e of game.takeEvents()) react(e);
        view.draw(game, alpha, dt); showMessage(now); paintPanel();
      });
      running = () => { stop(); life.dispose(); running = null; };
    }
    const still = () => { view.draw(game, 1, 0); paintPanel(); };
    function react(e) {
      if (sound && settings.get('pinballSound')) sound(e, game.time);
      if (e.type === 'say') { say(e.text, e.big); if (e.big) os.announce(e.text); } else if (e.type === 'nudge') view.shake = 1;
      else if (e.type === 'over') over(); else t.sparks(view, e, game);
    }
    function newGame() {
      if (busy) return;
      ch ||= channel(s, 0.9); sound ||= ch && eventSounds(t.sounds(ch));
      release(); messages = []; messageUntil = 0; put(message, '');
      paused = false; cover.hidden = true; view.calm = reducedMotion();
      game.start(); run(); stage.focus({ preventScroll: true });
    }
    function pause() { if (game.state !== 'playing' || paused) return; paused = true; running?.(); release(); coverUp('Paused', 'The ball will wait for you.', 'Resume'); still(); }
    function resume() { if (!paused || win.minimized) return; paused = false; cover.hidden = true; run(); stage.focus({ preventScroll: true }); }
    go.addEventListener('click', () => (paused ? resume() : newGame()));
    async function over() {
      const final = game.score, { place } = rankScore(settings.get(t.scores), '', final);
      busy = true;
      s.timeout(async () => {
        running?.(); release();
        if (place >= 0) {
          const name = await os.dialogs.prompt({ title: 'High score', owner: win, icon: 'star', text: `${num(final)} points puts you at number ${place + 1}.\nType your name.`, value: 'Anonymous' });
          if (name !== null) settings.set(t.scores, rankScore(settings.get(t.scores), name, final).list);
        }
        busy = false;
        if (win.closed) return;
        paintBoard(); coverUp('Game over', `${num(final)} points. Rank: ${game.rankName}.`, 'Play again'); still();
        if (os.wm.active === win) go.focus();
      }, 1400);
    }

    // ---- Controls ----
    const start = (a) => { if (a === 'left' || a === 'right') game.input[a] = true; else if (a === 'plunger') { if (!pullAt) pullAt = performance.now(); } else game.nudge({ nudgeLeft: -1, nudgeRight: 1, nudgeUp: 0 }[a], a === 'nudgeUp' ? -1.200 : -0.4); };
    const stop = (a) => { if (a === 'left' || a === 'right') game.input[a] = false; else if (a === 'plunger' && pullAt) { if (game.launch(Math.max(0.05, view.pull))) navigator.vibrate?.(10); pullAt = 0; } };
    const actionOf = (code) => ACTIONS.find(([id]) => savedKeys[id] === code)?.[0] || SPARE[code];
    s.on(stage, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('button')) return;
      if (e.code === 'KeyP' && actionOf('KeyP') === undefined) { e.preventDefault(); if (paused) resume(); else pause(); return; }
      const a = actionOf(e.code);
      if (!a) return;
      e.preventDefault(); e.stopPropagation();
      if (!e.repeat && running) start(a);
    });
    s.on(window, 'keyup', (e) => { const a = actionOf(e.code); if (a && running) stop(a); });
    // Touch and mouse: each half of the table works its flipper. While a ball waits, the right half pulls the plunger.
    const touches = new Map();
    s.on(stage, 'pointerdown', (e) => {
      if (!running || e.button !== 0 || e.target.closest('button')) return;
      e.preventDefault(); stage.focus({ preventScroll: true });
      const r = canvas.getBoundingClientRect(), a = e.clientX < r.left + r.width / 2 ? 'left' : game.waiting && game.balls.length === 1 ? 'plunger' : 'right';
      touches.set(e.pointerId, a); start(a);
    });
    const lift = (e) => { const a = touches.get(e.pointerId); if (!a) return; touches.delete(e.pointerId); if (![...touches.values()].includes(a)) stop(a); };
    s.on(window, 'pointerup', lift); s.on(window, 'pointercancel', lift);
    s.on(stage, 'contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); });
    for (const [b, d] of [[nudgeL, -1], [nudgeR, 1]]) b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (running) { game.nudge(d, -0.4); navigator.vibrate?.(15); } });
    // Anything that takes attention away pauses the ball.
    win.on('blur', pause); win.on('minimize', pause);
    s.on(window, 'blur', pause);
    s.on(document, 'visibilitychange', () => { if (document.hidden) pause(); });
    s.on(stage, 'focusout', (e) => { if (e.relatedTarget && !stage.contains(e.relatedTarget)) pause(); });

    async function chooseKeys() {
      const draft = { ...savedKeys };
      const buttons = ACTIONS.map(([id, label]) => { const b = h('button', { type: 'button', class: 'btn', 'aria-label': `${label}: ${keyName(draft[id])}. Press to change.` }, keyName(draft[id])); let wait = false; const show = () => { b.textContent = wait ? 'Press a key' : keyName(draft[id]); b.setAttribute('aria-label', `${label}: ${b.textContent}`); };
        b.addEventListener('click', () => { wait = true; show(); }); b.addEventListener('blur', () => { wait = false; show(); });
        b.addEventListener('keydown', (e) => { if (!wait) return; e.preventDefault(); e.stopPropagation(); if (['Tab', 'Escape'].includes(e.code) || /^(Control|Meta|Alt|F\d)/.test(e.code)) { wait = false; show(); return; } for (const [other] of ACTIONS) if (draft[other] === e.code) draft[other] = draft[id]; draft[id] = e.code; wait = false; refresh(); });
        b._show = show; return b; });
      const refresh = () => buttons.forEach((b) => b._show());
      const body = h('div', { class: 'pb-remap' }, h('p', null, 'Choose a control, then press the key you want. The arrow keys and Shift keys always work too.'), ACTIONS.map(([, label], i) => h('div', null, h('span', null, label), buttons[i])));
      const { modal, button } = os.dialogs;
      const answer = await modal({ title: 'Pinball Controls', owner: win, build: (dlg, done) => dlg.body.append(body, h('div', { class: 'button-row' }, button('OK', () => done('ok')), button('Cancel', () => done(null)), button('Defaults', () => done('reset')))) });
      if (answer === 'reset') settings.set('pinballKeys', {}); else if (answer === 'ok') settings.set('pinballKeys', draft);
      keys(); paintKeys();
    }
    win.setMenu(() => [
      { label: '&Game', items: [{ label: '&New Game', shortcut: 'F2', disabled: busy, action: newGame }, { label: paused ? '&Resume' : '&Pause', shortcut: 'P', disabled: game.state !== 'playing', action: () => (paused ? resume() : pause()) }, { sep: true }, { label: '&Clear High Scores...', disabled: !settings.get(t.scores).length, action: async () => { if (await os.dialogs.confirm({ title: t.name, owner: win, text: 'Clear every high score?' })) { settings.set(t.scores, []); paintBoard(); } } }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Options', items: [{ label: '&Sounds', checked: settings.get('pinballSound'), action: () => settings.set('pinballSound', !settings.get('pinballSound')) }, { label: '&Controls...', action: chooseKeys }, { sep: true }, { label: '&Full Screen Window', checked: win.maximized, disabled: os.wm.compact, action: () => win.toggleMaximize() }] },
      { label: '&Help', items: [{ label: '&How to play', icon: 'help', action: () => os.dialogs.alert({ title: t.name, owner: win, icon: t.icon, text: t.help }) }, { label: '&All shortcuts', action: () => launch('help') }] },
    ]);
    win.keys({ F2: newGame }); win.ownsShift = true; // Shift works the flippers, so five presses must not open StickyKeys
    const fit = () => { const st = getComputedStyle(stage); const w = stage.clientWidth - parseFloat(st.paddingLeft) * 2, hh = stage.clientHeight - parseFloat(st.paddingTop) * 2; if (w > 20 && hh > 20) { view.resize(w, hh); if (!running) still(); } };
    const ro = new ResizeObserver(fit); ro.observe(stage); s.add(() => ro.disconnect());
    s.on(window, 'resize', fit); // also catches zoom changes
    s.add(() => view.free());
    paintBoard(); paintKeys(); fit();
    coverUp(t.name, t.tagline, 'New game');
    win.debug = { game, view, get paused() { return paused; }, get running() { return !!running; } };
  },
});
