// Backgammon, against the computer. The person plays white, toward the lower right.
import { register, launch } from '../core/registry.js';
import { h, svg, reducedMotion } from '../core/util.js';
import { settings } from '../core/settings.js';
import { play } from '../core/sound.js';
import { Backgammon, LEVELS, pips } from '../core/backgammon.js';
import { started, ended, statistics } from './game-options.js';

const cap = (t) => t[0].toUpperCase() + t.slice(1), W = 566, H = 420, R = 16, TIP = 158;
/** Middle of a point as the person counts them: 1 to 24, 25 the bar, 0 the tray. */
const px = (p) => (p === 25 || p === -25 ? 256 : p === 0 || p === -26 ? 534 : p < 7 ? 510 - 36 * p : p < 13 ? 470 - 36 * p : p < 19 ? 36 * p - 430 : 36 * p - 390);
const top = (p) => p > 12;
const DOTS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };
const name = (p) => (p === 25 ? 'the bar' : p === 0 ? 'the tray' : `point ${p}`);
const picture = () => `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><rect width="${W}" height="${H}" rx="6" fill="#5b3216"/><rect x="5" y="5" width="${W - 10}" height="${H - 10}" rx="4" fill="none" stroke="#a06b3a" stroke-width="2"/>
<g fill="#e9d8b4"><rect x="20" y="14" width="216" height="${H - 28}"/><rect x="276" y="14" width="216" height="${H - 28}"/></g><g fill="#3d200d"><rect x="510" y="14" width="48" height="176"/><rect x="510" y="${H - 190}" width="48" height="176"/></g>
${Array.from({ length: 24 }, (_, i) => { const p = i + 1, x = px(p), y = top(p) ? 14 : H - 14, t = top(p) ? y + TIP : y - TIP; return `<path class="bg-point" data-p="${p}" d="M${x - 17} ${y}h34L${x} ${t}z" fill="${p % 2 ? '#a63a26' : '#2f5d50'}"/><text x="${x}" y="${top(p) ? 11 : H - 3.500}" class="bg-num">${p}</text>`; }).join('')}
<rect class="bg-tray" x="512" y="${H - 188}" width="44" height="172" fill="none"/><g class="bg-men"></g><g class="bg-dice"></g></svg>`;

register({
  id: 'backgammon', name: 'Backgammon', icon: 'backgammon', category: 'Games', width: 640, height: 560, minWidth: 320, minHeight: 330, keywords: 'game board dice internet',
  open(win, args, os) {
    const s = win.scope, status = h('div', { class: 'statusbar', role: 'status' }, h('span'), h('span')), art = svg(picture());
    const table = h('div', { class: 'bg-table', tabIndex: 0, role: 'application', 'data-autofocus': '', 'aria-label': 'Backgammon board. Left and right arrows go through the places you can choose, Space or Enter chooses, Escape lets go.' }, art);
    const men = art.querySelector('.bg-men'), dice = art.querySelector('.bg-dice'), points = [...art.querySelectorAll('.bg-point')], tray = art.querySelector('.bg-tray');
    const NS = 'http://www.w3.org/2000/svg', el = (tag, o) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(o)) e.setAttribute(k, v); return e; };
    let game = null, held = 0, spots = new Map(), cursor = -1, beat = null, pieces = [], drag = null;
    const say = (t) => { if (status.firstChild.textContent !== t) status.firstChild.textContent = t; };
    const after = (ms, fn) => { beat?.dispose(); beat = s.child('beat'); beat.timeout(() => { beat = null; fn(); }, reducedMotion() ? Math.min(ms, 300) : ms); };
    const mine = () => !!game && !game.over && game.turn === 0 && !beat;
    const starts = () => [...new Set(game.legal().map((m) => m.from))];
    const choices = () => (!mine() ? [] : held ? [...spots.keys()] : starts());

    function fresh() { beat?.dispose(); beat = null; game = new Backgammon(); held = 0; cursor = -1; pieces = []; men.replaceChildren(); started('backgammon'); play('dice'); draw(); opening(); }
    const opening = () => { const [a, b] = game.dice; say(game.turn ? `You rolled ${a}, red rolled ${b}. Red goes first.` : `You rolled ${a}, red rolled ${b}. You go first.`); os.announce(status.firstChild.textContent); if (game.turn) after(1500, red); else step(true); };

    /** Checkers keep their element when they stay put, so only the moved ones slide. */
    function place() {
      const want = [];
      game.board.forEach((b, side) => b.forEach((n, p) => { for (let i = 0; i < n; i++) want.push({ side, at: side ? 25 - p : p, p, i, n }); }));
      const free = new Set(pieces), missing = [];
      for (const w of want) { const e = [...free].find((x) => x.side === w.side && x.p === w.p); if (e) { free.delete(e); Object.assign(e, w); } else missing.push(w); }
      for (const w of missing) {
        let e = [...free].find((x) => x.side === w.side);
        if (e) { free.delete(e); men.append(e.el); } else { e = { el: el('g', { class: `bg-man ${w.side ? 'red' : 'white'}` }) }; e.el.append(el('circle', { r: R }), el('circle', { r: R - 5, class: 'ring' }), el('text', { y: 4.500, class: 'bg-count' })); men.append(e.el); pieces.push(e); }
        Object.assign(e, w);
      }
      for (const e of pieces) {
        const off = e.p === 0, bar = e.p === 25, up = off || bar ? e.side === 1 : top(e.at), gap = off ? 10.500 : Math.min(2 * R, (TIP - R) / Math.max(1, e.n - 1)), from = bar ? 26 + R : 15 + (off ? 8 : R), y = from + e.i * gap;
        e.el.style.transform = `translate(${off ? px(0) : bar ? px(25) : px(e.at)}px, ${up ? y : H - y}px)${off ? ' scale(1.2, .3)' : ''}`;
        e.el.lastChild.textContent = !off && e.i === e.n - 1 && e.n > 5 ? e.n : '';
        e.el.classList.toggle('held', !e.side && held === e.p && e.i === e.n - 1);
      }
      for (const p of [...pieces].sort((a, b) => a.i - b.i)) if (p.p === 25 || p.n > 5) men.append(p.el);
    }
    function draw() {
      place();
      const can = choices(), hint = settings.get('backgammonHints');
      for (const e of points) { const p = +e.dataset.p; e.classList.toggle('can', hint && can.includes(p)); e.classList.toggle('cursor', p === cursor && document.activeElement === table); }
      tray.classList.toggle('can', !!held && spots.has(0)); tray.classList.toggle('cursor', cursor === 0 && !!held && document.activeElement === table);
      men.classList.toggle('bar-cursor', cursor === 25 && !held);
      const left = [...game.left], show = game.dice[0] === game.dice[1] ? Array(4).fill(game.dice[0]) : game.dice;
      dice.replaceChildren(...show.map((n, i) => {
        const k = left.indexOf(n), used = k < 0; if (!used) left.splice(k, 1);
        const g = el('g', { class: `bg-die ${game.turn ? 'red' : 'white'}${used ? ' used' : ''}`, transform: `translate(${(game.turn ? 128 : 384) + (i - (show.length - 1) / 2) * 42} ${H / 2})` });
        g.append(el('rect', { x: -15, y: -15, width: 30, height: 30, rx: 6 }), ...DOTS[n].map(([x, y]) => el('circle', { cx: x * 8, cy: y * 8, r: 3 }))); return g;
      }));
      status.lastChild.textContent = `Pips: you ${pips(game.board[0])}, red ${pips(game.board[1])}`;
    }
    /** Goes on after a move, a roll or a change of side. */
    function step(quiet = false) {
      held = 0; spots = new Map();
      if (game.over) { finish(); return; }
      if (game.turn) { draw(); after(900, red); return; }
      const list = starts();
      if (!list.length) {
        const none = !game.past.length; draw(); if (none) { say(`You rolled ${game.dice.join(' and ')}, but you cannot move.`); os.announce(status.firstChild.textContent); }
        after(none ? 1700 : 700, () => { game.pass(); play('dice'); step(); }); return;
      }
      if (!list.includes(cursor)) cursor = list[0];
      draw(); if (!quiet) say(game.board[0][25] ? `You have ${game.left.join(' and ')}. Bring your checker in from the bar.` : `Your turn: ${game.left.join(' and ')}.`);
      if (!game.past.length) os.announce(`You rolled ${game.dice.join(' and ')}.`);
    }
    function red() {
      if (game.over || !game.turn) { step(); return; }
      const moves = game.choose(settings.get('backgammonLevel')); draw();
      if (!moves.length) { say(`Red rolled ${game.dice.join(' and ')} and cannot move.`); os.announce(status.firstChild.textContent); after(1500, () => { game.pass(); play('dice'); step(); }); return; }
      say(`Red rolled ${game.dice.join(' and ')}.`); os.announce(`Red rolled ${game.dice.join(' and ')}. ${moves.map((m) => `${name(m.from === 25 ? 25 : 25 - m.from)} to ${name(m.to && 25 - m.to)}`).join(', ')}.`);
      const next = () => { const m = moves.shift(); if (!m) { if (game.over) step(); else after(500, () => { game.pass(); play('dice'); step(); }); return; } const got = game.step(m); play(got?.hit ? 'knock' : 'click'); draw(); after(520, next); };
      after(700, next);
    }
    function go(to) {
      const path = spots.get(to); if (!path) return false; let hit = false;
      for (const m of path) hit = game.step(m)?.hit || hit;
      play(hit ? 'knock' : 'click'); os.announce(`Moved to ${name(to)}${hit ? ' and hit a red checker' : ''}.`); cursor = to; step(); return true;
    }
    function hold(p) { held = p; spots = game.reach(p); cursor = [...spots.keys()][0] ?? -1; draw(); say(`Choose where to move it: ${[...spots.keys()].map(name).join(', ')}.`); }
    const drop = () => { const was = held; held = 0; spots = new Map(); cursor = was || cursor; draw(); };
    function touch(p) {
      if (!mine()) return;
      if (held && p === held) { drop(); return; }
      if (held && go(p)) return;
      if (starts().includes(p)) { hold(p); return; }
      if (held) drop();
      play('ding'); say(game.board[0][25] ? 'Bring your checker in from the bar first.' : game.board[0][p] ? 'That checker cannot move with these dice.' : 'You cannot move there.');
    }
    const undo = () => { if (!mine() || !game.past.length) return; game.back(); step(); };
    async function finish() {
      draw(); const won = game.winner === 0, stake = ['', '', ' It was a gammon, which counts double.', ' It was a backgammon, which counts three times.'][game.stake] || '';
      ended('backgammon', won); play(won ? 'win' : 'notify'); say(won ? 'You win.' : 'Red wins.'); const g = game;
      if (await os.dialogs.confirm({ title: 'Backgammon', owner: win, icon: 'info', text: `${won ? 'You win!' : 'Red wins.'}${stake}\n\nDo you want to play again?` }) && !win.closed && g === game) fresh();
    }
    /** The place under the mouse, or -1. */
    function under(e) {
      const b = art.getScreenCTM(); if (!b) return -1; const at = new DOMPoint(e.clientX, e.clientY).matrixTransform(b.inverse()), { x, y } = at;
      if (x < 0 || y < 0 || x > W || y > H) return -1;
      if (x > 500) return y > H / 2 ? 0 : -1; if (x > 236 && x < 276) return 25;
      const col = x < 236 ? Math.floor((x - 20) / 36) : Math.floor((x - 276) / 36) + 6; if (col < 0 || col > 11) return -1;
      return y < H / 2 ? 13 + col : 12 - col;
    }
    s.on(table, 'pointerdown', (e) => {
      if (e.button) return; const p = under(e); if (p < 0) return; e.preventDefault(); table.focus({ preventScroll: true });
      const lift = mine() && !(held && spots.has(p)) && held !== p && starts().includes(p); touch(p);
      if (lift) { drag = { x: e.clientX, y: e.clientY, man: pieces.find((m) => !m.side && m.p === p && m.i === m.n - 1), on: false, id: e.pointerId }; try { table.setPointerCapture(e.pointerId); } catch { /* the pointer is already up */ } }
    });
    s.on(table, 'pointermove', (e) => {
      if (!drag || drag.id !== e.pointerId) return; if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      drag.on = true; const m = art.getScreenCTM(); if (!m) return; const at = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); men.append(drag.man.el); drag.man.el.classList.add('drag'); drag.man.el.style.transform = `translate(${at.x}px, ${at.y}px)`;
    });
    const end = (e, ok) => { if (!drag || drag.id !== e.pointerId) return; const d = drag; drag = null; if (!d.on) return; d.man.el.classList.remove('drag'); if (!ok || !go(under(e))) drop(); };
    s.on(table, 'pointerup', (e) => end(e, true)); s.on(table, 'pointercancel', (e) => end(e, false));
    s.on(table, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; const l = choices().sort((a, b) => b - a), k = l.indexOf(cursor), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (d) { e.preventDefault(); if (l.length) { cursor = l[(k + d + l.length) % l.length]; draw(); os.announce(`${cap(name(cursor))}${held ? '' : `, ${game.board[0][cursor]} of yours`}`); } }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (l.includes(cursor)) touch(cursor); } else if (e.key === 'Escape' && held) { e.preventDefault(); e.stopPropagation(); drop(); }
    });
    for (const t of ['focus', 'blur']) s.on(table, t, () => draw());
    win.setMenu(() => [
      { label: '&Game', items: [{ label: '&New Game', shortcut: 'F2', action: fresh }, { label: '&Undo', shortcut: 'Ctrl+Z', disabled: !mine() || !game.past.length, action: undo }, { sep: true }, ...LEVELS.map((k) => ({ label: `&${cap(k)}`, radio: settings.get('backgammonLevel') === k, action: () => settings.set('backgammonLevel', k) })), { sep: true }, { label: '&Show legal moves', checked: settings.get('backgammonHints'), action: () => { settings.set('backgammonHints', !settings.get('backgammonHints')); draw(); } }, { label: 'S&tatistics...', action: () => statistics(os, win, 'backgammon', 'Backgammon', () => !game.over) }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Help', items: [{ label: '&How to play', icon: 'help', action: () => os.dialogs.alert({ title: 'Backgammon', owner: win, text: 'You are white. Move your checkers from the high points to the low ones, into your home at the lower right, and then off the board. The first side with all fifteen off wins.\n\nEach die moves one checker that many points. The same number twice gives four moves. Drag a checker, or click it and then a lit point.\n\nYou cannot land on a point with two or more red checkers. Land on one alone and it goes to the bar, and has to come in from the far end before red moves anything else. The same goes for yours.\n\nWhen all your checkers are home you may take them off.' }) }, { label: '&All shortcuts', action: () => launch('help', { topic: 'keys' }) }] },
    ]);
    win.keys({ F2: fresh, 'Mod+Z': undo }); win.body.append(table, status); fresh();
    win.debug = { get game() { return game; }, set game(g) { beat?.dispose(); beat = null; game = g; }, step, get waiting() { return !!beat; } };
  },
});
