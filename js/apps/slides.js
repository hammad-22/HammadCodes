// Slide Stack: take matching slides off a stack, two at a time. The rules are in
// js/core/slide-game.js; this is the stack on the table, the hand and the sounds.
import { h, svg } from '../core/util.js';
import { settings } from '../core/settings.js';
import { channel } from '../core/sound.js';
import { lostTune, wonTune } from './level-game.js';
import { LAYOUTS, MOST, SINGLES, SlideGame } from '../core/slide-game.js';

// ---- The pictures. Each differs in shape or number, never only in color. ----
const GRID = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8], 7: [0, 2, 3, 4, 5, 6, 8], 8: [0, 1, 2, 3, 5, 6, 7, 8], 9: [0, 1, 2, 3, 4, 5, 6, 7, 8] };
const dots = (n) => { const r = n === 1 ? 13 : n < 4 ? 6.5 : 5.2; return GRID[n].map((i) => { const x = 24 + ((i % 3) - 1) * 11.5, y = 24 + (Math.floor(i / 3) - 1) * 11.5; return `<circle cx="${x}" cy="${y}" r="${r}" fill="#d3301f"/><circle cx="${x}" cy="${y}" r="${(r * 0.42).toFixed(1)}" fill="#fff3e4"/>`; }).join(''); };
const strips = (n) => { const rows = n < 4 ? [n] : n < 7 ? [Math.floor(n / 2), Math.ceil(n / 2)] : [2, n - 5, 3].sort((a, b) => a - b), tall = 34 / rows.length - 2; return rows.map((k, r) => Array.from({ length: k }, (_, i) => { const x = 24 + (i - (k - 1) / 2) * 11, y = 7 + r * (tall + 2); return `<rect x="${x - 3.5}" y="${y}" width="7" height="${tall}" rx="1.5" fill="#1e7d3c"/><path d="M${x} ${y + 2.5}v${tall - 5}" stroke="#d9f5cf" stroke-width="2" stroke-dasharray="2.500 2"/>`; }).join('')).join(''); };
const digit = (n) => `<text x="21" y="37" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="36" fill="#1b49b5">${n}</text><path d="M35 18l7 6-7 6z" fill="#d18a00"/>`;
const PLACES = [
  ['sun', '<g stroke="#e07b00" stroke-width="3.500" stroke-linecap="round"><path d="M24 7v5M24 36v5M7 24h5M36 24h5M12 12l3.500 3.500M32.500 32.500L36 36M36 12l-3.500 3.500M15.500 32.500L12 36"/></g><circle cx="24" cy="24" r="9" fill="#f7b500" stroke="#c96a00" stroke-width="1.500"/>'],
  ['moon', '<rect x="7" y="7" width="34" height="34" rx="2" fill="#1b2c5e"/><path d="M29 12a13 13 0 1 0 8 20A14 14 0 0 1 29 12z" fill="#ffe9a3"/><path d="M34 13l1.200 2.800 2.800 1.200-2.800 1.200L34 21l-1.200-2.800L30 17l2.800-1.200z" fill="#fff"/>'],
  ['mountain', '<path d="M6 39L19 13l7 13 5-7 11 20z" fill="#5a6f8f"/><path d="M19 13l5.500 10-3.500-1.500-3 3-3-1.500z" fill="#fff" stroke="#5a6f8f"/><path d="M31 19l4 7.500-4-1.500-2.500 1.500z" fill="#fff"/>'],
  ['tree', '<path d="M21.500 28h5v13h-5z" fill="#7a4a22"/><path d="M24 6l12 16h-6l8 11H10l8-11h-6z" fill="#23803a" stroke="#0f4d20" stroke-width="1.500"/>'],
  ['boat', '<path d="M23 7v24H9z" fill="#e2503a"/><path d="M26 12v19h13z" fill="#f6c343" stroke="#b07a00"/><path d="M7 34h34l-5 7H12z" fill="#30466e"/>'],
  ['flower', '<g fill="#c73d8f" stroke="#7a1450"><circle cx="24" cy="12.500" r="6.500"/><circle cx="35" cy="20.500" r="6.500"/><circle cx="31" cy="33.500" r="6.500"/><circle cx="17" cy="33.500" r="6.500"/><circle cx="13" cy="20.500" r="6.500"/></g><circle cx="24" cy="24" r="6" fill="#ffd84a" stroke="#a87400"/>'],
  ['camera', '<path d="M16 14l3-5h10l3 5h9v25H7V14z" fill="#30343c"/><circle cx="24" cy="26" r="9.500" fill="#dfe6ee"/><circle cx="24" cy="26" r="6.500" fill="#3f6fae"/><circle cx="22" cy="24" r="2" fill="#fff"/><rect x="10" y="17" width="5" height="3" fill="#ffd84a"/>'],
];
const CLOUD = '<path d="M14 27a7 7 0 0 1 1-14 10 10 0 0 1 18.500 1.500A6.500 6.500 0 0 1 34 27z" fill="#8ea6c4" stroke="#44607f" stroke-width="1.500"/>';
const WEATHER = [['cloud', `<g transform="translate(-3 4) scale(1.120)">${CLOUD}</g>`], ['rain', `${CLOUD}<path d="M16 31l-3 8M24 31l-3 8M32 31l-3 8" stroke="#1f63d6" stroke-width="3" stroke-linecap="round"/>`], ['snow', `${CLOUD}<g fill="#1f63d6"><circle cx="15" cy="33" r="2.500"/><circle cx="24" cy="37" r="2.500"/><circle cx="33" cy="33" r="2.500"/><circle cx="17" cy="41" r="2"/><circle cx="31" cy="41" r="2"/></g>`], ['lightning', `${CLOUD}<path d="M25 25l-7 9h5l-2 9 9-11h-5.500l3-7z" fill="#ffc400" stroke="#a86f00" stroke-width="1.200"/>`]];
const FILTERS = [['red filter', '#d3301f', 'R'], ['green filter', '#1e7d3c', 'G'], ['blue filter', '#1b49b5', 'B'], ['yellow filter', '#8a6a00', 'Y']].map(([name, c, t]) => [name, `<circle cx="24" cy="24" r="16.500" fill="#23262d"/><circle cx="24" cy="24" r="12.500" fill="${c}"/><text x="24" y="31" text-anchor="middle" font-family="Tahoma, Verdana, sans-serif" font-weight="700" font-size="19" fill="#fff">${t}</text>`]);
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const PICTURES = [...Array.from({ length: 9 }, (_, i) => [count(i + 1, 'red dot'), dots(i + 1)]), ...Array.from({ length: 9 }, (_, i) => [count(i + 1, 'film strip'), strips(i + 1)]), ...Array.from({ length: 9 }, (_, i) => [`frame number ${i + 1}`, digit(i + 1)]), ...PLACES];
const picture = ({ kind, art }) => (kind < SINGLES ? PICTURES[kind] : kind === SINGLES ? [`weather, ${WEATHER[art][0]}`, WEATHER[art][1]] : FILTERS[art]);
const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec) % 60).padStart(2, '0')}`;

export const app = {
  open(win, args, os) {
    const s = win.scope, els = new Map(); let game = null, held = null, at = null, paused = false, time = 0, last = 0, begun = false, ended = false, ch = null, u = 20;
    const board = h('div', { class: 'ss-board', tabIndex: 0, role: 'application', 'data-autofocus': '' }), stage = h('div', { class: 'ink-stage ss-stage' }, board), bar = h('div', { class: 'tilt-bar' }), left = h('b'), pairs = h('b'), clockEl = h('b');
    const title = h('strong'), text = h('p'), acts = h('div', { class: 'button-row' }), note = h('div', { class: 'ink-note', hidden: true }, title, text, acts); stage.append(note);
    bar.append(h('span', null, 'Slides left: ', left), h('span', null, 'Pairs to take: ', pairs), h('span', null, 'Time: ', clockEl)); win.body.append(h('div', { class: 'tilt' }, bar, stage));

    const tone = (o) => { if (settings.get('slidesSound') && (ch ||= channel(s, 0.6))) ch.tone(o); };
    const SOUNDS = { pick: () => tone({ f: 760, d: 0.04, v: 0.07, type: 'triangle' }), no: () => { tone({ f: 190, d: 0.09, v: 0.1, type: 'triangle' }); tone({ f: 150, t: 0.09, d: 0.12, v: 0.1, type: 'triangle' }); }, take: () => { tone({ f: 1250, d: 0.03, v: 0.08, type: 'square' }); tone({ f: 620, t: 0.05, d: 0.06, v: 0.1, type: 'triangle' }); tone({ f: 990, t: 0.11, d: 0.16, v: 0.08 }); }, deal: () => [0, 1, 2, 3, 4, 5].forEach((i) => tone({ f: 420 + i * 60, t: i * 0.045, d: 0.03, v: 0.07, type: 'square' })) };
    const best = () => settings.get('slidesBest'), playing = () => game.state === 'playing' && !paused && !ended;

    // ---- The stack ----
    /** Upper layers lie a little up and to the left, so that their edges show. */
    function place(el, t) { const lift = t.z * u * 0.2; Object.assign(el.style, { left: `${t.x * u - lift}px`, top: `${t.y * u - lift}px`, zIndex: String(t.z * 1000 + t.y * 30 + t.x + 1) }); }
    function draw(deal = false) {
      const gone = new Set(els.keys()), mark = settings.get('slidesMark');
      for (const t of game.tiles) {
        gone.delete(t.id); let el = els.get(t.id); const look = `${t.kind}.${t.art}`;
        if (!el) { el = h('div', { class: 'ss-slide', 'aria-hidden': 'true' }); els.set(t.id, el); board.append(el); }
        if (el.dataset.look !== look) { el.dataset.look = look; el.replaceChildren(svg(`<svg viewBox="0 0 48 48" aria-hidden="true">${picture(t)[1]}</svg>`)); }
        place(el, t); el.classList.toggle('held', t.id === held); el.classList.toggle('at', t.id === at); el.classList.toggle('shut', mark && !game.free(t.id)); if (deal) el.style.animation = 'none';
      }
      for (const id of gone) { els.get(id).remove(); els.delete(id); }
      left.textContent = String(game.tiles.length); pairs.textContent = String(game.moves().length); say();
    }
    function say() { const t = at !== null && game.tile(at); board.setAttribute('aria-label', t ? `Slide Stack. ${picture(t)[0]}, ${game.free(at) ? 'free' : 'covered'}${held === at ? ', picked up' : ''}.` : 'Slide Stack.'); }
    function fit() {
      const { places } = LAYOUTS[game.layout], w = Math.max(...places.map((p) => p.x)) + 2, hh = Math.max(...places.map((p) => p.y)) + 2, now = Math.min((stage.clientWidth - 14) / (w + 0.8), (stage.clientHeight - 14) / (hh + 0.8)); if (!(now > 4)) return;
      u = now; Object.assign(board.style, { width: `${w * u}px`, height: `${hh * u}px` }); board.style.setProperty('--u', `${u}px`); for (const t of game.tiles) place(els.get(t.id), t);
    }
    function show(a, b, buttons) { title.textContent = a; text.textContent = b; acts.replaceChildren(...buttons.map(([label, fn]) => h('button', { type: 'button', class: 'btn', onclick: fn }, label))); note.hidden = false; if (win.el.classList.contains('active')) acts.firstChild.focus(); }
    const hideNote = () => { note.hidden = true; board.focus({ preventScroll: true }); };

    // ---- A turn ----
    function start(number = Math.floor(Math.random() * MOST) + 1, layout = game?.layout || settings.get('slidesLayout') || (os.wm.compact ? 'contact' : 'table')) {
      game = new SlideGame(layout, number); held = at = null; paused = ended = begun = false; time = last = 0; for (const el of els.values()) el.remove(); els.clear(); board.classList.remove('hidden'); win.setTitle(`Slide Stack - ${LAYOUTS[game.layout].name}, game ${number}`); clockEl.textContent = '0:00'; draw(); fit(); hideNote(); SOUNDS.deal();
    }
    function choose(id) {
      if (!playing() || id === null) return; at = id; begun = true;
      if (!game.free(id)) { SOUNDS.no(); os.announce(`${picture(game.tile(id))[0]} is covered or shut in.`); shake([id]); held = null; draw(); return; }
      if (held === null || held === id) { held = held === id ? null : id; SOUNDS.pick(); draw(); return; }
      const was = game.tile(id), said = game.take(held, id); if (said) { held = id; SOUNDS.pick(); draw(); return; } // another slide is picked up instead
      SOUNDS.take(); held = null; next(was); draw(); os.announce(`Two slides taken: ${picture(was)[0]}. ${game.tiles.length} left.`); after();
    }
    /** The keyboard goes on from the nearest slide that is left. */
    const next = (from) => { at = game.tiles.reduce((b, t) => { const d = Math.hypot(t.x - from.x, t.y - from.y) - (game.free(t.id) ? 6 : 0); return d < b[1] ? [t.id, d] : b; }, [null, Infinity])[0]; };
    function after() {
      if (game.state === 'won') {
        ended = true; const sec = Math.max(1, Math.round(time)), old = best()[game.layout], fair = !game.helps, record = fair && (!old || sec < old); if (record) settings.set('slidesBest', { ...best(), [game.layout]: sec }); wonTune(tone);
        show('The table is clear', `${LAYOUTS[game.layout].name} in ${clock(sec)}.${record ? ' That is your best time yet.' : fair ? '' : ' Dealing again does not count for the best times.'}`, [['Play Again', () => start()]]); os.announce(`${title.textContent}. ${text.textContent}`);
      } else if (game.state === 'stuck') { lostTune(tone); show('No more pairs', `${game.tiles.length} slides are left, and no two free ones match.`, [['Undo', undo], ['Deal Again', deal], ['New Game', () => start()]]); os.announce(`${title.textContent}. ${text.textContent}`); }
    }
    function undo() { if (paused || ended || !game.undo()) return; held = null; if (at !== null && !game.tile(at)) at = null; hideNote(); draw(); SOUNDS.pick(); os.announce(`Undone. ${game.tiles.length} slides left.`); }
    function deal() { if (paused || ended) return; if (!game.shuffle()) { os.dialogs.alert({ title: 'Slide Stack', owner: win, icon: 'info', text: 'These slides lie so that no new deal could clear them. You can still undo.' }); return; } held = null; hideNote(); draw(); SOUNDS.deal(); os.announce('The slides that are left were dealt again.'); }
    function shake(ids) { for (const id of ids) { const el = els.get(id); el.classList.remove('no'); el.getBoundingClientRect(); el.classList.add('no'); s.timeout(() => el.classList.remove('no'), 300); } }
    let tip = 0; const hint = () => { const m = playing() && game.moves(); if (!m?.length) return; const p = m[tip++ % m.length]; begun = true; held = null; at = p[0]; draw(); for (const id of p) { const el = els.get(id); el.classList.remove('hint'); el.getBoundingClientRect(); el.classList.add('hint'); s.timeout(() => el.classList.remove('hint'), 1400); } os.announce(`Hint: ${picture(game.tile(p[0]))[0]}. The arrow keys start at one of the two.`); };
    const canPause = () => begun && !ended && game.state === 'playing';
    function pause() { if (paused || !canPause()) return; paused = true; held = null; board.classList.add('hidden'); draw(); show('Paused', 'The slides are put away until you come back.', [['Continue', resume]]); os.announce('Paused.'); }
    function resume() { if (!paused) return; paused = false; last = 0; board.classList.remove('hidden'); hideNote(); }
    s.loop((now) => { if (last && begun && !paused && !ended && game.state === 'playing') { const was = Math.floor(time); time += Math.min(0.25, (now - last) / 1000); if (Math.floor(time) !== was) clockEl.textContent = clock(time); } last = now; return true; });

    // ---- The hand ----
    /** The topmost slide under a point. */
    const spot = (e) => { const r = board.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; return game.tiles.filter((t) => { const l = t.z * u * 0.2; return x >= t.x * u - l && x < t.x * u - l + 2 * u && y >= t.y * u - l && y < t.y * u - l + 2 * u; }).sort((a, b) => b.z - a.z)[0]?.id ?? null; };
    s.on(board, 'pointerdown', (e) => { if (e.button) return; e.preventDefault(); board.classList.remove('keys'); board.focus({ preventScroll: true }); choose(spot(e)); });
    s.on(board, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], k = e.key.toLowerCase();
      if (d) { if (!playing()) return; const from = at !== null && game.tile(at), seen = game.tiles.filter((t) => game.free(t.id)); let to = null, far = Infinity;
        if (!from) to = seen[0]?.id ?? null; else for (const t of seen) { const dx = t.x - from.x, dy = t.y - from.y, along = dx * d[0] + dy * d[1], across = Math.abs(dx * d[1]) + Math.abs(dy * d[0]); if (t.id === at || along <= 0 || across > along * 1.5) continue; const n = along + across * 2; if (n < far) { far = n; to = t.id; } }
        if (to !== null) { at = to; board.classList.add('keys'); draw(); os.announce(picture(game.tile(at))[0]); } } else if (k === ' ' || k === 'enter') choose(at); else if (k === 'h') hint(); else if (k === 'p') { if (paused) resume(); else pause(); } else if (k === 'escape' && held !== null) { held = null; draw(); } else return;
      e.preventDefault();
    });
    const look = new ResizeObserver(() => requestAnimationFrame(() => { if (!win.closed) fit(); })); look.observe(stage); s.add(() => look.disconnect());
    win.on('blur', () => { if (!win.children.size) pause(); }); win.on('minimize', pause); s.on(document, 'visibilitychange', () => { if (document.hidden) pause(); }); s.on(settings, 'slidesMark', () => draw());

    // ---- Menus ----
    async function select() { const v = await os.dialogs.prompt({ title: 'Select Game', owner: win, text: `Game number, from 1 to ${MOST}:`, value: String(game.number), validate: (t) => (/^\d+$/.test(t.trim()) && +t >= 1 && +t <= MOST ? null : `Type a number from 1 to ${MOST}.`) }); if (v && !win.closed) start(+v); }
    const scores = () => os.dialogs.modal({ title: 'Best Times', owner: win, width: 300, build(w, done) {
      const list = h('table', { class: 'ink-scores' }), paint = () => list.replaceChildren(h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Stack'), h('th', { scope: 'col' }, 'Time'))), h('tbody', null, Object.entries(LAYOUTS).map(([k, l]) => h('tr', null, h('td', null, l.name), h('td', null, best()[k] ? clock(best()[k]) : '-'))))); paint();
      w.body.append(h('div', { class: 'tool-pad' }, list), h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', onclick: () => { settings.set('slidesBest', {}); paint(); } }, 'Reset Times'), h('button', { type: 'button', class: 'btn', 'data-autofocus': '', onclick: () => done(true) }, 'OK')));
    } });
    const help = () => { pause(); os.dialogs.alert({ title: 'How to play Slide Stack', owner: win, text: 'Take slides off the table two at a time until none are left. The two must show the same picture, and both must be free: nothing lies on top, and the left or the right side is open.\n\nThere are four of each picture. The four kinds of weather match each other, and so do the four filters.\n\nEvery numbered game can be cleared. If no pair is left, undo a few moves, or deal the rest again. A game with a new deal does not count for the best times.\n\nMouse or finger: click one slide, then the other.\nKeyboard: the arrow keys go from one free slide to the next, Space picks it up. H gives a hint, P pauses, Ctrl+Z takes a move back.' }); };
    start(args.number, args.layout);
    win.setMenu(() => [
      { label: '&Game', items: [
        { label: '&New', shortcut: 'F2', action: () => start() }, { label: '&Select Game...', shortcut: 'F3', action: select }, { label: '&Restart This Game', action: () => start(game.number, game.layout) }, { sep: true },
        { label: '&Undo', shortcut: 'Ctrl+Z', disabled: !game.past.length || paused || ended, action: undo }, { label: '&Hint', shortcut: 'H', disabled: !playing(), action: hint }, { label: '&Deal Again', disabled: !game.tiles.length || paused, action: deal }, { label: paused ? '&Continue' : '&Pause', shortcut: 'P', disabled: !paused && !canPause(), action: () => (paused ? resume() : pause()) }, { sep: true },
        { label: '&Best Times...', action: scores }, { sep: true }, { label: 'E&xit', action: () => win.close() },
      ] },
      { label: '&Stack', items: Object.entries(LAYOUTS).map(([k, l]) => ({ label: `&${l.name} (${l.note})`, radio: game.layout === k, action: () => { settings.set('slidesLayout', k); start(undefined, k); } })) },
      { label: '&Options', items: [{ label: '&Dim Slides That Are Not Free', checked: settings.get('slidesMark'), action: () => settings.set('slidesMark', !settings.get('slidesMark')) }, { label: '&Sound', checked: settings.get('slidesSound'), action: () => settings.set('slidesSound', !settings.get('slidesSound')) }] },
      { label: '&Help', items: [{ label: '&How to Play', icon: 'help', action: help }] },
    ]);
    win.keys({ F2: () => start(), F3: select, 'Mod+Z': undo });
    win.slides = { get game() { return game; }, choose, spot, get unit() { return u; } }; // for the tests
  },
};
