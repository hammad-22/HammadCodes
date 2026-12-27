// The table every card game is played on: drawing, dragging, keyboard play, undo,
// hints and the winning cascade. A game brings its rules and its layout.
import { register, launch } from '../core/registry.js';
import { h, formatTime, reducedMotion } from '../core/util.js';
import { settings } from '../core/settings.js';
import { cardEl, cardName, watcher, INK, PIP, RANK } from './card-art.js';
import { play } from '../core/sound.js';
import { started as noteStart, ended, statistics } from './game-options.js';

/**
 * @param t {
 *   id, name, icon, width, height, keywords, help,
 *   piles: [['tab', 0], ...], cols, col(pile): column it sits in, bottom: other piles sit under the columns,
 *   deal(settings, choice): a new game, status(game): text, options({ game, fresh, os, win, settings }): menu items,
 *   blocked: why the stock will not deal, tick(game, secs): every second, over(game, secs): the score once won,
 *   look(settings): { bar, clock, outline, still, dealing, suit, resign, double, messages }, keys(ctx), startup(settings), leave(game, secs)
 *   edges: the top row goes to both edges, king: a king watches from the gap that leaves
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

    // The king turns to the side the pointer is on, and has the whole table once the game is won.
    const king = t.king && h('div', { class: 'card-king', 'aria-hidden': 'true' }, watcher());
    if (king) s.on(table, 'pointermove', (e) => { const r = table.getBoundingClientRect(); if (e.clientY - r.top < H + 24) king.classList.toggle('left', e.clientX - r.left < r.width / 2); });
    const look = () => ({ bar: true, clock: true, dealing: true, suit: true, ...t.look?.(settings) });
    let savedAt = -1, noted = false, runsWere = 0; // the move a game was saved at, and whether its end is in the statistics
    const live = () => started && !game.won && !noted;
    const lose = () => { if (live() && savedAt !== game.moves) ended(t.id, false); noted = true; if (started) t.ends?.(game, settings); };
    /** A new game that first asks, where the game does, and counts the old one as lost. */
    async function renew(choice) {
      if (live() && look().resign && !(await os.dialogs.confirm({ title: t.name, owner: win, icon: 'question', text: 'Do you want to resign this game?' }))) return;
      if (!win.closed) fresh(choice);
    }
    function fresh(choice) {
      lose(); noted = false; savedAt = -1;
      stopParty();
      finishing = false;
      held = null;
      game = t.deal(settings, choice);
      win.setTitle(t.title?.(game) || t.name);
      secs = choice?.secs || 0; started = !!choice?.game?.moves; runsWere = runs(); // a saved game goes on, and was counted when it began
      els.clear();
      for (const p of PILES) for (const c of game.pile(p)) els.set(c.id, cardEl(c));
      table.replaceChildren(...slots, ...(king ? [king] : []), ...els.values());
      layout(false);
      play('card');
    }
    const pos = (p) => {
      const gap = Math.max(3, (table.clientWidth - W * COLS) / (COLS + 1)), x = gap + t.col(p) * (W + gap), tab = p[0] === 'tab';
      if (t.edges && !tab) { const c = t.col(p), w = W + 2; return { x: c < COLS / 2 ? 2 + c * w : table.clientWidth - 2 - (COLS - c) * w + 2, y: 2, gap }; }
      return { x, y: t.bottom ? (tab ? 10 : table.clientHeight - H - 8) : tab ? H + gap * 0.6 + 22 : 10, gap };
    };
    function spread(p) {
      const pile = game.pile(p), base = pos(p);
      if (p[0] === 'stock') return pile.map((_, i) => ({ x: base.x + Math.floor(i / 10) * (t.bottom ? -W * 0.17 : 2), y: base.y + (t.bottom ? 0 : Math.floor(i / 10)) })); // a thick deck, or one pile for each deal that is left
      if (p[0] !== 'tab') return pile.map((_, i) => ({ x: base.x + (p[0] === 'waste' ? Math.max(0, i - Math.max(0, pile.length - Math.min(3, game.draw))) * (game.draw === 3 ? Math.min(W * 0.24, base.gap + 6) : 0) : 0), y: base.y }));
      const room = table.clientHeight - base.y - H - 8 - (t.bottom ? H + 10 : 0), up = Math.max(W < 45 ? 20 : 16, H * 0.24), down = Math.max(6, H * 0.09);
      const want = pile.slice(0, -1).reduce((t, c) => t + (c.up ? up : down), 0), k = want > room && want ? Math.max(0.25, room / want) : 1;
      let y = base.y;
      return pile.map((c) => { const at = { x: base.x, y }; y += (c.up ? up : down) * k; return at; });
    }
    function layout(animate = true) {
      W = Math.min(100, Math.max(26, (table.clientWidth - (COLS + 1) * (COLS > 8 ? 4 : 6)) / COLS));
      W = Math.min(W, table.clientHeight / (t.bottom ? 5 : 4.700));
      if (t.king) W = Math.min(W, (table.clientWidth - 4 - 2 * COLS - (W < 50 ? 34 : 54)) / COLS);
      H = W * 1.400;
      if (king) { const gap = table.clientWidth - COLS * (W + 2), k = Math.min(gap - 8, H * 0.62); Object.assign(king.style, { width: `${k}px`, height: `${k * 1.150}px`, top: `${(H - k * 1.150) / 2 + 2}px` }); king.classList.toggle('won', !!game.won); }
      table.style.setProperty('--cw', `${W}px`);
      table.style.setProperty('--ch', `${H}px`);
      table.classList.toggle('still', !animate || reducedMotion() || !!look().still);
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
      slots[PILES.findIndex((p) => p[0] === 'stock')]?.classList.toggle('spent', !(game.canDeal ?? game.stock.length) && !game.stock.length);
      mark();
      status.firstChild.textContent = game.won ? 'You won!' : t.status(game);
      bar();
    }
    // Spider keeps its score on the table. A click on it points out a move, as in XP.
    const score = t.score && h('button', { type: 'button', class: 'score-box', title: 'Show a move', onclick: () => { hint(); table.focus(); } });
    const bar = () => { const l = look(); if (score) { if (!score.isConnected) table.append(score); const lines = t.score(game); score.replaceChildren(...lines.map(([k, v]) => h('span', null, h('b', null, k), String(v)))); score.setAttribute('aria-label', `${lines.map((x) => x.join(' ')).join(' ')} Show a move`); } status.hidden = !l.bar; status.lastChild.textContent = `${l.clock ? `Time: ${formatTime(secs)}   ` : ''}Moves: ${game.moves}`; };
    const runs = () => game.found.filter((f) => f.length === 13).length;
    const mark = () => {
      table.querySelectorAll('.cursor,.held').forEach((e) => e.classList.remove('cursor', 'held'));
      if (held) game.pile(held.p).slice(held.n).forEach((c) => els.get(c.id).classList.add('held'));
      if (!table.matches(':focus-visible')) return;
      const p = PILES[focusAt.p], pile = game.pile(p), n = Math.min(pile.length - 1, focusAt.n < 0 ? pile.length - 1 : focusAt.n);
      (n >= 0 ? els.get(pile[n].id) : slots[focusAt.p]).classList.add('cursor');
    };
    function did(ok, sound = 'card', animate = true) {
      if (ok) { if (!started) noteStart(t.id); started = true; play(sound); }
      held = null;
      const more = runs() > runsWere; runsWere = runs();
      layout(animate && !(more && !look().suit));
      if (ok && game.won) win_();
      return ok;
    }
    const auto = (p) => { const to = game.foundationFor(p) || (look().double && game.freeCell?.(p)); return to ? did(game.move(p, game.pile(p).length - 1, to)) : false; };
    function finish() { if (finishing || !game.canFinish) return; finishing = true; const step = () => { if (!finishing) return; if (!game.autoStep()) { finishing = false; return; } did(true); if (!game.won) s.timeout(step, 90); else finishing = false; }; step(); }
    function win_() { if (!noted) { const score = t.over?.(game, secs); noted = true; ended(t.id, true, score); t.ends?.(game, settings); layout(false); } play('win'); os.announce('You won.'); party(); }
    /** The old shortcut that wins at once. It never counts as a win. */
    function cheat() { if (!game.complete || game.won || finishing) return; if (!started) noteStart(t.id); started = true; lose(); game.complete(); held = null; layout(false); win_(); }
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

    function deal() { if (!game.deal) return; if (!did(game.deal(), 'card', look().dealing) && game.stock.length && t.blocked) os.dialogs.alert({ title: t.name, owner: win, text: t.blocked }); }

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
      if (!game.canLift(at.p, at.n)) { // dragging a run that is too long says why
        const say = game.whyNot && look().messages && at.n >= 0 && at.n < game.pile(at.p).length - 1 && game.whyNot(at.p, at.n);
        if (say) { const d = s.child('card-drag'); d.on(window, 'pointermove', (ev) => { if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) > 8) { d.dispose(); refuse(say); } }); for (const n of ['pointerup', 'pointercancel']) d.on(window, n, () => d.dispose()); }
        return;
      }
      const cards = game.pile(at.p).slice(at.n), nodes = cards.map((c) => els.get(c.id));
      const id = cards[0].id, again = lastTap.id === id && performance.now() - lastTap.t < 420;
      const d = s.child('card-drag'), base = spread(at.p).slice(at.n), sx = e.clientX, sy = e.clientY;
      let moved = false, ghost = null;
      d.on(window, 'pointermove', (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        if (ev.pointerType === 'mouse' && !ev.buttons) { d.dispose(); layout(); return; }
        const dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (!moved && Math.hypot(dx, dy) < 5) return;
        moved = true;
        if (look().outline) { // only a frame follows the pointer until the cards are let go
          if (!ghost) { ghost = h('div', { class: 'card-ghost', style: { height: `${H + base.at(-1).y - base[0].y}px` } }); table.append(ghost); }
          ghost.style.transform = `translate(${base[0].x + dx}px, ${base[0].y + dy}px)`; return;
        }
        nodes.forEach((n, i) => { n.classList.add('dragging'); n.style.zIndex = 500 + i; n.style.transform = `translate(${base[i].x + dx}px, ${base[i].y + dy}px)`; });
      });
      d.add(() => nodes.forEach((n) => n.classList.remove('dragging')));
      const end = (ev, drop) => {
        if (ev.pointerId !== undefined && ev.pointerId !== e.pointerId) return;
        d.dispose(); const at0 = (ghost || nodes[0]).getBoundingClientRect(); ghost?.remove();
        if (!moved) {
          lastTap = { id, t: performance.now() };
          if (drop && again && at.n === game.pile(at.p).length - 1) { lastTap.id = null; auto(at.p); }
          return;
        }
        const to = drop && best(at0, at), over = drop && !to && look().messages && game.whyNot && best(at0, at, true);
        did(!!to && game.move(at.p, at.n, to));
        if (over) refuse(game.whyNot(at.p, at.n, over));
      };
      d.on(window, 'pointerup', (ev) => end(ev, true));
      d.on(window, 'pointercancel', (ev) => end(ev, false));
      d.on(window, 'blur', () => end({}, false));
    });
    const refuse = (text) => os.dialogs.alert({ title: t.name, owner: win, text });
    /** The legal pile the dragged card overlaps most, or with `any`, the pile it lies on whether legal or not. */
    function best(r, at, any) {
      const t = table.getBoundingClientRect(), x = r.left - t.left, y = r.top - t.top;
      let win1 = null, area = 0;
      for (const p of PILES) {
        if (any ? p === at.p || p[0] === 'stock' : !game.canDrop(at.p, at.n, p)) continue;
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
      if (e.altKey && e.shiftKey && e.code === 'Digit2') { e.preventDefault(); cheat(); return; }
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
        if (held) { const h0 = held; if (h0.p === p) held = null; else if (did(game.move(h0.p, h0.n, p))) focusAt.n = -1; else { play('error'); if (look().messages && game.whyNot) refuse(game.whyNot(h0.p, h0.n, p)); } }
        else if (p[0] === 'stock') deal();
        else { const n = focusAt.n < 0 ? pile.length - 1 : focusAt.n; if (k === 'Enter' && auto(p)) focusAt.n = -1; else if (game.canLift(p, n)) { held = { p, n }; os.announce(`Picked up ${cardName(pile[n])}`); } }
      } else if (k.toLowerCase() === 'd') deal();
      else if (['h', 'm'].includes(k.toLowerCase())) hint();
      else return;
      e.preventDefault();
      layout();
    });
    for (const t of ['focus', 'blur']) s.on(table, t, mark);
    function hint() { const m = game.hint(); if (!m) { os.dialogs.alert({ title: t.name, owner: win, text: 'There are no more moves to suggest. You could undo a few steps or deal a new game.' }); return; } const p = game.pile(m.from), e = m.n < 0 ? slots[PILES.findIndex((q) => q[0] === m.from[0])] : els.get(p[m.n].id); const top = m.n < 0 && p.length ? els.get(p.at(-1).id) : e; top.classList.add('hint'); s.timeout(() => top.classList.remove('hint'), 1100); os.announce(m.n < 0 ? 'Hint: deal from the stock.' : `Hint: move ${cardName(p[m.n])}.`); }
    const undo = () => { if (finishing) return; stopParty(); if (game.undo()) { held = null; play('card'); layout(); } };
    const showStats = () => statistics(os, win, t.id, t.name, live);
    const ctx = { game: () => game, fresh: renew, restart: fresh, layout, os, win, settings, secs: () => secs, saved: () => { savedAt = game.moves; } };
    win.setMenu(() => [
      { label: '&Game', items: [{ label: t.newLabel || '&Deal', shortcut: 'F2', action: () => renew() }, { sep: true }, { label: '&Undo', shortcut: 'Ctrl+Z', disabled: !game.canUndo || finishing, action: undo }, { label: '&Hint', shortcut: 'H', disabled: game.won, action: hint }, { label: '&Finish Game', disabled: !game.canFinish, action: finish }, { sep: true }, ...t.options(ctx), { label: 'S&tatistics...', shortcut: 'F4', action: showStats }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      ...(t.dealMenu ? [{ label: 'D&eal!', action: () => deal() }] : []),
      { label: '&Help', items: [{ label: '&How to play', icon: 'help', action: () => os.dialogs.alert({ title: t.name, owner: win, text: t.help }) }, { label: '&All shortcuts', action: () => launch('help') }] },
    ]);
    win.keys({ ...t.keys?.(ctx), F2: () => renew(), F4: showStats, 'Mod+Z': undo });
    s.interval(() => { if (started && !game.won && !win.minimized && !document.hidden) { secs++; bar(); if (t.tick) { t.tick(game, secs); status.firstChild.textContent = t.status(game); } } }, 1000);
    win.body.append(table, status);
    const ro = new ResizeObserver(() => { if (game) layout(false); });
    ro.observe(table);
    s.add(() => ro.disconnect());
    fresh(t.startup?.(settings));
    s.add(() => { if (live()) t.leave?.(ctx); lose(); });
    win.debug = { get game() { return game; }, layout, did, deal };
  },
});
