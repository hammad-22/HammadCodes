// The table every card game is played on: drawing, dragging, keyboard play, undo,
// hints and the winning cascade. A game brings its rules and its layout.
import { register, launch } from '../core/registry.js';
import { h, svg, formatTime, reducedMotion } from '../core/util.js';
import { settings } from '../core/settings.js';
import { isRed } from '../core/klondike.js';
import { play } from '../core/sound.js';

const NAMES = ['Ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King'];
const SUITS = ['spades', 'hearts', 'clubs', 'diamonds'];
const RANK = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const PIP = [
  'M0-10C5-4 9-1 9 4A4.500 4.500 0 0 1 1.300 6.500Q1.500 9 4 11H-4Q-1.500 9-1.300 6.500A4.500 4.500 0 0 1-9 4C-9-1-5-4 0-10z',
  'M0 10C-6 5-10 1-10-4A5 5 0 0 1 0-6 5 5 0 0 1 10-4C10 1 6 5 0 10z',
  'M-1.200 4.500A4.700 4.700 0 1 1-5-3.500 4.700 4.700 0 1 1 5-3.500 4.700 4.700 0 1 1 1.200 4.500Q1.500 8.500 4 11H-4Q-1.500 8.500-1.200 4.500z',
  'M0-11L8 0 0 11-8 0z',
];
const INK = ['#1a2233', '#cf2a17', '#1a2233', '#cf2a17'];
const SPOTS = { 1: [[0, 0]], 2: [[0, -2], [0, 2]], 3: [[0, -2], [0, 0], [0, 2]], 4: [[-1, -2], [1, -2], [-1, 2], [1, 2]], 5: [[-1, -2], [1, -2], [0, 0], [-1, 2], [1, 2]], 6: [[-1, -2], [1, -2], [-1, 0], [1, 0], [-1, 2], [1, 2]], 7: [[-1, -2], [1, -2], [0, -1], [-1, 0], [1, 0], [-1, 2], [1, 2]], 8: [[-1, -2], [1, -2], [0, -1], [-1, 0], [1, 0], [0, 1], [-1, 2], [1, 2]], 9: [[-1, -2], [1, -2], [-1, -.7], [1, -.7], [0, 0], [-1, .7], [1, .7], [-1, 2], [1, 2]], 10: [[-1, -2], [1, -2], [0, -1.350], [-1, -.7], [1, -.7], [-1, .7], [1, .7], [0, 1.350], [-1, 2], [1, 2]] };
const pip = (s, x, y, k, flip) => `<path d="${PIP[s]}" transform="translate(${x} ${y}) scale(${k})${flip ? ' rotate(180)' : ''}" fill="${INK[s]}"/>`;
// Court cards are photographers: the apprentice, the artist and the master, each with their tool.
const COURT = {
  11: (c) => `<path d="M30 50h40v22H30z" fill="url(#g-dark)"/><circle cx="50" cy="61" r="8.500" fill="url(#g-sky)" stroke="#fff" stroke-width="2"/><path d="M42 50l3-5h10l3 5z" fill="${c}"/><circle cx="50" cy="33" r="9" fill="#f3c79a" stroke="#7a4a1e"/><path d="M40 31q1-11 10-11t10 11q-10-5-20 0z" fill="${c}"/><path d="M58 29h8" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`,
  12: (c) => `<path d="M27 74q3-22 23-22t23 22z" fill="${c}"/><circle cx="50" cy="36" r="10" fill="#f3c79a" stroke="#7a4a1e"/><path d="M38 44q-3-20 12-21 15 1 12 21-4-3-5-10-8-1-12-5-1 10-7 15z" fill="#5b2f12"/><path d="M41 21l4 4 5-7 5 7 4-4-1 7H42z" fill="url(#g-amber)" stroke="#a8650a"/><path d="M44 52l6 9 6-9" fill="#fff" stroke="#fff"/><circle cx="50" cy="64" r="2.500" fill="url(#g-amber)"/>`,
  13: (c) => `<path d="M24 74q2-24 26-24t26 24z" fill="${c}"/><path d="M45 51h10v23H45z" fill="url(#g-amber)"/><circle cx="50" cy="35" r="10" fill="#f3c79a" stroke="#7a4a1e"/><path d="M40 37q0 14 10 15 10-1 10-15-4 5-10 4-6 1-10-4z" fill="#d9dde6" stroke="#8a93a6"/><path d="M37 27V14l7 6 6-9 6 9 7-6v13z" fill="url(#g-amber)" stroke="#a8650a"/>`,
};
function faceArt(c) {
  const col = INK[c.s], half = (flip) => `<g${flip ? ' transform="rotate(180 50 70)"' : ''}><text x="11" y="23" text-anchor="middle" font-size="${c.r === 10 ? 17 : 21}" font-weight="700" letter-spacing="${c.r === 10 ? -2 : 0}" fill="${col}">${RANK[c.r - 1]}</text>${pip(c.s, 11, 34, 0.72)}</g>`;
  let mid;
  if (c.r > 10) mid = `<rect x="22" y="14" width="56" height="112" rx="3" fill="${isRed(c) ? '#fff3ec' : '#eef3fc'}" stroke="${col}" stroke-opacity=".45"/>${[0, 180].map((a) => `<g transform="rotate(${a} 50 70)"><svg width="100" height="70" viewBox="0 0 100 70">${COURT[c.r](col)}${pip(c.s, 30, 25, 0.6)}</svg></g>`).join('')}<path d="M22 70h56" stroke="${col}" stroke-width="1.500"/>`;
  else if (c.r === 1) mid = `<circle cx="50" cy="70" r="27" fill="none" stroke="${col}" stroke-opacity=".25" stroke-width="2"/>${pip(c.s, 50, 70, 1.900)}`;
  else mid = SPOTS[c.r].map(([x, y]) => pip(c.s, 50 + x * 17, 70 + y * 22, 0.98, y > 0)).join('');
  return `<svg viewBox="0 0 100 140" aria-hidden="true" font-family="Georgia, serif">${mid}${half(false)}${half(true)}</svg>`;
}
const BACK = '<svg viewBox="0 0 100 140" aria-hidden="true" preserveAspectRatio="none"><rect x="5" y="5" width="90" height="130" rx="5" fill="url(#g-orange)"/><rect x="5" y="5" width="90" height="130" rx="5" fill="none" stroke="#7b3506" stroke-width="1.500"/><g fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2.500"><circle cx="50" cy="70" r="13"/><circle cx="50" cy="70" r="25"/><circle cx="50" cy="70" r="38"/></g><g fill="#7b3506" fill-opacity=".6">' + Array.from({ length: 10 }, (_, i) => `<rect x="9" y="${11 + i * 12.200}" width="6" height="7" rx="1.500"/><rect x="85" y="${11 + i * 12.200}" width="6" height="7" rx="1.500"/>`).join('') + '</g><circle cx="50" cy="70" r="6" fill="url(#g-sun)"/></svg>';
const cardName = (c) => `${NAMES[c.r - 1]} of ${SUITS[c.s]}`;

/**
 * @param t {
 *   id, name, icon, width, height, keywords, help,
 *   piles: [['tab', 0], ...], cols, col(pile): column it sits in, bottom: other piles sit under the columns,
 *   deal(settings, choice): a new game, status(game): text, options({ game, fresh, os, win, settings }): menu items,
 *   stuck: what to say when there is no hint, blocked(game): why the stock will not deal
 * }
 */
export const registerCards = (t) => register({
  id: t.id, name: t.name, icon: t.icon, category: 'Games', width: t.width, height: t.height, minWidth: 320, minHeight: 320, keywords: t.keywords,
  open(win, args, os) {
    const s = win.scope;
    let game = t.deal(settings), secs = 0, started = false, held = null, focusAt = { p: Math.max(0, t.piles.findIndex((p) => p[0] === 'stock')), n: -1 }, finishing = false, cele = null, W = 80, H = 112;
    const table = h('div', { class: `cards table-${t.id}`, role: 'application', 'aria-label': `${t.name} table. Use arrow keys to move, Space to pick up and put down, H for a hint.`, tabIndex: 0, 'data-autofocus': '' });
    const status = h('div', { class: 'statusbar' }, h('span'), h('span'));
    const els = new Map();
    const PILES = t.piles, COLS = t.cols;
    const key = (p) => p.join('');
    const slots = PILES.map((p) => { const e = h('div', { class: `slot slot-${p[0]}`, dataset: { pile: key(p) } }); return e; });
    const find = (k) => PILES.find((p) => key(p) === k);

    function make(c) { const e = h('div', { class: 'card' }, h('div', { class: 'card-face' }, svg(faceArt(c))), h('div', { class: 'card-back' }, svg(BACK))); e._id = c.id; return e; }
    const stats = () => settings.get('cardStats')[t.id] || { played: 0, won: 0 };
    const record = (k) => { const all = settings.get('cardStats'), a = stats(); settings.set('cardStats', { ...all, [t.id]: { ...a, [k]: a[k] + 1 } }); };
    function fresh(choice) {
      stopParty();
      finishing = false;
      held = null;
      game = t.deal(settings, choice);
      win.setTitle(t.title?.(game) || t.name);
      secs = 0; started = false;
      els.clear();
      for (const p of PILES) for (const c of game.pile(p)) els.set(c.id, make(c));
      table.replaceChildren(...slots, ...els.values());
      layout(false);
      play('card');
    }
    const pos = (p) => {
      const gap = Math.max(3, (table.clientWidth - W * COLS) / (COLS + 1)), x = gap + t.col(p) * (W + gap), tab = p[0] === 'tab';
      return { x, y: t.bottom ? (tab ? 10 : table.clientHeight - H - 8) : tab ? H + gap * 0.6 + 22 : 10, gap };
    };
    function spread(p) {
      const pile = game.pile(p), base = pos(p);
      if (p[0] !== 'tab') return pile.map((_, i) => ({ x: base.x + (p[0] === 'waste' ? Math.max(0, i - Math.max(0, pile.length - Math.min(3, game.draw))) * (game.draw === 3 ? Math.min(W * 0.24, base.gap + 6) : 0) : 0), y: base.y }));
      const room = table.clientHeight - base.y - H - 8 - (t.bottom ? H + 10 : 0), up = Math.max(W < 45 ? 20 : 16, H * 0.24), down = Math.max(6, H * 0.09);
      const want = pile.slice(0, -1).reduce((t, c) => t + (c.up ? up : down), 0), k = want > room && want ? Math.max(0.25, room / want) : 1;
      let y = base.y;
      return pile.map((c) => { const at = { x: base.x, y }; y += (c.up ? up : down) * k; return at; });
    }
    function layout(animate = true) {
      W = Math.min(100, Math.max(26, (table.clientWidth - (COLS + 1) * (COLS > 8 ? 4 : 6)) / COLS));
      W = Math.min(W, table.clientHeight / (t.bottom ? 5 : 4.700));
      H = W * 1.400;
      table.style.setProperty('--cw', `${W}px`);
      table.style.setProperty('--ch', `${H}px`);
      table.classList.toggle('still', !animate || reducedMotion());
      PILES.forEach((p, i) => {
        const b = pos(p);
        Object.assign(slots[i].style, { transform: `translate(${b.x}px, ${b.y}px)` });
        const at = spread(p);
        game.pile(p).forEach((c, n) => {
          const e = els.get(c.id);
          e._pile = p; e._n = n;
          e.classList.toggle('up', c.up);
          e.style.zIndex = n + 1;
          e.style.transform = `translate(${at[n].x}px, ${at[n].y}px)`;
          e.setAttribute('aria-label', c.up ? cardName(c) : 'Face-down card');
        });
      });
      slots[PILES.findIndex((p) => p[0] === 'stock')]?.classList.toggle('spent', !game.stock.length && !game.waste?.length);
      mark();
      status.firstChild.textContent = game.won ? 'You won!' : t.status(game);
      status.lastChild.textContent = `Time: ${formatTime(secs)}   Moves: ${game.moves}`;
    }
    const mark = () => {
      table.querySelectorAll('.cursor,.held').forEach((e) => e.classList.remove('cursor', 'held'));
      if (held) game.pile(held.p).slice(held.n).forEach((c) => els.get(c.id).classList.add('held'));
      if (!table.matches(':focus-visible')) return;
      const p = PILES[focusAt.p], pile = game.pile(p), n = Math.min(pile.length - 1, focusAt.n < 0 ? pile.length - 1 : focusAt.n);
      (n >= 0 ? els.get(pile[n].id) : slots[focusAt.p]).classList.add('cursor');
    };
    function did(ok, sound = 'card') {
      if (ok) { if (!started) record('played'); started = true; play(sound); }
      held = null;
      layout();
      if (ok && game.won) win_();
      return ok;
    }
    const auto = (p) => { const to = game.foundationFor(p); return to ? did(game.move(p, game.pile(p).length - 1, to)) : false; };
    function finish() { if (finishing || !game.canFinish) return; finishing = true; const step = () => { if (!finishing) return; if (!game.autoStep()) { finishing = false; return; } did(true); if (!game.won) s.timeout(step, 90); else finishing = false; }; step(); }
    function win_() { play('win'); record('won'); os.announce('You won.'); party(); }
    function party() { // cards tumble off the foundations
      if (reducedMotion()) return;
      const cv = h('canvas', { class: 'party', 'aria-hidden': 'true' });
      table.append(cv);
      cv.width = table.clientWidth; cv.height = table.clientHeight;
      const x = cv.getContext('2d'), order = [];
      for (let k = 1; k <= 13; k++) for (let f = 0; f < game.found.length; f++) order.push({ f, c: game.found[f].at(-k) });
      const drops = []; let next = 0, t0 = 0;
      const stop = s.loop((now) => {
        t0 ||= now;
        if (next < order.length && now - t0 > next * 130) { const o = order[next++], b = pos(['found', o.f]); drops.push({ x: b.x, y: b.y, vx: (Math.random() < 0.5 ? -1 : 1) * (1 + Math.random() * 3.500), vy: -2 - Math.random() * 3, c: o.c }); }
        for (const d of drops) {
          d.vy += 0.32; d.x += d.vx; d.y += d.vy;
          if (d.y + H > cv.height) { d.y = cv.height - H; d.vy *= -0.82; }
          x.fillStyle = '#fff'; x.strokeStyle = '#4d5a72'; x.beginPath(); x.roundRect(d.x, d.y, W, H, 5); x.fill(); x.stroke();
          x.fillStyle = INK[d.c.s]; x.font = `700 ${W * 0.26}px Georgia, serif`; x.fillText(RANK[d.c.r - 1], d.x + 5, d.y + W * 0.28);
          x.save(); x.translate(d.x + W / 2, d.y + H / 2); x.scale(W / 45, W / 45); x.fill(new Path2D(PIP[d.c.s])); x.restore();
        }
        return next < order.length || drops.some((d) => d.x > -W && d.x < cv.width);
      });
      cele = () => { stop(); cv.remove(); cele = null; };
    }
    const stopParty = () => cele?.();

    function deal() { if (!game.deal) return; if (!did(game.deal()) && game.stock.length && t.blocked) os.dialogs.alert({ title: t.name, owner: win, text: t.blocked }); }

    // ---- Pointer ----
    const hit = (e) => { const c = e.target.closest('.card'); if (c) return { p: c._pile, n: c._n }; const sl = e.target.closest('.slot'); return sl ? { p: find(sl.dataset.pile), n: -1 } : null; };
    let lastTap = { id: null, t: 0 };
    s.on(table, 'pointerdown', (e) => {
      if (e.button !== 0 || finishing) return;
      if (cele) { stopParty(); return; }
      const at = hit(e);
      if (!at) { held = null; mark(); return; }
      e.preventDefault();
      table.focus({ preventScroll: true });
      if (at.p[0] === 'stock') { deal(); return; }
      if (!game.canLift(at.p, at.n)) return;
      const cards = game.pile(at.p).slice(at.n), nodes = cards.map((c) => els.get(c.id));
      const id = cards[0].id, again = lastTap.id === id && performance.now() - lastTap.t < 420;
      const d = s.child('card-drag'), base = spread(at.p).slice(at.n), sx = e.clientX, sy = e.clientY;
      let moved = false;
      d.on(window, 'pointermove', (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        if (ev.pointerType === 'mouse' && !ev.buttons) { d.dispose(); layout(); return; }
        const dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (!moved && Math.hypot(dx, dy) < 5) return;
        moved = true;
        nodes.forEach((n, i) => { n.classList.add('dragging'); n.style.zIndex = 500 + i; n.style.transform = `translate(${base[i].x + dx}px, ${base[i].y + dy}px)`; });
      });
      d.add(() => nodes.forEach((n) => n.classList.remove('dragging')));
      const end = (ev, drop) => {
        if (ev.pointerId !== undefined && ev.pointerId !== e.pointerId) return;
        d.dispose();
        if (!moved) {
          lastTap = { id, t: performance.now() };
          if (drop && again && at.n === game.pile(at.p).length - 1) { lastTap.id = null; auto(at.p); }
          return;
        }
        const to = drop && best(nodes[0], at);
        did(!!to && game.move(at.p, at.n, to));
      };
      d.on(window, 'pointerup', (ev) => end(ev, true));
      d.on(window, 'pointercancel', (ev) => end(ev, false));
      d.on(window, 'blur', () => end({}, false));
    });
    /** The legal pile the dragged card overlaps most. */
    function best(node, at) {
      const r = node.getBoundingClientRect(), t = table.getBoundingClientRect(), x = r.left - t.left, y = r.top - t.top;
      let win1 = null, area = 0;
      for (const p of PILES) {
        if (!game.canDrop(at.p, at.n, p)) continue;
        // Anywhere along a column counts, not just its last card.
        const sp = spread(p), b = sp.at(-1) || pos(p), off = Math.max(0, pos(p).y - y, y - b.y);
        const a = Math.max(0, W - Math.abs(b.x - x)) * Math.max(0, H - off);
        if (a > area) { area = a; win1 = p; }
      }
      return win1;
    }
    s.on(table, 'contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); let any = false; while (game.autoStep()) any = true; if (any) did(true); });

    // ---- Keyboard: Space picks up, arrows aim, Space puts down ----
    s.on(table, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const p = PILES[focusAt.p], pile = game.pile(p);
      const k = e.key;
      const say = () => { const q = PILES[focusAt.p], l = game.pile(q), n = focusAt.n < 0 ? l.length - 1 : focusAt.n; os.announce(`${{ stock: 'Stock', waste: 'Waste', found: `Foundation ${q[1] + 1}`, cell: `Free cell ${q[1] + 1}`, tab: `Column ${q[1] + 1}` }[q[0]]}: ${l.length ? (l[n].up ? cardName(l[n]) : 'face-down card') : 'empty'}`); };
      const inTab = p[0] === 'tab', row = (tab) => PILES.map((q, i) => ({ i, c: t.col(q), tab: q[0] === 'tab' })).filter((q) => q.tab === tab);
      const across = () => { const c = t.col(p), l = row(!inTab); focusAt = { p: l.reduce((a, q) => (Math.abs(q.c - c) < Math.abs(a.c - c) ? q : a)).i, n: -1 }; };
      const enter = () => { across(); if (!held) focusAt.n = game.pile(PILES[focusAt.p]).findIndex((c) => c.up); };
      const n0 = focusAt.n < 0 ? pile.length - 1 : focusAt.n;
      if (k === 'ArrowLeft' || k === 'ArrowRight') { const l = row(inTab), at = l.findIndex((q) => q.i === focusAt.p); focusAt = { p: l[(at + (k === 'ArrowRight' ? 1 : -1) + l.length) % l.length].i, n: -1 }; say(); }
      else if (k === 'ArrowDown') { if (!inTab) { if (!t.bottom) enter(); } else if (!held && n0 >= 0 && n0 < pile.length - 1) focusAt.n = n0 + 1; else if (t.bottom) across(); say(); }
      else if (k === 'ArrowUp') { if (!inTab) { if (t.bottom) enter(); } else if (!held && n0 > 0 && pile[n0 - 1].up) focusAt.n = n0 - 1; else if (!t.bottom) across(); say(); }
      else if (k === 'Escape' && held) held = null;
      else if (k === ' ' || k === 'Enter') {
        if (held) { const h0 = held; if (h0.p === p) held = null; else if (did(game.move(h0.p, h0.n, p))) focusAt.n = -1; else play('error'); }
        else if (p[0] === 'stock') deal();
        else { const n = focusAt.n < 0 ? pile.length - 1 : focusAt.n; if (k === 'Enter' && auto(p)) focusAt.n = -1; else if (game.canLift(p, n)) { held = { p, n }; os.announce(`Picked up ${cardName(pile[n])}`); } }
      } else if (k.toLowerCase() === 'd') deal();
      else if (k.toLowerCase() === 'h') hint();
      else return;
      e.preventDefault();
      layout();
    });
    for (const t of ['focus', 'blur']) s.on(table, t, mark);
    function hint() { const m = game.hint(); if (!m) { os.dialogs.alert({ title: t.name, owner: win, text: 'There are no more moves to suggest. You could undo a few steps or deal a new game.' }); return; } const p = game.pile(m.from), e = m.n < 0 ? slots[PILES.findIndex((q) => q[0] === m.from[0])] : els.get(p[m.n].id); const top = m.n < 0 && p.length ? els.get(p.at(-1).id) : e; top.classList.add('hint'); s.timeout(() => top.classList.remove('hint'), 1100); os.announce(m.n < 0 ? 'Hint: deal from the stock.' : `Hint: move ${cardName(p[m.n])}.`); }
    const undo = () => { if (finishing) return; stopParty(); if (game.undo()) { held = null; play('card'); layout(); } };
    const showStats = async () => { const a = stats(); if (await os.dialogs.confirm({ title: `${t.name} Statistics`, owner: win, icon: 'info', text: `Games played: ${a.played}\nGames won: ${a.won}\nWin rate: ${a.played ? Math.round(a.won / a.played * 100) : 0}%`, buttons: [{ label: '&Clear', value: true }, { label: 'OK', value: false }] })) settings.set('cardStats', { ...settings.get('cardStats'), [t.id]: { played: 0, won: 0 } }); };
    win.setMenu(() => [
      { label: '&Game', items: [{ label: t.newLabel || '&Deal', shortcut: 'F2', action: () => fresh() }, { sep: true }, { label: '&Undo', shortcut: 'Ctrl+Z', disabled: !game.canUndo || finishing, action: undo }, { label: '&Hint', shortcut: 'H', disabled: game.won, action: hint }, { label: '&Finish Game', disabled: !game.canFinish, action: finish }, { sep: true }, ...t.options({ game, fresh, os, win, settings }), { label: 'S&tatistics...', action: showStats }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Help', items: [{ label: '&How to play', icon: 'help', action: () => os.dialogs.alert({ title: t.name, owner: win, text: t.help }) }, { label: '&All shortcuts', action: () => launch('help') }] },
    ]);
    win.keys({ ...t.keys?.({ game: () => game, fresh, os, win }), F2: () => fresh(), 'Mod+Z': undo });
    s.interval(() => { if (started && !game.won && !win.minimized && !document.hidden) { secs++; status.lastChild.textContent = `Time: ${formatTime(secs)}   Moves: ${game.moves}`; } }, 1000);
    win.body.append(table, status);
    const ro = new ResizeObserver(() => { if (game) layout(false); });
    ro.observe(table);
    s.add(() => ro.disconnect());
    fresh();
    win.debug = { get game() { return game; }, layout, did };
  },
});
