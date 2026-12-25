// The green table that Hearts and Spades share: four seats, the trick in the
// middle, and playing a card by mouse, touch or keyboard.
import { h, reducedMotion } from '../core/util.js';
import { settings } from '../core/settings.js';
import { cardEl, cardName } from './card-art.js';

// The other players are named after the desktop's three projects' own tools: a lens, a lease and a level.
export const NAMES = ['You', 'Lens', 'Lease', 'Level'];

/**
 * o.kind and o.label name the table. o.game() is the current game, o.choose(i)
 * handles a card of the person's hand and o.enter() the Enter key (true when
 * handled). o.draw(ctx) runs at the end of every layout.
 */
export function trickTable(win, o) {
  const s = win.scope, table = h('div', { class: `cards tricks ${o.kind}`, tabIndex: 0, role: 'application', 'data-autofocus': '', 'aria-label': o.label });
  const status = h('div', { class: 'statusbar', role: 'status' }, h('span'), h('span')), els = new Map(), who = NAMES.map((n, p) => h('div', { class: `seat seat-${p}` }, h('b', null, n), h('span')));
  let W = 80, H = 112, beat = null;
  const hand = () => o.game().hands[0];
  const t = {
    table, status, who, els, at: 0, busy: false,
    get waiting() { return !!beat; },
    get hand() { return hand(); },
    get myTurn() { const g = o.game(); return g.phase === 'play' && g.turn === 0 && !t.busy; },
    say(text) { if (status.firstChild.textContent !== text) status.firstChild.textContent = text; },
    after(ms, fn) { beat?.dispose(); beat = s.child('beat'); beat.timeout(() => { beat = null; fn(); }, reducedMotion() ? Math.min(ms, 350) : ms); },
    stop() { beat?.dispose(); beat = null; },
    deal(...extra) { t.at = 0; t.busy = false; els.clear(); for (const c of o.game().hands.flat()) els.set(c.id, cardEl(c)); table.replaceChildren(...who, ...els.values(), ...extra); t.layout(false); },
    /** Moves the cursor onto a card that may be played, and says which. */
    cue(os) { const l = o.game().legal(); if (!l.some((c) => c.id === hand()[t.at]?.id)) t.at = Math.max(0, hand().findIndex((c) => c.id === l[0].id)); t.layout(); os.announce(`Your turn. ${cardName(hand()[t.at])}.`); },
    layout(animate = true) {
      const game = o.game(), w = table.clientWidth, th = table.clientHeight; if (!w || !th) return;
      table.classList.toggle('still', !animate);
      W = Math.round(Math.min(92, Math.max(46, w / (w < 500 ? 6.2 : 8)), th / 5.200)); H = Math.round(W * 1.400);
      table.style.setProperty('--cw', `${W}px`); table.style.setProperty('--ch', `${H}px`);
      const put = (c, x, y, z, up, turn = 0) => { const e = els.get(c.id); if (!e) return; e.classList.toggle('up', up); e.hidden = false; e.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)${turn ? ` rotate(${turn}deg)` : ''}`; e.style.zIndex = z; };
      const mine = hand(), gap = Math.min(W * 0.62, (w - W - 16) / Math.max(1, mine.length - 1)), x0 = (w - W - gap * (mine.length - 1)) / 2, legal = new Set(t.myTurn ? game.legal().map((c) => c.id) : []);
      mine.forEach((c, i) => { const e = els.get(c.id); put(c, x0 + i * gap, th - H - 10 - (o.lifted?.(c) ? 16 : 0), 100 + i, true); e.classList.toggle('cursor', i === t.at && document.activeElement === table); e.classList.toggle('dim', t.myTurn && !legal.has(c.id)); e.setAttribute('aria-label', cardName(c)); });
      const small = (n, room) => Math.min(W * 0.24, room / Math.max(1, n));
      for (const [p, spot] of [[1, (i, n) => [8 - W * 0.35, th * 0.44 - H / 2 + (i - n / 2) * small(n, th * 0.38), 90]], [2, (i, n) => [w / 2 - W / 2 + (i - n / 2) * small(n, w * 0.4), 24 - H * 0.42, 0]], [3, (i, n) => [w - W * 0.65 - 8, th * 0.44 - H / 2 + (i - n / 2) * small(n, th * 0.38), 90]]]) game.hands[p].forEach((c, i, l) => { const [x, y, r] = spot(i, l.length); put(c, x, y, 10 + i, false, r); els.get(c.id).classList.remove('cursor', 'dim'); });
      const cx = w / 2 - W / 2, cy = th * 0.46 - H / 2, off = [[0, H * 0.3], [-W * 0.8, 0], [0, -H * 0.46], [W * 0.8, 0]];
      game.trick.forEach(({ p, card }, i) => { put(card, cx + off[p][0], cy + off[p][1], 60 + i, true); els.get(card.id).classList.remove('cursor', 'dim'); });
      game.taken.forEach((l, p) => l.forEach((c) => { const e = els.get(c.id); if (!e) return; const to = [[w / 2 - W / 2, th + 20], [-W - 20, cy], [cx, -H - 20], [w + 20, cy]][p]; e.classList.remove('cursor', 'dim'); e.style.transform = `translate(${to[0]}px, ${to[1]}px)`; }));
      who.forEach((e, p) => e.classList.toggle('on', ['play', 'bid'].includes(game.phase) && game.turn === p));
      o.draw(game);
    },
  };
  s.on(table, 'pointerdown', (e) => { if (e.button) return; const c = e.target.closest('.card'); if (!c) return; const i = hand().findIndex((x) => x.id === c._id); if (i < 0) return; e.preventDefault(); table.focus({ preventScroll: true }); o.choose(i); });
  s.on(table, 'keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target !== table) return; const n = hand().length; if (!n) return;
    const usable = () => (t.myTurn ? hand().map((c, i) => (o.game().legal().includes(c) ? i : -1)).filter((i) => i >= 0) : hand().map((_, i) => i));
    const go = (d) => { const l = usable(), k = l.indexOf(t.at); t.at = l[(k + d + l.length) % l.length]; t.layout(); o.announce(cardName(hand()[t.at])); };
    const f = { ArrowLeft: () => go(-1), ArrowRight: () => go(1), Home: () => { t.at = 0; t.layout(); }, End: () => { t.at = n - 1; t.layout(); }, ' ': () => o.choose(t.at), Enter: () => { if (!o.enter?.()) o.choose(t.at); } }[e.key];
    if (f) { e.preventDefault(); f(); }
  });
  for (const type of ['focus', 'blur']) s.on(table, type, () => t.layout());
  win.body.append(table, status);
  const ro = new ResizeObserver(() => { if (o.game()) t.layout(false); }); ro.observe(table); s.add(() => ro.disconnect());
  return t;
}

/** Games started and won, kept with the other card games. */
export const record = (id) => settings.get('cardStats')[id] || { played: 0, won: 0 };
export const count = (id, key) => settings.set('cardStats', { ...settings.get('cardStats'), [id]: { ...record(id), [key]: record(id)[key] + 1 } });
export const showRecord = (os, win, id, name) => { const a = record(id); return os.dialogs.alert({ title: `${name} Statistics`, owner: win, text: `Games started: ${a.played}\nGames won: ${a.won}` }); };
/** The score sheet: a head, one row a hand, and the sum. */
export const scoreSheet = (os, win, { title, note, ok = 'OK', head, rows, sum }) => {
  const row = (l, cls) => h('tr', { class: cls }, l.map((v) => h('td', null, String(v))));
  return os.dialogs.modal({ title, owner: win, width: 320, build(w, done) { w.body.append(h('div', { class: 'tool-pad' }, note ? h('p', null, note) : null, h('table', { class: 'score-sheet' }, h('thead', null, h('tr', null, head.map((n) => h('th', null, n)))), h('tbody', null, rows.map((r) => row(r, null)), row(sum, 'sum')))), h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', 'data-autofocus': '', onclick: () => done(true) }, ok))); } });
};
