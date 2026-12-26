// The option windows and score windows of the card games and Minesweeper.
import { h } from '../core/util.js';
import { settings } from '../core/settings.js';
import { BACKS, newBacks } from './card-art.js';

const tick = (label, value, props = {}) => { const box = h('input', { type: 'checkbox', checked: value, ...props }); return [box, h('label', { class: 'check-row' }, box, ` ${label}`)]; };
const choice = (win, legend, list, value, onPick) => h('fieldset', null, h('legend', null, legend), list.map(([v, t]) => { const r = h('input', { type: 'radio', name: `${legend}-${win.id}`, value: v, checked: v === value }); r.addEventListener('change', () => onPick(v)); return h('label', { class: 'check-row' }, r, ` ${t}`); }));
/** A small form with OK and Cancel. build(win) gives { body, read }; read() returns the answer or null to stay open. */
const ask = (os, owner, title, width, build) => os.dialogs.modal({ title, owner, width, className: 'game-options', build(win, done) {
  const { body, read } = build(win);
  win.body.append(h('form', { class: 'dialog-form', onsubmit: (e) => { e.preventDefault(); const v = read(); if (v) done(v); } }, body, h('div', { class: 'button-row' }, h('button', { type: 'submit', class: 'btn' }, 'OK'), h('button', { type: 'button', class: 'btn', onclick: () => done(null) }, 'Cancel'))));
  const first = win.el.querySelector('input'); (first?.type === 'radio' ? [...win.el.querySelectorAll('input')].find((i) => i.name === first.name && i.checked) || first : first)?.setAttribute('data-autofocus', '');
} });

export const solitaireOptions = (os, owner) => ask(os, owner, 'Options', 330, (win) => {
  const now = settings.get('solitaireOptions'); let draw = settings.get('solitaireDraw'), { scoring } = now;
  const [timed, a] = tick('Timed game', now.timed), [status, b] = tick('Status bar', now.status), [outline, c] = tick('Outline dragging', now.outline), [keep, d] = tick('Keep score', now.keep);
  const lock = () => { keep.disabled = scoring !== 'vegas'; }; lock();
  return { body: [h('div', { class: 'two-up' }, choice(win, 'Draw', [[1, 'Draw One'], [3, 'Draw Three']], draw, (v) => { draw = v; }), choice(win, 'Scoring', [['standard', 'Standard'], ['vegas', 'Vegas'], ['none', 'None']], scoring, (v) => { scoring = v; lock(); })), h('div', { class: 'two-up' }, h('div', null, a, b), h('div', null, c, d))],
    read: () => ({ draw, scoring, timed: timed.checked, status: status.checked, outline: outline.checked, keep: keep.checked }) };
});

export async function cardBack(os, owner) {
  let pick = settings.get('cardBack');
  const v = await ask(os, owner, 'Select Card Back', 350, (win) => ({ read: () => pick, body: h('div', { class: 'back-grid', role: 'radiogroup', 'aria-label': 'Card back' }, BACKS.map(([id, name, art]) => { const r = h('input', { type: 'radio', name: `back-${win.id}`, value: id, checked: id === pick, 'aria-label': name }), t = document.createElement('template'); t.innerHTML = art; r.addEventListener('change', () => { pick = id; }); return h('label', { title: name }, r, t.content); })) }));
  if (v) { settings.set('cardBack', v); newBacks(); }
}

export const freecellOptions = (os, owner) => ask(os, owner, 'FreeCell Options', 330, () => {
  const now = settings.get('freecellOptions'), [messages, a] = tick('Display messages on illegal moves', now.messages), [quick, b] = tick('Quick play (no animation)', now.quick), [cell, c] = tick('Double click moves card to free cell', now.cell);
  return { body: [a, b, c], read: () => ({ messages: messages.checked, quick: quick.checked, cell: cell.checked }) };
});

export const spiderLevel = (os, owner) => ask(os, owner, 'Difficulty', 300, (win) => { let suits = settings.get('spiderSuits'); return { body: choice(win, 'Select the game difficulty level that you want', [[1, 'Easy: One Suit'], [2, 'Medium: Two Suits'], [4, 'Difficult: Four Suits']], suits, (v) => { suits = v; }), read: () => suits }; });

export const spiderOptions = (os, owner) => ask(os, owner, 'Spider Options', 350, () => {
  const now = settings.get('spiderOptions'), rows = [['deal', 'Animate when dealing cards'], ['suit', 'Animate when completing a suit'], ['autoSave', 'Automatically save game on exit'], ['autoOpen', 'Automatically open last saved game at startup'], ['askSave', 'Prompt before saving games'], ['askOpen', 'Prompt before opening saved games']].map(([k, t]) => [k, ...tick(t, now[k])]);
  return { body: rows.map((r) => r[2]), read: () => Object.fromEntries(rows.map(([k, box]) => [k, box.checked])) };
});

export const heartsOptions = (os, owner) => ask(os, owner, 'Hearts Options', 340, (win) => {
  const now = settings.get('heartsOptions'); let { speed } = now; const err = h('p', { class: 'field-error', role: 'alert' });
  const names = now.names.map((n, i) => h('input', { class: 'field', type: 'text', maxLength: 14, value: n, id: `hn-${win.id}-${i}` }));
  return { body: [choice(win, 'Animation speed', [['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast']], speed, (v) => { speed = v; }), h('fieldset', null, h('legend', null, 'Computer player names'), names.map((i, n) => h('p', { class: 'game-num' }, h('label', { for: i.id }, ['Left:', 'Across:', 'Right:'][n]), i))), err],
    read: () => { const list = names.map((i) => i.value.trim()), k = list.findIndex((n) => !n); if (k >= 0) { err.textContent = 'Every player needs a name.'; names[k].focus(); return null; } return { names: list, speed }; } };
});

/** Minesweeper's Custom Field. Numbers out of range are brought back in, as the old game did. */
export const customField = (os, owner, now) => ask(os, owner, 'Custom Field', 250, (win) => {
  const field = (id, label, value) => { const i = h('input', { class: 'field', type: 'text', inputMode: 'numeric', id: `${id}-${win.id}`, value }); return [i, h('p', { class: 'game-num' }, h('label', { for: i.id }, label), i)]; };
  const [tall, a] = field('mh', 'Height:', now.h), [wide, b] = field('mw', 'Width:', now.w), [mines, c] = field('mm', 'Mines:', now.mines), fit = (i, lo, hi, was) => Math.max(lo, Math.min(hi, Number.parseInt(i.value, 10) || was));
  return { body: [a, b, c], read: () => { const w = fit(wide, 9, 30, now.w), hh = fit(tall, 9, 24, now.h); return { w, h: hh, mines: fit(mines, 10, Math.min(667, (w - 1) * (hh - 1)), now.mines) }; } };
});

// ---- Statistics: games played and won, winning and losing streaks, and the best score.
const NONE = { played: 0, won: 0 }, session = {};
export const record = (id) => ({ ...NONE, ...settings.get('cardStats')[id] });
const put = (id, r) => settings.set('cardStats', { ...settings.get('cardStats'), [id]: r });
export const started = (id) => { const r = record(id); put(id, { ...r, played: r.played + 1 }); };
/** Notes how a game ended. A streak is positive for wins and negative for losses. */
export function ended(id, won, score) {
  const r = record(id), was = r.streak || 0, streak = won ? Math.max(0, was) + 1 : Math.min(0, was) - 1, s = (session[id] ||= { won: 0, lost: 0 });
  s[won ? 'won' : 'lost']++;
  put(id, { ...r, won: r.won + (won ? 1 : 0), streak, wins: Math.max(r.wins || 0, streak), losses: Math.max(r.losses || 0, -streak), ...(won && Number.isFinite(score) ? { best: Math.max(r.best ?? score, score) } : {}) });
}
export const statistics = (os, owner, id, name, live) => os.dialogs.modal({ title: `${name} Statistics`, owner, width: 310, build(win, done) {
  const box = h('div', { class: 'tool-pad game-stats' });
  const draw = () => {
    const r = record(id), s = session[id] || { won: 0, lost: 0 }, lost = Math.max(0, r.played - r.won - (live?.() ? 1 : 0)), rate = (w, l) => `${w + l ? Math.round(w / (w + l) * 100) : 0}%`, now = r.streak || 0, plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
    const part = (title, rows) => h('section', null, h('h3', null, title), h('dl', null, rows.map(([a, b]) => h('div', null, h('dt', null, a), h('dd', null, b)))));
    box.replaceChildren(part('This session', [['Win rate:', rate(s.won, s.lost)], ['Won:', s.won], ['Lost:', s.lost]]), part('Total', [['Games played:', r.played], ['Win rate:', rate(r.won, lost)], ['Won:', r.won], ['Lost:', lost], ...(Number.isFinite(r.best) ? [['High score:', r.best]] : [])]), part('Streaks', [['Most wins:', r.wins || 0], ['Most losses:', r.losses || 0], ['Current:', now < 0 ? plural(-now, 'loss', 'losses') : plural(now, 'win', 'wins')]]));
  };
  draw();
  win.body.append(box, h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', 'data-autofocus': '', onclick: () => done(true) }, 'OK'), h('button', { type: 'button', class: 'btn', onclick: async () => { if (await os.dialogs.confirm({ title: name, owner: win, icon: 'question', text: 'Are you sure you want to delete all statistics?' })) { delete session[id]; put(id, { ...NONE, played: live?.() ? 1 : 0 }); draw(); } } }, 'Clear')));
} });
