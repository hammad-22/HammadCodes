// Type Case: in the spirit of Taipei. Take the printing blocks off the stack two
// by two. The rules are in js/core/case-game.js.
import { h } from '../core/util.js';
import { settings } from '../core/settings.js';
import { channel } from '../core/sound.js';
import { wonTune } from './level-game.js';
import { CaseGame, LAYOUTS, matches } from '../core/case-game.js';

const W = 60, H = 80, DX = 5, DY = 7, NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const INKS = [['cyan', '#0a86b8'], ['magenta', '#c21f74'], ['yellow', '#d9a400'], ['black', '#22262c']], TOOLS = ['roller', 'loupe', 'mallet', 'composing stick'], WAYS = ['north', 'east', 'south', 'west'], SIGNS = [['ampersand', '&amp;', '#b3261e'], ['pilcrow', '¶', '#23723a'], ['section sign', '§', '#1f4fa8']];
const nameOf = (f) => ({ d: () => `${NUM[f[1]]} of dots`, r: () => `${NUM[f[1]]} of rules`, f: () => `figure ${NUM[f[1]]}`, a: () => `${WAYS[f[1] - 1]} arrow`, o: () => SIGNS[f[1] - 1][0], t: () => `tool, ${TOOLS[f[1]]}`, i: () => `ink, ${INKS[f[1]][0]}` })[f[0]]();
const SPOTS = [[], [[1, 1]], [[1, 0], [1, 2]], [[0, 0], [1, 1], [2, 2]], [[0, 0], [2, 0], [0, 2], [2, 2]], [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]], [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [2, 2]], [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]], [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]]];
const text = (t, y, size, fill, more = '') => `<text x="30" y="${y}" text-anchor="middle" font-size="${size}" font-weight="700" fill="${fill}" font-family="Georgia, 'Times New Roman', serif" ${more}>${t}</text>`;
const ART = [
  '<rect x="12" y="24" width="36" height="17" rx="4" fill="#c21f74" stroke="#22262c" stroke-width="2.500"/><path d="M48 32h5v13H30v7" fill="none" stroke="#22262c" stroke-width="3"/><rect x="25" y="51" width="10" height="17" rx="3" fill="#b97a3c" stroke="#22262c" stroke-width="2.500"/>',
  '<circle cx="28" cy="35" r="14" fill="#cfeaf7" stroke="#22262c" stroke-width="4"/><path d="M20 33a9 9 0 0 1 8-7" fill="none" stroke="#fff" stroke-width="3"/><path d="M38 46l10 17" stroke="#b97a3c" stroke-width="7" stroke-linecap="round"/>',
  '<path d="M30 42v26" stroke="#b97a3c" stroke-width="7" stroke-linecap="round"/><rect x="12" y="23" width="36" height="20" rx="4" fill="#d9a400" stroke="#22262c" stroke-width="2.500"/>',
  '<path d="M9 62V28h7v26h35v8z" fill="#9aa5b3" stroke="#22262c" stroke-width="2.500" stroke-linejoin="round"/><path d="M20 36h6v16h-6zM28 36h6v16h-6zM36 36h6v16h-6z" fill="#5a6470" stroke="#22262c" stroke-width="1.500"/>',
];
function picture(f) {
  const n = +f[1];
  if (f[0] === 'd') return SPOTS[n].map(([x, y], i) => `<circle cx="${n === 1 ? 30 : 14 + x * 16}" cy="${n === 1 ? 40 : 18 + y * 22}" r="${n === 1 ? 17 : 7}" fill="${['#0a86b8', '#c21f74', '#22262c'][(n === 1 ? 0 : i + n) % 3]}"/>`).join('') + (n === 1 ? '<circle cx="30" cy="40" r="10" fill="#fbf5e3"/><circle cx="30" cy="40" r="6" fill="#c21f74"/>' : '');
  if (f[0] === 'r') { const rows = n < 4 ? [n] : n < 7 ? [Math.ceil(n / 2), Math.floor(n / 2)] : n === 7 ? [3, 1, 3] : n === 8 ? [3, 2, 3] : [3, 3, 3], tall = [0, 52, 26, 17][rows.length]; return rows.map((k, r) => Array.from({ length: k }, (_, c) => `<rect x="${30 + (c - (k - 1) / 2) * 15 - 4}" y="${14 + r * (tall + (rows.length > 1 ? (52 - tall * rows.length + 2) / (rows.length - 1) - 1 : 0))}" width="8" height="${tall - 2}" rx="2" fill="${(r + c + n) % 3 ? '#23723a' : '#b3261e'}"/>`).join('')).join(''); }
  if (f[0] === 'f') return text(n, 52, 50, '#22262c') + `<path d="M12 63h36" stroke="#b3261e" stroke-width="3"/>`;
  if (f[0] === 'a') return `<g transform="rotate(${(n - 1) * 90} 30 46)"><path d="M30 26l15 18H36v20H24V44H15z" fill="#22262c"/></g>` + text(WAYS[n - 1][0].toUpperCase(), 19, 15, '#b3261e', 'dx="-19"');
  if (f[0] === 'o') return text(SIGNS[n - 1][1], 58, 54, SIGNS[n - 1][2]);
  if (f[0] === 't') return ART[n];
  return `<path d="M30 14c11 16 17 23 17 32a17 17 0 0 1-34 0c0-9 6-16 17-32z" fill="${INKS[n][1]}" stroke="#22262c" stroke-width="2"/><path d="M21 46a9 9 0 0 0 7 10" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>`;
}
const paper = (f) => (f[0] === 't' ? '#dcebf8' : f[0] === 'i' ? '#fbe1d6' : '#fbf5e3');
const PROOFS = ['Measure the line before you set it.', 'Read it once more, backwards.', 'White space is part of the page.', 'A clean roller makes a clean print.', 'Wrong letters look right until they are printed.', 'Ink less. Press evenly.', 'Put every letter back in its own drawer.', 'The first proof is for finding mistakes.', 'Good type is not noticed. Good words are.', 'Let it dry before you touch it.'];
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

export const app = {
  open(win, args, os) {
    const s = win.scope, game = new CaseGame(); let ch = null, picked = null, at = null, time = 0, moving = false, tip = 0, helped = false, hints = [];
    const board = h('div', { class: 'case-board', role: 'group' }), title = h('strong'), words = h('p'), row = h('div', { class: 'button-row' }), note = h('div', { class: 'ink-note', hidden: true }, title, words, row), stage = h('div', { class: 'ink-stage case-stage' }, board, note);
    const cells = Object.fromEntries(['Blocks', 'Pairs', 'Time', 'Best'].map((n) => [n, h('b')])); win.body.append(h('div', { class: 'tilt' }, h('div', { class: 'tilt-bar' }, Object.entries(cells).map(([n, el]) => h('span', null, `${n}: `, el))), stage));
    const tone = (o) => { if (settings.get('caseSound')) (ch ||= channel(s, 0.6)).tone(o); }, clack = (f, t = 0) => { tone({ f, to: f * 0.7, t, d: 0.05, v: 0.12, type: 'square' }); }, el = (t) => board.querySelector(`[data-id="${t.id}"]`), put = (e, t) => { if (e.textContent !== String(t)) e.textContent = t; };

    // ---- The picture ----
    function draw(focus) {
      const live = game.tiles.filter((t) => !t.gone), free = new Set(game.free()), all = game.tiles, top = Math.max(...all.map((t) => t.z)), X = (t) => t.x / 2 * W - t.z * DX + top * DX + 3, Y = (t) => t.y / 2 * H - t.z * DY + top * DY + 3, wide = Math.max(...all.map(X)) + W + DX + 3, high = Math.max(...all.map(Y)) + H + DY + 3, mine = focus || board.contains(document.activeElement);
      if (!at || at.gone || !free.has(at)) at = nearest(at, [...free]) || null; if (picked?.gone) picked = null;
      board.innerHTML = `<svg viewBox="0 0 ${wide} ${high}" preserveAspectRatio="xMidYMid meet" focusable="false">${live.map((t) => { const open = free.has(t), on = t === picked; return `<g class="case-block${open ? '' : ' shut'}${on ? ' on' : ''}" transform="translate(${X(t)} ${Y(t)})" data-id="${t.id}" ${open ? `role="button" tabindex="${t === at ? 0 : -1}" aria-pressed="${on}" aria-label="${nameOf(t.face)}, ${place(t)}"` : 'aria-hidden="true"'}><path d="M4 0H${W - 4}q4 0 4 4l${DX} ${DY}V${H + DY - 4}q0 4-4 4H${DX + 4}l-${DX + 1}-${DY + 1}z" fill="#9a6a35" stroke="#4d3216" stroke-width="1.500"/><path d="M${W} ${H}l${DX - 1} ${DY - 1}" stroke="#4d3216" stroke-width="1.200"/><rect class="face" width="${W}" height="${H}" rx="5" fill="${on ? '#ffd968' : paper(t.face)}" stroke="#4d3216" stroke-width="1.500"/>${picture(t.face)}${open ? '' : `<rect class="veil" width="${W}" height="${H}" rx="5"/>`}<rect class="edge" x="2" y="2" width="${W - 4}" height="${H - 4}" rx="4"/></g>`; }).join('')}</svg>`;
      board.classList.toggle('dim', settings.get('caseDim')); board.setAttribute('aria-label', `Type Case, ${LAYOUTS[game.layout][0]}. ${live.length} blocks, ${free.size} of them free. Arrow keys move, Enter picks a block.`); if (mine && at) el(at)?.focus({ preventScroll: true }); bar();
    }
    const place = (t) => `row ${Math.floor(t.y / 2) + 1}, column ${Math.floor(t.x / 2) + 1}${t.z ? `, layer ${t.z + 1}` : ''}`, nearest = (from, list) => (from ? list.reduce((a, b) => (!a || Math.hypot(b.x - from.x, b.y - from.y) < Math.hypot(a.x - from.x, a.y - from.y) ? b : a), null) : list[0]);
    function bar() { put(cells.Blocks, game.left); put(cells.Pairs, game.pairs().length); put(cells.Time, clock(time)); const b = settings.get('caseBest')[game.layout]; put(cells.Best, b ? clock(b) : '-'); }

    // ---- Playing ----
    function start(layout = settings.get('caseLayout'), same) { if (same) game.again(); else { settings.set('caseLayout', layout); game.start(layout); } picked = at = null; time = 0; moving = helped = false; hints = []; note.hidden = true; board.inert = false; win.setTitle(`Type Case - ${LAYOUTS[game.layout][0]}`); draw(true); for (const [i, f] of [300, 380, 340].entries()) clack(f, i * 0.06); }
    function say(head, body, ...buttons) { title.textContent = head; words.textContent = body; row.replaceChildren(...buttons.map(([label, fn, off]) => h('button', { type: 'button', class: 'btn', disabled: !!off, onclick: fn }, label))); note.hidden = false; board.inert = true; os.announce(`${head}. ${body}`); if (os.wm.active === win) row.querySelector('button:enabled').focus(); }
    function resume(fn) { note.hidden = true; board.inert = false; const did = fn(); picked = null; hints = []; draw(true); return did; }
    function pick(t) {
      if (!t || t.gone || !note.hidden) return; at = t; moving = true;
      if (!game.isFree(t)) { clack(110); os.announce('That block is not free.'); return; }
      if (picked === t) { picked = null; clack(260); draw(true); return; }
      if (!picked || !matches(picked.face, t.face)) { const other = !!picked; picked = t; clack(420); draw(true); if (other) os.announce(`${nameOf(t.face)} is picked instead.`); return; }
      const a = picked, ghosts = [el(a), el(t)].map((e) => e.cloneNode(true)); game.take(a, t); picked = null; hints = []; clack(520); clack(700, 0.05); draw(true); fly(ghosts); os.announce(`${nameOf(a.face)} taken. ${game.left} blocks left.`); after();
    }
    /** The two blocks rise and fade. Nothing waits for them. */
    function fly(ghosts) { if (matchMedia('(prefers-reduced-motion: reduce)').matches || !os.wm.motion) return; const svg = board.firstChild; for (const g of ghosts) { g.classList.add('gone'); for (const k of ['role', 'tabindex', 'data-id', 'aria-label', 'aria-pressed']) g.removeAttribute(k); g.setAttribute('aria-hidden', 'true'); svg.append(g); s.timeout(() => g.remove(), 260); } }
    function after() {
      if (game.state === 'won') {
        moving = false; const best = settings.get('caseBest'), secs = Math.max(1, Math.round(time)), clean = !helped && !game.shuffles, record = clean && !(best[game.layout] <= secs); if (record) settings.set('caseBest', { ...best, [game.layout]: secs }); bar(); wonTune(tone);
        say('The case is empty', `Your proof reads: "${PROOFS[Math.floor(Math.random() * PROOFS.length)]}" Time ${clock(secs)}.${record ? ' That is a new best.' : clean ? '' : ' Hints and shuffles do not count for the best time.'}`, ['New Game', () => start()], ['Same Deal', () => start(null, true)]);
      } else if (game.state === 'stuck') say('No more pairs', `${game.left} blocks are left, and no two free ones match.`, ['Undo', () => resume(() => game.undo())], ['Shuffle', shuffle], ['New Game', () => start()]);
    }
    function shuffle() { if (resume(() => game.shuffle())) { helped = true; for (let i = 0; i < 5; i++) clack(280 + i * 40, i * 0.05); os.announce('The blocks that are left were shuffled.'); } else { os.announce('These blocks cannot be shuffled into pairs.'); say('Shuffling does not help here', 'The last blocks lie on top of each other. Undo a few steps and try another way.', ['Undo', () => resume(() => game.undo())], ['New Game', () => start()]); } }
    function undo() { if (!game.history.length) return; const did = resume(() => game.undo()); clack(300); if (did.length === 2) { at = did[0]; draw(true); } os.announce('One step back.'); }
    function hint() { if (game.state !== 'play' || !note.hidden) return; helped = true; if (!hints.length) hints = game.pairs(); const [a, b] = hints.shift(); for (const e of board.querySelectorAll('.tip')) e.classList.remove('tip'); for (const t of [a, b]) el(t)?.classList.add('tip'); const mine = ++tip; s.timeout(() => { if (mine === tip) for (const e of board.querySelectorAll('.tip')) e.classList.remove('tip'); }, 2200); clack(880); os.announce(`${nameOf(a.face)}, ${place(a)}, goes with ${nameOf(b.face)}, ${place(b)}.`); }

    s.on(board, 'click', (e) => { const g = e.target.closest?.('[data-id]'); if (g) pick(game.tiles[+g.dataset.id]); });
    s.on(board, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) pick(at); return; } if (e.key === 'Escape' && picked) { e.preventDefault(); e.stopPropagation(); picked = null; draw(true); return; }
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || !at) return; e.preventDefault();
      const far = (t) => { const along = (t.x - at.x) * d[0] + (t.y - at.y) * d[1], aside = Math.abs((t.x - at.x) * d[1]) + Math.abs((t.y - at.y) * d[0]); return along > 0 ? along + aside * 5 : Infinity; }, to = game.free().filter((t) => t !== at && far(t) < Infinity).sort((a, b) => far(a) - far(b))[0]; if (!to) return; el(at)?.setAttribute('tabindex', '-1'); at = to; el(at).setAttribute('tabindex', '0'); el(at).focus({ preventScroll: true });
    });
    s.interval(() => { if (moving && note.hidden && !document.hidden && !win.minimized && os.wm.active === win) { time += 0.25; put(cells.Time, clock(time)); } }, 250);

    const help = () => os.dialogs.alert({ title: 'How to play Type Case', owner: win, text: 'Take the printing blocks off the stack in pairs until none are left.\n\nTwo blocks go together when they show the same thing. The four blue tools all go with each other, and so do the four inks on pink. A block is free when nothing lies on it and its left or its right side is open.\n\nEvery deal can be finished. If you get stuck, take steps back with Undo, or shuffle what is left. Hints and shuffles are allowed, but then the time does not count as a best time.\n\nKeyboard: arrow keys move between free blocks, Enter picks one. H shows a hint, Ctrl+Z goes back, F2 starts a new game.' });
    win.setMenu(() => [
      { label: '&Game', items: [{ label: '&New Game', shortcut: 'F2', action: () => start() }, { label: '&Same Deal Again', action: () => start(null, true) }, { sep: true }, { label: '&Layout', items: Object.entries(LAYOUTS).map(([k, [name]]) => ({ label: name, radio: game.layout === k, action: () => start(k) })) }, { sep: true }, { label: 'Reset &Best Times', disabled: !Object.keys(settings.get('caseBest')).length, action: () => { settings.set('caseBest', {}); bar(); } }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Play', items: [{ label: '&Undo', shortcut: 'Ctrl+Z', disabled: !game.history.length, action: undo }, { label: '&Hint', shortcut: 'H', disabled: game.state !== 'play', action: hint }, { label: '&Shuffle', disabled: game.state === 'won', action: shuffle }, { sep: true }, { label: '&Dim Blocks That Are Not Free', checked: settings.get('caseDim'), action: () => { settings.set('caseDim', !settings.get('caseDim')); draw(); } }, { label: 'S&ound', checked: settings.get('caseSound'), action: () => settings.set('caseSound', !settings.get('caseSound')) }] },
      { label: '&Help', items: [{ label: '&How to Play', icon: 'help', action: help }] },
    ]);
    win.keys({ F2: () => start(), 'Mod+Z': undo, H: hint }); win.typecase = game; start(); // for the tests
  },
};
