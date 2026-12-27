// A toolbar whose buttons can be chosen, as in Windows Explorer and Internet Explorer:
// which ones, in which order, with or without words, large or small.
import { settings } from '../core/settings.js';
import { h } from '../core/util.js';
import { icon } from '../core/icons.js';

const TEXTS = [['all', 'Show text labels'], ['selective', 'Selective text on right'], ['none', 'No text labels']], SIZES = [['small', 'Small icons'], ['large', 'Large icons']];
const LINE = '|';

/** One button. `word` is what it says under Show text labels; with `always` also beside the picture. */
export const barButton = (label, ic, fn, word = label, { always = false, menu = false } = {}) => h('button', { type: 'button', class: `tool-btn${menu ? ' has-arrow' : ''}`, 'aria-label': label, title: label, 'aria-haspopup': menu ? 'menu' : null, onclick: fn }, icon(ic, 24), h('span', { class: always ? 'word' : 'word more' }, word));

/**
 * `buttons` is a list of { id, label, icon, els, can }: `els` go on the bar together, and `can()` says when the button works.
 * `tail` always stays at the end. `bars()` gives the other lines of the toolbar's right-click menu.
 */
export function customBar(os, win, { key, label, buttons, tail = [], bars }) {
  const el = h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': label }), byId = new Map(buttons.map((b) => [b.id, b]));
  const now = () => settings.get(key), items = () => now().items.filter((id) => id === LINE || byId.has(id));
  function refresh() { for (const b of buttons) if (b.can) b.els[0].disabled = !b.can(); }
  function draw() { el.dataset.text = now().text; el.dataset.size = now().size; el.replaceChildren(...items().flatMap((id) => (id === LINE ? [h('span', { class: 'tool-sep' })] : byId.get(id).els)), ...tail); refresh(); }
  const customize = () => os.dialogs.modal({ title: 'Customize Toolbar', owner: win, width: 560, build: (box, done) => customizer(box, done, key, byId, items) });
  const menu = () => [...bars(), { sep: true }, { label: '&Customize...', action: customize }];
  win.scope.on(el, 'contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); os.menu(menu, { x: e.clientX, y: e.clientY }, { label: 'Toolbars' }); });
  win.scope.on(settings, key, draw); draw();
  return { el, refresh, menu };
}

function customizer(box, done, key, byId, items) {
  const put = (part) => settings.set(key, { ...settings.get(key), items: items(), ...part });
  const pick = { left: 0, right: 0 }, spare = () => [LINE, ...[...byId.keys()].filter((id) => !items().includes(id))];
  const list = (side, name, act) => {
    const el = h('div', { class: 'fav-list', role: 'listbox', tabIndex: 0, 'aria-label': name });
    el.addEventListener('keydown', (e) => { const n = (side === 'left' ? spare() : items()).length, to = { ArrowDown: pick[side] + 1, ArrowUp: pick[side] - 1, Home: 0, End: n - 1 }[e.key]; if (to !== undefined) { e.preventDefault(); pick[side] = Math.max(0, Math.min(n - 1, to)); draw(); } else if (e.key === (side === 'left' ? 'Enter' : 'Delete')) { e.preventDefault(); act(); } });
    el.addEventListener('dblclick', act); return el;
  };
  const add = () => { const all = items(), id = spare()[pick.left], at = all.length ? pick.right : 0; all.splice(at, 0, id); pick.right = Math.min(at + 1, all.length - 1); put({ items: all }); draw(); };
  const remove = () => { const all = items(); if (!all.length) return; all.splice(pick.right, 1); put({ items: all }); draw(); };
  const move = (d) => { const all = items(), to = pick.right + d; [all[pick.right], all[to]] = [all[to], all[pick.right]]; pick.right = to; put({ items: all }); draw(); };
  const left = list('left', 'Available toolbar buttons', add), right = list('right', 'Current toolbar buttons', remove); left.dataset.autofocus = '';
  const btn = (label, fn) => h('button', { type: 'button', class: 'btn', onclick: fn }, label);
  const bAdd = btn('Add \u2192', add), bRemove = btn('\u2190 Remove', remove), bUp = btn('Move Up', () => move(-1)), bDown = btn('Move Down', () => move(1));
  const choice = (label, part, all) => { const el = h('select', { class: 'field', id: `tb-${part}-${box.id}` }, all.map(([v, l]) => h('option', { value: v }, l))); el.addEventListener('change', () => put({ [part]: el.value })); return [h('label', { for: el.id }, label), el]; };
  const text = choice('Text options:', 'text', TEXTS), size = choice('Icon options:', 'size', SIZES);
  function fill(el, side, ids) {
    pick[side] = Math.max(0, Math.min(pick[side], ids.length - 1)); const uid = `tb-${side}-${box.id}-`;
    el.replaceChildren(...ids.map((id, i) => { const b = byId.get(id); return h('div', { role: 'option', id: uid + i, 'aria-selected': String(i === pick[side]), onclick: () => { pick[side] = i; draw(); } }, b ? icon(b.icon, 16) : h('i', { class: 'bar-line', 'aria-hidden': 'true' }), h('span', null, b ? b.label : 'Separator')); }));
    if (ids.length) el.setAttribute('aria-activedescendant', uid + pick[side]); else el.removeAttribute('aria-activedescendant');
    el.children[pick[side]]?.scrollIntoView({ block: 'nearest' });
  }
  function draw() {
    const all = items(), held = document.activeElement; fill(left, 'left', spare()); fill(right, 'right', all);
    bRemove.disabled = !all.length; bUp.disabled = !all.length || !pick.right; bDown.disabled = pick.right >= all.length - 1; bAdd.disabled = all.length >= 40; text[1].value = settings.get(key).text; size[1].value = settings.get(key).size;
    if (held?.disabled) right.focus();
  }
  box.body.append(h('div', { class: 'bar-custom' },
    h('div', { class: 'bar-pick' }, h('b', { 'aria-hidden': 'true' }, 'Available toolbar buttons:'), left), h('div', { class: 'bar-moves' }, bAdd, bRemove), h('div', { class: 'bar-pick' }, h('b', { 'aria-hidden': 'true' }, 'Current toolbar buttons:'), right),
    h('div', { class: 'bar-moves' }, btn('Close', () => done(null)), btn('Reset', () => { settings.set(key, settings.default(key)); pick.left = pick.right = 0; draw(); }), bUp, bDown)), h('div', { class: 'bar-looks' }, text, size));
  draw();
}
