// The Address bar and the standard buttons, for windows that look like folders
// without being one: Control Panel, Search Results, and Printers and Faxes.
import { launch, getApp } from '../core/registry.js';
import { runCommand } from '../apps/system.js';
import { h } from '../core/util.js';
import { icon } from '../core/icons.js';
import { TRASH } from '../core/vfs.js';
import { barButton } from './toolbar.js';

const PLACES = [['desktop', 'Desktop', 'desktop'], ['documents', 'My Documents', 'documents'], ['pictures', 'My Pictures', 'pictures'], ['music', 'My Music', 'music'], ['computer', 'My Computer', 'computer'], ['network', 'My Network Places', 'network'], [TRASH, 'Recycle Bin', 'recycle']];
const open = (id) => launch('explorer', { folder: id });
/** The usual places, as menu lines, with the window's own name first. */
const usual = (win) => () => [{ label: getApp(win.appId).name, icon: win.iconName, radio: true, action: () => {} }, { sep: true }, ...PLACES.map(([id, label, ic]) => ({ label, icon: ic, action: () => open(id) })), { label: 'Control Panel', icon: 'control', action: () => launch('control') }];

/**
 * `take(text)` may deal with what was typed itself, and then returns true.
 * Anything else runs as it would from the Run box.
 */
export function addressBar(os, win, { menu = usual(win), menuLabel = 'Places', take = () => false } = {}) {
  let name = win.title, pic = win.iconName;
  const field = h('input', { class: 'field', type: 'text', 'aria-label': 'Address', autocomplete: 'off', spellcheck: false }), mark = h('span', { class: 'addr-icon' });
  const show = () => { field.value = name; mark.replaceChildren(icon(pic, 16)); };
  const visit = () => {
    const v = field.value.trim(), place = PLACES.find(([, label]) => label.toLowerCase() === v.toLowerCase());
    if (v && v !== name && !take(v)) { if (place) open(place[0]); else if (!runCommand(os, v)) os.dialogs.error(`Windows cannot find "${v}". Check the spelling and try again.`, 'Address Bar', win); }
    show();
  };
  const drop = h('button', { type: 'button', class: 'addr-drop', 'aria-label': menuLabel, 'aria-haspopup': 'menu', onclick: () => os.menu(menu, { anchor: field, side: 'below' }, { label: menuLabel }) });
  field.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); visit(); } else if (e.key === 'Escape') { e.stopPropagation(); show(); field.select(); } }); field.addEventListener('focus', () => field.select());
  win.keys({ 'Alt+D': () => field.focus(), F4: () => (el.hidden ? false : drop.click()) });
  const el = h('div', { class: 'addressbar' }, h('span', { 'aria-hidden': 'true' }, 'Address'), h('div', { class: 'addr-box' }, mark, field, drop), h('button', { type: 'button', class: 'tool-btn go-btn', onclick: visit }, icon('go', 18), h('span', null, 'Go')));
  show();
  return { el, field, set(text, ic = pic) { name = text; pic = ic; show(); } };
}

/**
 * Both bars for a window that opens from Control Panel. Nothing comes before or after it,
 * so Back and Forward stay grey, as in a folder just opened. `views()`, if any, are the lines under Views.
 */
export function panelBars(os, win, views) {
  const up = () => launch('control'), find = () => launch('search'), still = (label, ic) => { const b = barButton(label, ic, () => {}); b.disabled = true; return b; }, line = () => h('span', { class: 'tool-sep' });
  win.body.classList.add('folderlike'); win.keys({ 'Alt+ArrowUp': up, F3: find });
  return [h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Navigation' }, still('Back', 'back'), still('Forward', 'forward'), barButton('Up', 'up', up), line(), barButton('Search', 'search', find, 'Search', { always: true }), ...(views ? [line(), barButton('Views', 'pictures', (e) => os.menu(views, { anchor: e.currentTarget, side: 'below' }, { label: 'View' }), 'Views', { menu: true })] : [])), addressBar(os, win).el];
}
