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
const RAYS = '<path d="M16 1.500v4M16 26.500v4M1.500 16h4M26.500 16h4M5.700 5.700l3 3M23.300 23.300l3 3M26.300 5.700l-3 3M8.700 23.300l-3 3" stroke="#f0960c" stroke-width="2.600" stroke-linecap="round"/><circle cx="16" cy="16" r="9" fill="url(#g-sun)" stroke="#c87500"/>';
const FACES = {
  ready: `${RAYS}<circle cx="12.800" cy="14.500" r="1.400" fill="#3a2500"/><circle cx="19.200" cy="14.500" r="1.400" fill="#3a2500"/><path d="M12 18.500q4 3.800 8 0" fill="none" stroke="#3a2500" stroke-width="1.700" stroke-linecap="round"/>`,
  press: `${RAYS}<circle cx="12.800" cy="14" r="1.600" fill="#3a2500"/><circle cx="19.200" cy="14" r="1.600" fill="#3a2500"/><circle cx="16" cy="19.500" r="2.100" fill="#3a2500"/>`,
  lost: '<circle cx="16" cy="16" r="9" fill="url(#g-steel)" stroke="#56637d"/><path d="M5 23q0-4 4-4 1-4 6-3.500 4 .2 5 3.500 5-.5 6 3 .5 4-4 4H9q-4 0-4-3z" fill="url(#g-steel)" stroke="#56637d"/><path d="M11.500 11l3 3M14.500 11l-3 3M18 11l3 3M21 11l-3 3" stroke="#28303f" stroke-width="1.500" stroke-linecap="round"/>',
  won: `${RAYS}<path d="M8.500 12.500h15v1.500q-.5 4-4 4-3 0-3.500-3.500Q15.500 18 12.500 18q-3.500 0-4-4z" fill="#1a2030"/><path d="M12 20q4 3 8 0" fill="none" stroke="#3a2500" stroke-width="1.700" stroke-linecap="round"/>`,
};

register({
  id: 'mines', name: 'Minesweeper', icon: 'mines', category: 'Games', width: 0, height: 0, resizable: false, keywords: 'game bombs',
  open(win, args, os) {
    const s = win.scope;
    let level = settings.get('minesLevel'), game, secs = 0, stopClock = null, cursor = 0, flagMode = false, els = [];
    const count = h('output', { class: 'led', 'aria-label': 'Mines left' }), clock = h('output', { class: 'led', 'aria-label': 'Seconds' });
    const face = h('button', { type: 'button', class: 'mine-face', 'aria-label': 'New game', title: 'New game', onclick: () => fresh() });
    const mode = h('button', { type: 'button', class: 'btn small mine-mode', 'aria-pressed': 'false', onclick: () => { flagMode = !flagMode; mode.setAttribute('aria-pressed', String(flagMode)); mode.textContent = flagMode ? 'Tap places flags' : 'Tap opens squares'; } }, 'Tap opens squares');
    const grid = h('div', { class: 'mine-grid', role: 'grid', 'aria-label': 'Minefield', tabIndex: 0, 'data-autofocus': '' });
    const wrap = h('div', { class: 'mine-scroll' }, grid);
    const led = (n) => (n < 0 ? `-${String(Math.min(99, -n)).padStart(2, '0')}` : String(Math.min(999, n)).padStart(3, '0'));
    const setFace = (f) => { if (face.dataset.f === f) return; face.dataset.f = f; face.replaceChildren(svg(`<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">${FACES[f]}</svg>`)); };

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
    const head = () => { count.textContent = led(game.mines - game.flags); clock.textContent = led(secs); };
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
