// Menus: context menus, menu bars, flyouts. One menu chain is open at a time.
//
// Item: { label: '&Open', icon, shortcut, action, disabled, checked, radio,
//         bold, items (array or function), context (function giving the
//         items for a right-click on this item), sep: true }
import { h, clamp } from './util.js';
import { icon } from './icons.js';

/** How long the mouse waits on an item before its submenu opens. Tweak UI changes it. */
export const timing = { hover: 160 };
const chain = []; // open menus, outermost first
let opener = null;
let detach = null;
let closeCb = null;

export const menuOpen = () => chain.length > 0;

const parseLabel = (label) => {
  const i = label.replace(/&&/g, '\0\0').indexOf('&'); // && is a plain ampersand
  if (i < 0 || i === label.length - 1) return { text: label.replace(/&&/g, '&'), key: null, at: -1 };
  const before = label.slice(0, i).replace(/&&/g, '&');
  return { text: before + label.slice(i + 1).replace(/&&/g, '&'), key: label[i + 1].toLowerCase(), at: before.length };
};
/** Text with its access key underlined. */
export function accessLabel(label) {
  const { text, at } = parseLabel(label);
  return at < 0 ? [text] : [text.slice(0, at), h('u', null, text[at]), text.slice(at + 1)];
}
export const accessKey = (label) => parseLabel(label).key;
const resolveItems = (items) => (typeof items === 'function' ? items() : items) || [];

export function closeMenus({ refocus = true } = {}) {
  if (!chain.length) return;
  while (chain.length) chain.pop().el.remove();
  detach?.();
  detach = null;
  const back = opener, cb = closeCb;
  opener = null;
  closeCb = null;
  cb?.();
  if (refocus && back?.isConnected) back.focus({ preventScroll: true });
}
function closeFrom(depth) { while (chain.length > depth) { chain.pop().el.remove(); } for (const m of chain) if (chain.indexOf(m) === chain.length - 1) m.el.querySelectorAll('[aria-expanded="true"]').forEach((e) => e.setAttribute('aria-expanded', 'false')); }

/**
 * @param where { x, y } | { anchor, side: 'below' | 'above' | 'right' }
 * @param opts { label, onClose, onSide (dir) for menu bars, className, focus,
 *   rootClass and rootIcon (class and icon size of the first menu only) }
 */
export function openMenu(items, where, opts = {}) {
  closeMenus({ refocus: false });
  opener = opts.opener ?? (document.activeElement === document.body ? null : document.activeElement);
  closeCb = opts.onClose || null;
  const ignore = opts.ignore;
  const onDown = (e) => { if (e.target.closest?.('.osk')) return; /* the On-Screen Keyboard types into the menu */ if (!chain.some((m) => m.el.contains(e.target)) && !ignore?.contains(e.target)) closeMenus({ refocus: false }); };
  const onBlur = () => closeMenus({ refocus: false });
  document.addEventListener('pointerdown', onDown, true);
  addEventListener('blur', onBlur);
  addEventListener('resize', onBlur);
  detach = () => { document.removeEventListener('pointerdown', onDown, true); removeEventListener('blur', onBlur); removeEventListener('resize', onBlur); };
  return show(items, where, opts, 0);
}

function show(items, where, opts, depth) {
  closeFrom(depth);
  const list = resolveItems(items);
  const el = h('div', { class: `menu ${opts.className || ''} ${opts.rootClass || ''}`, role: 'menu', 'aria-label': opts.label || 'Menu', tabIndex: -1 });
  let hoverTimer = 0;
  const buttons = [];
  const menu = { el, buttons, depth };

  for (const it of list) {
    if (!it) continue;
    if (it.sep) { if (el.lastElementChild && !el.lastElementChild.matches('.menu-sep')) el.append(h('div', { class: 'menu-sep', role: 'separator' })); continue; }
    const has = !!it.items;
    const role = it.radio !== undefined ? 'menuitemradio' : it.checked !== undefined ? 'menuitemcheckbox' : 'menuitem';
    const on = it.radio ?? it.checked;
    const btn = h('button', {
      type: 'button', class: `menu-item${it.bold ? ' bold' : ''}`, role, tabIndex: -1,
      'aria-disabled': it.disabled ? 'true' : null, 'aria-checked': role === 'menuitem' ? null : String(!!on),
      'aria-haspopup': has ? 'menu' : null, 'aria-expanded': has ? 'false' : null,
    },
    h('span', { class: 'menu-icon' }, on ? h('span', { class: it.radio !== undefined ? 'mark-radio' : 'mark-check' }) : it.icon ? icon(it.icon, opts.rootIcon || opts.iconSize || 16) : null),
    h('span', { class: 'menu-label' }, accessLabel(it.label)),
    it.shortcut ? h('span', { class: 'menu-key' }, it.shortcut) : null,
    has ? h('span', { class: 'menu-arrow', 'aria-hidden': 'true' }) : null);
    btn._item = it;
    const expand = (focusFirst) => {
      if (it.disabled) return;
      if (btn.getAttribute('aria-expanded') === 'true') { if (focusFirst) chain[depth + 1]?.buttons[0]?.focus(); return; }
      const sub = show(it.items, { anchor: btn, side: 'right' }, { label: parseLabel(it.label).text, className: opts.className, iconSize: opts.iconSize, root: opts.root || opts }, depth + 1);
      btn.setAttribute('aria-expanded', 'true');
      if (focusFirst) sub.buttons[0]?.focus();
    };
    btn._expand = expand;
    btn.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'touch') return;
      btn.focus({ preventScroll: true });
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => { if (!el.isConnected) return; if (has) expand(false); else closeFrom(depth + 1); }, timing.hover);
    });
    if (it.context) btn.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); const at = e.clientX ? { x: e.clientX, y: e.clientY } : { x: btn.getBoundingClientRect().left + 20, y: btn.getBoundingClientRect().bottom }; openMenu(it.context(), at, { label: `${parseLabel(it.label).text} menu` }); });
    btn.addEventListener('click', () => {
      if (it.disabled) return;
      if (has) { expand(true); return; }
      closeMenus();
      it.action?.();
    });
    buttons.push(btn);
    el.append(btn);
  }
  if (el.lastElementChild?.matches('.menu-sep')) el.lastElementChild.remove();
  if (!buttons.length) { const b = h('button', { type: 'button', class: 'menu-item', role: 'menuitem', 'aria-disabled': 'true', tabIndex: -1 }, h('span', { class: 'menu-icon' }), h('span', { class: 'menu-label' }, '(Empty)')); b._item = { disabled: true, label: '(Empty)' }; buttons.push(b); el.append(b); }

  el.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); });
  el.addEventListener('keydown', (e) => {
    const i = buttons.indexOf(document.activeElement);
    const go = (n) => buttons[(n + buttons.length) % buttons.length].focus();
    const cur = buttons[i];
    let used = true;
    if (e.key === 'ArrowDown') go(i + 1);
    else if (e.key === 'ArrowUp') go(i < 0 ? -1 : i - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(-1);
    else if (e.key === 'ArrowRight') { if (cur?._item.items) cur._expand(true); else (opts.root || opts).onSide?.(1); }
    else if (e.key === 'ArrowLeft') { if (depth > 0) { const back = chain[depth - 1]; const from = back.buttons.find((b) => b.getAttribute('aria-expanded') === 'true'); closeFrom(depth); from?.focus(); } else opts.onSide?.(-1); }
    else if (e.key === 'Escape') { if (depth > 0) { const from = chain[depth - 1].buttons.find((b) => b.getAttribute('aria-expanded') === 'true'); closeFrom(depth); from?.focus(); } else closeMenus(); }
    else if (e.key === 'Enter' || e.key === ' ') cur?.click();
    else if (e.key === 'Tab') closeMenus();
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      const k = e.key.toLowerCase();
      const matches = buttons.filter((b) => (parseLabel(b._item.label).key ?? parseLabel(b._item.label).text[0]?.toLowerCase()) === k);
      if (matches.length === 1) { matches[0].focus(); matches[0].click(); } else if (matches.length) matches[(matches.indexOf(cur) + 1) % matches.length].focus();
    } else used = false;
    if (used) { e.preventDefault(); e.stopPropagation(); }
  });

  document.getElementById('overlays').append(el);
  chain.push(menu);
  place(el, where);
  if (depth === 0 && opts.focus !== false) (opts.focus === 'first' ? buttons[0] : el).focus({ preventScroll: true });
  return menu;
}

function place(el, where) {
  const vw = innerWidth, vh = innerHeight, { offsetWidth: w, offsetHeight: hh } = el;
  const roof = document.getElementById('desktop').getBoundingClientRect().top; // below Magnifier, when it is open
  let x, y;
  if (where.anchor) {
    const r = where.anchor.getBoundingClientRect();
    if (where.side === 'right') { x = r.right - 3; if (x + w > vw) x = r.left - w + 3 >= 0 ? r.left - w + 3 : Math.max(0, vw - w - 4); y = r.top - 3; if (y + hh > vh) y = r.bottom + 3 - hh; }
    else if (where.side === 'above') { x = where.end ? r.right - w : r.left; y = r.top - hh; }
    else { x = r.left; y = r.bottom; if (y + hh > vh && r.top - hh >= 0) y = r.top - hh; }
  } else { ({ x, y } = where); if (x + w > vw) x -= w; if (y + hh > vh) y -= hh; }
  el.style.left = `${clamp(x, 0, Math.max(0, vw - w))}px`;
  el.style.top = `${clamp(y, roof, Math.max(roof, vh - hh))}px`;
}

/** Builds a menu bar. `spec()` returns [{ label, items }] and is read on every open. */
export function menuBar(spec, scope, className = '') {
  const bar = h('div', { class: 'menubar', role: 'menubar', 'aria-label': 'Application menu' });
  const tops = spec();
  let active = -1;
  const buttons = tops.map((t, i) => {
    const b = h('button', { type: 'button', class: 'menubar-item', role: 'menuitem', 'aria-haspopup': t.action ? null : 'menu', 'aria-expanded': t.action ? null : 'false', tabIndex: i ? -1 : 0 }, accessLabel(t.label));
    // A name that ends in ! does its job at once and has no menu under it.
    if (t.action) { b.addEventListener('pointerdown', (e) => e.preventDefault()); b.addEventListener('click', () => { closeMenus(); t.action(); }); }
    else {
    b.addEventListener('pointerdown', (e) => { if (e.button === 0 && e.pointerType !== 'touch') { e.preventDefault(); active === i ? closeMenus() : open(i, false); } });
    b.addEventListener('click', (e) => { if (e.detail === 0 || e.pointerType === 'touch') { active === i ? closeMenus() : open(i, true); } });
    }
    b.addEventListener('pointerenter', () => { if (active < 0 || active === i) return; if (t.action) closeMenus(); else open(i, false); });
    b.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); const n = (i + (e.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length; buttons[n].focus(); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!t.action) open(i, true); }
      else if (e.key === 'Escape') { e.preventDefault(); bar._return?.focus?.(); }
    });
    bar.append(b);
    return b;
  });
  let returnTo = null;
  const beside = (i, d) => { let n = i; do n = (n + d + buttons.length) % buttons.length; while (tops[n].action); return n; };
  function open(i, first) {
    if (active < 0) returnTo = bar.contains(document.activeElement) ? bar._return || buttons[i] : document.activeElement;
    const keep = returnTo;
    openMenu(() => resolveItems(spec()[i].items), { anchor: buttons[i], side: 'below' }, {
      label: parseLabel(tops[i].label).text, opener: keep, ignore: bar, className, focus: first ? 'first' : true,
      onSide: (d) => open(beside(i, d), true),
      onClose: () => { buttons[i].setAttribute('aria-expanded', 'false'); if (active === i) active = -1; },
    });
    active = i;
    buttons[i].setAttribute('aria-expanded', 'true');
  }
  scope?.add(() => { if (active >= 0) closeMenus({ refocus: false }); });
  bar.openByKey = (key) => { const i = tops.findIndex((t) => accessKey(t.label) === key); if (i < 0) return false; bar._return = document.activeElement; open(i, true); return true; };
  bar.focusFirst = () => { bar._return = document.activeElement; buttons[0].focus(); };
  return bar;
}
