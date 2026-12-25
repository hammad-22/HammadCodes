import { register, launch } from '../core/registry.js';
import { h, reducedMotion } from '../core/util.js';
import { settings } from '../core/settings.js';
import { channel } from '../core/sound.js';
import { PinballGame, MISSIONS, rankScore } from '../core/pinball-game.js';
import { PinballView } from './pinball-draw.js';

const ACTIONS = [['left', 'Left flipper', 'KeyZ'], ['right', 'Right flipper', 'Slash'], ['plunger', 'Plunger', 'Space'], ['nudgeLeft', 'Nudge left', 'KeyX'], ['nudgeRight', 'Nudge right', 'Period'], ['nudgeUp', 'Nudge up', 'ArrowUp']];
const SPARE = { ArrowLeft: 'left', ShiftLeft: 'left', ArrowRight: 'right', ShiftRight: 'right', ArrowDown: 'plunger', Enter: 'plunger' };
const keyName = (c) => ({ Slash: '/', Period: '.', Comma: ',', Semicolon: ';', Quote: "'", Space: 'Space', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`' }[c] || c.replace(/^(Key|Digit)/, '').replace(/([a-z])([A-Z])/g, '$1 $2'));
const num = (n) => n.toLocaleString('en-US');

/** What each game event sounds like. */
function sounds(ch) {
  const last = {};
  const v = (x) => Math.min(1, x / 1100);
  const S = {
    flip: () => { ch.noise({ d: 0.035, v: 0.2, f: 900, q: 0.7 }); ch.tone({ f: 150, to: 70, d: 0.05, v: 0.2 }); },
    hit: (e) => { if (e.id === 'ball') ch.tone({ f: 2900, d: 0.05, v: 0.06 * v(e.v) + 0.01 }); else if (e.id === 'flipper') ch.noise({ d: 0.03, v: 0.13 * v(e.v), f: 700 }); else ch.noise({ d: 0.025, v: 0.17 * v(e.v), f: 1900, q: 2 }); },
    bumper: (e) => { ch.tone({ f: 330 + e.i * 90, to: 160, d: 0.11, v: 0.2, type: 'triangle' }); ch.bell(880 + e.i * 220, 0, 0.22, 0.09); },
    sling: () => { ch.tone({ f: 240, to: 90, d: 0.07, v: 0.22, type: 'triangle' }); ch.noise({ d: 0.03, v: 0.12, f: 1500 }); },
    spin: () => ch.noise({ d: 0.018, v: 0.12, f: 3600, q: 3 }),
    drop: () => { ch.noise({ d: 0.05, v: 0.25, f: 520, q: 0.8 }); ch.bell(659, 0, 0.25, 0.09); },
    filter: () => ch.bell(784, 0, 0.3, 0.1), lane: () => ch.bell(1047, 0, 0.35, 0.1), in: () => ch.bell(523, 0, 0.2, 0.06),
    orbit: () => [523, 659, 784].forEach((f, i) => ch.bell(f, i * 0.05, 0.3, 0.09)),
    ramp: (e) => [587, 740, 880, 1175].forEach((f, i) => ch.bell(f * 1.0595 ** Math.min(6, (e.combo - 1) * 2), i * 0.06, 0.35, 0.1)),
    rail: () => ch.noise({ d: 0.5, v: 0.07, f: 700, to: 2300, q: 2 }),
    launch: (e) => { ch.noise({ d: 0.22, v: 0.24, f: 400, to: 1700, q: 0.8 }); ch.tone({ f: 90 + e.power * 80, to: 340, d: 0.18, v: 0.15 }); },
    scoop: () => { ch.tone({ f: 220, to: 60, d: 0.3, v: 0.25 }); [440, 554, 659].forEach((f, i) => ch.bell(f, 0.12 + i * 0.09, 0.5, 0.1)); }, eject: () => ch.tone({ f: 120, to: 420, d: 0.12, v: 0.24, type: 'triangle' }), kickback: () => { ch.tone({ f: 80, to: 520, d: 0.22, v: 0.3, type: 'triangle' }); },
    good: () => [784, 988, 1175].forEach((f, i) => ch.bell(f, i * 0.07, 0.45, 0.1)), mission: () => [440, 440, 659].forEach((f, i) => ch.bell(f, i * 0.12, 0.4, 0.11)), progress: () => ch.bell(1319, 0.05, 0.2, 0.06),
    develop: () => { ch.noise({ d: 0.05, v: 0.3, f: 3200 }); [587, 740, 880, 1175, 1480].forEach((f, i) => ch.bell(f, 0.1 + i * 0.08, 0.7, 0.11)); }, roll: () => [392, 494, 587, 784, 988, 1175, 1568].forEach((f, i) => ch.bell(f, 0.5 + i * 0.1, 1, 0.12)),
    multiball: () => { for (let i = 0; i < 10; i++) ch.tone({ f: i % 2 ? 880 : 587, t: i * 0.09, d: 0.1, v: 0.12, type: 'square', cut: 1800 }); }, jackpot: () => [880, 1109, 1319, 1760, 1319, 1760].forEach((f, i) => ch.bell(f, i * 0.07, 0.5, 0.13)), extra: () => [659, 880, 1109, 1319, 1760].forEach((f, i) => ch.bell(f, i * 0.12, 0.8, 0.12)),
    save: () => [587, 880].forEach((f, i) => ch.bell(f, i * 0.12, 0.4, 0.1)), drain: (e) => { if (e.last) ch.tone({ f: 300, to: 60, d: 0.8, v: 0.18, type: 'triangle' }); }, bonus: () => { for (let i = 0; i < 12; i++) ch.bell(440 + i * 55, i * 0.09, 0.15, 0.06); }, over: () => [587, 494, 392, 294].forEach((f, i) => ch.bell(f, i * 0.22, 1.200, 0.11)),
    nudge: () => ch.noise({ d: 0.08, v: 0.25, f: 140, q: 0.6, type: 'lowpass' }), warn: () => ch.tone({ f: 190, d: 0.25, v: 0.16, type: 'square', cut: 800 }), tilt: () => ch.tone({ f: 170, to: 45, d: 1.200, v: 0.3, type: 'sawtooth', cut: 700 }), reset: () => ch.noise({ d: 0.07, v: 0.22, f: 420 }), fail: () => ch.tone({ f: 330, to: 220, d: 0.4, v: 0.1, type: 'triangle' }),
  };
  return (e, now) => { if (!S[e.type] || now - (last[e.type] ?? -1) < 0.028) return; last[e.type] = now; S[e.type](e); };
}

register({
  id: 'pinball', name: 'Darkroom Pinball', icon: 'pinball', category: 'Games', width: 640, height: 700, minWidth: 300, minHeight: 380, single: true, keywords: 'game arcade film ball',
  open(win, args, os) {
    const s = win.scope;
    const game = new PinballGame({ seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0 });
    const canvas = h('canvas', { class: 'pb-canvas', role: 'img', 'aria-label': 'Pinball table' });
    const view = new PinballView(canvas);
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
    const panel = h('div', { class: 'pb-panel' }, h('div', { class: 'pb-top' }, cScore, h('div', { class: 'pb-trio' }, cBall, cBonus, cRank)), message, shot, h('div', { class: 'pb-buttons' }, newBtn, pauseBtn), h('section', { class: 'pb-scores' }, h('h2', null, 'High scores'), board), help);
    const title = h('h2'), sub = h('p'), go = h('button', { type: 'button', class: 'btn primary', 'data-autofocus': '' });
    const cover = h('div', { class: 'pb-cover' }, title, sub, go);
    const nudgeL = h('button', { type: 'button', class: 'pb-nudge left', 'aria-label': 'Nudge left', tabIndex: -1 }, '‹'), nudgeR = h('button', { type: 'button', class: 'pb-nudge right', 'aria-label': 'Nudge right', tabIndex: -1 }, '›');
    const stage = h('div', { class: 'pb-stage', tabIndex: 0, role: 'application', 'aria-label': 'Darkroom Pinball table. Z and slash work the flippers, Space pulls the plunger, P pauses.' }, h('div', { class: 'pb-table' }, canvas, nudgeL, nudgeR), cover);
    win.body.classList.add('pb');
    win.body.append(stage, panel);
    const put = (el, t) => { if (el.textContent !== t) el.textContent = t; };
    function paintPanel() {
      put(score, num(game.score)); put(ball, game.state === 'playing' ? `${game.ball} of 3` : '-'); put(bonus, `${num(game.bonus)} x${game.mult}`); put(rank, game.rankName);
      const m = game.mission;
      put(shot, m ? `Shot ${m.i + 1}A, ${m.name}: ${MISSIONS[m.i].goal}. ${m.left} to go, ${Math.ceil(game.missionLeft)}s` : game.state !== 'playing' ? 'Six shots make a roll of film.' : game.multiball ? 'Multiball: ramps score jackpots.' : game.waiting ? '' : `Shoot the enlarger to start ${MISSIONS[game.nextMission].name}.`);
      pauseBtn.disabled = game.state !== 'playing'; put(pauseBtn, paused ? 'Resume' : 'Pause');
    }
    const paintBoard = () => { const l = settings.get('pinballScores'); board.replaceChildren(...(l.length ? l.slice(0, 8).map((r) => h('li', null, h('span', null, r.name), h('b', null, num(r.score)))) : [h('li', { class: 'none' }, 'No scores yet')])); };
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
      else if (e.type === 'develop' || e.type === 'roll') view.burst(196, 580, '#ffb45a', 50); else if (e.type === 'jackpot' || e.type === 'multiball') { view.burst(102, 440, '#ff6a8a', 30); view.burst(290, 440, '#6ac4ff', 30); } else if (e.type === 'drop') view.burst(196, 396, '#ffd7a0', 8); else if (e.type === 'over') over();
    }
    function newGame() {
      if (busy) return;
      ch ||= channel(s, 0.9); sound ||= ch && sounds(ch);
      release(); messages = []; messageUntil = 0; put(message, '');
      paused = false; cover.hidden = true; view.calm = reducedMotion();
      game.start(); run(); stage.focus({ preventScroll: true });
    }
    function pause() { if (game.state !== 'playing' || paused) return; paused = true; running?.(); release(); coverUp('Paused', 'The ball will wait for you.', 'Resume'); still(); }
    function resume() { if (!paused || win.minimized) return; paused = false; cover.hidden = true; run(); stage.focus({ preventScroll: true }); }
    go.addEventListener('click', () => (paused ? resume() : newGame()));
    async function over() {
      const final = game.score, { place } = rankScore(settings.get('pinballScores'), '', final);
      busy = true;
      s.timeout(async () => {
        running?.(); release();
        if (place >= 0) {
          const name = await os.dialogs.prompt({ title: 'High score', owner: win, icon: 'star', text: `${num(final)} points puts you at number ${place + 1}.\nType your name.`, value: 'Anonymous' });
          if (name !== null) settings.set('pinballScores', rankScore(settings.get('pinballScores'), name, final).list);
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
      { label: '&Game', items: [{ label: '&New Game', shortcut: 'F2', disabled: busy, action: newGame }, { label: paused ? '&Resume' : '&Pause', shortcut: 'P', disabled: game.state !== 'playing', action: () => (paused ? resume() : pause()) }, { sep: true }, { label: '&Clear High Scores...', disabled: !settings.get('pinballScores').length, action: async () => { if (await os.dialogs.confirm({ title: 'Darkroom Pinball', owner: win, text: 'Clear every high score?' })) { settings.set('pinballScores', []); paintBoard(); } } }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Options', items: [{ label: '&Sounds', checked: settings.get('pinballSound'), action: () => settings.set('pinballSound', !settings.get('pinballSound')) }, { label: '&Controls...', action: chooseKeys }, { sep: true }, { label: '&Full Screen Window', checked: win.maximized, disabled: os.wm.compact, action: () => win.toggleMaximize() }] },
      { label: '&Help', items: [{ label: '&How to play', icon: 'help', action: () => os.dialogs.alert({ title: 'Darkroom Pinball', owner: win, icon: 'pinball', text: 'Load the camera, then develop six shots to finish a roll of film.\n\nThe enlarger, the green arrow on the right, starts a shot. The table then blinks what to hit.\nKnock down F, I, L and M to light a double exposure. Capture two at the enlarger for three-ball multiball, where ramps score jackpots.\nLight I, S and O to raise the end-of-ball bonus.\nHit C, M and Y to reload the fixer, which saves balls on the left side.\n\nOn a phone, tap the left or right half of the table for the flippers. Hold and release the right half to launch.' }) }, { label: '&All shortcuts', action: () => launch('help') }] },
    ]);
    win.keys({ F2: newGame });
    const fit = () => { const st = getComputedStyle(stage); const w = stage.clientWidth - parseFloat(st.paddingLeft) * 2, hh = stage.clientHeight - parseFloat(st.paddingTop) * 2; if (w > 20 && hh > 20) { view.resize(w, hh); if (!running) still(); } };
    const ro = new ResizeObserver(fit); ro.observe(stage); s.add(() => ro.disconnect());
    s.on(window, 'resize', fit); // also catches zoom changes
    s.add(() => { view.field = view.rails = null; canvas.width = 1; });
    paintBoard(); paintKeys(); fit();
    coverUp('Darkroom Pinball', 'Six shots. One roll of film. Keep the ball out of the drain.', 'New game');
    win.debug = { game, view, get paused() { return paused; }, get running() { return !!running; } };
  },
});
