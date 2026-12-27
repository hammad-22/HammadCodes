// What the games with levels share: the window with the best score of each level.
import { h } from '../core/util.js';
import { settings } from '../core/settings.js';

export const bestOf = (key, i) => settings.get(key)[i] || 0;
/** `key` is the setting that holds { level: score }; `what` is what a level is called. */
export const bestScores = (os, win, key, what, names) => os.dialogs.modal({ title: 'Best Scores', owner: win, width: 330, build(w, done) {
  const list = h('table', { class: 'ink-scores' }), draw = () => list.replaceChildren(
    h('thead', null, h('tr', null, h('th', { scope: 'col' }, what), h('th', { scope: 'col' }, 'Score'))),
    h('tbody', null, names.map((name, i) => h('tr', null, h('td', null, `${i + 1}. ${name}`), h('td', null, bestOf(key, i) || '-')))),
    h('tfoot', null, h('tr', null, h('th', { scope: 'row' }, 'Total'), h('td', null, names.reduce((n, _, i) => n + bestOf(key, i), 0)))));
  draw(); w.body.append(h('div', { class: 'tool-pad' }, list), h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', onclick: () => { settings.set(key, {}); draw(); } }, 'Reset Scores'), h('button', { type: 'button', class: 'btn', 'data-autofocus': '', onclick: () => done(true) }, 'OK')));
} });
const notes = (list, gap) => (tone) => list.forEach((f, i) => tone({ f, t: i * gap, d: 0.4, v: 0.12 }));
export const wonTune = notes([523, 659, 784, 1047], 0.11), lostTune = notes([392, 330, 262], 0.17);
