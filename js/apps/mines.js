import { register, launch } from '../core/registry.js';
import { h, svg } from '../core/util.js';
import { settings } from '../core/settings.js';
import { Mines, LEVELS } from '../core/mines-engine.js';
import { play as sound } from '../core/sound.js';
import { customField } from './game-options.js';

const play = (name) => { if (settings.get('minesSound')) sound(name); };
const size = (level) => (level === 'custom' ? settings.get('minesCustom') : LEVELS[level]);

const FLAG = '<svg viewBox="0 0 20 20" class="mine-art" aria-hidden="true"><path d="M7 3v14M4 17h8" stroke="#28303f" stroke-width="2" stroke-linecap="round"/><path d="M7.500 3.500c3-1.500 4 1.500 8.500 0v7c-4.500 1.500-5.500-1.500-8.500 0z" fill="url(#g-red)" stroke="#8f1a0f" stroke-width=".8"/></svg>';
const MINE = '<svg viewBox="0 0 20 20" class="mine-art" aria-hidden="true"><path d="M10 1.500v17M1.500 10h17M4 4l12 12M16 4L4 16" stroke="#1a2030" stroke-width="1.800" stroke-linecap="round"/><circle cx="10" cy="10" r="5.600" fill="url(#g-dark)"/><circle cx="8.200" cy="8" r="1.600" fill="#fff" opacity=".85"/><circle cx="10.300" cy="10.500" r="1.500" fill="#ff5136"/></svg>';
const CROSS = '<path d="M3 3l14 14M17 3L3 17" stroke="#d8321c" stroke-width="2.400" stroke-linecap="round"/>';
const HEAD = '<circle cx="13" cy="13" r="10.500" fill="#ffe51f" stroke="#1a1a00" stroke-width="1.500"/><path d="M5.500 11a8 8 0 0 1 7-6" fill="none" stroke="#fffbc4" stroke-width="1.600" stroke-linecap="round"/>', line = (d) => `<path d="${d}" fill="none" stroke="#1a1a00" stroke-width="1.600" stroke-linecap="round" stroke-linejoin="round"/>`, dot = (x, y, r = 1.4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#1a1a00"/>`;
const FACES = {
  ready: HEAD + dot(9.4, 10.5) + dot(16.6, 10.5) + line('M8 15.500q5 5 10 0'),
  press: `${HEAD}${dot(9.4, 10, 1.7)}${dot(16.6, 10, 1.7)}<circle cx="13" cy="17" r="2.300" fill="none" stroke="#1a1a00" stroke-width="1.500"/>`,
  lost: HEAD + line('M7.800 8.800l3.200 3.200M11 8.800L7.800 12M15 8.800l3.200 3.200M18.200 8.800L15 12M8 18.500q5-4.500 10 0'),
  won: `${HEAD}<path d="M6 9h14l-.6 2.600q-1 2.200-3 2.200-2.400 0-3-3h-.8q-.6 3-3 3-2 0-3-2.200z" fill="#1a1a00"/>${line('M3 11.500L6 9M23 11.500L20 9')}${line('M8.500 17q4.500 3.500 9 0')}`,
};
/** A counter digit made of seven bars. The ones that are off still show faintly. */
const BARS = ['M2 1h9l-2 2H4z', 'M12 2v8l-2-1V4z', 'M12 12v8l-2-2v-5z', 'M2 21h9l-2-2H4z', 'M1 12v8l2-2v-5z', 'M1 2v8l2-1V4z', 'M2.500 11l1.500-1h5l1.500 1L9 12H4z'];
const LIT = { 0: '012345', 1: '12', 2: '01346', 3: '01236', 4: '1256', 5: '02356', 6: '023456', 7: '012', 8: '0123456', 9: '012356', '-': '6' };
const digits = (text) => `<svg viewBox="0 0 39 22" width="39" height="22" aria-hidden="true">${[...text].map((c, n) => `<g transform="translate(${n * 13})">${BARS.map((d, i) => `<path d="${d}" fill="${LIT[c].includes(i) ? '#ff1a10' : '#5a0503'}"/>`).join('')}</g>`).join('')}</svg>`;

register({
  id: 'mines', name: 'Minesweeper', icon: 'mines', category: 'Games', width: 0, height: 0, minWidth: 190, resizable: false, keywords: 'game bombs',
  open(win, args, os) {
    const s = win.scope;
    let level = settings.get('minesLevel'), game, secs = 0, stopClock = null, cursor = 0, flagMode = false, els = [];
    const count = h('output', { class: 'led mine-led', 'aria-label': 'Mines left' }), clock = h('output', { class: 'led mine-led', 'aria-label': 'Seconds' });
    const face = h('button', { type: 'button', class: 'mine-face', 'aria-label': 'New game', title: 'New game', onclick: () => fresh() });
    const mode = h('button', { type: 'button', class: 'btn small mine-mode', 'aria-pressed': 'false', onclick: () => { flagMode = !flagMode; mode.setAttribute('aria-pressed', String(flagMode)); mode.textContent = flagMode ? 'Tap places flags' : 'Tap opens squares'; } }, 'Tap opens squares');
    const grid = h('div', { class: 'mine-grid', role: 'grid', 'aria-label': 'Minefield', tabIndex: 0, 'data-autofocus': '' });
    const wrap = h('div', { class: 'mine-scroll' }, grid);
    const led = (n) => (n < 0 ? `-${String(Math.min(99, -n)).padStart(2, '0')}` : String(Math.min(999, n)).padStart(3, '0'));
    const setFace = (f) => { if (face.dataset.f === f) return; face.dataset.f = f; face.replaceChildren(svg(`<svg viewBox="0 0 26 26" width="22" height="22" aria-hidden="true">${FACES[f]}</svg>`)); };

    function describe(i) {
      const c = game.cells[i], where = `Row ${Math.floor(i / game.w) + 1}, column ${(i % game.w) + 1}`;
      return `${where}: ${c.open ? (c.n ? `${c.n} nearby` : 'empty') : c.mark === 'flag' ? 'flag' : c.mark === '?' ? 'question mark' : game.state === 'lost' && c.mine ? 'mine' : 'covered'}`;
    }
    function paint(i) {
      const c = game.cells[i], el = els[i], over = game.state === 'lost';
      el.className = `mine${c.open ? ` open n${c.n}` : ''}${i === game.hit ? ' hit' : ''}${over && c.mine && c.mark !== 'flag' ? ' open' : ''}`;
      if (c.open) el.replaceChildren(c.n ? String(c.n) : '');
      else if (over && c.mark === 'flag' && !c.mine) el.replaceChildren(svg(MINE.replace('</svg>', `${CROSS}</svg>`)));
      else if (c.mark === 'flag') el.replaceChildren(svg(FLAG));
      else if (over && c.mine) el.replaceChildren(svg(MINE));
      else el.replaceChildren(c.mark);
      el.setAttribute('aria-label', describe(i));
      if (i === cursor) el.classList.add('cursor');
    }
    function fresh(next = level) {
      if (next !== level) { level = next; settings.set('minesLevel', next); }
      game = new Mines(size(level));
      stopClock?.(); stopClock = null; secs = 0;
      cursor = 0;
      grid.style.setProperty('--cols', game.w);
      els = game.cells.map((_, i) => h('div', { class: 'mine', role: 'gridcell', id: `m${win.id}-${i}`, dataset: { i } }));
      grid.replaceChildren(...Array.from({ length: game.h }, (_, y) => h('div', { role: 'row', class: 'mine-row' }, els.slice(y * game.w, (y + 1) * game.w))));
      els.forEach((_, i) => paint(i));
      setFace('ready');
      head();
      win.refit();
    }
    const show = (el, n) => { const text = led(n); if (el.dataset.n !== text) { el.dataset.n = text; el.replaceChildren(h('span', { class: 'led-text' }, text), svg(digits(text))); } };
    const head = () => { show(count, game.mines - game.flags); show(clock, secs); };
    const startClock = () => { if (!stopClock && game.state === 'playing' && !win.minimized) stopClock = s.interval(() => { secs = Math.min(999, secs + 1); head(); }, 1000); };
    function after(changed) {
      changed.forEach(paint);
      head();
      if (game.state === 'playing') startClock(); else if (game.state !== 'ready') { stopClock?.(); stopClock = null; }
      if (!changed.length) return;
      if (game.state === 'lost') { setFace('lost'); play('boom'); os.announce('You hit a mine. Game over.'); }
      else if (game.state === 'won') { setFace('won'); play('win'); record(); } else play('click');
    }
    async function record() {
      const best = settings.get('minesBest'), t = Math.max(1, secs), old = best[level]?.time ?? 1000;
      os.announce(`You cleared the field in ${t} seconds.`);
      if (t >= old || level === 'custom') return;
      const name = await os.dialogs.prompt({ title: 'New best time', owner: win, icon: 'star', text: `You have the fastest time for ${level}: ${t} seconds.\nType your name.`, value: 'Anonymous' });
      settings.set('minesBest', { ...settings.get('minesBest'), [level]: { time: t, name: (name?.trim() || 'Anonymous').slice(0, 30) } });
      bestTimes();
    }
    const bestTimes = () => os.dialogs.modal({ title: 'Fastest Mine Sweepers', owner: win, width: 330, build(w, done) {
      const list = h('dl', null), draw = () => { const b = settings.get('minesBest'); list.replaceChildren(...Object.keys(LEVELS).map((k) => { const r = b[k], on = Number.isFinite(r?.time); return h('div', null, h('dt', null, `${k[0].toUpperCase()}${k.slice(1)}:`), h('dd', null, `${on ? r.time : 999} seconds`), h('dd', null, on ? String(r.name) : 'Anonymous')); })); };
      draw(); w.body.append(h('div', { class: 'tool-pad mine-best' }, list), h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', onclick: () => { settings.set('minesBest', {}); draw(); } }, 'Reset Scores'), h('button', { type: 'button', class: 'btn', 'data-autofocus': '', onclick: () => done(true) }, 'OK')));
    } });
    const customize = async () => { const v = await customField(os, win, { w: game.w, h: game.h, mines: game.mines }); if (!v || win.closed) return; settings.set('minesCustom', v); fresh('custom'); };
    const tint = () => frame.classList.toggle('mono', !settings.get('minesColor'));
    const move = (i) => { const old = cursor; cursor = i; paint(old); paint(i); grid.setAttribute('aria-activedescendant', els[i].id); els[i].scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
    const dig = (i) => { move(i); after(game.cells[i].open ? game.chord(i) : game.open(i)); };
    const flag = (i) => { move(i); if (game.mark(i, settings.get('minesMarks'))) { paint(i); head(); play('click'); } };

    let press = null;
    s.on(grid, 'pointerdown', (e) => {
      const el = e.target.closest('.mine');
      if (!el || ['won', 'lost'].includes(game.state)) return;
      const i = +el.dataset.i;
      grid.focus({ preventScroll: true });
      if (e.button === 2) { flag(i); return; }
      if (e.button === 1) { e.preventDefault(); after(game.chord(i)); return; }
      const p = press = { i, x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch', done: false, off: null };
      if (p.touch) p.off = s.timeout(() => { if (press !== p) return; p.done = true; flag(i); navigator.vibrate?.(15); setFace('ready'); }, 420);
      setFace('press');
      els[i].classList.toggle('down', !game.cells[i].open && game.cells[i].mark !== 'flag');
    });
    s.on(window, 'pointermove', (e) => { const p = press; if (!p) return; if (p.touch) { if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 12) cancel(); return; } const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.mine'); const i = el && grid.contains(el) ? +el.dataset.i : -1; if (i !== p.i) { els[p.i]?.classList.remove('down'); p.i = i; if (i >= 0 && !game.cells[i].open && game.cells[i].mark !== 'flag') els[i].classList.add('down'); } });
    const cancel = () => { if (!press) return; press.off?.(); els[press.i]?.classList.remove('down'); press = null; if (!['won', 'lost'].includes(game.state)) setFace('ready'); };
    s.on(window, 'pointerup', (e) => { const p = press; if (!p) return; cancel(); if (p.done || p.i < 0 || e.button !== 0) return; if (flagMode && !game.cells[p.i].open) flag(p.i); else dig(p.i); });
    s.on(window, 'pointercancel', cancel);
    s.on(window, 'blur', cancel);
    s.on(grid, 'contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); });
    // The old secret: type xyzzy, then Shift+Enter, and the pixel in the corner of the screen shows what a square hides.
    let typed = '', pixel = null;
    s.on(win.el, 'keydown', (e) => {
      if (e.key.length === 1) typed = (typed + e.key.toLowerCase()).slice(-5);
      if (e.key !== 'Enter' || !e.shiftKey || typed !== 'xyzzy' || pixel) return;
      e.preventDefault(); e.stopPropagation(); pixel = h('i', { class: 'mine-pixel', 'aria-hidden': 'true' }); document.body.append(pixel); s.add(() => pixel.remove());
      s.on(grid, 'pointermove', (ev) => { const el = ev.target.closest('.mine'); if (el) pixel.classList.toggle('mined', game.cells[+el.dataset.i].mine); });
    }, true);
    s.on(grid, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const x = cursor % game.w, y = Math.floor(cursor / game.w);
      const to = { ArrowLeft: x > 0 && cursor - 1, ArrowRight: x < game.w - 1 && cursor + 1, ArrowUp: y > 0 && cursor - game.w, ArrowDown: y < game.h - 1 && cursor + game.w, Home: y * game.w, End: y * game.w + game.w - 1 }[e.key];
      if (typeof to === 'number') move(to); else if (e.key === ' ' || e.key === 'Enter') dig(cursor); else if (e.key.toLowerCase() === 'f') flag(cursor); else if (!e.key.startsWith('Arrow')) return;
      e.preventDefault();
    });
    const custom = Object.keys(LEVELS).map((k) => [k, `${k[0].toUpperCase()}${k.slice(1)}`]);
    win.setMenu(() => [
      { label: '&Game', items: [{ label: '&New', shortcut: 'F2', action: () => fresh() }, { sep: true }, ...custom.map(([k, t]) => ({ label: `&${t}`, radio: level === k, action: () => fresh(k) })), { label: '&Custom...', radio: level === 'custom', action: customize }, { sep: true }, { label: '&Marks (?)', checked: settings.get('minesMarks'), action: () => settings.set('minesMarks', !settings.get('minesMarks')) }, { label: 'Co&lor', checked: settings.get('minesColor'), action: () => settings.set('minesColor', !settings.get('minesColor')) }, { label: '&Sound', checked: settings.get('minesSound'), action: () => settings.set('minesSound', !settings.get('minesSound')) }, { sep: true }, { label: 'Best &Times...', action: bestTimes }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Help', items: [{ label: '&How to play', icon: 'help', action: () => os.dialogs.alert({ title: 'Minesweeper', owner: win, text: 'Open every square that does not hide a mine. A number tells you how many mines touch that square.\n\nMouse: click to open, right-click to flag, click a number to open around it once its flags are placed.\nTouch: tap to open, press and hold to flag.\nKeyboard: arrows to move, Space to open, F to flag, F2 for a new game.' }) }, { label: '&All shortcuts', action: () => launch('help') }] },
    ]);
    win.keys({ F2: () => fresh() });
    win.on('minimize', () => { stopClock?.(); stopClock = null; });
    win.on('restore', startClock);
    const frame = h('div', { class: 'mines' }, h('div', { class: 'mine-head' }, count, face, clock), wrap, mode); win.body.append(frame);
    s.on(settings, 'minesColor', tint); tint();
    fresh();
  },
});
